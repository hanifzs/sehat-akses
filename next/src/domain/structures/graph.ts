import { Queue } from "./queue";
import { Stack } from "./stack";

export type Edge<M> = Readonly<{ to: bigint; weight: number | null; metadata: M }>;

export class Graph<V, M = unknown> {
  private vertices = new Map<bigint, V>();
  private adjacency = new Map<bigint, Map<bigint, Edge<M>>>();
  addVertex(id: bigint, data: V): void {
    if (id <= 0n || this.vertices.has(id)) throw new Error("Vertex invalid/duplikat.");
    this.vertices.set(id, data);
    this.adjacency.set(id, new Map());
  }
  addEdge(from: bigint, to: bigint, weight: number | null, metadata: M): void {
    this.assertVertex(from);
    this.assertVertex(to);
    if (from === to || this.adjacency.get(from)!.has(to)) throw new Error("Self-edge/edge ganda.");
    if (weight !== null && (!Number.isFinite(weight) || weight <= 0)) throw new Error("Bobot invalid.");
    this.adjacency.get(from)!.set(to, { to, weight, metadata });
  }
  has(id: bigint): boolean { return this.vertices.has(id); }
  get vertexCount(): number { return this.vertices.size; }
  neighbors(id: bigint): readonly Edge<M>[] {
    this.assertVertex(id);
    return [...this.adjacency.get(id)!.values()];
  }
  bfs(start: bigint): bigint[] {
    this.assertVertex(start);
    const frontier = new Queue<bigint>();
    frontier.enqueue(start);
    const seen = new Set([start]);
    const order: bigint[] = [];
    while (!frontier.isEmpty) {
      const id = frontier.dequeue();
      order.push(id);
      for (const edge of this.neighbors(id)) {
        if (!seen.has(edge.to)) { seen.add(edge.to); frontier.enqueue(edge.to); }
      }
    }
    return order;
  }
  dfs(start: bigint): bigint[] {
    this.assertVertex(start);
    const frontier = new Stack<bigint>();
    frontier.push(start);
    const seen = new Set<bigint>();
    const order: bigint[] = [];
    while (!frontier.isEmpty) {
      const id = frontier.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      order.push(id);
      for (const edge of [...this.neighbors(id)].reverse()) {
        if (!seen.has(edge.to)) frontier.push(edge.to);
      }
    }
    return order;
  }
  private assertVertex(id: bigint): void {
    if (!this.has(id)) throw new RangeError("Vertex tidak ditemukan.");
  }
}
