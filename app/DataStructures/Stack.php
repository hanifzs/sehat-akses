<?php
declare(strict_types=1);
namespace App\DataStructures;

/** Node-based LIFO; push/pop/peek/count O(1), getAll O(n). */
final class Stack implements \Countable
{
    private ?Node $top = null;
    private int $size = 0;

    public function push(mixed $value): void { $this->top = new Node($value, $this->top); $this->size++; }
    public function isEmpty(): bool { return $this->top === null; }
    public function count(): int { return $this->size; }
    public function peek(): mixed
    {
        if ($this->top === null) { throw new \UnderflowException('Stack kosong.'); }
        return $this->top->value;
    }
    public function pop(): mixed
    {
        $value = $this->peek();
        $this->top = $this->top->next;
        $this->size--;
        return $value;
    }
    public function getAll(): array
    {
        $values = [];
        for ($node = $this->top; $node !== null; $node = $node->next) { $values[] = $node->value; }
        return $values;
    }
}
