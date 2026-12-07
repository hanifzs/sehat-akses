<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$database = require dirname(__DIR__) . '/app/bootstrap.php';
if (config('app', 'environment') !== 'testing' || !str_ends_with((string) config('database', 'database'), '_auth_test')) {
    fwrite(STDERR, "DITOLAK: perlu APP_ENV=testing dan database khusus *_auth_test.\n"); exit(1);
}
use App\Core\FormException;
use App\Models\CatalogRepository;
use App\Services\CatalogService;

$pdo = $database->connection();
$repo = new CatalogRepository($database);
$catalog = new CatalogService($database, $repo);
$tag = 'CD-' . bin2hex(random_bytes(8));
$pdo->prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'admin')")->execute([$tag, $tag . '@example.test', password_hash(bin2hex(random_bytes(20)), PASSWORD_DEFAULT)]);
$actor = (int) $pdo->lastInsertId();
$ids = ['facilities' => [], 'categories' => [], 'services' => []];
$passed = 0; $failed = 0;
function verifyDatabaseCatalog(string $label, callable $test): void {
    global $passed, $failed;
    try { $test(); $passed++; echo "PASS $label\n"; }
    catch (Throwable $error) { $failed++; echo "FAIL $label: {$error->getMessage()}\n"; }
}
function must(bool $value): void { if (!$value) { throw new RuntimeException('Assertion failed'); } }
function failure(callable $test, int $status): void {
    try { $test(); } catch (FormException $error) { must($error->status === $status); return; }
    throw new RuntimeException('Expected transaction rejection');
}
$facility = ['name' => $tag . ' Facility', 'description' => 'DEMO integration fixture', 'is_demo' => '1', 'is_active' => '1', 'type' => 'klinik', 'district' => 'Krian', 'address' => 'Alamat tidak disediakan — fixture DEMO'];
$category = ['name' => $tag . ' Category', 'description' => '', 'is_demo' => '1', 'parent_id' => ''];
try {
    $f = $catalog->save('facilities', $facility, null, $actor); $ids['facilities'][] = $f;
    $c = $catalog->save('categories', $category, null, $actor); $ids['categories'][] = $c;
    $service = ['name' => $tag . ' Service', 'description' => 'DEMO', 'is_demo' => '1', 'is_active' => '1', 'daily_capacity' => '10', 'facility_id' => (string) $f, 'category_id' => (string) $c];
    $s = $catalog->save('services', $service, null, $actor); $ids['services'][] = $s;
    verifyDatabaseCatalog('Catalog create committed data + audit', function () use ($pdo, $actor): void {
        $query = $pdo->prepare("SELECT COUNT(*) FROM activity_logs WHERE user_id=? AND activity='catalog.create'"); $query->execute([$actor]);
        must((int) $query->fetchColumn() === 3);
    });
    verifyDatabaseCatalog('Audit failure rolls back inserted entity', function () use ($catalog, $pdo, $facility, $tag): void {
        failure(fn () => $catalog->save('facilities', array_replace($facility, ['name' => $tag . ' Rejected']), null, 0), 409);
        $query = $pdo->prepare('SELECT COUNT(*) FROM facilities WHERE name=?'); $query->execute(['DEMO — ' . $tag . ' Rejected']);
        must((int) $query->fetchColumn() === 0);
    });
    verifyDatabaseCatalog('Audit failure rolls back update and version', function () use ($catalog, $repo, $facility, $f): void {
        $before = $repo->find('facilities', $f);
        failure(fn () => $catalog->save('facilities', array_replace($facility, ['row_version' => '1', 'description' => 'DEMO rejected']), $f, 0), 409);
        must($before === $repo->find('facilities', $f));
    });
    $empty = $catalog->save('facilities', array_replace($facility, ['name' => $tag . ' Empty']), null, $actor); $ids['facilities'][] = $empty;
    verifyDatabaseCatalog('Audit failure restores deleted row', function () use ($catalog, $repo, $empty): void {
        $before = $repo->find('facilities', $empty);
        failure(fn () => $catalog->delete('facilities', $empty, '1', 0), 409);
        must($before === $repo->find('facilities', $empty));
    });
    $pdo->prepare("INSERT INTO queues(user_id,facility_id,service_id,queue_date,queue_number) VALUES(?,?,?,'2031-01-01',9001)")->execute([$actor, $f, $s]);
    verifyDatabaseCatalog('Service with queue cannot be moved to another facility', function () use ($catalog, $repo, $service, $s, $empty, $actor): void {
        $before = $repo->find('services', $s);
        failure(fn () => $catalog->save('services', array_replace($service, ['facility_id' => (string) $empty, 'row_version' => '1']), $s, $actor), 409);
        must($before === $repo->find('services', $s));
    });
    verifyDatabaseCatalog('Service deletion with queue is restricted', fn () => failure(fn () => $catalog->delete('services', $s, '1', $actor), 409));
    verifyDatabaseCatalog('Facility deletion with service is restricted', fn () => failure(fn () => $catalog->delete('facilities', $f, '1', $actor), 409));
    verifyDatabaseCatalog('Service deactivation preserves historical queue', function () use ($catalog, $repo, $service, $s, $actor, $pdo): void {
        $catalog->save('services', array_replace($service, ['is_active' => '0', 'row_version' => '1']), $s, $actor);
        $query = $pdo->prepare('SELECT COUNT(*) FROM queues WHERE service_id=?'); $query->execute([$s]);
        must((int) $query->fetchColumn() === 1 && (int) $repo->find('services', $s)['is_active'] === 0);
    });
    $child = $catalog->save('categories', array_replace($category, ['name' => $tag . ' Child', 'parent_id' => (string) $c]), null, $actor); $ids['categories'][] = $child;
    verifyDatabaseCatalog('Hierarchy cycle rollback preserves original parent', function () use ($catalog, $repo, $category, $c, $child, $actor): void {
        failure(fn () => $catalog->save('categories', array_replace($category, ['parent_id' => (string) $child, 'row_version' => '1']), $c, $actor), 422);
        must($repo->find('categories', $c)['parent_id'] === null);
    });
    verifyDatabaseCatalog('Optimistic version guards category edit', function () use ($catalog, $repo, $category, $child, $actor): void {
        $input = array_replace($category, ['name' => $category['name'] . ' Edited', 'row_version' => '1']);
        $catalog->save('categories', $input, $child, $actor);
        failure(fn () => $catalog->save('categories', $input, $child, $actor), 409);
        must((int) $repo->find('categories', $child)['row_version'] === 2);
    });
    verifyDatabaseCatalog('Unknown row version is rejected', fn () => failure(fn () => $catalog->delete('facilities', $empty, [], $actor), 409));
    verifyDatabaseCatalog('Missing edit target is 404 without insertion', fn () => failure(fn () => $catalog->save('facilities', $facility + ['row_version' => '1'], 9999999999, $actor), 404));
} finally {
    $pdo->beginTransaction();
    try {
        $pdo->prepare('DELETE FROM queues WHERE user_id=?')->execute([$actor]);
        foreach (['services', 'categories', 'facilities'] as $table) {
            foreach (array_reverse($ids[$table]) as $id) { $pdo->prepare("DELETE FROM $table WHERE id=?")->execute([$id]); }
        }
        $pdo->prepare('DELETE FROM activity_logs WHERE user_id=?')->execute([$actor]);
        $pdo->prepare('DELETE FROM users WHERE id=?')->execute([$actor]);
        $pdo->commit();
    } catch (Throwable $error) { $pdo->rollBack(); throw $error; }
}
echo "$passed passed, $failed failed. Test rows cleaned.\n";
exit($failed ? 1 : 0);
