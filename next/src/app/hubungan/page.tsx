import { readAdminGraph } from "@/server/structure-read";
import { DomainError } from "@/domain/errors";
import type { SearchInput } from "@/domain/catalog";
import { requireUser } from "@/server/session-read";
import { Workspace } from "@/components/workspace";

export const dynamic = "force-dynamic";
export default async function RelationshipsPage({ searchParams }: { searchParams: Promise<SearchInput> }) {
  const user = await requireUser("admin"); // authorize before parsing user-selected graph options
  const input = await searchParams;
  const algorithm = input.algorithm ?? "bfs";
  if (typeof algorithm !== "string" || (input.facility_id !== undefined && (typeof input.facility_id !== "string" || !/^[1-9][0-9]{0,17}$/.test(input.facility_id)))) throw new DomainError("Pilihan hubungan fasilitas tidak valid.");
  const result = await readAdminGraph(input.facility_id ? BigInt(input.facility_id) : null, algorithm);
  return <Workspace user={user} title="Hubungan Fasilitas">
    <p>Tinjau keterkaitan fasilitas yang tercatat, dimulai dari fasilitas pilihan Anda.</p>
    <form method="get" className="migration-search"><label>Fasilitas awal <select name="facility_id" defaultValue={result.start?.toString()}>{result.vertices.map(row => <option key={String(row.id)} value={String(row.id)}>{row.name}</option>)}</select></label><label>Cara penelusuran <select name="algorithm" defaultValue={result.algorithm}><option value="bfs">Hubungan langsung dulu</option><option value="dfs">Telusuri per rangkaian</option></select></label><button className="button primary">Telusuri</button></form>
    <div className="info-card"><p>{result.graph.vertexCount} fasilitas tercatat</p><h2>Hasil penelusuran</h2><ol>{result.visitOrder.map(id => <li key={String(id)}>{result.vertices.find(row => row.id === id)?.name} (#{String(id)})</li>)}</ol></div>
  </Workspace>;
}
