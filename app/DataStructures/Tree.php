<?php
declare(strict_types=1);
namespace App\DataStructures;

/** Rooted category forest beneath an internal sentinel id 0 (not a DB row). */
final class Tree implements \Countable
{
    private TreeNode $root;
    private int $size = 0;
    public function __construct() { $this->root = new TreeNode(0, ['name' => 'Semua kategori', 'parent_id' => null]); }
    public function root(): TreeNode { return $this->root; }
    public function count(): int { return $this->size; }
    public function find(int $id): ?TreeNode { return $id > 0 ? Recursion::search($this->root, $id) : null; }

    public static function fromRows(array $rows): self
    {
        $tree = new self(); $nodes = [];
        foreach ($rows as $row) {
            $id = (int) ($row['id'] ?? 0);
            if ($id <= 0 || isset($nodes[$id])) { throw new \DomainException('ID kategori tidak valid atau duplikat.'); }
            $nodes[$id] = new TreeNode($id, $row);
        }
        foreach ($nodes as $node) {
            $parent = $node->data['parent_id'] ?? null;
            if ($parent !== null && !isset($nodes[(int) $parent])) { throw new \DomainException('Parent kategori tidak ditemukan.'); }
            ($parent === null ? $tree->root : $nodes[(int) $parent])->attach($node);
        }
        if (count(Recursion::preorder($tree->root)) !== count($nodes) + 1) {
            throw new \DomainException('Siklus kategori terlepas dari root.');
        }
        $tree->size = count($nodes);
        return $tree;
    }
    public function insert(array $row): void
    {
        $id = (int) ($row['id'] ?? 0);
        if ($id <= 0 || $this->find($id)) { throw new \DomainException('ID kategori tidak valid atau duplikat.'); }
        $parentId = $row['parent_id'] ?? null;
        $parent = $parentId === null ? $this->root : $this->find((int) $parentId);
        if ($parent === null) { throw new \DomainException('Parent kategori tidak ditemukan.'); }
        // Validate proposed depth before changing this tree.
        $proposed = [];
        foreach (Recursion::preorder($this->root) as $node) { if ($node->id) { $proposed[] = $node->data; } }
        $proposed[] = $row;
        self::fromRows($proposed);
        $parent->attach(new TreeNode($id, $row));
        $this->size++;
    }
    public function containsInSubtree(int $ancestor, int $id): bool
    {
        $node = $this->find($ancestor);
        return $node !== null && Recursion::search($node, $id) !== null;
    }
}
