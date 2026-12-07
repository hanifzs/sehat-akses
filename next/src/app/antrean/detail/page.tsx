import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/server/session-read";
import { database } from "@/server/db";
import { formToken } from "@/server/csrf";
import { id } from "@/domain/validation";
import type { SearchInput } from "@/domain/catalog";
import { jakartaToday } from "@/domain/queue";
import { Workspace } from "@/components/workspace";
import { MutationForm } from "@/components/mutation-form";
import { Confirm, Hidden } from "@/components/forms";

export const dynamic = "force-dynamic";
export default async function TicketPage({ searchParams }: { searchParams: Promise<SearchInput> }) {
  const user = await requireUser("pasien"), input = await searchParams;
  if (typeof input.id !== "string") notFound();
  const row = await database().queueTicket.findFirst({ where: { id: id(input.id), userId: user.id }, include: { service: { include: { facility: true, category: true } } } });
  if (!row) notFound();
  const date = row.queueDate.toISOString().slice(0, 10), token = await formToken();
  return <Workspace user={user} title="Tiket Antrean Sehat Akses"><Link href="/antrean">← Antrean saya</Link><div className="migration-detail"><section className="info-card"><h2>{row.service.facility.name}</h2><p>{row.service.name}</p><strong className="ticket-number">{String(row.queueNumber).padStart(3, "0")}</strong><dl><dt>Nama pasien</dt><dd>{user.name}</dd><dt>Tanggal antrean aplikasi</dt><dd>{date} (Asia/Jakarta)</dd><dt>Status</dt><dd>{row.status}</dd></dl></section>
    <aside className="info-card"><h2>Informasi tiket</h2><p>Nomor tidak dipakai ulang setelah pembatalan. Anda hanya dapat membatalkan tiket berstatus menunggu dan belum lewat tanggalnya.</p>{row.status === "menunggu" && date >= jakartaToday() && <MutationForm action="batal" token={token} submit="Batalkan antrean"><Hidden name="id" value={row.id} /><Confirm label="Saya mengonfirmasi pembatalan tiket ini." /></MutationForm>}<Link href={`/fasilitas/detail?id=${row.facilityId}`}>Informasi fasilitas →</Link></aside></div>
  </Workspace>;
}
