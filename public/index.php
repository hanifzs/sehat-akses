<?php
declare(strict_types=1);

try {
    $database = require dirname(__DIR__) . '/app/bootstrap.php';
    header('Content-Type: text/html; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('X-Frame-Options: DENY');
    header("Content-Security-Policy: default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
    header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
    header('Cache-Control: no-store, private');
    $secure = str_starts_with((string) config('app', 'url'), 'https://')
        || (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
    App\Core\Security::startSession($secure);

    $path = request_path($_SERVER['REQUEST_URI'] ?? '/');
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($method === 'GET' && $path === '/peta') {
        // Hanya halaman peta boleh meminta gambar ubin; script/CSS Leaflet tetap lokal.
        header("Content-Security-Policy: default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data: https://tile.openstreetmap.org; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
    }
    $auth = new App\Services\AuthService($database, new App\Models\User($database), new App\Services\AuthRateLimiter($database));
    App\Core\View::share(['viewer' => null]);
    // Logout masih boleh menghancurkan session jika database sedang gagal.
    if (!($method === 'POST' && $path === '/keluar')) {
        App\Core\View::share(['viewer' => $auth->user()]);
    }
    $authController = new App\Controllers\AuthController($auth);
    $accounts = new App\Controllers\AccountController(new App\Core\AuthGuard($auth), new App\Models\AccountRepository($database),
        new App\Services\AccountService($database, new App\Services\AuthRateLimiter($database)));
    $dashboards = new App\Controllers\DashboardController(new App\Core\AuthGuard($auth), new App\Services\DashboardService($database));

    $facilities = new App\Models\Facility($database);
    $repository = new App\Models\CatalogRepository($database);
    $catalogService = new App\Services\CatalogService($database, $repository);
    $catalog = new App\Controllers\CatalogController(new App\Core\AuthGuard($auth), $repository, $catalogService);
    $activities = new App\Services\AdminActivityService($database);
    $activityController = new App\Controllers\ActivityController(new App\Core\AuthGuard($auth), $activities,
        new App\Services\UndoService($database, $repository, $activities));
    $queueRepository = new App\Models\QueueRepository($database);
    $queueController = new App\Controllers\QueueController(new App\Core\AuthGuard($auth), $queueRepository,
        new App\Services\QueueService($database, $queueRepository, $repository));
    $structures = new App\Controllers\StructureController(new App\Core\AuthGuard($auth), $repository, new App\Services\DirectoryService($facilities), new App\Services\FacilityGraphService($database));
    $map = new App\Controllers\MapController(new App\Services\MapService($facilities), new App\Services\DirectoryService($facilities), $auth);
    $controller = new App\Controllers\PublicController(new App\Services\DirectoryService($facilities),
        $facilities, new App\Models\HealthService($database), $catalogService, $auth);
    $router = new App\Core\Router();
    $router->get('/', [$controller, 'home']);
    $router->get('/fasilitas', [$controller, 'facilities']);
    $router->get('/fasilitas/detail', [$controller, 'detail']);
    $router->get('/layanan', [$controller, 'services']);
    $router->get('/peta', [$map, 'page']);
    $router->get('/peta/data', [$map, 'data']);
    $router->get('/struktur-data', [$structures, 'index']);
    $router->get('/hubungan', [$structures, 'graph']);
    $router->get('/kelola/aktivitas', [$activityController, 'index']);
    $router->get('/kelola/laporan', [$dashboards, 'reports']);
    $router->get('/kelola/akun', [$accounts, 'listing']);
    foreach (['buat' => 'create', 'ubah' => 'update', 'hapus' => 'delete'] as $accountPath => $accountAction) {
        $router->get('/kelola/akun/' . $accountPath, static fn () => $accounts->form($accountAction));
        $router->post('/kelola/akun/' . $accountPath, static fn () => $accounts->form($accountAction, true));
    }
    $router->post('/kelola/akun/tugas', static fn () => $accounts->form('assign', true));
    $router->post('/kelola/akun/cabut', static fn () => $accounts->form('unassign', true));
    $router->get('/profil', static fn () => $accounts->profile());
    $router->post('/profil', static fn () => $accounts->profile(true));
    $router->post('/profil/password', static fn () => $accounts->profile(true, true));
    $router->post('/kelola/aktivitas/undo', [$activityController, 'undo']);
    $router->get('/antrean/ambil', static fn () => $queueController->booking());
    $router->post('/antrean/ambil', static fn () => $queueController->booking(true));
    $router->get('/antrean/saya', [$queueController, 'history']);
    $router->get('/antrean/detail', [$queueController, 'detail']);
    $router->post('/antrean/batal', [$queueController, 'cancel']);
    $router->get('/operasional/antrean', [$queueController, 'operations']);
    foreach (['panggil','selesai','batal'] as $queueAction) {
        $router->post('/operasional/antrean/' . $queueAction, static fn () => $queueController->operate($queueAction));
    }
    foreach (App\Controllers\CatalogController::PATHS as $entity => $catalogPath) {
        $router->get('/' . $catalogPath, static fn () => $catalog->listing($entity));
        $router->get('/' . $catalogPath . '/buat', static fn () => $catalog->form($entity, false));
        $router->post('/' . $catalogPath . '/buat', static fn () => $catalog->save($entity, false));
        $router->get('/' . $catalogPath . '/ubah', static fn () => $catalog->form($entity, true));
        $router->post('/' . $catalogPath . '/ubah', static fn () => $catalog->save($entity, true));
        $router->get('/' . $catalogPath . '/hapus', static fn () => $catalog->confirmation($entity));
        $router->post('/' . $catalogPath . '/hapus', static fn () => $catalog->delete($entity));
    }
    $router->get('/tentang', [$controller, 'about']);
    $router->get('/cara-kerja', [$controller, 'howItWorks']);
    $router->get('/masuk', [$authController, 'loginForm']);
    $router->post('/masuk', [$authController, 'login']);
    $router->get('/daftar', [$authController, 'registerForm']);
    $router->post('/daftar', [$authController, 'register']);
    $router->post('/keluar', [$authController, 'logout']);
    $router->get('/dashboard', [$dashboards, 'index']);
    $router->get('/dashboard/pasien', [$dashboards, 'patient']);
    $router->get('/dashboard/petugas', [$dashboards, 'staff']);
    $router->get('/dashboard/admin', [$dashboards, 'admin']);
    $router->dispatch($method, $path);
} catch (PDOException $error) {
    error_log('Request database error: ' . $error->getMessage());
    http_response_code(503);
    if (($path ?? '') === '/peta/data') {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'Data peta sementara tidak dapat diakses.'], JSON_THROW_ON_ERROR);
        return;
    }
    App\Core\View::render('errors/message', ['title' => 'Layanan sementara tidak tersedia', 'message' => 'Data aplikasi belum dapat diakses. Silakan coba lagi nanti.']);
} catch (Throwable $error) {
    error_log((string) $error);
    http_response_code(500);
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="id"><meta charset="utf-8"><title>Layanan tidak tersedia</title><h1>Layanan sementara tidak tersedia</h1><p>Silakan coba kembali atau hubungi pengelola.</p></html>';
}
