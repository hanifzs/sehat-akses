import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/server/session-read";
import { database } from "@/server/db";
import { formToken } from "@/server/csrf";
import { entity, catalogInput, publicServiceWhere } from "@/services/catalog";
import { id } from "@/domain/validation";
import { displayDescription, type SearchInput } from "@/domain/catalog";
import { categoryOutline } from "@/domain/catalog";
import { Workspace } from "@/components/workspace";
import { CatalogEditor, DeleteCatalogForm } from "@/components/catalog-editor";

export const dynamic = "force-dynamic";
const labels = { facilities: "Fasilitas", categories: "Kategori layanan", services: "Layanan" };
export default async function ManageCatalog({ params, searchParams }: { params: Promise<{ entity: string }>; searchParams: Promise<SearchInput> }) {
  const user = await requireUser("admin"), input = await searchParams, raw = (await params).entity;
  const aliases: Record<string, string> = { fasilitas: "facilities", kategori: "categories", layanan: "services" };
  if (aliases[raw]) redirect(`/kelola/${aliases[raw]}`);
  let kind; try { kind = entity(raw); } catch { notFound(); }
  const db = database(), token = await formToken();
  const [facilities, categoryRows] = await Promise.all([db.facility.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }), db.category.findMany({ orderBy: { id: "asc" } })]);
  const categories = categoryOutline(categoryRows).map(row => ({ id: row.id, name: row.path }));
  const editing = typeof input.id === "string" ? id(input.id) : null;
  if (editing || input.baru === "1") {
    const row = editing ? kind === "facilities" ? await db.facility.findUnique({ where: { id: editing } }) : kind === "categories" ? await db.category.findUnique({ where: { id: editing } }) : await db.healthService.findUnique({ where: { id: editing } }) : null;
    if (editing && !row) notFound();
    const editorInput = row ? catalogInput(kind, row) : {};
    return <Workspace user={user} title={`${editing ? "Ubah" : "Tambah"} ${labels[kind].toLowerCase()}`}><Link href={`/kelola/${kind}`}>← Daftar {labels[kind]}</Link><section className="info-card"><CatalogEditor kind={kind} token={token} input={row ? { ...editorInput, description: displayDescription(editorInput.description) } : {}} id={editing?.toString()} facilities={facilities} categories={categories.filter(row => row.id !== editing)} /></section>
      {row && <details className="info-card"><summary>Hapus {labels[kind].toLowerCase()}</summary><DeleteCatalogForm kind={kind} token={token} id={row.id} version={row.rowVersion} /></details>}
    </Workspace>;
  }
  const q = typeof input.q === "string" ? input.q.trim().slice(0, 120) : "";
  const page = typeof input.page === "string" && /^[1-9][0-9]{0,5}$/.test(input.page) ? Number(input.page) : 1;
  const status = input.status === "nonaktif" || input.status === "semua" ? input.status : "aktif";
  const serviceStatus = input.status === "publik" || input.status === "arsip" ? input.status : "semua";
  const where = q ? { name: { contains: q, mode: "insensitive" as const } } : {};
  const serviceWhere = serviceStatus === "publik" ? { ...publicServiceWhere, facility: { isActive: true } } : serviceStatus === "arsip" ? { facility: { isActive: false } } : {};
  const [rows, serviceCounts] = await Promise.all([
    kind === "facilities" ? db.facility.findMany({ where: { ...where, ...(status === "semua" ? {} : { isActive: status === "aktif" }) }, orderBy: { id: "asc" }, skip: (page - 1) * 30, take: 31 }) : kind === "categories" ? db.category.findMany({ where, orderBy: { id: "asc" }, skip: (page - 1) * 30, take: 31 }) : db.healthService.findMany({ where: { ...where, ...serviceWhere }, orderBy: { id: "asc" }, skip: (page - 1) * 30, take: 31, include: { facility: { select: { name: true, isActive: true } } } }),
    kind === "services" ? Promise.all([db.healthService.count(), db.healthService.count({ where: { ...publicServiceWhere, facility: { isActive: true } } }), db.healthService.count({ where: { facility: { isActive: false } } })]).then(([total, publik, arsip]) => ({ total, publik, arsip })) : null,
  ]);
  return <Workspace user={user} title={`Kelola ${labels[kind].toLowerCase()}`}><Link className="button primary" href={`/kelola/${kind}?baru=1`}>Tambah {labels[kind].toLowerCase()} +</Link><form className="migration-search" method="get"><label>Cari nama <input name="q" type="search" defaultValue={q} maxLength={120} /></label>{kind === "facilities" && <label>Status fasilitas <select name="status" defaultValue={status}><option value="aktif">Aktif</option><option value="nonaktif">Nonaktif</option><option value="semua">Semua</option></select></label>}{kind === "services" && <label>Tampilan <select name="status" defaultValue={serviceStatus}><option value="semua">Semua layanan</option><option value="publik">Tampil publik</option><option value="arsip">Fasilitas arsip</option></select></label>}<button className="button secondary">Cari</button></form>
    {kind === "facilities" && <p className="small-note">Menampilkan fasilitas {status === "semua" ? "aktif dan nonaktif" : status}. Fasilitas nonaktif tidak muncul di direktori publik; riwayatnya tetap tersimpan.</p>}
    {kind === "services" && serviceCounts && <p className="small-note">{serviceCounts.total} layanan tersimpan · {serviceCounts.publik} tampil di direktori publik · {serviceCounts.arsip} pada fasilitas arsip. Layanan fasilitas arsip tidak muncul di direktori publik, tetapi datanya tetap tersimpan.</p>}
    <div className="table-scroll"><table><caption>Daftar {labels[kind].toLowerCase()}</caption><thead><tr><th>ID</th><th>Nama</th>{kind === "facilities" && <th>Status</th>}{kind === "services" && <><th>Fasilitas</th><th>Tampil publik</th></>}<th>Versi</th><th>Aksi</th></tr></thead><tbody>{rows.slice(0, 30).map(row => <tr key={String(row.id)}><td>{String(row.id)}</td><td>{row.name}</td>{kind === "facilities" && <td>{"isActive" in row && row.isActive ? "Aktif" : "Nonaktif"}</td>}{kind === "services" && "facility" in row && <><td>{row.facility.name}{row.facility.isActive ? "" : " (arsip)"}</td><td>{row.isActive && row.facility.isActive && (row.isDemo || (row.sourceUrl && row.verifiedAt)) ? "Ya" : "Tidak"}</td></>}<td>{row.rowVersion}</td><td><Link href={`/kelola/${kind}?id=${row.id}`}>Ubah / hapus</Link></td></tr>)}</tbody></table></div>{!rows.length && <p>Belum ada data yang sesuai.</p>}
    <nav className="migration-pagination" aria-label="Halaman katalog">{page > 1 && <Link href={`/kelola/${kind}?${new URLSearchParams({ q, ...(kind === "facilities" ? { status } : kind === "services" ? { status: serviceStatus } : {}), page: String(page - 1) })}`}>← Sebelumnya</Link>}<span>Halaman {page}</span>{rows.length > 30 && <Link href={`/kelola/${kind}?${new URLSearchParams({ q, ...(kind === "facilities" ? { status } : kind === "services" ? { status: serviceStatus } : {}), page: String(page + 1) })}`}>Berikutnya →</Link>}</nav>
  </Workspace>;
}
