<?php
declare(strict_types=1);

// Test-only CLI bridge. Tidak boleh dijalankan pada database aplikasi pengguna.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$database = require dirname(__DIR__) . '/app/bootstrap.php';
if (config('app', 'environment') !== 'testing' || !str_ends_with((string) config('database', 'database'), '_auth_test')) {
    fwrite(STDERR, "DITOLAK: perlu APP_ENV=testing dan database khusus *_auth_test.\n");
    exit(1);
}
$pdo = $database->connection();
$input = json_decode(stream_get_contents(STDIN), true, 512, JSON_THROW_ON_ERROR);
$action = $input['action'] ?? '';
$output = [];
if ($action === 'setup') {
    $tag = bin2hex(random_bytes(6));
    $password = bin2hex(random_bytes(18));
    $pdo->beginTransaction();
    try {
        $users = [];
        foreach (['patient' => 'pasien', 'other' => 'pasien', 'staff' => 'petugas', 'unassigned' => 'petugas', 'admin' => 'admin'] as $key => $role) {
            $email = "$key-$tag@example.test";
            $query = $pdo->prepare('INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)');
            $query->execute(["DEMO Test $key $tag", $email, password_hash($password, PASSWORD_DEFAULT), $role]);
            $users[$key] = ['id' => (int) $pdo->lastInsertId(), 'email' => $email, 'role' => $role];
        }
        $pdo->prepare('INSERT INTO facility_staff(user_id,facility_id) VALUES(?,1)')->execute([$users['staff']['id']]);
        $query = $pdo->prepare('INSERT INTO queues(user_id,facility_id,service_id,queue_date,queue_number,status) VALUES(?,?,?,?,?,?)');
        $query->execute([$users['patient']['id'], 1, 1, date('Y-m-d'), 701, 'menunggu']);
        $query->execute([$users['other']['id'], 2, 3, date('Y-m-d'), 702, 'menunggu']);
        $query->execute([$users['other']['id'], 3, 4, date('Y-m-d'), 703, 'selesai']);
        $pdo->commit();
        $output = ['users' => $users, 'password' => $password, 'registered_email' => "registered-$tag@example.test", 'tag' => $tag];
    } catch (Throwable $error) {
        $pdo->rollBack(); throw $error;
    }
} elseif ($action === 'inspect') {
    $query = $pdo->prepare('SELECT id,role,password FROM users WHERE email=?');
    $query->execute([$input['email']]);
    $user = $query->fetch();
    $output = $user ? ['id' => $user['id'], 'role' => $user['role'], 'hash_valid' => $user['password'] !== $input['password'] && password_verify($input['password'], $user['password'])] : ['missing' => true];
} elseif ($action === 'active' || $action === 'role') {
    if ($action === 'active') {
        $pdo->prepare('UPDATE users SET is_active=? WHERE id=?')->execute([(int) $input['value'], (int) $input['id']]);
    } else {
        if (!in_array($input['value'], ['pasien', 'petugas', 'admin'], true)) { throw new RuntimeException('Role invalid'); }
        $pdo->prepare('UPDATE users SET role=? WHERE id=?')->execute([$input['value'], (int) $input['id']]);
    }
    $output = ['updated' => true];
} elseif ($action === 'expire-session') {
    if (!preg_match('/^[A-Za-z0-9,-]{16,128}$/D', $input['sid'])) { throw new RuntimeException('Session id invalid'); }
    session_id($input['sid']);
    App\Core\Security::startSession(false);
    if (!isset($_SESSION['auth'])) { throw new RuntimeException('Session test tidak ditemukan'); }
    $key = $input['absolute'] ? 'started_at' : 'last_seen';
    $_SESSION['auth'][$key] = time() - ($input['absolute'] ? App\Services\AuthService::ABSOLUTE_SECONDS : App\Services\AuthService::IDLE_SECONDS) - 2;
    session_write_close();
    $output = ['expired' => true];
} elseif ($action === 'clear-limits') {
    // Database *_auth_test dibuat khusus test; tidak ada limiter production di sini.
    $pdo->exec('DELETE FROM auth_rate_limits');
    $output = ['cleared' => true];
} elseif ($action === 'cleanup') {
    $emails = array_column($input['fixture']['users'], 'email');
    $emails[] = $input['fixture']['registered_email'];
    $marks = implode(',', array_fill(0, count($emails), '?'));
    $query = $pdo->prepare("SELECT id FROM users WHERE email IN ($marks)");
    $query->execute($emails);
    $ids = $query->fetchAll(PDO::FETCH_COLUMN);
    if ($ids) {
        $marks = implode(',', array_fill(0, count($ids), '?'));
        $pdo->beginTransaction();
        foreach (['queues', 'activity_logs', 'facility_staff'] as $table) {
            $pdo->prepare("DELETE FROM $table WHERE user_id IN ($marks)")->execute($ids);
        }
        $pdo->prepare("DELETE FROM users WHERE id IN ($marks)")->execute($ids);
        $pdo->commit();
    }
    $output = ['cleaned' => true];
} else {
    throw new RuntimeException('Action test tidak dikenal');
}
echo json_encode($output, JSON_THROW_ON_ERROR);
