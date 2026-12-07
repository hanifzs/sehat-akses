import Link from "next/link";
import { forbidden } from "next/navigation";
import { database } from "@/server/db";
import { formToken } from "@/server/csrf";
import { readStaffDesk } from "@/services/staff-desk";
import { DomainError } from "@/domain/errors";
import { statuses, type QueueStatus } from "@/domain/queue";
import type { SearchInput } from "@/domain/catalog";
import type { Role } from "@/domain/session";
import type { Actor } from "@/services/shared";
import { Workspace } from "./workspace";
import { MutationForm } from "./mutation-form";
import { Confirm, Hidden } from "./forms";
import { StaffRefresh } from "./staff-refresh";

const labels: Record<QueueStatus, string> = { menunggu: "Menunggu", dipanggil: "Sedang dipanggil", selesai: "Selesai", dibatalkan: "Dibatalkan" };
const number = (n: bigint) => String(n).padStart(3, "0");
const time = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });
const registered = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export async function StaffDesk({ user, input }: { user: Actor & { name: string; role: Role }; input: SearchInput }) {
  let data: Awaited<ReturnType<typeof readStaffDesk>>;
  try { data = await readStaffDesk(database(), user, input); } catch (error) {
    if (!(error instanceof DomainError)) throw error;
    if (error.status === 403) forbidden();
    return <Workspace user={user} title="Meja kendali antrean" className="staff-workspace"><section className="info-card"><h2>Filter tidak valid</h2><p>Pilih satu layanan, tanggal yang valid, dan status yang tersedia.</p><Link href="/operasional">Kembali ke antrean hari ini</Link></section></Workspace>;
  }
  const { date, page, status, choices, selected, chosen, rows, front, called, counts, today, canAct } = data;
  const token = await formToken(), current = called[0];
  const call = (compact = false) => front && <MutationForm action="panggil" token={token} submit={compact ? "Panggil" : "Panggil pasien berikutnya"} className="desk-inline-form"><Hidden name="service_id" value={front.serviceId} /><Hidden name="queue_date" value={date} /><Hidden name="expected_id" value={front.id} /></MutationForm>;
  const url = (value: number) => `/operasional?${new URLSearchParams({ service_id: String(selected ?? ""), queue_date: date, status: status ?? "", page: String(value) })}`;
  const disabledReason = !chosen ? "Belum ada layanan yang ditugaskan." : !today ? "Riwayat dan tanggal mendatang hanya dapat dilihat. Tindakan tersedia untuk hari ini." : !canAct ? "Layanan atau fasilitas belum aktif untuk tindakan petugas." : current ? "Selesaikan antrean yang sedang dipanggil sebelum memanggil berikutnya." : !front ? "Belum ada pasien yang menunggu." : "";
  return <Workspace user={user} title="Meja kendali antrean" className="staff-workspace"><div className="staff-desk">
    <div className="desk-intro"><p>Pantau antrean, panggil sesuai urutan, dan selesaikan layanan dalam satu ruang kerja.</p><StaffRefresh updatedAt={time.format(new Date())} /></div>
    <section className="desk-context" aria-label="Fasilitas dan layanan terpilih"><div><span className="eyebrow">FASILITAS BERTUGAS</span><h2>{chosen?.facility.name ?? "Belum ada penugasan layanan"}</h2><p>{chosen?.name ?? "Hubungi admin untuk pengaturan penugasan."}</p></div><span className="desk-date">{today ? "Hari ini" : "Tanggal pilihan"}<strong>{new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "long" }).format(new Date(date + "T00:00:00Z"))}</strong><small>Asia/Jakarta</small></span></section>
    <section className="desk-metrics" aria-label="Ringkasan antrean layanan terpilih">
      <article className="desk-metric desk-metric-waiting"><span>Menunggu</span><strong data-count="menunggu">{String(counts.menunggu).padStart(2, "0")}</strong><p>{front ? `Berikutnya nomor ${number(front.queueNumber)}` : "Belum ada antrean menunggu"}</p></article>
      <article className="desk-metric desk-metric-current"><span>Sedang dipanggil</span><strong data-current-number>{current ? number(current.queueNumber) : "—"}</strong><p>{current?.user.name ?? "Belum ada pasien dipanggil"}</p>{current && <Link href={`/operasional?${new URLSearchParams({ service_id: String(selected), queue_date: date, status: "dipanggil" })}`}>Buka antrean dipanggil →</Link>}</article>
      <article className="desk-metric desk-metric-done"><span>Selesai</span><strong data-count="selesai">{String(counts.selesai).padStart(2, "0")}</strong><p>Pada layanan dan tanggal pilihan</p></article>
    </section>
    <section className="desk-next" aria-label="Tindakan antrean berikutnya"><div><span className="eyebrow">URUTAN BERIKUTNYA</span><p>{front ? <><strong>{number(front.queueNumber)}</strong><span>{front.user.name}</span></> : "Belum ada antrean menunggu"}</p></div><div className="desk-next-action">{!disabledReason ? call() : <><button className="button primary" type="button" disabled>Panggil pasien berikutnya</button><p>{disabledReason}</p></>}</div></section>
    <section className="desk-list" aria-labelledby="desk-list-title"><div className="desk-list-heading"><div><h2 id="desk-list-title">Daftar antrean pasien</h2><p>Hanya layanan dalam penugasan Anda. Jam daftar ditampilkan dalam WIB.</p></div><span className="desk-total">{counts.menunggu + counts.dipanggil + counts.selesai + counts.dibatalkan} tiket tercatat</span></div>
      <form method="get" action="/operasional" className="desk-filters" aria-label="Filter antrean petugas"><label>Layanan<select name="service_id" defaultValue={String(selected ?? "")} disabled={!choices.length} required>{!choices.length && <option value="">Belum tersedia</option>}{choices.map(row => <option key={String(row.id)} value={String(row.id)}>{row.facility.name} — {row.name}{!row.isActive || !row.facility.isActive ? " (Nonaktif)" : ""}</option>)}</select></label><label>Tanggal<input name="queue_date" type="date" defaultValue={date} required /></label><label>Status<select name="status" defaultValue={status ?? ""}><option value="">Semua status</option>{statuses.map(s => <option key={s} value={s}>{labels[s]}</option>)}</select></label><button className="button secondary" disabled={!choices.length}>Tampilkan</button></form>
      <p className="desk-scroll-hint" id="desk-scroll-hint">Geser tabel ke samping untuk melihat status dan tindakan.</p>
      <div className="table-scroll desk-table" tabIndex={0} role="region" aria-label="Tabel antrean pasien" aria-describedby="desk-scroll-hint"><table><caption>{chosen?.name ?? "Antrean pasien"} · {date} · Asia/Jakarta</caption><thead><tr><th scope="col">Nomor</th><th scope="col">Nama pasien</th><th scope="col">Didaftarkan</th><th scope="col">Status</th><th scope="col">Tindakan</th></tr></thead><tbody>{rows.slice(0, 20).map(row => <tr key={String(row.id)} className={row.status === "dipanggil" ? "desk-row-current" : undefined}><td><strong className="desk-ticket">{number(row.queueNumber)}</strong></td><td>{row.user.name}</td><td><time dateTime={row.createdAt.toISOString()}>{registered.format(row.createdAt)}</time></td><td><span className={`desk-status desk-status-${row.status}`}>{labels[row.status]}</span></td><td><div className="desk-row-actions">
        {canAct && row.status === "dipanggil" && <MutationForm action="selesai" token={token} submit="Tandai selesai" className="desk-inline-form"><Hidden name="id" value={row.id} /><Confirm label="Konfirmasi selesai" /></MutationForm>}
        {row.status === "menunggu" && <>{canAct && !current && front?.id === row.id ? call(true) : <span className="desk-muted">{canAct ? "Menunggu giliran" : "Lihat saja"}</span>}{canAct && <details className="desk-cancel"><summary>Batalkan</summary><MutationForm action="batal-petugas" token={token} submit="Batalkan antrean" className="desk-inline-form"><Hidden name="id" value={row.id} /><Confirm label="Konfirmasi batal" /></MutationForm></details>}</>}
        {(row.status === "selesai" || row.status === "dibatalkan" || (!canAct && row.status === "dipanggil")) && <span className="desk-muted">{canAct ? "Tidak ada tindakan" : "Lihat saja"}</span>}
      </div></td></tr>)}</tbody></table></div>
      {!rows.length && <div className="desk-empty"><h3>{choices.length ? "Belum ada antrean untuk pilihan ini" : "Penugasan layanan belum tersedia"}</h3><p>{choices.length ? "Coba tanggal atau status lain. Pasien yang mengambil nomor akan muncul di sini sesuai layanan Anda." : "Minta admin menambahkan penugasan fasilitas melalui Akun & penugasan. Data pasien di luar penugasan tidak ditampilkan."}</p></div>}
      <nav className="migration-pagination" aria-label="Halaman operasional">{page > 1 && <Link href={url(page - 1)}>← Sebelumnya</Link>}<span>Halaman {page}</span>{rows.length > 20 && <Link href={url(page + 1)}>Berikutnya →</Link>}</nav>
    </section>
  </div></Workspace>;
}
