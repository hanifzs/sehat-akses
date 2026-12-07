<?php
declare(strict_types=1);
// Isolated child requests: faulty connection only here; does not stop MySQL.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
if (isset($argv[1])) {
    putenv('DB_HOST=127.0.0.1'); putenv('DB_PORT=1'); putenv('DB_DATABASE=sehat_akses_missing_test');
    putenv('APP_URL=http://localhost/sehat-akses');
    $_SERVER['REQUEST_METHOD'] = ($argv[3] ?? '') === 'post' ? 'POST' : 'GET';
    $_SERVER['REQUEST_URI'] = '/sehat-akses' . $argv[1];
    $_GET = [];
    parse_str((string) parse_url($argv[1], PHP_URL_QUERY), $_GET);
    if (($argv[2] ?? '') === 'auth') {
        session_name('sehat_akses_session');
        session_save_path(dirname(__DIR__) . '/storage/sessions');
        session_start();
        $_SESSION['auth'] = ['id' => 999999, 'started_at' => time(), 'last_seen' => time()];
    }
    ob_start(); require dirname(__DIR__) . '/public/index.php'; $body = ob_get_clean();
    if (session_status() === PHP_SESSION_ACTIVE) { session_destroy(); }
    echo json_encode(['status' => http_response_code() ?: 200, 'body' => $body], JSON_THROW_ON_ERROR);
    exit;
}
$cases = [
    ['/fasilitas', '', '', 503], ['/fasilitas/detail?id=1', '', '', 503], ['/layanan', '', '', 503],
    ['/peta/data', '', '', 503], ['/peta/data', 'auth', '', 503],
    ['/kelola/fasilitas', 'auth', '', 503], ['/kelola/fasilitas/buat', 'auth', 'post', 503],
    ['/struktur-data', '', '', 302], ['/hubungan', '', '', 302],
    ['/kelola/laporan', '', '', 302], ['/kelola/laporan', 'auth', '', 503],
    ['/struktur-data', 'auth', '', 503], ['/hubungan', 'auth', '', 503],
    ['/kelola/aktivitas', 'auth', '', 503], ['/kelola/aktivitas/undo', 'auth', 'post', 503],
    ['/antrean/ambil?service_id=1', 'auth', '', 503], ['/antrean/ambil', 'auth', 'post', 503],
    ['/antrean/saya', 'auth', '', 503], ['/antrean/detail?id=1', 'auth', '', 503], ['/antrean/batal', 'auth', 'post', 503],
    ['/operasional/antrean', 'auth', '', 503], ['/operasional/antrean/panggil', 'auth', 'post', 503],
    ['/operasional/antrean/selesai', 'auth', 'post', 503], ['/operasional/antrean/batal', 'auth', 'post', 503],
    ['/kelola/akun', 'auth', '', 503], ['/kelola/akun/buat', 'auth', 'post', 503],
    ['/kelola/akun/ubah?id=1', 'auth', 'post', 503], ['/kelola/akun/hapus?id=1', 'auth', 'post', 503],
    ['/kelola/akun/tugas?id=1', 'auth', 'post', 503], ['/kelola/akun/cabut?id=1', 'auth', 'post', 503],
    ['/profil', 'auth', '', 503], ['/profil', 'auth', 'post', 503], ['/profil/password', 'auth', 'post', 503],
    ['/peta', '', '', 503], ['/', '', '', 200], ['/cara-kerja', '', '', 200],
];
$failed = 0;
foreach ($cases as [$path, $auth, $method, $expected]) {
    $process = proc_open([PHP_BINARY, __FILE__, $path, $auth, $method], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
    $stdout = stream_get_contents($pipes[1]); $stderr = stream_get_contents($pipes[2]);
    fclose($pipes[1]); fclose($pipes[2]); $exit = proc_close($process);
    $result = json_decode($stdout, true, 512, JSON_THROW_ON_ERROR);
    $okay = $exit === 0 && $stderr === '' && $result['status'] === $expected
        && !str_contains($result['body'], 'SQLSTATE') && !str_contains($result['body'], 'sehat_akses_missing_test')
        && !str_contains($result['body'], 'DEMO — Puskesmas Contoh');
    if ($path === '/peta/data') { $okay = $okay && isset(json_decode($result['body'], true, 512, JSON_THROW_ON_ERROR)['error']); }
    if (!$okay) { $failed++; }
    echo ($okay ? 'PASS' : 'FAIL') . " Fault request $path $auth $method: HTTP $expected, no leak/fabricated fallback\n";
}
echo count($cases) - $failed . '/' . count($cases) . " fault checks passed.\n";
exit($failed ? 1 : 0);
