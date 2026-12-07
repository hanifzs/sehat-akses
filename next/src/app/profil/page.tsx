import { requireUser } from "@/server/session-read";
import { formToken } from "@/server/csrf";
import { Workspace } from "@/components/workspace";
import { MutationForm } from "@/components/mutation-form";
import { Field, Hidden, Confirm } from "@/components/forms";

export const dynamic = "force-dynamic";
export default async function ProfilePage() {
  const user = await requireUser(), token = await formToken();
  return <Workspace user={user} title="Profil & keamanan"><p>Perubahan memerlukan password saat ini. Semua sesi akan dicabut, lalu Anda diminta masuk kembali.</p><div className="migration-detail">
    <section className="info-card"><h2>Informasi akun</h2><MutationForm action="profil" token={token}><Hidden name="row_version" value={user.rowVersion} /><Field name="name" label="Nama" value={user.name} autoComplete="name" maxLength={120} /><Field name="email" label="Email" type="email" value={user.email} autoComplete="email" maxLength={190} /><Field name="current_password" label="Password saat ini" type="password" autoComplete="current-password" /><Confirm /></MutationForm></section>
    <section className="info-card"><h2>Ganti password</h2><MutationForm action="password" token={token} submit="Ganti password"><Hidden name="row_version" value={user.rowVersion} /><Field name="current_password" label="Password saat ini" type="password" autoComplete="current-password" /><Field name="password" label="Password baru" type="password" autoComplete="new-password" /><Field name="password_confirmation" label="Konfirmasi password baru" type="password" autoComplete="new-password" /><Confirm /></MutationForm></section></div></Workspace>;
}
