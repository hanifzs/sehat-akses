import Link from "next/link";
import { forbidden } from "next/navigation";
import { requireUser } from "@/server/session-read";
import { database } from "@/server/db";
import { readStaffHistory, historyStatuses } from "@/services/staff-history";
import { DomainError } from "@/domain/errors";
import type { SearchInput } from "@/domain/catalog";
import { Workspace } from "@/components/workspace";

export const dynamic = "force-dynamic";
export default async function StaffHistoryPage({ searchParams }: { searchParams: Promise<SearchInput> }) {
  const user = await requireUser("petugas");
  let data: Awaited<ReturnType<typeof readStaffHistory>>;
  try { data = await readStaffHistory(database(), user, await searchParams); } catch (error) {
    if (!(error instanceof DomainError)) throw error;
    if (error.status === 403) forbidden();
    return <Workspace user={user} title="Riwayat antrean" className="staff-workspace"><p>Filter riwayat tidak valid.</p><Link href="/riwayat">Reset filter</Link></Workspace>;
  }
  const { facilities, rows, page, date, status, facilityId } = data;
  const href = (value: number) => `/riwayat?${new URLSearchParams({ facility_id: String(facilityId ?? ""), queue_date: date ?? "", status: status ?? "", page: String(value) })}`;
  return <Workspace user={user} title="Riwayat antrean" className="staff-workspace staff-history">
    <p>Antrean selesai atau dibatalkan di fasilitas penugasan Anda. Riwayat hanya dapat dilihat.</p>
    <section className="info-card">
      <form method="get" action="/riwayat" className="desk-filters" aria-label="Filter riwayat petugas">
        <label>Fasilitas<select name="facility_id" defaultValue={String(facilityId ?? "")}><option value="">Semua penugasan</option>{facilities.map(row => <option key={String(row.id)} value={String(row.id)}>{row.name}{!row.isActive ? " (arsip)" : ""}</option>)}</select></label>
        <label>Tanggal antrean<input name="queue_date" type="date" defaultValue={date ?? ""} /></label>
        <label>Status<select name="status" defaultValue={status ?? ""}><option value="">Semua riwayat</option>{historyStatuses.map(value => <option key={value} value={value}>{value === "selesai" ? "Selesai" : "Dibatalkan"}</option>)}</select></label>
        <button className="button secondary" type="submit">Tampilkan</button>
      </form>
      <p className="small-note">Kosongkan tanggal untuk melihat semua tanggal. <Link href="/riwayat">Reset filter</Link></p>
      <p className="desk-scroll-hint" id="history-scroll-hint">Geser tabel ke samping untuk melihat seluruh riwayat.</p>
      <div className="table-scroll history-table" tabIndex={0} role="region" aria-label="Tabel riwayat antrean" aria-describedby="history-scroll-hint"><table>
        <caption>Riwayat antrean fasilitas penugasan · tanggal Asia/Jakarta</caption>
        <thead><tr><th scope="col">Tanggal</th><th scope="col">Fasilitas / layanan</th><th scope="col">Nomor</th><th scope="col">Nama pasien</th><th scope="col">Status</th></tr></thead>
        <tbody>{rows.slice(0, 20).map(row => <tr key={String(row.id)}><td>{row.queueDate.toISOString().slice(0, 10)}</td><td>{row.service.facility.name}<br />{row.service.name}</td><td>{String(row.queueNumber).padStart(3, "0")}</td><td>{row.user.name}</td><td>{row.status === "selesai" ? "Selesai" : "Dibatalkan"}</td></tr>)}</tbody>
      </table></div>
      {!rows.length && <p>{facilities.length ? "Belum ada riwayat sesuai filter." : "Belum ada penugasan fasilitas. Hubungi admin untuk pengaturan penugasan."}</p>}
      <nav className="migration-pagination" aria-label="Halaman riwayat petugas">{page > 1 && <Link href={href(page - 1)}>← Sebelumnya</Link>}<span>Halaman {page}</span>{rows.length > 20 && <Link href={href(page + 1)}>Berikutnya →</Link>}</nav>
    </section>
  </Workspace>;
}
