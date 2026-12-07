import Link from "next/link";
import { notFound } from "next/navigation";
import { displayDescription, safeSourceUrl, type SearchInput } from "@/domain/catalog";
import { readFacility } from "@/server/catalog-read";
import { typeLabel, Unavailable } from "@/components/catalog";
import { currentUser } from "@/server/session-read";
import { addDays, jakartaToday } from "@/domain/queue";
import { Reveal } from "@/components/reveal";

export const dynamic = "force-dynamic";
export default async function FacilityPage({ searchParams }: { searchParams: Promise<SearchInput> }) {
  const { id } = await searchParams;
  if (typeof id !== "string" || !/^[1-9][0-9]{0,17}$/.test(id)) notFound();
  let row: Awaited<ReturnType<typeof readFacility>>;
  try { row = await readFacility(BigInt(id)); } catch { return <div className="container migration-page"><Unavailable /></div>; }
  if (!row) notFound();
  const viewer = await currentUser();
  return <section className="container migration-page"><Link href="/fasilitas">← Semua fasilitas</Link><h1>{row.name}</h1>
    <div className="migration-detail"><Reveal as="article" className="info-card"><p>{typeLabel[row.type]} · {row.district}</p>
      <h2>Informasi fasilitas</h2><p>{displayDescription(row.description)}</p><dl><dt>Alamat</dt><dd>{row.address}</dd><dt>Telepon</dt><dd>{row.phone || "Belum tersedia"}</dd><dt>Jam layanan</dt><dd>{row.operatingHours || "Belum tersedia"}</dd></dl>
      {safeSourceUrl(row.sourceUrl) && <a className="migration-source" href={row.sourceUrl!} target="_blank" rel="noopener noreferrer">Lihat sumber informasi ↗</a>}
    </Reveal><Reveal as="aside" className="info-card" delay={0.07}><h2>Layanan fasilitas</h2>
      {row.services.length ? row.services.map(s => <div className="migration-service" key={String(s.id)}><strong>{s.name}</strong><p>{s.description}</p>{safeSourceUrl(s.sourceUrl) && <p className="small-note"><a href={s.sourceUrl!} target="_blank" rel="noopener noreferrer">Sumber layanan ↗</a>{s.verifiedAt && <> · Diperiksa {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(s.verifiedAt)}</>}</p>}{s.dailyCapacity === null ? <p className="small-note">Pendaftaran melalui fasilitas. Antrean di Sehat Akses belum tersedia.</p> : <><p className="small-note">Batas internal Antrean Sehat Akses: {s.dailyCapacity} pendaftaran per layanan per hari. Bukan kuota resmi fasilitas.</p>{viewer?.role === "pasien" ? <form action="/antrean/konfirmasi" method="get" className="mutation-form"><input type="hidden" name="service_id" value={String(s.id)} /><label>Tanggal antrean aplikasi <input type="date" name="queue_date" min={jakartaToday()} max={addDays(jakartaToday(), 7)} defaultValue={jakartaToday()} required /></label><button className="button primary">Lanjut konfirmasi</button></form> : !viewer && <><Link href="/masuk?peran=pasien">Masuk sebagai pasien untuk mengambil nomor →</Link><p>Belum punya akun? <Link href="/daftar">Buat akun pasien</Link></p></>}</>}</div>) : <p>Informasi layanan belum tersedia. Tidak ada kuota atau layanan yang dibuat otomatis.</p>}
      {row.services.some(s => s.dailyCapacity !== null) && <p className="small-note">Nomor antrean dibuat setelah Anda mengonfirmasi.</p>}
    </Reveal></div>
  </section>;
}
