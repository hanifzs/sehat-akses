<?php
declare(strict_types=1);

// Fault injection, hanya proses CLI. Tidak mematikan atau mengubah server database.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
putenv('DB_HOST=127.0.0.1');
putenv('DB_PORT=1');
putenv('APP_URL=http://localhost/sehat-akses');
$database = require dirname(__DIR__) . '/app/bootstrap.php';
App\Core\Security::startSession(false);
$makeAuth = static fn () => new App\Services\AuthService($database, new App\Models\User($database), new App\Services\AuthRateLimiter($database));
App\Core\View::share(['viewer' => null]);
$controller = new App\Controllers\AuthController($makeAuth());
$results = [];
$_POST = ['_token' => App\Core\Security::csrfToken(), 'email' => 'test@example.test', 'password' => 'test-password-long-enough'];
ob_start(); $controller->login(); $html = ob_get_clean();
$results['Login database gagal memberi 503 tanpa detail sensitif'] = http_response_code() === 503 && !str_contains($html, 'SQLSTATE') && !isset($_SESSION['auth']);
$_POST += ['name' => 'DEMO Test', 'password_confirmation' => 'test-password-long-enough', 'acknowledge' => '1'];
ob_start(); $controller->register(); $html = ob_get_clean();
$results['Registrasi database gagal memberi 503 tanpa password echo'] = http_response_code() === 503 && !str_contains($html, 'SQLSTATE') && !str_contains($html, 'test-password-long-enough');
$_SESSION['auth'] = ['id' => 999999, 'started_at' => time(), 'last_seen' => time()];
$makeAuth()->logout();
$results['Logout tetap menghancurkan session saat database gagal'] = session_status() === PHP_SESSION_NONE && $_SESSION === [];
foreach ($results as $name => $passed) { echo ($passed ? 'PASS ' : 'FAIL ') . $name . PHP_EOL; }
exit(in_array(false, $results, true) ? 1 : 0);
