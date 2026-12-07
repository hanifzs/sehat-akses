<?php
declare(strict_types=1);
namespace App\DataStructures;

/** Node-based FIFO with head AND tail; no array_shift or built-in queue. */
final class Queue implements \Countable
{
    private ?Node $head = null;
    private ?Node $tail = null;
    private int $size = 0;

    public function enqueue(mixed $value): void
    {
        $node = new Node($value);
        if ($this->tail === null) { $this->head = $node; }
        else { $this->tail->next = $node; }
        $this->tail = $node;
        $this->size++;
    }
    public function front(): mixed
    {
        if ($this->head === null) { throw new \UnderflowException('Queue kosong.'); }
        return $this->head->value;
    }
    public function dequeue(): mixed
    {
        $value = $this->front();
        $this->head = $this->head->next;
        if ($this->head === null) { $this->tail = null; }
        $this->size--;
        return $value;
    }
    public function isEmpty(): bool { return $this->head === null; }
    public function count(): int { return $this->size; }
    public function getAll(): array
    {
        $values = [];
        for ($node = $this->head; $node !== null; $node = $node->next) { $values[] = $node->value; }
        return $values;
    }
}
