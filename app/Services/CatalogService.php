<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use App\Core\FormException;
use App\Helpers\CatalogValidator;
use App\Models\CatalogRepository;

final class CatalogService
{
    public function __construct(private readonly Database $database, private readonly CatalogRepository $catalog) {}

    public function save(string $entity, array $input, ?int $id, int $actorId): int
    {
        CatalogRepository::entity($entity);
        $data = CatalogValidator::data($entity, $input);
        return $this->transaction($actorId, function () use ($entity, $data, $input, $id, $actorId): int {
            $categories = $entity === 'categories' ? $this->catalog->all('categories', true) : [];
            $before = $id === null ? null : $this->catalog->find($entity, $id, true);
            $this->checkVersion($before, $id, $input['row_version'] ?? null);
            if ($entity === 'categories') { $this->checkParent($categories, $data['parent_id'], $id); }
            if ($entity === 'services') {
                $facility = $this->catalog->find('facilities', $data['facility_id'], true);
                $category = $this->catalog->find('categories', $data['category_id'], true);
                if (!$facility) { throw new FormException(['facility_id' => 'Fasilitas tidak ditemukan.']); }
                if (!$category) { throw new FormException(['category_id' => 'Kategori tidak ditemukan.']); }
                if (!$data['is_demo'] && ($facility['is_demo'] || $category['is_demo'])) {
                    throw new FormException(['is_demo' => 'Layanan pada fasilitas/kategori DEMO harus tetap ditandai DEMO.']);
                }
            }
            $saved = $this->catalog->save($entity, $data, $id);
            $after = $this->catalog->find($entity, $saved);
            $this->audit($actorId, $entity, $saved, $id === null ? 'create' : 'update', $before, $after);
            return $saved;
        });
    }

    public function delete(string $entity, int $id, mixed $version, int $actorId): void
    {
        CatalogRepository::entity($entity);
        $this->transaction($actorId, function () use ($entity, $id, $version, $actorId): int {
            if ($entity === 'categories') { $this->catalog->all('categories', true); }
            $before = $this->catalog->find($entity, $id, true);
            $this->checkVersion($before, $id, $version);
            $this->catalog->delete($entity, $id);
            $this->audit($actorId, $entity, $id, 'delete', $before, null);
            return $id;
        });
    }

    public function categoryOutline(): array
    {
        return (new CategoryService())->outline($this->catalog->all('categories'));
    }

    private function checkParent(array $rows, ?int $parentId, ?int $id): void
    {
        (new CategoryService())->assertParent($rows, $parentId, $id);
    }

    private function checkVersion(?array $row, ?int $id, mixed $version): void
    {
        if ($id === null) { return; }
        if (!$row) { throw new FormException(['_form' => 'Data tidak ditemukan atau sudah dihapus.'], 404); }
        if (!is_string($version) || !ctype_digit($version) || (int) $version !== (int) $row['row_version']) {
            throw new FormException(['_form' => 'Data berubah sejak formulir dibuka. Muat ulang daftar, lalu periksa perubahan terbaru.'], 409);
        }
    }

    private function transaction(int $actorId, callable $action): int
    {
        $pdo = $this->database->connection();
        $pdo->beginTransaction();
        try {
            // Same actor serializes catalogue write vs undo across separate sessions.
            $actorLock = $pdo->prepare('SELECT id,role,is_active FROM users WHERE id=? FOR UPDATE');
            $actorLock->execute([$actorId]);
            $actor = $actorLock->fetch();
            if ($actor && ($actor['role'] !== 'admin' || !$actor['is_active'])) { throw new FormException(['_form' => 'Perubahan katalog hanya untuk admin aktif.'], 403); }
            $result = $action();
            $pdo->commit();
            return $result;
        } catch (\Throwable $error) {
            if ($pdo->inTransaction()) { $pdo->rollBack(); }
            if ($error instanceof \PDOException) {
                $code = (int) ($error->errorInfo[1] ?? 0);
                if ($code === 1062) { throw new FormException(['name' => 'Nama sudah digunakan pada lingkup yang sama. Gunakan nama lain.']); }
                if (in_array($code, [1451, 1452], true)) { throw new FormException(['_form' => 'Data masih digunakan riwayat, layanan, kategori, penugasan, atau hubungan lain, atau referensinya tidak tersedia. Untuk fasilitas/layanan pilih nonaktif melalui Ubah; pertahankan kategori berelasi. Jangan hapus relasi sembarangan.'], 409); }
                if (in_array($code, [1205, 1213], true)) { throw new FormException(['_form' => 'Ada perubahan bersamaan. Muat ulang data dan coba lagi.'], 409); }
            }
            throw $error;
        }
    }

    private function audit(int $user, string $entity, int $id, string $action, ?array $before, ?array $after): void
    {
        $undoable = $action === 'update' && in_array($entity, ['facilities', 'services'], true);
        $query = $this->database->connection()->prepare('INSERT INTO activity_logs(user_id,activity,description,entity_type,entity_id,before_data,after_data,is_undoable,undo_expected_version) VALUES(?,?,?,?,?,?,?,?,?)');
        $query->execute([$user, 'catalog.' . $action, CatalogRepository::ENTITIES[$entity] . ': ' . $action, $entity, $id,
            $before === null ? null : json_encode($before, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE),
            $after === null ? null : json_encode($after, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE),
            $undoable ? 1 : 0, $undoable ? (int) $after['row_version'] : null]);
    }
}
