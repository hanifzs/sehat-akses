<?php
declare(strict_types=1);

namespace App\Services;

use App\Models\Facility;

final class MapService
{
    public function __construct(private readonly Facility $facilities) {}

    public function markers(array $filters): array
    {
        $result = $this->facilities->search($filters, true);
        $markers = [];
        foreach ($result['facilities'] as $row) {
            if (!self::eligible($row)) { continue; }
            $markers[] = [
                'id' => (int) $row['id'], 'name' => $row['name'], 'type' => $row['type'],
                'district' => $row['district'], 'address' => $row['address'], 'is_demo' => (bool) $row['is_demo'],
                'latitude' => (float) $row['latitude'], 'longitude' => (float) $row['longitude'],
                'detail_url' => url('fasilitas/detail', ['id' => $row['id']]),
            ];
        }
        return ['markers' => $markers, 'total' => $result['total'], 'limit' => 200];
    }

    public static function eligible(array $row): bool
    {
        $lat = $row['latitude'] ?? null;
        $lng = $row['longitude'] ?? null;
        $source = $row['coordinate_source_url'] ?? null;
        $verified = $row['coordinates_verified_at'] ?? null;
        $date = is_string($verified) && preg_match('/^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$/D', $verified)
            ? \DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $verified) : false;
        return !empty($row['is_active']) && is_numeric($lat) && is_numeric($lng)
            && (float) $lat >= -90 && (float) $lat <= 90 && (float) $lng >= -180 && (float) $lng <= 180
            && safe_source_url($source) !== null && $date && $date->format('Y-m-d H:i:s') === $verified
            && $verified >= '2000-01-01 00:00:00' && $verified <= date('Y-m-d H:i:s');
    }
}
