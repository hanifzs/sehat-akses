<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Database;

final class HealthService
{
    public function __construct(private readonly Database $database) {}

    public function search(array $filters): array
    {
        $conditions = ['s.is_active=1', 'f.is_active=1', '(s.is_demo=1 OR (s.source_url IS NOT NULL AND s.verified_at IS NOT NULL))'];
        $params = [];
        if ($filters['q'] !== '') {
            $conditions[] = "s.name LIKE ? ESCAPE '!'";
            $params[] = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $filters['q']) . '%';
        }
        foreach (['facility_id', 'category_id'] as $key) {
            if ($filters[$key] !== '') { $conditions[] = "s.$key=?"; $params[] = (int) $filters[$key]; }
        }
        if ($filters['district'] !== '') { $conditions[] = 'f.district=?'; $params[] = $filters['district']; }
        if ($filters['type'] !== '') { $conditions[] = 'f.type=?'; $params[] = $filters['type']; }
        $from = ' FROM services s INNER JOIN facilities f ON f.id=s.facility_id INNER JOIN categories c ON c.id=s.category_id WHERE ' . implode(' AND ', $conditions);
        $query = $this->database->connection()->prepare('SELECT COUNT(*)' . $from);
        $query->execute($params);
        $total = (int) $query->fetchColumn();
        $page = (int) $filters['page'];
        $offset = ($page - 1) * 12;
        $query = $this->database->connection()->prepare('SELECT s.*,f.name AS facility_name,c.name AS category_name,(s.is_demo=1 OR f.is_demo=1 OR c.is_demo=1) AS effective_demo' . $from . " ORDER BY f.name,s.name,s.id LIMIT 12 OFFSET $offset");
        $query->execute($params);
        return ['services' => $query->fetchAll(), 'total' => $total, 'page' => $page, 'pages' => max(1, (int) ceil($total / 12))];
    }
}
