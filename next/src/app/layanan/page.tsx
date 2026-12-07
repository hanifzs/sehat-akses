import Link from "next/link";
import { filters, safeSourceUrl, type SearchInput } from "@/domain/catalog";
import { readServices } from "@/server/catalog-read";
import { SearchForm, Pagination, Unavailable } from "@/components/catalog";
import { Reveal } from "@/components/reveal";
import { revealDelay } from "@/domain/motion";

export const dynamic = "force-dynamic";
export default async function ServicesPage({ searchParams }: { searchParams: Promise<SearchInput> }) {
  let input;
  try { input = filters(await searchParams); } catch { return <div className="container migration-page"><h1>Filter tidak valid</h1><Link href="/layanan">Reset pencarian</Link></div>; }
  let data: Awaited<ReturnType<typeof readServices>> | null = null;
  try { data = await readServices(input); } catch { /* no invented services */ }
  return <section className="container migration-page"><span className="eyebrow">KATEGORI &amp; LAYANAN</span><h1>Kenali layanan yang tersedia</h1><SearchForm input={input} action="/layanan" />
    {!data ? <Unavailable /> : <><p>{data.total} layanan sesuai pencarian</p><div className="card-grid">{data.services.map((row, index) => <Reveal as="article" className="info-card" key={String(row.id)} delay={revealDelay(index)}>
      <h2>{row.name}</h2><p>{row.categoryPath}</p><p>{row.description}</p><Link href={`/fasilitas/detail?id=${row.facility.id}`}>{row.facility.name} →</Link>{safeSourceUrl(row.sourceUrl) && <p className="small-note"><a href={row.sourceUrl!} target="_blank" rel="noopener noreferrer">Sumber layanan ↗</a>{row.verifiedAt && <> · Diperiksa {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(row.verifiedAt)}</>}</p>}{row.dailyCapacity === null ? <p className="small-note">Pendaftaran melalui fasilitas. Antrean di Sehat Akses belum tersedia.</p> : <p className="small-note">Batas internal Antrean Sehat Akses: {row.dailyCapacity} pendaftaran per layanan per hari. Bukan kuota resmi fasilitas.</p>}
    </Reveal>)}</div>{!data.services.length && <p className="empty-state">Belum ada layanan yang sesuai.</p>}<Pagination input={input} pages={data.pages} action="/layanan" /></>}
  </section>;
}
