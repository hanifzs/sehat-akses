import Link from "next/link";
import { requireUser } from "@/server/session-read";
import { database } from "@/server/db";
import { Workspace } from "@/components/workspace";
import { publicServiceWhere } from "@/services/catalog";
import { safeSourceUrl, type SearchInput } from "@/domain/catalog";
import { addDays, jakartaToday } from "@/domain/queue";

export const dynamic = "force-dynamic";
export default async function NewQueue({ searchParams }: { searchParams: Promise<SearchInput> }) {
  const user = await requireUser("pasien"), input = await searchParams;
  const now = new Date(), today = jakartaToday(now);
  const rows = await database().facility.findMany({
    where: { isActive: true }, orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true, services: {
      where: { ...publicServiceWhere, dailyCapacity: { not: null } },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: { id: true, name: true, isDemo: true, sourceUrl: true, verifiedAt: true },
    } },
  });
  // Match confirmation eligibility; information-only and archived services are never offered.
  const facilities = rows.map(row => ({ ...row, services: row.services.filter(service =>
    service.isDemo || (safeSourceUrl(service.sourceUrl) && service.verifiedAt && service.verifiedAt <= now))
  })).filter(row => row.services.length);
  const facility = typeof input.facility_id === "string" ? facilities.find(row => String(row.id) === input.facility_id) : undefined;
  return <Workspace user={user} title="Ambil antrean">
    <p>Pilih fasilitas, layanan, dan tanggal antrean Anda.</p>
    {facilities.length ? <>
      <section className="info-card"><h2>1. Pilih fasilitas kesehatan</h2>
        <form action="/antrean/baru" method="get" className="mutation-form">
          <label>Fasilitas kesehatan <select name="facility_id" defaultValue={facility ? String(facility.id) : ""} required>
            <option value="" disabled>Pilih fasilitas</option>{facilities.map(row => <option key={String(row.id)} value={String(row.id)}>{row.name}</option>)}
          </select></label><button className="button secondary" type="submit">Pilih fasilitas</button>
        </form>
        {input.facility_id !== undefined && !facility && <p role="alert">Fasilitas tidak tersedia untuk antrean. Silakan pilih fasilitas lain.</p>}
      </section>
      {facility && <section className="info-card"><h2>2. Pilih layanan dan tanggal</h2><p>{facility.name}</p>
        <form action="/antrean/konfirmasi" method="get" className="mutation-form">
          <label>Layanan <select name="service_id" defaultValue="" required><option value="" disabled>Pilih layanan</option>{facility.services.map(service => <option key={String(service.id)} value={String(service.id)}>{service.name}</option>)}</select></label>
          <label>Tanggal antrean aplikasi <input type="date" name="queue_date" min={today} max={addDays(today, 7)} defaultValue={today} required /></label>
          <p className="small-note">Hari ini sampai 7 hari ke depan (Asia/Jakarta). Antrean internal aplikasi, bukan jadwal atau nomor resmi fasilitas.</p>
          <button className="button primary" type="submit">Lanjut konfirmasi</button>
        </form>
      </section>}
    </> : <p>Belum ada layanan yang dapat diantrekan melalui aplikasi. <Link href="/fasilitas">Lihat informasi fasilitas</Link>.</p>}
    <p><Link href="/antrean">Lihat antrean &amp; riwayat saya →</Link></p>
  </Workspace>;
}
