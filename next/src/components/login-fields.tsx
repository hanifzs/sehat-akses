import type { Role } from "@/domain/session";
import { Field } from "./forms";

const options: { role: Role; name: string; description: string }[] = [
  { role: "admin", name: "Admin", description: "Kelola & pantau" },
  { role: "petugas", name: "Petugas", description: "Layani antrean" },
  { role: "pasien", name: "Pasien", description: "Cari & ambil nomor" },
];

function RoleIcon({ role }: { role: Role }) {
  return <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {role === "admin" ? <><path d="M12 3 4.5 6v5.5c0 4.2 2.7 7.5 7.5 9.5 4.8-2 7.5-5.3 7.5-9.5V6Z" /><path d="m8.5 12 2.3 2.3 4.7-4.7" /></> : role === "petugas" ? <><rect x="5" y="4.5" width="14" height="17" rx="2" /><rect x="9" y="2.5" width="6" height="4" rx="1" /><path d="M12 10v6m-3-3h6" /></> : <><circle cx="12" cy="7.5" r="3.5" /><path d="M5 21v-2.5a7 7 0 0 1 14 0V21" /><path d="M10 17h4" /></>}
  </svg>;
}

export function LoginFields({ selectedRole }: { selectedRole: Role }) {
  return <>
    <fieldset className="login-role-picker" aria-describedby="login-role-help">
      <legend>Pilih peran</legend>
      <div className="login-role-options">{options.map(option => <label className="login-role-option" key={option.role}>
        <input type="radio" name="login_role" value={option.role} defaultChecked={selectedRole === option.role} required />
        <span className="login-role-card"><span className="login-role-icon"><RoleIcon role={option.role} /></span><strong>{option.name}</strong><span className="login-role-selected" aria-hidden="true">✓</span></span>
      </label>)}</div>
    </fieldset>
    <p className="login-role-help" id="login-role-help">Gunakan akun sesuai peran yang dipilih. Email dan password tetap diperlukan.</p>
    <Field name="email" label="Email" type="email" autoComplete="username" maxLength={190} placeholder="Masukkan email Anda" />
    <Field name="password" label="Password" type="password" autoComplete="current-password" placeholder="Masukkan password" />
  </>;
}
