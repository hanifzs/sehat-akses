<?php
declare(strict_types=1);
namespace App\DataStructures;

/** Real recursive traversals. Limit includes depth from hidden root (depth 0). */
final class Recursion
{
    public const MAX_DEPTH = 64;

    public static function preorder(TreeNode $root): array
    {
        $result = []; $seen = [];
        self::walk($root, $result, $seen, 0, false);
        return $result;
    }
    public static function postorder(TreeNode $root): array
    {
        $result = []; $seen = [];
        self::walk($root, $result, $seen, 0, true);
        return $result;
    }
    private static function walk(TreeNode $node, array &$result, array &$seen, int $depth, bool $post): void
    {
        self::guard($node, $seen, $depth);
        if (!$post) { $result[] = $node; }
        foreach ($node->children() as $child) { self::walk($child, $result, $seen, $depth + 1, $post); }
        if ($post) { $result[] = $node; }
    }
    public static function search(TreeNode $root, int $id): ?TreeNode
    {
        $seen = [];
        return self::find($root, $id, $seen, 0);
    }
    private static function find(TreeNode $node, int $id, array &$seen, int $depth): ?TreeNode
    {
        self::guard($node, $seen, $depth);
        if ($node->id === $id) { return $node; }
        foreach ($node->children() as $child) {
            $found = self::find($child, $id, $seen, $depth + 1);
            if ($found !== null) { return $found; }
        }
        return null;
    }
    private static function guard(TreeNode $node, array &$seen, int $depth): void
    {
        if ($depth > self::MAX_DEPTH) { throw new \DomainException('Kedalaman kategori melebihi batas 64 tingkat.'); }
        if (isset($seen[$node->id])) { throw new \DomainException('Siklus atau node kategori ganda terdeteksi.'); }
        $seen[$node->id] = true;
    }
}
