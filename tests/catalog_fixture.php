<?php
declare(strict_types=1);
// CLI bridge: inspect/cleanup hanya fixture unik katalog; tidak terbuka lewat web.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$database = require dirname(__DIR__) . '/app/bootstrap.php';
if (config('app', 'environment') !== 'testing' || !str_ends_with((string) config('database', 'database'), '_auth_test')) {
    fwrite(STDERR, "DITOLAK: perlu APP_ENV=testing dan database khusus *_auth_test.\n"); exit(1);
}
$pdo = $database->connection();
$input = json_decode(stream_get_contents(STDIN), true, 512, JSON_THROW_ON_ERROR);
$tag = $input['tag'] ?? '';
if (!is_string($tag) || !preg_match('/^[a-f0-9]{12}$/D', $tag)) { throw new RuntimeException('Tag fixture invalid'); }
$output = [];
if ($input['action'] === 'find') {
    $table = App\Models\CatalogRepository::entity($input['entity']);
    $query = $pdo->prepare("SELECT * FROM $table WHERE name=?");
    $query->execute([$input['name']]);
    $row = $query->fetch() ?: null;
    if ($row && !str_contains($row['name'], 'CT-' . $tag)) { throw new RuntimeException('Not a catalog test row'); }
    $output = ['row' => $row];
} elseif ($input['action'] === 'logs') {
    $query = $pdo->prepare("SELECT * FROM activity_logs WHERE user_id=? AND activity LIKE 'catalog.%' ORDER BY id");
    $query->execute([(int) $input['actor']]);
    $output = ['logs' => $query->fetchAll()];
} elseif ($input['action'] === 'cleanup') {
    $needle = '%CT-' . $tag . '%';
    $pdo->beginTransaction();
    try {
        $q = $pdo->prepare('SELECT id FROM facilities WHERE name LIKE ?'); $q->execute([$needle]);
        $facilityIds = $q->fetchAll(PDO::FETCH_COLUMN);
        if ($facilityIds) {
            $placeholders = implode(',', array_fill(0, count($facilityIds), '?'));
            $pdo->prepare("DELETE FROM facility_connections WHERE source_id IN ($placeholders) OR destination_id IN ($placeholders)")->execute([...$facilityIds, ...$facilityIds]);
        }
        foreach (['services', 'facilities'] as $table) { $pdo->prepare("DELETE FROM $table WHERE name LIKE ?")->execute([$needle]); }
        $query = $pdo->prepare('SELECT id FROM categories WHERE name LIKE ?');
        $query->execute([$needle]);
        $ids = $query->fetchAll(PDO::FETCH_COLUMN);
        if ($ids) {
            $marks = implode(',', array_fill(0, count($ids), '?'));
            $pdo->prepare("UPDATE categories SET parent_id=NULL WHERE id IN ($marks)")->execute($ids);
            $pdo->prepare("DELETE FROM categories WHERE id IN ($marks)")->execute($ids);
        }
        $pdo->commit(); $output = ['cleaned' => true];
    } catch (Throwable $error) { $pdo->rollBack(); throw $error; }
} else { throw new RuntimeException('Unknown catalog fixture action'); }
echo json_encode($output, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
