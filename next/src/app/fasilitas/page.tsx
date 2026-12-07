import type { Metadata } from "next";
import { filters, type SearchInput } from "@/domain/catalog";
import { readDirectory } from "@/server/catalog-read";
import { FacilityCard, SearchForm, Pagination, Unavailable } from "@/components/catalog";

export const metadata: Metadata = { title: "Fasilitas kesehatan" };
export const dynamic = "force-dynamic";

export default async function FacilitiesPage({ searchParams }: { searchParams: Promise<SearchInput> }) {
  const raw = await searchParams;
  let input;
  try { input = filters(raw); } catch { return <section className="container migration-page"><h1>Filter tidak valid</h1><p>Gunakan satu nilai pencarian, jenis fasilitas, dan kecamatan yang sesuai.</p><a href="/fasilitas">Reset pencarian</a></section>; }
  let data: Awaited<ReturnType<typeof readDirectory>> | null = null;
  try { data = await readDirectory(input); } catch { /* no mock database */ }
  return <section className="container migration-page"><span className="eyebrow">DIREKTORI SIDOARJO</span><h1>Fasilitas kesehatan</h1><p>Temukan informasi fasilitas dan layanannya.</p>
    <SearchForm input={input} />
    {!data ? <Unavailable /> : <><p>{data.total} fasilitas sesuai pencarian</p><div className="card-grid facility-grid">{data.facilities.map((row, index) => <FacilityCard key={String(row.id)} row={row} index={index} />)}</div>
      {!data.facilities.length && <p className="empty-state">Tidak ada fasilitas yang sesuai di halaman ini.</p>}<Pagination input={input} pages={data.pages} action="/fasilitas" /></>}
  </section>;
}
