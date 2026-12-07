import { ListNode } from "./node";

export class Stack<T> implements Iterable<T> {
  private top: ListNode<T> | null = null;
  private size = 0;
  get count(): number { return this.size; }
  get isEmpty(): boolean { return this.top === null; }
  push(value: T): void {
    const node = new ListNode(value);
    node.next = this.top;
    this.top = node;
    this.size++;
  }
  peek(): T {
    if (!this.top) throw new RangeError("Stack kosong.");
    return this.top.value;
  }
  pop(): T {
    const value = this.peek();
    this.top = this.top!.next;
    this.size--;
    return value;
  }
  *[Symbol.iterator](): Iterator<T> {
    for (let node = this.top; node; node = node.next) yield node.value;
  }
  toArray(): T[] { return [...this]; }
}
