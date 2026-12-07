<?php
declare(strict_types=1);
namespace App\DataStructures;

final class TreeNode
{
    private array $children = [];
    public function __construct(public readonly int $id, public readonly array $data) {}
    public function children(): array { return $this->children; }
    /** Internal construction hook; traversal also guards malformed/cyclic nodes. */
    public function attach(self $child): void
    {
        if ($child === $this || isset($this->children[$child->id])) { throw new \DomainException('Child kategori ganda atau self-link.'); }
        $this->children[$child->id] = $child;
    }
}
