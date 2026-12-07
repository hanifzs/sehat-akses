import { notFound } from "next/navigation";
import { requireUser } from "@/server/session-read";
import { database } from "@/server/db";
import { formToken } from "@/server/csrf";
import { id } from "@/domain/validation";
import { queueDate, jakartaToday } from "@/domain/queue";
import type { SearchInput } from "@/domain/catalog";
import { safeSourceUrl } from "@/domain/catalog";
import { Workspace } from "@/components/workspace";
import { MutationForm } from "@/components/mutation-form";
import { Confirm, Hidden } from "@/components/forms";

export const dynamic = "force-dynamic";
export default async function BookingPage({ searchParams }: { searchParams: Promise<SearchInput> }) {
  const user = await requireUser("pasien"), input = await searchParams;
  const date = queueDate(input.queue_date ?? jakartaToday(), true);
  if (typeof input.service_id !== "string") notFound();
  const row = await database().healthService.findFirst({ where: { id: id(input.service_id), isActive: true, facility: { isActive: true } }, include: { facility: true, category: true } });
  if (!row || (!row.isDemo && (!safeSourceUrl(row.sourceUrl) || !row.verifiedAt || row.verifiedAt > new Date()))) notFound();
  if (row.dailyCapacity === null) return <Workspace user={user} title="Informasi layanan"><section className="info-card"><h2>{row.name}</h2><p>Antrean melalui Sehat Akses belum tersedia untuk layanan ini. Hubungi {row.facility.name} melalui sumber resminya untuk informasi pendaftaran.</p>{safeSourceUrl(row.sourceUrl) && <a href={row.sourceUrl!} target="_blank" rel="noopener noreferrer">Lihat sumber layanan ↗</a>}</section></Workspace>;
  const used = await database().queueTicket.count({ where: { serviceId: row.id, queueDate: new Date(date + "T00:00:00Z"), status: { not: "dibatalkan" } } });
  return <Workspace user={user} title="Konfirmasi antrean"><section className="info-card"><h2>{row.facility.name}</h2><p>{row.name} · {date} (Asia/Jakarta)</p><dl><dt>Nama pasien</dt><dd>{user.name}</dd></dl><p>Nama diambil dari akun Anda, bukan nama yang diisi ulang. Nama hanya terlihat oleh Anda, admin, dan petugas yang ditugaskan.</p><p>Sisa kuota internal saat dibaca: {Math.max(0, row.dailyCapacity - used)} dari {row.dailyCapacity}. Kuota aplikasi dapat berubah sebelum dikonfirmasi; bukan kuota fasilitas.</p>
    <MutationForm action="booking" token={await formToken()} submit="Ambil nomor antrean"><Hidden name="service_id" value={row.id} /><Hidden name="queue_date" value={date} /><Confirm label="Saya memastikan fasilitas, layanan, dan tanggal yang dipilih sudah benar, serta menyetujui pendaftaran antrean." /></MutationForm>
  </section></Workspace>;
}
