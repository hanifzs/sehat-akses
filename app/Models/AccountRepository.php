<?php
declare(strict_types=1);
namespace App\Models;

use App\Core\Database;

final class AccountRepository
{
    public function __construct(private readonly Database $database) {}
    public function find(int $id): ?array
    {
        $query = $this->database->connection()->prepare('SELECT id,name,email,role,is_active,row_version,created_at FROM users WHERE id=?');
        $query->execute([$id]); return $query->fetch() ?: null;
    }
    public function listing(string $search, int $page): array
    {
        $pdo = $this->database->connection();
        $term = '%' . str_replace(['!','%','_'], ['!!','!%','!_'], $search) . '%';
        $where = " WHERE name LIKE ? ESCAPE '!' OR email LIKE ? ESCAPE '!'";
        $query = $pdo->prepare('SELECT COUNT(*) FROM users' . $where); $query->execute([$term,$term]);
        $total = (int) $query->fetchColumn();
        $query = $pdo->prepare('SELECT id,name,email,role,is_active,row_version FROM users' . $where . ' ORDER BY id DESC LIMIT 20 OFFSET ' . (($page - 1) * 20));
        $query->execute([$term,$term]); return ['rows' => $query->fetchAll(), 'total' => $total];
    }
    public function assignments(int $id): array
    {
        $query = $this->database->connection()->prepare('SELECT f.id,f.name,f.is_active FROM facility_staff fs JOIN facilities f ON f.id=fs.facility_id WHERE fs.user_id=? ORDER BY f.id');
        $query->execute([$id]); return $query->fetchAll();
    }
    public function facilities(): array
    {
        return $this->database->connection()->query('SELECT id,name,is_active FROM facilities ORDER BY name,id')->fetchAll();
    }
}
