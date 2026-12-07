<?php
declare(strict_types=1);
namespace App\DataStructures;

/** Singly-linked list; append/prepend O(1), search/delete/traverse O(n). */
final class LinkedList implements \Countable, \IteratorAggregate
{
    private ?Node $head = null;
    private ?Node $tail = null;
    private int $size = 0;

    public function append(mixed $value): void
    {
        $node = new Node($value);
        if ($this->tail === null) { $this->head = $node; }
        else { $this->tail->next = $node; }
        $this->tail = $node;
        $this->size++;
    }
    public function prepend(mixed $value): void
    {
        $this->head = new Node($value, $this->head);
        if ($this->tail === null) { $this->tail = $this->head; }
        $this->size++;
    }
    /** Returns first matching VALUE; null means absent (or a stored null). */
    public function search(callable $matches): mixed
    {
        foreach ($this as $value) { if ($matches($value)) { return $value; } }
        return null;
    }
    public function searchAll(callable $matches): array
    {
        $found = [];
        foreach ($this as $value) { if ($matches($value)) { $found[] = $value; } }
        return $found;
    }
    public function delete(callable $matches): bool
    {
        $previous = null;
        for ($node = $this->head; $node !== null; $node = $node->next) {
            if ($matches($node->value)) {
                if ($previous === null) { $this->head = $node->next; }
                else { $previous->next = $node->next; }
                if ($this->tail === $node) { $this->tail = $previous; }
                $this->size--;
                return true;
            }
            $previous = $node;
        }
        return false;
    }
    public function getIterator(): \Traversable
    {
        for ($node = $this->head; $node !== null; $node = $node->next) { yield $node->value; }
    }
    public function traverse(): array { return iterator_to_array($this, false); }
    public function isEmpty(): bool { return $this->head === null; }
    public function count(): int { return $this->size; }
}
