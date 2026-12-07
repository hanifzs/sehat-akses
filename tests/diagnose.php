<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$database = require dirname(__DIR__) . '/app/bootstrap.php';
echo 'PHP: ' . PHP_VERSION . PHP_EOL;
echo 'PDO MySQL: ' . (extension_loaded('pdo_mysql') ? 'tersedia' : 'TIDAK TERSEDIA') . PHP_EOL;
echo 'Base path: ' . (base_path() ?: '/') . PHP_EOL;
foreach (['logs', 'sessions'] as $directory) {
    echo "storage/$directory writable: " . (is_writable(PROJECT_ROOT . '/storage/' . $directory) ? 'ya' : 'TIDAK') . PHP_EOL;
}
try {
    $pdo = $database->connection();
    echo 'Database: terhubung (' . $pdo->getAttribute(PDO::ATTR_SERVER_VERSION) . ')' . PHP_EOL;
    echo 'Fasilitas aktif: ' . count((new App\Models\Facility($database))->active()) . PHP_EOL;
    $pdo->query('SELECT key_hash FROM auth_rate_limits LIMIT 1');
    echo 'Schema autentikasi/rate limiter: tersedia' . PHP_EOL;
    $pdo->query('SELECT coordinate_source_url,coordinates_verified_at,row_version FROM facilities LIMIT 1');
    $pdo->query('SELECT row_version FROM categories LIMIT 1');
    $pdo->query('SELECT source_url,verified_at,row_version FROM services LIMIT 1');
    echo 'Schema katalog tahap 3: tersedia' . PHP_EOL;
    $pdo->query('SELECT undo_expected_version FROM activity_logs LIMIT 1');
    echo 'Schema undo tahap 4: tersedia' . PHP_EOL;
    $pdo->query('SELECT facility_id,service_id,counter_date,last_number FROM queue_counters LIMIT 1');
    $pdo->query('SELECT queue_number,queue_date,status,active_user_id FROM queues LIMIT 1');
    echo 'Schema antrean tahap 5: tersedia (memakai tabel yang sudah ada, tanpa migrasi baru)' . PHP_EOL;
    $pdo->query('SELECT row_version,session_version FROM users LIMIT 1');
    echo 'Schema akun tahap 6: tersedia' . PHP_EOL;
} catch (Throwable $error) {
    fwrite(STDERR, 'Database belum siap. Periksa .env, layanan MySQL, dan impor SQL. Detail: ' . $error->getMessage() . PHP_EOL);
    exit(1);
}
