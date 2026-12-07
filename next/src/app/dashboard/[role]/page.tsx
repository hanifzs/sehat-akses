import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/server/session-read";
import { database } from "@/server/db";
import { roles, type Role } from "@/domain/session";
import { jakartaToday } from "@/domain/queue";
import { Workspace } from "@/components/workspace";
import { PatientHomeCards } from "@/components/patient-home-cards";

export const dynamic = "force-dynamic";
export default async function Dashboard({ params }: { params: Promise<{ role: string }> }) {
  const { role } = await params; if (!roles.includes(role as Role)) notFound();
  const user = await requireUser(role as Role), db = database();
  if (role === "pasien") {
    const ticket = await db.queueTicket.findFirst({ where: { userId: user.id, status: { in: ["menunggu", "dipanggil"] }, queueDate: { gte: new Date(jakartaToday() + "T00:00:00Z") } }, orderBy: [{ queueDate: "asc" }, { queueNumber: "asc" }], include: { service: { include: { facility: true } } } });
    return <Workspace user={user} title={`Halo, ${user.name}.`}><p>Nama pada tiket: <strong>{user.name}</strong>.</p>
      <div className="actions"><Link className="button primary" href="/antrean/baru">Ambil antrean</Link></div>
      <PatientHomeCards ticket={ticket} patientName={user.name} /></Workspace>;
  }
  if (role === "petugas") {
    const facilities = await db.facility.findMany({ where: { isActive: true, assignments: { some: { userId: user.id } } }, orderBy: [{ name: "asc" }, { id: "asc" }], select: { id: true, name: true, district: true } });
    return <Workspace user={user} title={facilities.length === 1 ? `Selamat bertugas, Petugas ${facilities[0].name}.` : "Selamat bertugas."} className="staff-workspace">
      <p>Kelola panggilan dan pelayanan melalui menu Antrean Pasien.</p>
      <div className="card-grid"><section className="info-card"><h2>Fasilitas penugasan Anda</h2>
        {facilities.length ? <ul>{facilities.map(facility => <li key={String(facility.id)}><strong>{facility.name}</strong><p>Kecamatan {facility.district}</p></li>)}</ul> : <p>Belum ada penugasan fasilitas aktif. Hubungi admin untuk pengaturan penugasan.</p>}
      </section><section className="info-card"><h2>Mulai pelayanan</h2><p>Pilih layanan dan tanggal, lalu tangani pasien sesuai urutan antrean.</p>
        <Link className="button primary" href="/operasional">Buka Antrean Pasien</Link>
      </section></div>
    </Workspace>;
  }
  const [facilities, services, users, queues] = await Promise.all([db.facility.count(), db.healthService.count(), db.user.count(), db.queueTicket.count()]);
  return <Workspace user={user} title="Dashboard admin"><p>Kelola informasi dengan sumber yang jelas. Jaga akurasi data dan sumbernya.</p><div className="card-grid">{[["Fasilitas", facilities], ["Layanan", services], ["Akun", users], ["Tiket antrean", queues]].map(([label, count]) => <article className="info-card" key={label}><h2>{label}</h2><strong className="metric-value">{count}</strong></article>)}</div><div className="actions"><Link className="button primary" href="/kelola/antrean">Lihat Antrean Pasien</Link><Link className="button secondary" href="/kelola/facilities">Kelola katalog</Link><Link className="button secondary" href="/kelola/laporan">Lihat laporan</Link></div></Workspace>;
}
