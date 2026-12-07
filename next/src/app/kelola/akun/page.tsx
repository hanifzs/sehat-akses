import Link from "next/link";
import { requireUser } from "@/server/session-read";
import { database } from "@/server/db";
import { formToken } from "@/server/csrf";
import { Workspace } from "@/components/workspace";
import { MutationForm } from "@/components/mutation-form";
import { Field, Confirm, Hidden } from "@/components/forms";
import { roles } from "@/domain/session";
import type { SearchInput } from "@/domain/catalog";
import { id } from "@/domain/validation";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export default async function AccountsPage({ searchParams }: { searchParams: Promise<SearchInput> }) {
  const user = await requireUser("admin"), token = await formToken(), db = database(), input = await searchParams;
  const fields = { id: true, name: true, email: true, role: true, isActive: true, rowVersion: true } as const;
  const current = typeof input.id === "string" ? await db.user.findUnique({ where: { id: id(input.id) }, select: { ...fields, assignments: { include: { facility: { select: { name: true } } } } } }) : null;
  if (input.id && !current) notFound();
  const facilities = await db.facility.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  if (current || input.baru === "1") return <Workspace user={user} title={current ? `Kelola akun ${current.name}` : "Tambah akun"}><Link href="/kelola/akun">← Semua akun</Link><section className="info-card"><h2>{current ? "Data akun" : "Akun baru"}</h2><p>Konfirmasi perubahan dengan password admin yang sedang masuk, bukan password akun yang dikelola.</p><MutationForm action="akun" token={token}>
    <Hidden name="action" value={current ? "update" : "create"} />{current && <><Hidden name="id" value={current.id} /><Hidden name="row_version" value={current.rowVersion} /></>}
    <Field name="name" label="Nama" value={current?.name} maxLength={120} /><Field name="email" label="Email" value={current?.email} type="email" maxLength={190} />
    <div className="form-field"><label htmlFor="role">Peran</label><select name="role" id="role" defaultValue={current?.role ?? "pasien"}>{roles.map(role => <option key={role}>{role}</option>)}</select></div>
    <div className="form-field"><label htmlFor="is_active">Status</label><select id="is_active" name="is_active" defaultValue={current?.isActive === false ? "0" : "1"}><option value="1">Aktif</option><option value="0">Nonaktif</option></select></div>
    {!current && <><Field name="password" label="Password awal privat" type="password" autoComplete="new-password" /><Field name="password_confirmation" label="Konfirmasi password awal" type="password" autoComplete="new-password" /></>}
    <Field name="current_password" label="Password admin Anda untuk konfirmasi" type="password" autoComplete="current-password" /><Confirm />
  </MutationForm></section>
  {current && current.id !== user.id && <section className="info-card account-password-panel" aria-labelledby="account-password-title"><h2 id="account-password-title">Ganti password akun</h2><p>Atur password baru untuk {current.name}. Gunakan minimal 10 karakter dengan huruf dan angka (maksimal 72 byte). Semua sesi akun ini akan diakhiri; riwayat tetap tersimpan.</p><MutationForm action="akun" token={token} submit="Simpan password baru">
    <Hidden name="action" value="password" /><Hidden name="id" value={current.id} /><Hidden name="row_version" value={current.rowVersion} />
    <Field name="password" label="Password baru untuk akun ini" type="password" autoComplete="new-password" /><Field name="password_confirmation" label="Ulangi password baru" type="password" autoComplete="new-password" />
    <p>Kolom berikut meminta password admin yang sedang masuk, bukan password pasien.</p><Field name="current_password" label="Password admin Anda untuk konfirmasi" type="password" autoComplete="current-password" /><Confirm label="Saya mengonfirmasi penggantian password dan pengakhiran semua sesi akun ini." />
  </MutationForm></section>}
  {current && current.id !== user.id && <details className="info-card"><summary>Hapus akun tanpa riwayat</summary><MutationForm action="akun" token={token} submit="Hapus akun"><Hidden name="action" value="delete" /><Hidden name="id" value={current.id} /><Hidden name="row_version" value={current.rowVersion} /><p>FK melindungi akun yang memiliki riwayat/penugasan. Nonaktifkan bila riwayat perlu dipertahankan.</p><Field name="current_password" label="Password admin Anda" type="password" autoComplete="current-password" /><Confirm /></MutationForm></details>}
  {current?.role === "petugas" && <section className="info-card"><h2>Penugasan fasilitas</h2>{current.assignments.map(row => <MutationForm action="akun" token={token} submit={`Cabut: ${row.facility.name}`} key={String(row.id)}><Hidden name="action" value="unassign" /><Hidden name="id" value={current.id} /><Hidden name="row_version" value={current.rowVersion} /><Hidden name="facility_id" value={row.facilityId} /><Field name="current_password" label="Password admin untuk pencabutan" type="password" /><Confirm /></MutationForm>)}
    <MutationForm action="akun" token={token} submit="Tambah penugasan"><Hidden name="action" value="assign" /><Hidden name="id" value={current.id} /><Hidden name="row_version" value={current.rowVersion} /><label>Fasilitas <select name="facility_id" required>{facilities.map(row => <option key={String(row.id)} value={String(row.id)}>{row.name}</option>)}</select></label><Field name="current_password" label="Password admin Anda" type="password" autoComplete="current-password" /><Confirm /></MutationForm>
  </section>}
  </Workspace>;
  const q = typeof input.q === "string" ? input.q.slice(0, 120) : "";
  const page = typeof input.page === "string" && /^[1-9][0-9]{0,5}$/.test(input.page) ? Number(input.page) : 1;
  const users = await db.user.findMany({ where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } : {}, select: fields, orderBy: { id: "asc" }, skip: (page - 1) * 30, take: 31 });
  return <Workspace user={user} title="Akun & penugasan">{input.password_diperbarui === "1" && <p className="migration-status" role="status">Password akun berhasil diperbarui. Semua sesi akun tersebut telah diakhiri. Sampaikan password baru secara privat kepada pemilik akun.</p>}<Link className="button primary" href="/kelola/akun?baru=1">Tambah akun +</Link><p>Registrasi publik hanya pasien. Perubahan akun memerlukan reautentikasi admin dan versi formulir terkini.</p><form method="get" className="migration-search"><label>Cari nama/email <input name="q" type="search" maxLength={120} defaultValue={q} /></label><button className="button secondary">Cari</button></form><div className="table-scroll"><table><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{users.slice(0, 30).map(row => <tr key={String(row.id)}><td>{row.name}</td><td>{row.email}</td><td>{row.role}</td><td>{row.isActive ? "Aktif" : "Nonaktif"}</td><td>{row.id === user.id ? <Link href="/profil">Profil saya</Link> : <Link href={`/kelola/akun?id=${row.id}`}>Kelola</Link>}</td></tr>)}</tbody></table></div><nav className="migration-pagination" aria-label="Halaman akun">{page > 1 && <Link href={`?${new URLSearchParams({ q, page: String(page - 1) })}`}>← Sebelumnya</Link>}<span>Halaman {page}</span>{users.length > 30 && <Link href={`?${new URLSearchParams({ q, page: String(page + 1) })}`}>Berikutnya →</Link>}</nav></Workspace>;
}
