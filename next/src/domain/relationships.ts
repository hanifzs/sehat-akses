import { Graph } from "./structures/graph";
import { safeSourceUrl } from "./catalog";
import { DomainError } from "./errors";

export type VertexRow = { id: bigint; name: string };
export type ConnectionRow = { sourceId: bigint; destinationId: bigint; distanceKm: number | null; sourceUrl: string | null; isDemo: boolean };

/** Only receives rows authorized and loaded by the admin-only server read service. */
export function exploreRelationships(vertices: readonly VertexRow[], edges: readonly ConnectionRow[], start: bigint | null, algorithm: string) {
  if (algorithm !== "bfs" && algorithm !== "dfs") throw new DomainError("Pilih BFS atau DFS.");
  const graph = new Graph<VertexRow, ConnectionRow>();
  for (const vertex of vertices) graph.addVertex(vertex.id, vertex);
  for (const edge of edges) {
    if (!graph.has(edge.sourceId) || !graph.has(edge.destinationId)) continue;
    const weight = safeSourceUrl(edge.sourceUrl) ? edge.distanceKm : null;
    graph.addEdge(edge.sourceId, edge.destinationId, weight, edge);
  }
  start ??= vertices[0]?.id ?? null;
  if (start !== null && !graph.has(start)) throw new DomainError("Fasilitas awal tidak ditemukan.", 404);
  return { graph, start, visitOrder: start === null ? [] : algorithm === "bfs" ? graph.bfs(start) : graph.dfs(start), algorithm };
}
