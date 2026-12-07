<?php
declare(strict_types=1);
namespace App\DataStructures;

/** Internal singly-linked node. Containers never expose their nodes. */
final class Node
{
    public function __construct(public mixed $value, public ?self $next = null) {}
}
