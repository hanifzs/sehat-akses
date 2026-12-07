<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$database = require dirname(__DIR__) . '/app/bootstrap.php';
if (config('app', 'environment') !== 'testing' || !str_ends_with((string) config('database', 'database'), '_auth_test')) {
    fwrite(STDERR, "DITOLAK: gunakan APP_ENV=testing dan database khusus *_auth_test.\n");
    exit(1);
}
$pdo = $database->connection();
$seeder = new App\Services\DemoAccountSeeder($database);
$limiter = new App\Services\AuthRateLimiter($database);
$passed = $failed = 0;
function verify(bool $condition): void { if (!$condition) { throw new RuntimeException('Assertion failed'); } }
function scenario(string $name, callable $test): void
{
    global $passed, $failed;
    try { $test(); $passed++; echo "PASS $name\n"; }
    catch (Throwable $error) { $failed++; echo "FAIL $name: {$error->getMessage()}\n"; }
}
$created = [];
$password = bin2hex(random_bytes(18));
$emails = ['admin@sehat-akses.example.invalid', 'petugas@sehat-akses.example.invalid', 'pasien@sehat-akses.example.invalid'];
try {
    scenario('Seeder membuat/mempertahankan tiga role tanpa password plaintext', function () use ($seeder, $pdo, $password, &$created): void {
        $results = $seeder->seed($password);
        verify(count($results) === 3);
        foreach ($results as $result) {
            $query = $pdo->prepare('SELECT id,role,password FROM users WHERE email=?');
            $query->execute([$result['email']]); $row = $query->fetch();
            if ($result['created']) { $created[] = (int) $row['id']; }
            verify($row['role'] === $result['role']);
            verify(password_get_info($row['password'])['algoName'] !== 'unknown');
            if ($result['created']) { verify(password_verify($password, $row['password']) && $row['password'] !== $password); }
        }
    });
    scenario('Seeder idempotent dan tidak mengganti password lama', function () use ($seeder, $pdo, $emails): void {
        $query = $pdo->prepare('SELECT password FROM users WHERE email=?');
        $query->execute([$emails[0]]); $before = $query->fetchColumn();
        foreach ($seeder->seed(bin2hex(random_bytes(18))) as $result) { verify(!$result['created']); }
        $query->execute([$emails[0]]); verify($before === $query->fetchColumn());
    });
    scenario('Penugasan petugas DEMO benar dan tidak duplikat', function () use ($pdo, $emails): void {
        $query = $pdo->prepare('SELECT COUNT(*) FROM facility_staff fs JOIN users u ON u.id=fs.user_id JOIN facilities f ON f.id=fs.facility_id WHERE u.email=? AND u.role=\'petugas\' AND f.id=1 AND f.is_demo=1');
        $query->execute([$emails[1]]); verify((int) $query->fetchColumn() === 1);
    });
    scenario('Seeder menolak password pendek tanpa mengubah akun', function () use ($seeder): void {
        $rejected = false;
        try { $seeder->seed('short'); } catch (RuntimeException) { $rejected = true; }
        verify($rejected);
    });
    scenario('Seeder tidak dapat dipakai pada production', function () use ($seeder, $password): void {
        $old = $GLOBALS['config']['app']['environment'];
        try {
            $GLOBALS['config']['app']['environment'] = 'production';
            $rejected = false;
            try { $seeder->seed($password); } catch (RuntimeException) { $rejected = true; }
            verify($rejected);
        } finally { $GLOBALS['config']['app']['environment'] = $old; }
    });
    scenario('Konflik identitas seed ditolak, tidak menimpa akun', function () use ($pdo, $seeder, $emails, $password): void {
        $query = $pdo->prepare('SELECT name FROM users WHERE email=?');
        $query->execute([$emails[0]]); $name = $query->fetchColumn();
        $update = $pdo->prepare('UPDATE users SET name=? WHERE email=?');
        try {
            $update->execute(['Benturan Akun Test', $emails[0]]);
            $rejected = false;
            try { $seeder->seed($password); } catch (RuntimeException) { $rejected = true; }
            verify($rejected);
            $query->execute([$emails[0]]); verify($query->fetchColumn() === 'Benturan Akun Test');
        } finally { $update->execute([$name, $emails[0]]); }
    });
    scenario('Seeder menolak penugasan jika fasilitas DEMO nonaktif', function () use ($pdo, $seeder, $password): void {
        $pdo->exec('UPDATE facilities SET is_active=0 WHERE id=1');
        try {
            $rejected = false;
            try { $seeder->seed($password); } catch (RuntimeException) { $rejected = true; }
            verify($rejected);
        } finally { $pdo->exec('UPDATE facilities SET is_active=1 WHERE id=1'); }
    });
    scenario('Rate limit bertahan antarinstance dan mengembalikan 429', function () use ($pdo, $limiter, $database): void {
        $key = 'test-rate-' . bin2hex(random_bytes(5));
        $pdo->beginTransaction();
        try {
            $limiter->consume($key, 2, 60);
            (new App\Services\AuthRateLimiter($database))->consume($key, 2, 60);
            $rejected = false;
            try { $limiter->consume($key, 2, 60); } catch (App\Core\FormException $error) { $rejected = $error->status === 429; }
            verify($rejected);
            $query = $pdo->prepare('SELECT attempts FROM auth_rate_limits WHERE key_hash=?');
            $query->execute([hash('sha256', $key)]); verify((int) $query->fetchColumn() === 3);
        } finally { $pdo->rollBack(); }
    });
    scenario('Jendela rate limit kedaluwarsa direset dengan aman', function () use ($pdo, $limiter): void {
        $key = 'test-expiry-' . bin2hex(random_bytes(5));
        $pdo->beginTransaction();
        try {
            $limiter->consume($key, 1, 60);
            $pdo->prepare('UPDATE auth_rate_limits SET expires_at=TIMESTAMPADD(SECOND,-1,CURRENT_TIMESTAMP) WHERE key_hash=?')->execute([hash('sha256', $key)]);
            $limiter->consume($key, 1, 60);
            $query = $pdo->prepare('SELECT attempts,expires_at>CURRENT_TIMESTAMP AS renewed FROM auth_rate_limits WHERE key_hash=?');
            $query->execute([hash('sha256', $key)]); $row = $query->fetch();
            verify((int) $row['attempts'] === 1 && (int) $row['renewed'] === 1);
        } finally { $pdo->rollBack(); }
    });
} finally {
    // Hanya akun DEMO yang dibuat oleh test ini. Akun yang sudah ada tetap dipertahankan.
    if ($created) {
        $marks = implode(',', array_fill(0, count($created), '?'));
        $pdo->beginTransaction();
        $pdo->prepare("DELETE FROM facility_staff WHERE user_id IN ($marks)")->execute($created);
        $pdo->prepare("DELETE FROM users WHERE id IN ($marks)")->execute($created);
        $pdo->commit();
    }
}
echo "$passed passed, $failed failed. Akun seed baru milik test dibersihkan.\n";
exit($failed > 0 ? 1 : 0);
