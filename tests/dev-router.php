<?php
declare(strict_types=1);

// Router PHP built-in hanya untuk development. Bukan pengganti proteksi Apache.
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$path = is_string($path) ? rawurldecode($path) : '/';
$base = rtrim((string) parse_url((string) getenv('APP_URL'), PHP_URL_PATH), '/');
if ($base !== '') {
    if ($path !== $base && !str_starts_with($path, $base . '/')) {
        http_response_code(404); echo 'Not found'; return true;
    }
    $path = substr($path, strlen($base)) ?: '/';
}
$public = realpath(dirname(__DIR__) . '/public');
$file = realpath($public . $path);
if ($path !== '/' && $file !== false && str_starts_with($file, $public . DIRECTORY_SEPARATOR)
    && is_file($file) && preg_match('/\.(css|js|svg|png)$/D', $file, $extension)) {
    if ($base !== '') {
        header('Content-Type: ' . ['css' => 'text/css', 'js' => 'text/javascript', 'svg' => 'image/svg+xml', 'png' => 'image/png'][$extension[1]]);
        readfile($file); return true;
    }
    return false;
}
if (preg_match('#^/(?:app|config|database|docs|tests|storage)(?:/|$)|(?:^|/)\.|\.(?:sql|md|log|ini|bak|zip)$#i', $path)) {
    http_response_code(403);
    echo 'Forbidden';
    return true;
}
require dirname(__DIR__) . '/public/index.php';
return true;
