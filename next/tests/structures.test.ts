import { test } from "node:test";
import assert from "node:assert/strict";
import { Stack } from "../src/domain/structures/stack";
import { Queue } from "../src/domain/structures/queue";
import { LinkedList } from "../src/domain/structures/linked-list";
import { Tree } from "../src/domain/structures/tree";
import { TreeNode, Recursion } from "../src/domain/structures/recursion";
import { Graph } from "../src/domain/structures/graph";
import { categoryOutline, assertCategoryParent } from "../src/domain/catalog";

test("Stack empty and underflow", () => {
  const s = new Stack(); assert.equal(s.count, 0); assert.ok(s.isEmpty); assert.deepEqual(s.toArray(), []);
  assert.throws(() => s.peek(), RangeError); assert.throws(() => s.pop(), RangeError);
});
test("Stack LIFO, nonmutating peek, iteration", () => {
  const s = new Stack<number>(); [1, 2, 3].forEach(v => s.push(v));
  assert.equal(s.peek(), 3); assert.equal(s.count, 3); assert.deepEqual(s.toArray(), [3, 2, 1]);
  assert.deepEqual([s.pop(), s.pop(), s.pop()], [3, 2, 1]); assert.ok(s.isEmpty);
});
test("Stack null/undefined values and reuse", () => {
  const s = new Stack<null | undefined | string>(); s.push(null); assert.equal(s.pop(), null);
  s.push(undefined); assert.equal(s.peek(), undefined); assert.equal(s.pop(), undefined);
  s.push("new"); assert.equal(s.pop(), "new");
});
test("Stack 1000 operations vs independent array oracle", () => {
  const s = new Stack<number>(), oracle: number[] = [];
  for (let i = 0; i < 1000; i++) {
    if (i % 3 || !oracle.length) { s.push(i); oracle.push(i); }
    else assert.equal(s.pop(), oracle.pop());
    assert.equal(s.count, oracle.length);
  }
  assert.deepEqual(s.toArray(), oracle.reverse());
});
test("Queue empty and underflow", () => {
  const q = new Queue(); assert.ok(q.isEmpty); assert.equal(q.count, 0);
  assert.throws(() => q.front(), RangeError); assert.throws(() => q.dequeue(), RangeError);
});
test("Queue FIFO and independent head/tail", () => {
  const q = new Queue<number>(); [1, 2, 3].forEach(v => q.enqueue(v));
  assert.equal(q.front(), 1); assert.equal(q.dequeue(), 1); q.enqueue(4);
  assert.deepEqual(q.toArray(), [2, 3, 4]); assert.equal(q.count, 3);
});
test("Queue drain resets tail, null remains a value", () => {
  const q = new Queue<null | number>(); q.enqueue(null); assert.equal(q.dequeue(), null);
  q.enqueue(8); assert.equal(q.front(), 8); assert.equal(q.dequeue(), 8); assert.ok(q.isEmpty);
});
test("Queue 1000 operations vs independent array oracle", () => {
  const q = new Queue<number>(), oracle: number[] = [];
  for (let i = 0; i < 1000; i++) {
    if (i % 3 || !oracle.length) { q.enqueue(i); oracle.push(i); }
    else assert.equal(q.dequeue(), oracle.shift());
    assert.equal(q.count, oracle.length);
  }
  assert.deepEqual(q.toArray(), oracle);
});
test("LinkedList empty read/delete", () => {
  const l = new LinkedList(); assert.ok(l.isEmpty); assert.equal(l.search(() => true), undefined);
  assert.equal(l.delete(() => true), false); assert.deepEqual(l.toArray(), []);
});
test("LinkedList prepend/append, search and searchAll", () => {
  const l = new LinkedList<number>(); l.append(2); l.prepend(1); l.append(2); l.append(3);
  assert.deepEqual([...l], [1, 2, 2, 3]); assert.equal(l.search(v => v === 2), 2);
  assert.deepEqual(l.searchAll(v => v === 2), [2, 2]); assert.equal(l.count, 4);
});
test("LinkedList deletes head/middle/tail and maintains pointers", () => {
  const l = new LinkedList<number>(); [1, 2, 2, 3].forEach(v => l.append(v));
  assert.ok(l.delete(v => v === 1)); assert.ok(l.delete(v => v === 2)); assert.ok(l.delete(v => v === 3));
  l.append(4); assert.deepEqual(l.toArray(), [2, 4]); assert.equal(l.count, 2);
});
test("LinkedList drain and reuse", () => {
  const l = new LinkedList<null | string>(); l.append(null); assert.ok(l.delete(v => v === null));
  l.append("a"); l.prepend("b"); assert.deepEqual([...l], ["b", "a"]);
});
const rows = [
  { id: 3n, parentId: 1n, name: "Child B" }, { id: 1n, parentId: null, name: "Root A" },
  { id: 2n, parentId: 1n, name: "Child A" }, { id: 4n, parentId: 2n, name: "Grandchild" },
  { id: 5n, parentId: null, name: "Root B" },
];
test("Tree builds child-before-parent forest", () => {
  const tree = Tree.fromRows(rows); assert.equal(tree.count, 5); assert.equal(tree.root.children.length, 2);
  assert.equal(tree.find(4n)?.data?.name, "Grandchild");
});
test("Recursion actual preorder/postorder", () => {
  const sorted = [...rows].sort((a, b) => a.name.localeCompare(b.name)); const tree = Tree.fromRows(sorted);
  assert.deepEqual(Recursion.preorder(tree.root).map(n => n.id), [0n, 1n, 2n, 4n, 3n, 5n]);
  assert.deepEqual(Recursion.postorder(tree.root).map(n => n.id), [4n, 2n, 3n, 1n, 5n, 0n]);
});
test("Recursion deep search and absent node", () => {
  const tree = Tree.fromRows(rows); assert.equal(Recursion.search(tree.root, 4n)?.id, 4n); assert.equal(tree.find(99n), null);
});
test("Tree empty sentinel excluded", () => {
  const tree = Tree.fromRows([]); assert.equal(tree.count, 0); assert.equal(tree.find(0n), null); assert.equal(Recursion.preorder(tree.root).length, 1);
});
test("Tree insert and descendant lookup", () => {
  const tree = Tree.fromRows(rows); tree.insert({ id: 6n, parentId: 4n, name: "Deep" });
  assert.equal(tree.count, 6); assert.ok(tree.containsInSubtree(1n, 6n)); assert.equal(tree.containsInSubtree(5n, 6n), false);
});
test("Tree rejects duplicate and zero IDs", () => {
  assert.throws(() => Tree.fromRows([rows[0], rows[0]])); assert.throws(() => Tree.fromRows([{ id: 0n, parentId: null, name: "Bad" }]));
});
test("Tree rejects orphan and self/disconnected cycles", () => {
  assert.throws(() => Tree.fromRows([{ id: 1n, parentId: 99n, name: "Bad" }]));
  assert.throws(() => Tree.fromRows([{ id: 1n, parentId: 1n, name: "Bad" }]));
  assert.throws(() => Tree.fromRows([{ id: 1n, parentId: 2n, name: "A" }, { id: 2n, parentId: 1n, name: "B" }]));
});
test("Tree failed insert leaves state intact", () => {
  const tree = Tree.fromRows(rows); assert.throws(() => tree.insert({ id: 8n, parentId: 99n, name: "Bad" })); assert.equal(tree.count, 5);
});
test("Recursion guards malformed cyclic node graph", () => {
  const a = new TreeNode(1n, null), b = new TreeNode(2n, null); a.attach(b); b.attach(a);
  assert.throws(() => Recursion.preorder(a)); assert.throws(() => Recursion.postorder(a)); assert.throws(() => Recursion.search(a, 99n));
});
test("Tree depth 64 accepted, 65 fails before mutation", () => {
  const chain = Array.from({ length: 64 }, (_, i) => ({ id: BigInt(i + 1), parentId: i ? BigInt(i) : null, name: String(i) }));
  const tree = Tree.fromRows(chain); assert.equal(tree.count, 64);
  assert.throws(() => tree.insert({ id: 65n, parentId: 64n, name: "Too deep" })); assert.equal(tree.count, 64);
});
test("Category outline recursively builds paths/depth", () => {
  const out = categoryOutline(rows); assert.deepEqual(out.map(r => r.id), [1n, 2n, 4n, 3n, 5n]);
  assert.equal(out[2].path, "Root A / Child A / Grandchild"); assert.equal(out[2].depth, 2);
});
test("Category write policy rejects self/descendant/missing parent", () => {
  for (const parent of [1n, 4n, 99n]) assert.throws(() => assertCategoryParent(rows, parent, 1n));
  assert.doesNotThrow(() => assertCategoryParent(rows, 5n, 1n)); assert.throws(() => assertCategoryParent(rows, null, 99n));
});
test("Category write policy rejects depth overflow for subtree move", () => {
  const chain = Array.from({ length: 64 }, (_, i) => ({ id: BigInt(i + 1), parentId: i ? BigInt(i) : null, name: String(i) }));
  chain.push({ id: 65n, parentId: null, name: "Other" }); assert.throws(() => assertCategoryParent(chain, 64n, 65n));
});
function sampleGraph() {
  const g = new Graph<string>(); for (let i = 1n; i <= 6n; i++) g.addVertex(i, String(i));
  for (const [from, to] of [[1n, 2n], [1n, 3n], [2n, 4n], [3n, 4n], [3n, 5n], [4n, 1n]]) g.addEdge(from, to, null, null);
  return g;
}
test("Graph directed adjacency and unknown weights", () => {
  const g = sampleGraph(); assert.equal(g.vertexCount, 6); assert.equal(g.neighbors(1n)[0].weight, null); assert.equal(g.neighbors(5n).length, 0);
});
test("Graph BFS uses Queue and visits cycles once", () => assert.deepEqual(sampleGraph().bfs(1n), [1n, 2n, 3n, 4n, 5n]));
test("Graph DFS uses Stack in deterministic order", () => assert.deepEqual(sampleGraph().dfs(1n), [1n, 2n, 4n, 3n, 5n]));
test("Graph directionality and isolated vertex", () => {
  const g = sampleGraph(); assert.deepEqual(g.bfs(5n), [5n]); assert.deepEqual(g.dfs(6n), [6n]);
});
test("Graph rejects missing endpoints/start", () => {
  const g = sampleGraph(); assert.throws(() => g.bfs(99n)); assert.throws(() => g.dfs(99n)); assert.throws(() => g.addEdge(1n, 99n, null, null));
});
test("Graph rejects duplicate vertex/edge and self edge", () => {
  const g = sampleGraph(); assert.throws(() => g.addVertex(1n, "again")); assert.throws(() => g.addEdge(1n, 2n, null, null)); assert.throws(() => g.addEdge(1n, 1n, null, null));
});
test("Graph validates weights", () => {
  for (const weight of [0, -1, NaN, Infinity]) assert.throws(() => sampleGraph().addEdge(5n, 6n, weight, null));
  const g = sampleGraph(); g.addEdge(5n, 6n, 1.25, null); assert.equal(g.neighbors(5n)[0].weight, 1.25);
});
test("Graph 300 vertices iterates without recursive DFS", () => {
  const g = new Graph<null>(); for (let i = 1n; i <= 300n; i++) g.addVertex(i, null);
  for (let i = 1n; i < 300n; i++) g.addEdge(i, i + 1n, null, null);
  assert.equal(g.bfs(1n).length, 300); assert.equal(g.dfs(1n).length, 300);
});
