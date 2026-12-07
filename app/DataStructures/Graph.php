<?php
declare(strict_types=1);
namespace App\DataStructures;

/** Directed adjacency list; unknown weights remain null, never silently zero. */
final class Graph
{
    private array $vertices = [];
    private array $adjacency = [];

    public function addVertex(int $id, array $data = []): void
    {
        if ($id <= 0 || isset($this->vertices[$id])) { throw new \DomainException('Vertex tidak valid atau duplikat.'); }
        $this->vertices[$id] = $data;
        $this->adjacency[$id] = [];
    }
    public function addEdge(int $from, int $to, ?float $weight = null, array $data = []): void
    {
        $this->assertVertex($from); $this->assertVertex($to);
        if ($from === $to || isset($this->adjacency[$from][$to])) { throw new \DomainException('Self-edge atau edge ganda.'); }
        if ($weight !== null && (!is_finite($weight) || $weight <= 0)) { throw new \DomainException('Bobot harus positif atau null.'); }
        $this->adjacency[$from][$to] = ['to' => $to, 'weight' => $weight, 'data' => $data];
    }
    public function vertices(): array { return $this->vertices; }
    public function adjacencyList(): array { return $this->adjacency; }
    public function neighbors(int $id): array { $this->assertVertex($id); return $this->adjacency[$id]; }
    public function bfs(int $start): array
    {
        $this->assertVertex($start);
        $queue = new Queue(); $queue->enqueue($start);
        $seen = [$start => true]; $order = [];
        while (!$queue->isEmpty()) {
            $vertex = $queue->dequeue(); $order[] = $vertex;
            foreach ($this->adjacency[$vertex] as $edge) {
                if (!isset($seen[$edge['to']])) { $seen[$edge['to']] = true; $queue->enqueue($edge['to']); }
            }
        }
        return $order;
    }
    public function dfs(int $start): array
    {
        $this->assertVertex($start);
        $stack = new Stack(); $stack->push($start);
        $seen = []; $order = [];
        while (!$stack->isEmpty()) {
            $vertex = $stack->pop();
            if (isset($seen[$vertex])) { continue; }
            $seen[$vertex] = true; $order[] = $vertex;
            foreach (array_reverse($this->adjacency[$vertex], true) as $edge) {
                if (!isset($seen[$edge['to']])) { $stack->push($edge['to']); }
            }
        }
        return $order;
    }
    private function assertVertex(int $id): void
    {
        if (!isset($this->vertices[$id])) { throw new \OutOfBoundsException('Vertex tidak ditemukan.'); }
    }
}
