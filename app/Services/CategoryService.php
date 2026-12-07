<?php
declare(strict_types=1);
namespace App\Services;

use App\Core\FormException;
use App\DataStructures\Recursion;
use App\DataStructures\Tree;

final class CategoryService
{
    public function tree(array $rows): Tree
    {
        usort($rows, static fn (array $a, array $b): int => strnatcasecmp($a['name'], $b['name']) ?: ((int) $a['id'] <=> (int) $b['id']));
        return Tree::fromRows($rows);
    }
    public function outline(array $rows): array
    {
        $tree = $this->tree($rows); $outline = []; $paths = [0 => '']; $depths = [0 => -1]; $names = [0 => null];
        foreach (Recursion::preorder($tree->root()) as $node) {
            if ($node->id === 0) { continue; }
            $row = $node->data; $parent = (int) ($row['parent_id'] ?? 0);
            $paths[$node->id] = ($parent ? $paths[$parent] . ' / ' : '') . $row['name'];
            $depths[$node->id] = $depths[$parent] + 1;
            $names[$node->id] = $row['name'];
            $outline[] = $row + ['depth' => $depths[$node->id], 'path' => $paths[$node->id], 'parent_name' => $names[$parent]];
        }
        return $outline;
    }
    public function assertParent(array $rows, ?int $parent, ?int $id): void
    {
        try {
            $tree = $this->tree($rows);
            if ($parent !== null && ($parent === $id || !$tree->find($parent) || ($id !== null && $tree->containsInSubtree($id, $parent)))) {
                throw new \DomainException('Parent tidak ditemukan atau membentuk siklus (diri sendiri/turunan).');
            }
            // Rebuild proposed topology to enforce the recursion depth bound too.
            $proposed = $rows;
            if ($id === null) {
                $newId = max([0, ...array_map(static fn (array $row): int => (int) $row['id'], $rows)]) + 1;
                $tree->insert(['id' => $newId, 'parent_id' => $parent, 'name' => 'Kategori baru']);
            } else {
                foreach ($proposed as &$row) { if ((int) $row['id'] === $id) { $row['parent_id'] = $parent; } }
                unset($row);
                $this->tree($proposed);
            }
        } catch (\DomainException $error) { throw new FormException(['parent_id' => $error->getMessage()]); }
    }
}
