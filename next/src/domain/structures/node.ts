/** Internal pointer node. Lists/queues/stacks never use array shift/pop as storage. */
export class ListNode<T> {
  next: ListNode<T> | null = null;
  constructor(readonly value: T) {}
}
