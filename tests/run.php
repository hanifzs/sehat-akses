<?php
declare(strict_types=1);

// Test fondasi tanpa framework atau database. Jalankan dari CLI.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require dirname(__DIR__) . '/app/bootstrap.php';

use App\Core\Environment;
use App\Core\Router;
use App\Core\Security;

$results = [];
function test(string $name, callable $callback): void
{
    global $results;
    try {
        $callback();
        $results[] = ['name' => $name, 'passed' => true];
    } catch (Throwable $error) {
        $results[] = ['name' => $name, 'passed' => false, 'error' => $error->getMessage()];
    }
}
function expect(bool $condition, string $message = 'Assertion failed'): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

test('Autoload class PDO wrapper', fn () => expect(class_exists(App\Core\Database::class)));
test('Escaping XSS dan karakter kutip', fn () => expect(e('<script>"&\'') === '&lt;script&gt;&quot;&amp;&#039;'));
test('Escaping NULL dan UTF-8 invalid aman', function (): void {
    expect(e(null) === '');
    expect(str_contains(e("\xFF"), '�'));
});
test('URL dan query ter-encode', function (): void {
    $GLOBALS['config']['app']['url'] = 'http://localhost/sehat-akses';
    expect(url('fasilitas', ['q' => 'a & b']) === '/sehat-akses/fasilitas?q=a+%26+b');
    expect(asset('css/app.css') === '/sehat-akses/assets/css/app.css');
});
test('Base URL production dengan subfolder', function (): void {
    $GLOBALS['config']['app']['url'] = 'https://example.invalid/proyek/sehat';
    expect(url('tentang') === '/proyek/sehat/tentang');
});
test('Path router root, query dan trailing slash', function (): void {
    $GLOBALS['config']['app']['url'] = 'http://localhost/sehat-akses';
    expect(request_path('/sehat-akses') === '/');
    expect(request_path('/sehat-akses/fasilitas/?q=x') === '/fasilitas');
    expect(request_path('/sehat-akses/public/index.php') === '/');
});
test('Prefix mirip tidak boleh dianggap base path', fn () => expect(request_path('/sehat-akses-lain/fasilitas') === '/__invalid_request__'));
test('Root domain dan public document root', function (): void {
    $GLOBALS['config']['app']['url'] = 'https://example.invalid';
    expect(url() === '/');
    expect(request_path('/tentang') === '/tentang');
    expect(asset('images/logo.svg') === '/assets/images/logo.svg');
});
test('Token CSRF acak, stabil dalam session, dan validasi', function (): void {
    $_SESSION = [];
    $token = Security::csrfToken();
    expect(strlen($token) === 64);
    expect(Security::csrfToken() === $token);
    expect(Security::verifyCsrf($token));
    expect(!Security::verifyCsrf('invalid'));
    expect(!Security::verifyCsrf(null));
    expect(!Security::verifyCsrf(['invalid']));
});
test('Konfigurasi cookie HTTPS HttpOnly SameSite dan strict session', function (): void {
    Security::startSession(true);
    $params = session_get_cookie_params();
    expect($params['secure'] && $params['httponly'] && $params['samesite'] === 'Lax');
    expect(ini_get('session.use_strict_mode') === '1');
    session_destroy();
});
test('Router GET memanggil handler', function (): void {
    $called = false;
    $router = new Router();
    $router->get('/uji', function () use (&$called): void { $called = true; });
    $router->dispatch('GET', '/uji');
    expect($called);
});
test('Router HEAD mengikuti GET', function (): void {
    $called = false;
    $router = new Router();
    $router->get('/uji', function () use (&$called): void { $called = true; });
    $router->dispatch('HEAD', '/uji');
    expect($called);
});
test('Router POST hanya memanggil handler POST', function (): void {
    $called = '';
    $router = new Router();
    $router->get('/form', function () use (&$called): void { $called = 'GET'; });
    $router->post('/form', function () use (&$called): void { $called = 'POST'; });
    $router->dispatch('POST', '/form');
    expect($called === 'POST');
});
test('Normalisasi email dan validasi registrasi', function (): void {
    expect(App\Helpers\AuthValidator::email(' PATIENT@EXAMPLE.TEST ') === 'patient@example.test');
    expect(App\Helpers\AuthValidator::registration('Nama Pasien', 'patient@example.test', 'password panjang aman', 'password panjang aman', '1') === []);
});
test('Validasi menolak password pendek, null, dan truncation bcrypt', function (): void {
    expect(!App\Helpers\AuthValidator::passwordValid('pendek'));
    expect(!App\Helpers\AuthValidator::passwordValid(str_repeat('a', 73)));
    expect(!App\Helpers\AuthValidator::passwordValid("password aman\0"));
    expect(!App\Helpers\AuthValidator::passwordValid(str_repeat('é', 37)));
    expect(App\Helpers\AuthValidator::passwordValid(str_repeat('a', 72)));
});
test('Registrasi menolak nama tag, email internal, konfirmasi dan persetujuan invalid', function (): void {
    $errors = App\Helpers\AuthValidator::registration('<script>', 'admin@sehat-akses.example.invalid', 'password panjang aman', 'tidak sama', '');
    foreach (['name', 'email', 'password_confirmation', 'acknowledge'] as $key) { expect(isset($errors[$key])); }
});
test('Rute dashboard berasal dari allowlist role', function (): void {
    expect(App\Services\AuthService::dashboardPath('pasien') === 'dashboard/pasien');
    $rejected = false;
    try { App\Services\AuthService::dashboardPath('../../admin'); } catch (InvalidArgumentException) { $rejected = true; }
    expect($rejected);
});
test('Input form array ditolak tanpa warning', function (): void {
    $_POST = ['email' => ['bad']];
    expect(form_value('email') === '');
    expect(form_value('missing') === '');
    $_POST = [];
});
test('404 tidak membocorkan request sebagai HTML', function (): void {
    ob_start();
    (new Router())->dispatch('GET', '/<script>alert(1)</script>');
    $html = ob_get_clean();
    expect(http_response_code() === 404);
    expect(!str_contains($html, '<script>alert(1)</script>'));
});
test('405 tidak memanggil handler GET', function (): void {
    $router = new Router();
    $router->get('/', static function (): void { throw new RuntimeException('Handler GET terpanggil'); });
    ob_start();
    $router->dispatch('POST', '/');
    ob_end_clean();
    expect(http_response_code() === 405);
});
test('Environment eksternal mengalahkan default', function (): void {
    putenv('SEHAT_TEST_ENV=external');
    expect(Environment::get('SEHAT_TEST_ENV', 'fallback') === 'external');
    putenv('SEHAT_TEST_ENV');
    expect(Environment::get('SEHAT_TEST_ENV', 'fallback') === 'fallback');
});
test('Parser env quote, nilai kosong, karakter sama dengan', function (): void {
    $temp = tempnam(sys_get_temp_dir(), 'sehat-env-');
    try {
        file_put_contents($temp, "# comment\nTEST_QUOTED=\"a=b # literal\"\nTEST_EMPTY=\nTEST_SINGLE='hello world'\n");
        Environment::load($temp);
        expect(Environment::get('TEST_QUOTED') === 'a=b # literal');
        expect(Environment::get('TEST_EMPTY', 'fallback') === '');
        expect(Environment::get('TEST_SINGLE') === 'hello world');
    } finally {
        unlink($temp);
    }
});
test('Parser env menolak format invalid', function (): void {
    $temp = tempnam(sys_get_temp_dir(), 'sehat-env-');
    try {
        file_put_contents($temp, 'not valid env');
        $rejected = false;
        try { Environment::load($temp); } catch (RuntimeException) { $rejected = true; }
        expect($rejected);
    } finally {
        unlink($temp);
    }
});

foreach ($results as $result) {
    echo ($result['passed'] ? 'PASS' : 'FAIL') . ' ' . $result['name'] . (isset($result['error']) ? ': ' . $result['error'] : '') . PHP_EOL;
}
$failed = count(array_filter($results, fn (array $result): bool => !$result['passed']));
echo count($results) - $failed . '/' . count($results) . ' test passed.' . PHP_EOL;
exit($failed > 0 ? 1 : 0);
