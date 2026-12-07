<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$database = require dirname(__DIR__, 2) . '/app/bootstrap.php';
try {
    $results = (new App\Services\DemoAccountSeeder($database))->seed(App\Core\Environment::get('DEMO_PASSWORD'));
    foreach ($results as $result) {
        echo ($result['created'] ? 'DIBUAT' : 'TETAP') . ': ' . $result['email'] . ' (' . $result['role'] . ')' . PHP_EOL;
    }
    echo "Petugas DEMO ditugaskan ke fasilitas DEMO id 1. Password akun lama tidak diubah.\n";
    echo "Gunakan DEMO_PASSWORD yang Anda tetapkan sendiri; password tidak ditampilkan atau dicatat di log.\n";
} catch (Throwable $error) {
    fwrite(STDERR, 'Seeder gagal: ' . $error->getMessage() . PHP_EOL);
    exit(1);
}
