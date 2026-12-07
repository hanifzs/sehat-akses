<?php
declare(strict_types=1);

namespace App\Services;

use App\Models\Facility;
use App\DataStructures\LinkedList;

final class DirectoryService
{
    public function __construct(private readonly Facility $facilities)
    {
    }

    public function overview(?array $filters = null): array
    {
        try {
            $list = new LinkedList();
            foreach ($this->facilities->active() as $facility) { $list->append($facility); }
            if ($filters === null) { return ['facilities' => $list->traverse(), 'databaseReady' => true]; }
            $matched = $list->searchAll(static function (array $row) use ($filters): bool {
                return ($filters['q'] === '' || mb_stripos($row['name'], $filters['q'], 0, 'UTF-8') !== false)
                    && ($filters['type'] === '' || $row['type'] === $filters['type'])
                    && ($filters['district'] === '' || $row['district'] === $filters['district'])
                    && ($filters['facility_id'] === '' || (int) $row['id'] === (int) $filters['facility_id']);
            });
            $total = count($matched); $page = (int) $filters['page'];
            return ['facilities' => array_slice($matched, ($page - 1) * 12, 12), 'total' => $total, 'page' => $page,
                'pages' => max(1, (int) ceil($total / 12)), 'databaseReady' => true, 'directoryEngine' => 'LinkedList::searchAll'];
        } catch (\PDOException $error) {
            error_log('Directory database error: ' . $error->getMessage());
            // Tidak membuat data fallback yang menyamarkan kegagalan database.
            return ['facilities' => [], 'databaseReady' => false];
        }
    }
}
