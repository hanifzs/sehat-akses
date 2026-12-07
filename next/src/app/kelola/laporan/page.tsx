import { requireUser } from "@/server/session-read";
import { database } from "@/server/db";
import { jakartaToday, addDays, statuses } from "@/domain/queue";
import { Workspace } from "@/components/workspace";
import { activityLabel } from "@/components/activity-labels";

export const dynamic = "force-dynamic";
export default async function ReportPage() {
  const user = await requireUser("admin"), db = database(), today = jakartaToday();
  const dates = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6));
  const [counts, activity] = await Promise.all([
    db.queueTicket.groupBy({ by: ["queueDate", "status"], where: { queueDate: { gte: new Date(dates[0] + "T00:00:00Z"), lte: new Date(today + "T00:00:00Z") } }, _count: { _all: true } }),
    db.activityLog.findMany({ where: { user: { role: "admin" } }, orderBy: { id: "desc" }, take: 10, select: { id: true, activity: true, description: true, createdAt: true } }),
  ]);
  const rows = dates.map(date => ({ date, values: statuses.map(status => counts.find(row => row.queueDate.toISOString().slice(0, 10) === date && row.status === status)?._count._all ?? 0) }));
  const max = Math.max(1, ...rows.map(row => row.values.reduce((sum, value) => sum + value, 0)));
  return <Workspace user={user} title="Laporan antrean"><p>Tujuh tanggal kunjungan terakhir sampai hari ini, Asia/Jakarta. Menampilkan tanggal kunjungan, bukan tanggal pembuatan tiket.</p>
    <section className="info-card"><h2>Ringkasan tujuh hari</h2><div className="report-chart" role="img" aria-label="Diagram jumlah antrean per tanggal. Angka dan status lengkap tersedia pada tabel di bawah.">{rows.map(row => <div key={row.date} className="report-bar"><span>{row.date.slice(5)}</span><meter min={0} max={max} value={row.values.reduce((sum, value) => sum + value, 0)} aria-label={row.date} /><strong>{row.values.reduce((sum, value) => sum + value, 0)}</strong></div>)}</div>
      <div className="table-scroll"><table><caption>Jumlah tiket per tanggal dan status</caption><thead><tr><th>Tanggal kunjungan</th>{statuses.map(status => <th key={status}>{status}</th>)}<th>Total</th></tr></thead><tbody>{rows.map(row => <tr key={row.date}><th>{row.date}</th>{row.values.map((value, index) => <td key={index}>{value}</td>)}<td>{row.values.reduce((sum, value) => sum + value, 0)}</td></tr>)}</tbody></table></div>
    </section><section className="info-card"><h2>Aktivitas admin terbaru</h2><ul>{activity.map(row => <li key={String(row.id)}>{row.createdAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} — {activityLabel(row.activity)}</li>)}</ul>{!activity.length && <p>Belum ada aktivitas admin.</p>}</section>
  </Workspace>;
}
