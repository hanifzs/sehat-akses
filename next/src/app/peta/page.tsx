import { FacilityMap } from "@/components/facility-map";
import { Unavailable } from "@/components/catalog";
import { readMarkers } from "@/server/catalog-read";
import "leaflet/dist/leaflet.css";
import { readDirectory } from "@/server/catalog-read";
import { filters } from "@/domain/catalog";
import Link from "next/link";

export const dynamic = "force-dynamic";
export default async function MapPage() {
  let markers: Awaited<ReturnType<typeof readMarkers>> | null = null;
  let catalog: Awaited<ReturnType<typeof readDirectory>> | null = null;
  try { [markers, catalog] = await Promise.all([readMarkers(), readDirectory(filters({}))]); } catch { /* no geographic fallback */ }
  return <section className="container migration-page"><span className="eyebrow">LOKASI &amp; SUMBER</span><h1>Peta fasilitas kesehatan</h1>
    {catalog?.facilities.some(row => row.isDemo) && <section className="info-card"><h2>Daftar fasilitas tanpa lokasi</h2><p>Urutan kartu di bawah hanya daftar dari database. Dapat digunakan tanpa internet peta.</p><div className="card-grid">{catalog.facilities.filter(row => row.isDemo).map(row => <article key={String(row.id)}><h3>{row.name}</h3><Link href={`/fasilitas/detail?id=${row.id}`}>Lihat informasi →</Link></article>)}</div></section>}
    {markers === null ? <Unavailable /> : <FacilityMap markers={markers} />}
    {catalog && catalog.facilities.some(row => !markers?.some(marker => marker.id === String(row.id))) && <section className="section"><h2>Fasilitas tanpa pin lokasi</h2><p>Koordinat fasilitas berikut belum tersedia atau belum diperiksa.</p><ul>{catalog.facilities.filter(row => !markers?.some(marker => marker.id === String(row.id))).map(row => <li key={String(row.id)}><Link href={`/fasilitas/detail?id=${row.id}`}>{row.name}</Link> — {row.district}</li>)}</ul></section>}
  </section>;
}
