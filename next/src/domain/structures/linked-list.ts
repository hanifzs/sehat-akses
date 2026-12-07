import { ListNode } from "./node";

export class LinkedList<T> implements Iterable<T> {
  private head: ListNode<T> | null = null;
  private tail: ListNode<T> | null = null;
  private size = 0;
  get count(): number { return this.size; }
  get isEmpty(): boolean { return this.head === null; }
  append(value: T): void {
    const node = new ListNode(value);
    if (this.tail) this.tail.next = node;
    else this.head = node;
    this.tail = node;
    this.size++;
  }
  prepend(value: T): void {
    const node = new ListNode(value);
    node.next = this.head;
    this.head = node;
    this.tail ??= node;
    this.size++;
  }
  search(predicate: (value: T) => boolean): T | undefined {
    for (const value of this) if (predicate(value)) return value;
    return undefined;
  }
  searchAll(predicate: (value: T) => boolean): T[] {
    const result: T[] = [];
    for (const value of this) if (predicate(value)) result.push(value);
    return result;
  }
  delete(predicate: (value: T) => boolean): boolean {
    let previous: ListNode<T> | null = null;
    for (let current = this.head; current; current = current.next) {
      if (predicate(current.value)) {
        if (previous) previous.next = current.next;
        else this.head = current.next;
        if (current === this.tail) this.tail = previous;
        this.size--;
        return true;
      }
      previous = current;
    }
    return false;
  }
  *[Symbol.iterator](): Iterator<T> {
    for (let node = this.head; node; node = node.next) yield node.value;
  }
  toArray(): T[] { return [...this]; }
}
