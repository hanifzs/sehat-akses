import Link from "next/link";
import { requireUser } from "@/server/session-read";
import { database } from "@/server/db";
import { formToken } from "@/server/csrf";
import { pendingStack } from "@/domain/undo";
import type { SearchInput } from "@/domain/catalog";
import { Workspace } from "@/components/workspace";
import { MutationForm } from "@/components/mutation-form";
import { Hidden } from "@/components/forms";
import { activityLabel, activityEntityLabel } from "@/components/activity-labels";

export const dynamic = "force-dynamic";
export default async function ActivityPage({ searchParams }: { searchParams: Promise<SearchInput> }) {
  const user = await requireUser("admin"), db = database(), input = await searchParams;
  const page = typeof input.page === "string" && /^[1-9][0-9]{0,5}$/.test(input.page) ? Number(input.page) : 1;
  const [rows, pending] = await Promise.all([db.activityLog.findMany({ where: { userId: user.id }, orderBy: { id: "desc" }, skip: (page - 1) * 30, take: 31 }), db.activityLog.findMany({ where: { userId: user.id, isUndoable: true, undoneAt: null }, orderBy: { id: "desc" } })]);
  const stack = pendingStack(pending, user.id);
  return <Workspace user={user} title="Aktivitas & Undo"><p>Lihat riwayat aktivitas Anda. Pulihkan perubahan fasilitas atau layanan milik Anda mulai dari yang terbaru. Penambahan, penghapusan, serta perubahan akun, kategori, atau antrean tidak dapat dipulihkan di sini.</p>
    {!stack.isEmpty && <section className="info-card"><h2>Perubahan terbaru yang dapat dipulihkan</h2><p>Catatan #{String(stack.peek().id)}. Pemulihan hanya dapat dilakukan jika data belum berubah. Perubahan admin lain tetap dilindungi.</p><MutationForm action="undo" token={await formToken()} submit="Pulihkan perubahan terakhir"><Hidden name="log_id" value={stack.peek().id} /></MutationForm></section>}
    <div className="table-scroll"><table><thead><tr><th>Waktu (Jakarta)</th><th>Aktivitas</th><th>Data terkait</th><th>Pemulihan</th></tr></thead><tbody>{rows.slice(0, 30).map(row => <tr key={String(row.id)}><td>{row.createdAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</td><td>{activityLabel(row.activity)}</td><td>{activityEntityLabel(row.entityType)} {row.entityId ? `#${row.entityId}` : ""}</td><td>{row.undoneAt ? "Sudah dipulihkan" : row.isUndoable ? "Dapat ditinjau untuk pemulihan" : "Tidak dapat dipulihkan"}</td></tr>)}</tbody></table></div>
    <nav className="migration-pagination" aria-label="Halaman aktivitas">{page > 1 && <Link href={`?page=${page - 1}`}>← Sebelumnya</Link>}<span>Halaman {page}</span>{rows.length > 30 && <Link href={`?page=${page + 1}`}>Berikutnya →</Link>}</nav>
  </Workspace>;
}
