import { ListNode } from "./node";

export class Queue<T> implements Iterable<T> {
  private head: ListNode<T> | null = null;
  private tail: ListNode<T> | null = null;
  private size = 0;
  get count(): number { return this.size; }
  get isEmpty(): boolean { return this.head === null; }
  enqueue(value: T): void {
    const node = new ListNode(value);
    if (this.tail) this.tail.next = node;
    else this.head = node;
    this.tail = node;
    this.size++;
  }
  front(): T {
    if (!this.head) throw new RangeError("Queue kosong.");
    return this.head.value;
  }
  dequeue(): T {
    const value = this.front();
    this.head = this.head!.next;
    if (!this.head) this.tail = null;
    this.size--;
    return value;
  }
  *[Symbol.iterator](): Iterator<T> {
    for (let node = this.head; node; node = node.next) yield node.value;
  }
  toArray(): T[] { return [...this]; }
}
