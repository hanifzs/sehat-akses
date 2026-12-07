<?php
declare(strict_types=1);
namespace App\Services;

use App\Core\Database;
use App\Core\FormException;
use App\Helpers\CatalogValidator;
use App\Models\CatalogRepository;

/** Undo OWN latest reversible catalogue UPDATE, never authentication/queue/delete. */
final class UndoService
{
    public function __construct(private readonly Database $database, private readonly CatalogRepository $catalog,
        private readonly AdminActivityService $activities) {}

    public function undo(int $actorId, int $expectedLogId): void
    {
        $pdo = $this->database->connection();
        $pdo->beginTransaction();
        try {
            $actor = $pdo->prepare('SELECT role,is_active FROM users WHERE id=? FOR UPDATE');
            $actor->execute([$actorId]); $user = $actor->fetch();
            if (!$user || $user['role'] !== 'admin' || !$user['is_active']) { throw new FormException(['_form' => 'Akses undo hanya untuk admin aktif.'], 403); }
            $stack = $this->activities->pending($actorId, true);
            if ($stack->isEmpty() || (int) $stack->peek()['id'] !== $expectedLogId) { $this->conflict('Puncak stack berubah atau tidak ada aksi yang dapat dibatalkan. Muat ulang riwayat.'); }
            $entry = $stack->pop();
            $entity = $entry['entity_type'];
            if ($entry['activity'] !== 'catalog.update' || !in_array($entity, ['facilities', 'services'], true)) { $this->conflict('Jenis aksi ini tidak mendukung undo.'); }
            $before = json_decode((string) $entry['before_data'], true, 512, JSON_THROW_ON_ERROR);
            $after = json_decode((string) $entry['after_data'], true, 512, JSON_THROW_ON_ERROR);
            if (!is_array($before) || !is_array($after)) { $this->conflict('Snapshot aksi tidak lengkap.'); }
            $id = (int) $entry['entity_id'];
            $current = $this->catalog->find($entity, $id, true);
            if (!$current || !$entry['undo_expected_version'] || (int) $current['row_version'] !== (int) $entry['undo_expected_version']
                || !$this->sameState($entity, $current, $after) || (int) ($before['id'] ?? 0) !== $id || (int) ($after['id'] ?? 0) !== $id) {
                $this->conflict('Data sudah berubah, dihapus, atau tidak cocok dengan snapshot. Undo ditolak agar tidak menimpa pekerjaan lain.');
            }
            $restore = [];
            foreach (CatalogRepository::editableFields($entity) as $field) {
                if (!array_key_exists($field, $before) || (!is_scalar($before[$field]) && $before[$field] !== null)) { $this->conflict('Kolom snapshot tidak lengkap.'); }
                $restore[$field] = $before[$field];
            }
            $input = array_map(static fn (mixed $value): string => (string) ($value ?? ''), $restore);
            foreach (['verified_at', 'coordinates_verified_at'] as $date) { if (isset($input[$date])) { $input[$date] = substr($input[$date], 0, 10); } }
            $input['coordinate_confirmed'] = '1';
            // Revalidate old state against current rules, without inventing missing evidence.
            $validated = CatalogValidator::data($entity, $input);
            foreach ($restore as $field => $value) {
                if (in_array($field, ['verified_at', 'coordinates_verified_at'], true) && $value !== null) {
                    $date = is_string($value) && preg_match('/^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$/D', $value)
                        ? \DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $value) : false;
                    if ($validated[$field] === null || !$date || $date->format('Y-m-d H:i:s') !== $value || $value > date('Y-m-d H:i:s')) { $this->conflict('Tanggal snapshot tidak valid.'); }
                } elseif (($validated[$field] === null) !== ($value === null) || (string) $validated[$field] !== (string) $value) {
                    $this->conflict('Snapshot lama memerlukan normalisasi baru; periksa data secara manual, bukan memulihkannya diam-diam.');
                }
            }
            if ($entity === 'services') {
                $facility = $this->catalog->find('facilities', (int) $restore['facility_id'], true);
                $category = $this->catalog->find('categories', (int) $restore['category_id'], true);
                if (!$facility || !$category || (!$restore['is_demo'] && ($facility['is_demo'] || $category['is_demo']))) {
                    $this->conflict('Referensi atau status DEMO layanan sudah berubah; keadaan lama tidak dapat dipulihkan dengan aman.');
                }
            }
            $this->catalog->save($entity, $restore, $id); // version increases, never rewinds
            $restored = $this->catalog->find($entity, $id);
            $mark = $pdo->prepare('UPDATE activity_logs SET undone_at=NOW() WHERE id=? AND user_id=? AND undone_at IS NULL');
            $mark->execute([(int) $entry['id'], $actorId]);
            $log = $pdo->prepare("INSERT INTO activity_logs(user_id,activity,description,entity_type,entity_id,before_data,after_data,is_undoable) VALUES(?,'catalog.undo',?,?,?,?,?,0)");
            $log->execute([$actorId, 'Undo update katalog dari log #' . $entry['id'], $entity, $id,
                json_encode($current, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE), json_encode($restored, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE)]);
            // Advance only our intact predecessor chain. Original before/after snapshots stay immutable.
            $previous = $pdo->prepare('SELECT * FROM activity_logs WHERE user_id=? AND is_undoable=1 AND undone_at IS NULL AND entity_type=? AND entity_id=? AND id<? ORDER BY id DESC LIMIT 1 FOR UPDATE');
            $previous->execute([$actorId, $entity, $id, (int) $entry['id']]);
            $predecessor = $previous->fetch();
            if ($predecessor && (int) $predecessor['undo_expected_version'] === (int) ($before['row_version'] ?? 0)) {
                $previousAfter = json_decode((string) $predecessor['after_data'], true, 512, JSON_THROW_ON_ERROR);
                if (is_array($previousAfter) && $this->sameState($entity, $restored, $previousAfter)) {
                    $pdo->prepare('UPDATE activity_logs SET undo_expected_version=? WHERE id=?')->execute([(int) $restored['row_version'], (int) $predecessor['id']]);
                }
            }
            $pdo->commit();
        } catch (\Throwable $error) {
            if ($pdo->inTransaction()) { $pdo->rollBack(); }
            if ($error instanceof \PDOException && in_array((int) ($error->errorInfo[1] ?? 0), [1062,1451,1452,1205,1213], true)) {
                throw new FormException(['_form' => 'Undo berbenturan dengan relasi, nama, atau perubahan bersamaan. Tidak ada data yang dibatalkan. Muat ulang riwayat.'], 409);
            }
            if ($error instanceof \JsonException || ($error instanceof FormException && $error->status === 422)) {
                throw new FormException(['_form' => 'Snapshot lama tidak memenuhi validasi saat ini; undo dibatalkan tanpa perubahan.'], 409);
            }
            throw $error;
        }
    }
    private function sameState(string $entity, array $a, array $b): bool
    {
        foreach ([...CatalogRepository::editableFields($entity), 'created_at'] as $field) {
            if (!array_key_exists($field, $a) || !array_key_exists($field, $b) || $a[$field] !== $b[$field]) { return false; }
        }
        return true;
    }
    private function conflict(string $message): never { throw new FormException(['_form' => $message], 409); }
}
