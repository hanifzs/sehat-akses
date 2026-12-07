<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Database;

final class Facility
{
    public function __construct(private readonly Database $database)
    {
    }

    public function active(): array
    {
        $query = $this->database->connection()->prepare(
            'SELECT * FROM facilities WHERE is_active = :active ORDER BY name,id'
        );
        $query->execute(['active' => 1]);
        return $query->fetchAll();
    }

    public function detail(int $id): ?array
    {
        $query = $this->database->connection()->prepare('SELECT * FROM facilities WHERE id=? AND is_active=1');
        $query->execute([$id]);
        return $query->fetch() ?: null;
    }

    public function search(array $filters, bool $forMap = false): array
    {
        $conditions = ['is_active=1'];
        $params = [];
        if ($filters['q'] !== '') {
            $conditions[] = "name LIKE ? ESCAPE '!'";
            $params[] = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $filters['q']) . '%';
        }
        foreach (['type', 'district'] as $key) {
            if ($filters[$key] !== '') { $conditions[] = "$key=?"; $params[] = $filters[$key]; }
        }
        if ($filters['facility_id'] !== '') { $conditions[] = 'id=?'; $params[] = (int) $filters['facility_id']; }
        if ($forMap) { $conditions[] = 'latitude IS NOT NULL AND longitude IS NOT NULL AND coordinate_source_url IS NOT NULL AND coordinates_verified_at IS NOT NULL'; }
        $where = implode(' AND ', $conditions);
        $count = $this->database->connection()->prepare("SELECT COUNT(*) FROM facilities WHERE $where");
        $count->execute($params);
        $total = (int) $count->fetchColumn();
        $page = (int) $filters['page'];
        $limit = $forMap ? 200 : 12;
        $offset = $forMap ? 0 : ($page - 1) * $limit;
        $query = $this->database->connection()->prepare("SELECT * FROM facilities WHERE $where ORDER BY name,id LIMIT $limit OFFSET $offset");
        $query->execute($params);
        return ['facilities' => $query->fetchAll(), 'total' => $total, 'page' => $page, 'pages' => max(1, (int) ceil($total / $limit))];
    }
}
