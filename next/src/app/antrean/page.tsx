import Link from "next/link";
import { requireUser } from "@/server/session-read";
import { database } from "@/server/db";
import { Workspace } from "@/components/workspace";
import { statuses } from "@/domain/queue";
import type { SearchInput } from "@/domain/catalog";

export const dynamic = "force-dynamic";
export default async function MyQueues({ searchParams }: { searchParams: Promise<SearchInput> }) {
  const user = await requireUser("pasien"), input = await searchParams;
  const status = typeof input.status === "string" && statuses.some(s => s === input.status) ? input.status as typeof statuses[number] : undefined;
  const page = typeof input.page === "string" && /^[1-9][0-9]{0,5}$/.test(input.page) ? Number(input.page) : 1;
  const rows = await database().queueTicket.findMany({ where: { userId: user.id, status }, orderBy: [{ queueDate: "desc" }, { queueNumber: "desc" }], skip: (page - 1) * 20, take: 21, include: { service: { include: { facility: true } } } });
  return <Workspace user={user} title="Antrean & riwayat saya"><p>Nama pasien: <strong>{user.name}</strong>. Hanya antrean milik akun Anda yang ditampilkan.</p><div className="actions"><Link className="button primary" href="/antrean/baru">Ambil antrean</Link></div><form method="get" className="migration-search"><label>Status <select name="status" defaultValue={status ?? ""}><option value="">Semua status</option>{statuses.map(s => <option key={s}>{s}</option>)}</select></label><button className="button secondary">Filter</button></form>
    <div className="table-scroll"><table><thead><tr><th>Tanggal</th><th>Fasilitas / layanan</th><th>Nomor</th><th>Status</th><th>Tiket</th></tr></thead><tbody>{rows.slice(0, 20).map(row => <tr key={String(row.id)}><td>{row.queueDate.toISOString().slice(0, 10)}</td><td>{row.service.facility.name}<br />{row.service.name}</td><td>{String(row.queueNumber).padStart(3, "0")}</td><td>{row.status}</td><td><Link href={`/antrean/detail?id=${row.id}`}>Detail</Link></td></tr>)}</tbody></table></div>{!rows.length && <p>Belum ada antrean sesuai filter.</p>}
    <nav className="migration-pagination" aria-label="Halaman riwayat">{page > 1 && <Link href={`?${new URLSearchParams({ status: status ?? "", page: String(page - 1) })}`}>← Sebelumnya</Link>}<span>Halaman {page}</span>{rows.length > 20 && <Link href={`?${new URLSearchParams({ status: status ?? "", page: String(page + 1) })}`}>Berikutnya →</Link>}</nav>
  </Workspace>;
}
