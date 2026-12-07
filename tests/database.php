<?php
declare(strict_types=1);

// Hanya database uji yang namanya berakhiran _test. Tidak membuat/menghapus tabel.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$database = require dirname(__DIR__) . '/app/bootstrap.php';
if (!str_ends_with((string) config('database', 'database'), '_test')) {
    fwrite(STDERR, "DITOLAK: gunakan database khusus berakhiran _test dan impor SQL terlebih dahulu.\n");
    exit(1);
}
$pdo = $database->connection();
$passed = 0;
$failed = 0;
function checkDb(string $name, callable $callback): void
{
    global $pdo, $passed, $failed;
    $pdo->beginTransaction();
    try {
        $callback();
        $passed++;
        echo "PASS $name\n";
    } catch (Throwable $error) {
        $failed++;
        echo "FAIL $name: {$error->getMessage()}\n";
    } finally {
        $pdo->rollBack();
    }
}
function assertDb(bool $condition): void
{
    if (!$condition) { throw new RuntimeException('Assertion failed'); }
}
function rejects(callable $callback): void
{
    try { $callback(); } catch (PDOException $error) {
        // Semua kasus negatif mengharapkan pelanggaran constraint, bukan syntax error.
        if (in_array((int) ($error->errorInfo[1] ?? 0), [1062, 1451, 1452, 3819, 4025], true)) { return; }
        throw $error;
    }
    throw new RuntimeException('Database menerima data yang seharusnya ditolak');
}
function user(PDO $pdo): int
{
    $query = $pdo->prepare('INSERT INTO users (name,email,password) VALUES (?,?,?)');
    $query->execute(['DEMO Test', 'test-' . bin2hex(random_bytes(5)) . '@example.invalid', password_hash('test-only-random-password', PASSWORD_DEFAULT)]);
    return (int) $pdo->lastInsertId();
}
function booking(PDO $pdo, int $user, int $number, int $facility = 1, int $service = 1): void
{
    $query = $pdo->prepare('INSERT INTO queues (user_id,facility_id,service_id,queue_date,queue_number) VALUES (?,?,?,?,?)');
    $query->execute([$user, $facility, $service, '2030-01-01', $number]);
}

checkDb('Sepuluh tabel InnoDB tersedia termasuk rate limiter', function () use ($pdo): void {
    $query = $pdo->query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND engine = 'InnoDB'");
    assertDb((int) $query->fetchColumn() === 10);
});
checkDb('Seed fasilitas DEMO tanpa koordinat fiktif', function () use ($pdo): void {
    $rows = $pdo->query('SELECT * FROM facilities')->fetchAll();
    assertDb(count($rows) === 3);
    foreach ($rows as $row) { assertDb((int) $row['is_demo'] === 1 && $row['latitude'] === null && $row['phone'] === null); }
});
checkDb('Relasi kategori parent-child terbentuk', function () use ($pdo): void {
    assertDb((int) $pdo->query('SELECT COUNT(*) FROM categories c INNER JOIN categories p ON c.parent_id=p.id')->fetchColumn() === 6);
});
checkDb('Prepared statement tidak mengubah filter menjadi SQL', function () use ($pdo): void {
    $query = $pdo->prepare('SELECT id FROM facilities WHERE name=?');
    $query->execute(["' OR 1=1 --"]);
    assertDb($query->fetchAll() === []);
});
checkDb('Nomor antrean ganda ditolak', function () use ($pdo): void {
    booking($pdo, user($pdo), 1);
    $second = user($pdo);
    rejects(fn () => booking($pdo, $second, 1));
});
checkDb('Reservasi aktif pasien yang sama ditolak', function () use ($pdo): void {
    $id = user($pdo); booking($pdo, $id, 1);
    rejects(fn () => booking($pdo, $id, 2));
});
checkDb('Pembatalan membebaskan reservasi aktif, bukan nomor lama', function () use ($pdo): void {
    $id = user($pdo); booking($pdo, $id, 1);
    $pdo->exec("UPDATE queues SET status='dibatalkan'");
    booking($pdo, $id, 2);
    rejects(fn () => booking($pdo, user($pdo), 1));
});
checkDb('Layanan dari fasilitas lain ditolak', function () use ($pdo): void {
    $id = user($pdo); rejects(fn () => booking($pdo, $id, 1, 2, 1));
});
checkDb('Nomor nol ditolak', function () use ($pdo): void {
    $id = user($pdo); rejects(fn () => booking($pdo, $id, 0));
});
checkDb('Counter harian ganda ditolak', function () use ($pdo): void {
    $sql = "INSERT INTO queue_counters(facility_id,service_id,counter_date) VALUES(1,1,'2030-01-01')";
    $pdo->exec($sql); rejects(fn () => $pdo->exec($sql));
});
checkDb('Counter tidak boleh memakai fasilitas yang salah', function () use ($pdo): void {
    rejects(fn () => $pdo->exec("INSERT INTO queue_counters(facility_id,service_id,counter_date) VALUES(2,1,'2030-01-01')"));
});
checkDb('Hapus fasilitas berelasi diblokir', function () use ($pdo): void {
    rejects(fn () => $pdo->exec('DELETE FROM facilities WHERE id=1'));
});
checkDb('Hapus pengguna dengan antrean diblokir', function () use ($pdo): void {
    $id = user($pdo); booking($pdo, $id, 1);
    rejects(fn () => $pdo->exec('DELETE FROM users WHERE id=' . $id));
});
checkDb('Kategori root dengan nama sama ditolak', function () use ($pdo): void {
    rejects(fn () => $pdo->exec("INSERT INTO categories(name) VALUES('Pelayanan Umum')"));
});
checkDb('Koordinat parsial atau di luar jangkauan ditolak', function () use ($pdo): void {
    rejects(fn () => $pdo->exec('UPDATE facilities SET latitude=91,longitude=112 WHERE id=1'));
    rejects(fn () => $pdo->exec('UPDATE facilities SET latitude=-7 WHERE id=1'));
});
checkDb('Data non-DEMO harus memiliki sumber dan tanggal verifikasi', function () use ($pdo): void {
    rejects(fn () => $pdo->exec('UPDATE facilities SET is_demo=0 WHERE id=1'));
});
checkDb('Graph menolak self-edge dan bobot tanpa sumber', function () use ($pdo): void {
    rejects(fn () => $pdo->exec('INSERT INTO facility_connections(source_id,destination_id) VALUES(1,1)'));
    rejects(fn () => $pdo->exec('UPDATE facility_connections SET distance_km=1 WHERE id=1'));
});
checkDb('Penugasan petugas duplikat ditolak', function () use ($pdo): void {
    $id = user($pdo);
    $sql = 'INSERT INTO facility_staff(user_id,facility_id) VALUES(' . $id . ',1)';
    $pdo->exec($sql); rejects(fn () => $pdo->exec($sql));
});
checkDb('Audit menyimpan snapshot JSON sebelum dan sesudah', function () use ($pdo): void {
    $query = $pdo->prepare('INSERT INTO activity_logs(user_id,activity,description,before_data,after_data,is_undoable) VALUES(?,?,?,?,?,1)');
    $query->execute([user($pdo), 'update', 'DEMO test', '{"name":"before"}', '{"name":"after"}']);
    $id = (int) $pdo->lastInsertId();
    $before = json_decode((string) $pdo->query('SELECT before_data FROM activity_logs WHERE id=' . $id)->fetchColumn(), true, 512, JSON_THROW_ON_ERROR);
    assertDb($before['name'] === 'before');
});
echo "$passed passed, $failed failed. Semua perubahan test di-rollback.\n";
exit($failed > 0 ? 1 : 0);
