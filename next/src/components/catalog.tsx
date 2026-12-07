import Link from "next/link";
import { searchDistricts, facilityTypes, type Filters, type DirectoryRow } from "@/domain/catalog";
import { Reveal } from "./reveal";
import { revealDelay } from "@/domain/motion";

export const typeLabel = { puskesmas: "Puskesmas", klinik: "Klinik", rumah_sakit: "Rumah sakit" };

export function SearchForm({ input, action = "/fasilitas" }: { input: Filters; action?: string }) {
  return <form method="get" action={action} className="filter-bar migration-search" aria-label="Cari fasilitas atau layanan">
    <div className="form-field"><label htmlFor="q">Nama fasilitas atau layanan</label><input id="q" name="q" type="search" maxLength={120} defaultValue={input.q} placeholder="Cari fasilitas atau layanan…" /></div>
    <div className="form-field"><label htmlFor="district">Kecamatan</label><select id="district" name="district" defaultValue={input.district}><option value="">Semua kecamatan</option>{searchDistricts.map(d => <option key={d}>{d}</option>)}</select></div>
    <div className="form-field"><label htmlFor="type">Jenis fasilitas</label><select id="type" name="type" defaultValue={input.type}><option value="">Semua jenis</option>{facilityTypes.map(t => <option key={t} value={t}>{typeLabel[t]}</option>)}</select></div>
    <button className="button primary" type="submit">Cari</button><Link className="button secondary" href={action}>Reset</Link>
  </form>;
}

export function FacilityCard({ row, index = 0 }: { row: DirectoryRow; index?: number }) {
  return <Reveal as="article" className="info-card facility-card" delay={revealDelay(index)}>
    <div className="card-top"><span className="type-label">{typeLabel[row.type]}</span></div>
    <h3><Link href={`/fasilitas/detail?id=${row.id}`}>{row.name}</Link></h3>
    <p>{row.address}</p><p className="small-note">Kecamatan {row.district}</p>
    <p>{row.services.length ? row.services.slice(0, 4).map(s => s.name).join(" · ") : "Informasi layanan belum tersedia."}</p>
    {row.services.length > 4 && <p className="small-note">{row.services.length} layanan tercatat. Lihat daftar lengkap pada detail fasilitas.</p>}
    <Link className="text-link" href={`/fasilitas/detail?id=${row.id}`}>Lihat informasi fasilitas →</Link>
  </Reveal>;
}

export function Unavailable() {
  return <section className="migration-status" role="status"><h2>Data sementara belum dapat diakses</h2><p>Informasi belum dapat dimuat. Silakan coba kembali beberapa saat lagi.</p></section>;
}

export function Pagination({ input, pages, action }: { input: Filters; pages: number; action: string }) {
  function href(page: number) { return `${action}?${new URLSearchParams({ q: input.q, district: input.district, type: input.type, page: String(page) })}`; }
  return <nav aria-label="Halaman hasil" className="migration-pagination">
    {input.page > 1 && <Link href={href(input.page - 1)}>← Sebelumnya</Link>}
    <span>Halaman {input.page} · {pages} halaman hasil</span>
    {input.page < pages && <Link href={href(input.page + 1)}>Berikutnya →</Link>}
  </nav>;
}
