<?php
declare(strict_types=1);
namespace App\Services;

use App\Core\Database;
use App\Core\FormException;
use App\DataStructures\Graph;

final class FacilityGraphService
{
    public function __construct(private readonly Database $database) {}
    public function explore(?int $start, string $algorithm): array
    {
        if (!in_array($algorithm, ['bfs', 'dfs'], true)) { throw new FormException(['algorithm' => 'Pilih BFS atau DFS.']); }
        $pdo = $this->database->connection();
        $graph = new Graph();
        foreach ($pdo->query('SELECT id,name,type,district,is_demo FROM facilities WHERE is_active=1 ORDER BY id')->fetchAll() as $row) { $graph->addVertex((int) $row['id'], $row); }
        $edges = $pdo->query('SELECT fc.* FROM facility_connections fc INNER JOIN facilities a ON a.id=fc.source_id AND a.is_active=1 INNER JOIN facilities b ON b.id=fc.destination_id AND b.is_active=1 ORDER BY fc.source_id,fc.destination_id')->fetchAll();
        foreach ($edges as $edge) {
            // Facility might have changed between reads. Never manufacture a vertex.
            if (!isset($graph->vertices()[$edge['source_id']], $graph->vertices()[$edge['destination_id']])) { continue; }
            $weight = $edge['distance_km'] !== null && safe_source_url($edge['source_url']) !== null ? (float) $edge['distance_km'] : null;
            $graph->addEdge((int) $edge['source_id'], (int) $edge['destination_id'], $weight, $edge);
        }
        $vertices = $graph->vertices();
        $start ??= $vertices ? (int) array_key_first($vertices) : null;
        if ($start !== null && !isset($vertices[$start])) { throw new FormException(['facility_id' => 'Fasilitas awal tidak ditemukan atau tidak aktif.'], 404); }
        $order = $start === null ? [] : ($algorithm === 'bfs' ? $graph->bfs($start) : $graph->dfs($start));
        return ['vertices' => $vertices, 'adjacency' => $graph->adjacencyList(), 'visitOrder' => $order, 'startId' => $start,
            'algorithm' => $algorithm, 'edgeCount' => array_sum(array_map('count', $graph->adjacencyList()))];
    }
}
