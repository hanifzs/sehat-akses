import Link from "next/link";
import { searchDistricts, filters, featuredFacilities } from "@/domain/catalog";
import { readDirectory } from "@/server/catalog-read";
import { typeLabel, Unavailable } from "@/components/catalog";
import { MedicalIllustration, MapIllustration } from "@/components/medical-illustration";
import { Reveal } from "@/components/reveal";
import { revealDelay } from "@/domain/motion";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function HomePage() {
  let data: Awaited<ReturnType<typeof readDirectory>> | null = null;
  try { data = await readDirectory(filters({})); } catch { /* safe unavailable state */ }
  const featured = data ? featuredFacilities(data.facilities, 423n) : [];
  return <div className="reference-home">
    <section className="reference-hero container">
      <div className="reference-hero-copy"><span className="reference-eyebrow"><span aria-hidden="true">•</span> UNTUK WARGA SIDOARJO</span>
        <h1>Temukan layanan<br />kesehatan lebih<br /><span>mudah.</span></h1>
        <p>Temukan informasi layanan dan lokasi fasilitas kesehatan dari satu tempat.</p>
        <details className="reference-search"><summary>Cari fasilitas <span aria-hidden="true">→</span></summary>
          <form className="hero-search" action="/masuk" method="get"><input type="hidden" name="peran" value="pasien" /><input type="hidden" name="tujuan" value="fasilitas" /><div className="form-field"><label htmlFor="hero-q">Nama fasilitas atau layanan</label><input id="hero-q" name="q" type="search" maxLength={120} placeholder="Nama fasilitas atau layanan" /></div>
            <div className="form-field"><label htmlFor="hero-district">Kecamatan</label><select id="hero-district" name="district"><option value="">Semua kecamatan</option>{searchDistricts.map(d => <option key={d}>{d}</option>)}</select></div><button className="button primary" type="submit">Cari fasilitas →</button></form>
          <p>Masuk untuk melanjutkan pencarian, atau <Link href="/fasilitas">jelajahi tanpa masuk</Link>.</p>
        </details>
      </div>
      <MedicalIllustration />
    </section>
    <Reveal as="section" className="container reference-featured featured-facilities"><div className="reference-section-heading"><div><h2>Fasilitas pilihan</h2><p>Informasi dari direktori Kabupaten Sidoarjo.</p></div><Link href="/fasilitas">Lihat semua <span aria-hidden="true">→</span></Link></div>
      {!data ? <Unavailable /> : featured.length ? <div className="reference-facility-grid">{featured.slice(0, 3).map((row, index) => <Reveal as="article" className="facility-card reference-facility-card" key={String(row.id)} delay={revealDelay(index)}>
        <div className="reference-facility-heading"><span className="reference-facility-icon" aria-hidden="true">+</span><div><h3><Link href={`/fasilitas/detail?id=${row.id}`}>{row.name}</Link></h3><p>{typeLabel[row.type]} · Kecamatan {row.district}</p></div></div>
        <div className="reference-service-tags">{row.services.length ? row.services.slice(0, 2).map(service => <span key={service.name}>{service.name}</span>) : <span>Informasi layanan belum tersedia</span>}</div>
        <Link className="reference-detail-link" href={`/fasilitas/detail?id=${row.id}`}>Lihat detail <span aria-hidden="true">→</span></Link>
      </Reveal>)}</div> : <p>Belum ada fasilitas aktif.</p>}
    </Reveal>
    <Reveal as="section" className="reference-map-band"><div className="container reference-map-grid"><div><span className="reference-eyebrow"><span aria-hidden="true">●</span> JELAJAHI SEKITAR</span><h2>Lihat fasilitas<br />di peta</h2><p>Kenali lokasi fasilitas dan buka detailnya untuk melihat informasi yang tersedia.</p><Link href="/peta">Buka peta fasilitas <span aria-hidden="true">→</span></Link></div><figure><MapIllustration /><figcaption>Ilustrasi peta. Lihat lokasi fasilitas pada halaman peta.</figcaption></figure></div></Reveal>
    <Reveal as="section" className="container reference-steps"><div className="reference-section-heading"><div><h2>Mulai dalam tiga langkah</h2><p>Alur singkat untuk mencari fasilitas dan mengelola antrean.</p></div></div><ol>
      <li><span>01</span><h3>Cari fasilitas</h3><p>Masukkan nama atau pilih kecamatan.</p></li><li><span>02</span><h3>Cek informasi</h3><p>Lihat layanan, lokasi, dan sumber informasi fasilitas.</p></li><li><span>03</span><h3>Pantau antrean</h3><p>Masuk untuk mengelola antrean pada layanan yang tersedia.</p></li>
    </ol><div className="reference-bottom-cta"><div><h2>Sudah tahu fasilitas tujuanmu?</h2><p>Masuk untuk melihat dan mengelola antrean Anda.</p></div><Link className="button" href="/masuk">Masuk / Daftar <span aria-hidden="true">→</span></Link></div></Reveal>
  </div>;
}
