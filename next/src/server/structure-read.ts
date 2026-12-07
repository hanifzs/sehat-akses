import "server-only";
import { database } from "./db";
import { requireUser } from "./session-read";
import { exploreRelationships } from "@/domain/relationships";
import { categoryOutline, categoryTree } from "@/domain/catalog";
import { Recursion } from "@/domain/structures/recursion";
import { pendingStack } from "@/domain/undo";

/** Guard lives inside read service, not just menu or page component. */
export async function readAdminGraph(start: bigint | null, algorithm: string) {
  await requireUser("admin");
  const [vertices, edges] = await database().$transaction([
    database().facility.findMany({ where: { isActive: true }, orderBy: { id: "asc" }, select: { id: true, name: true } }),
    database().facilityConnection.findMany({ where: { source: { isActive: true }, destination: { isActive: true } },
      orderBy: [{ sourceId: "asc" }, { destinationId: "asc" }] }),
  ]);
  return { ...exploreRelationships(vertices, edges.map(edge => ({ ...edge, distanceKm: edge.distanceKm === null ? null : Number(edge.distanceKm) })), start, algorithm), vertices };
}

export async function readAdminStructures() {
  const user = await requireUser("admin");
  const [categories, actions] = await Promise.all([
    database().category.findMany({ orderBy: { id: "asc" } }),
    database().activityLog.findMany({ where: { userId: user.id, isUndoable: true, undoneAt: null }, orderBy: { id: "desc" } }),
  ]);
  const tree = categoryTree(categories);
  const stack = pendingStack(actions, user.id);
  return { categoryCount: tree.count, outline: categoryOutline(categories),
    preorder: Recursion.preorder(tree.root).filter(n => n.data !== null).map(n => n.id.toString()),
    postorder: Recursion.postorder(tree.root).filter(n => n.data !== null).map(n => n.id.toString()),
    pendingUndo: stack.count, undoTop: stack.isEmpty ? null : stack.peek().id.toString() };
}
