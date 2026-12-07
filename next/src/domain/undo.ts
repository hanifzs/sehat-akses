import { DomainError } from "./errors";
import { Stack } from "./structures/stack";

export type UndoCandidate = {
  id: bigint; userId: bigint; activity: string; entityType: string | null;
  isUndoable: boolean; undoneAt: Date | null;
};

/** LIFO of only OWN pending reversible catalogue updates, never delete/auth/queue. */
export function pendingStack<T extends UndoCandidate>(newestRows: readonly T[], actorId: bigint): Stack<T> {
  const stack = new Stack<T>();
  const eligible = newestRows.filter(row => row.userId === actorId && row.isUndoable && !row.undoneAt &&
    row.activity === "catalog.update" && (row.entityType === "facilities" || row.entityType === "services"));
  // Explicit sort means caller ordering can never reverse the stack accidentally.
  eligible.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  for (const row of eligible) stack.push(row);
  return stack;
}
export function selectUndo<T extends UndoCandidate>(rows: readonly T[], actorId: bigint, expectedId: bigint): T {
  const stack = pendingStack(rows, actorId);
  if (stack.isEmpty || stack.peek().id !== expectedId) throw new DomainError("Puncak stack berubah. Muat ulang riwayat.", 409);
  return stack.pop();
}
