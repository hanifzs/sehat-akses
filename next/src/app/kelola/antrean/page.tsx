import Link from "next/link";
import { requireUser } from "@/server/session-read";
import { database } from "@/server/db";
import { Workspace } from "@/components/workspace";
import { jakartaToday, queueDate, statuses } from "@/domain/queue";
import { id } from "@/domain/validation";
import type { SearchInput } from "@/domain/catalog";

export const dynamic = "force-dynamic";
export default async function AdminQueues({ searchParams }: { searchParams: Promise<SearchInput> }) {
  const user = await requireUser("admin"), input = await searchParams, db = database();
  let date: string, facilityId: bigint | undefined;
  try {
    date = queueDate(input.queue_date ?? jakartaToday());
    facilityId = input.facility_id ? id(input.facility_id) : undefined;
  } catch { return <Workspace user={user} title="Antrean Pasien"><p>Filter tidak valid.</p><Link href="/kelola/antrean">Reset filter</Link></Workspace>; }
  const status = typeof input.status === "string" && statuses.some(s => s === input.status) ? input.status as typeof statuses[number] : undefined;
  const page = typeof input.page === "string" && /^[1-9][0-9]{0,5}$/.test(input.page) ? Number(input.page) : 1;
  // Authorization above precedes all patient reads. No email, medical data or passwords selected.
  // Archived facilities stay in the database for history but are not operational queue targets.
  const [facilities, rows] = await Promise.all([
    db.facility.findMany({ where: { isActive: true }, orderBy: [{ name: "asc" }, { id: "asc" }], select: { id: true, name: true } }),
    db.queueTicket.findMany({ where: { queueDate: new Date(date + "T00:00:00Z"), facilityId, status },
      orderBy: [{ facilityId: "asc" }, { serviceId: "asc" }, { queueNumber: "asc" }, { id: "asc" }], skip: (page - 1) * 20, take: 21,
      select: { id: true, queueNumber: true, status: true, user: { select: { name: true } }, service: { select: { name: true, facility: { select: { name: true } } } } } }),
  ]);
  const url = (number: number) => `?${new URLSearchParams({ queue_date: date, facility_id: String(facilityId ?? ""), status: status ?? "", page: String(number) })}`;
  return <Workspace user={user} title="Antrean Pasien"><p>Nama pasien berasal dari akun pendaftar. Daftar ini hanya untuk admin; pemanggilan ditangani petugas sesuai penugasan.</p>
    <form method="get" className="migration-search"><label>Tanggal <input type="date" name="queue_date" defaultValue={date} required /></label><label>Fasilitas <select name="facility_id" defaultValue={String(facilityId ?? "")}><option value="">Semua fasilitas</option>{facilities.map(f => <option key={String(f.id)} value={String(f.id)}>{f.name}</option>)}</select></label><label>Status <select name="status" defaultValue={status ?? ""}><option value="">Semua status</option>{statuses.map(s => <option key={s}>{s}</option>)}</select></label><button className="button secondary">Tampilkan</button><Link href="/kelola/antrean">Reset</Link></form>
    <div className="table-scroll"><table><caption>Antrean Sehat Akses · {date} (Asia/Jakarta)</caption><thead><tr><th scope="col">Nomor</th><th scope="col">Nama pasien</th><th scope="col">Fasilitas / layanan</th><th scope="col">Status</th></tr></thead><tbody>{rows.slice(0, 20).map(row => <tr key={String(row.id)}><td>{String(row.queueNumber).padStart(3, "0")}</td><td>{row.user.name}</td><td>{row.service.facility.name}<br />{row.service.name}</td><td>{row.status}</td></tr>)}</tbody></table></div>
    {!rows.length && <p className="empty-state">Belum ada antrean untuk pilihan ini.</p>}<nav className="migration-pagination" aria-label="Halaman antrean pasien">{page > 1 && <Link href={url(page - 1)}>← Sebelumnya</Link>}<span>Halaman {page}</span>{rows.length > 20 && <Link href={url(page + 1)}>Berikutnya →</Link>}</nav>
  </Workspace>;
}
