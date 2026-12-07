<?php
declare(strict_types=1);

// Fault injection dalam proses CLI ini saja; tidak mengubah .env/database/server.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
putenv('DB_HOST=127.0.0.1');
putenv('DB_PORT=1');
putenv('DB_DATABASE=sehat_akses_missing_test');
putenv('APP_URL=http://localhost/sehat-akses');
$_SERVER['REQUEST_METHOD'] = 'GET';
$_SERVER['REQUEST_URI'] = '/sehat-akses/fasilitas';
ob_start();
require dirname(__DIR__) . '/public/index.php';
$html = ob_get_clean();
if (http_response_code() !== 503 || !str_contains($html, 'Database belum siap digunakan')
    || str_contains($html, 'SQLSTATE') || str_contains($html, 'sehat_akses_missing_test')
    || str_contains($html, 'DEMO — Puskesmas Contoh')) {
    fwrite(STDERR, "FAIL database unavailable: status/message/leak/fallback check\n");
    exit(1);
}
echo "PASS Database unavailable: HTTP 503, pesan aman, tidak ada data fallback fiktif.\n";
