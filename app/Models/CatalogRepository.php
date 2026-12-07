<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Database;

final class CatalogRepository
{
    public const ENTITIES = ['facilities' => 'Fasilitas', 'categories' => 'Kategori', 'services' => 'Layanan'];
    private const FIELDS = [
        'facilities' => ['name','type','address','district','phone','operating_hours','latitude','longitude','description','is_active','is_demo','source_url','verified_at','coordinate_source_url','coordinates_verified_at'],
        'categories' => ['parent_id','name','description','is_demo'],
        'services' => ['facility_id','category_id','name','description','daily_capacity','is_active','is_demo','source_url','verified_at'],
    ];

    public function __construct(private readonly Database $database) {}

    public static function entity(string $entity): string
    {
        if (!isset(self::ENTITIES[$entity])) { throw new \InvalidArgumentException('Jenis katalog tidak dikenal.'); }
        return $entity;
    }

    public static function editableFields(string $entity): array
    {
        return self::FIELDS[self::entity($entity)];
    }

    public function find(string $entity, int $id, bool $lock = false): ?array
    {
        $entity = self::entity($entity);
        $query = $this->database->connection()->prepare("SELECT * FROM $entity WHERE id=?" . ($lock ? ' FOR UPDATE' : ''));
        $query->execute([$id]);
        return $query->fetch() ?: null;
    }

    public function all(string $entity, bool $lock = false): array
    {
        $entity = self::entity($entity);
        return $this->database->connection()->query("SELECT * FROM $entity ORDER BY id" . ($lock ? ' FOR UPDATE' : ''))->fetchAll();
    }

    public function page(string $entity, int $page): array
    {
        $entity = self::entity($entity);
        $pdo = $this->database->connection();
        $total = (int) $pdo->query("SELECT COUNT(*) FROM $entity")->fetchColumn();
        $offset = ($page - 1) * 20;
        $rows = $pdo->query("SELECT * FROM $entity ORDER BY id DESC LIMIT 20 OFFSET $offset")->fetchAll();
        return ['rows' => $rows, 'total' => $total, 'page' => $page, 'pages' => max(1, (int) ceil($total / 20))];
    }

    public function save(string $entity, array $data, ?int $id): int
    {
        $entity = self::entity($entity);
        // Nama tabel/kolom hanya dari allowlist ini, tidak pernah diinterpolasi dari POST.
        $data = array_intersect_key($data, array_flip(self::FIELDS[$entity]));
        $columns = array_keys($data);
        if ($id === null) {
            $sql = "INSERT INTO $entity (" . implode(',', $columns) . ') VALUES (' . implode(',', array_fill(0, count($columns), '?')) . ')';
            $this->database->connection()->prepare($sql)->execute(array_values($data));
            return (int) $this->database->connection()->lastInsertId();
        }
        $assignments = implode(',', array_map(static fn (string $column): string => "$column=?", $columns));
        $this->database->connection()->prepare("UPDATE $entity SET $assignments,row_version=row_version+1 WHERE id=?")->execute([...array_values($data), $id]);
        return $id;
    }

    public function delete(string $entity, int $id): void
    {
        $entity = self::entity($entity);
        $this->database->connection()->prepare("DELETE FROM $entity WHERE id=?")->execute([$id]);
    }
}
