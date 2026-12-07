import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/server/session-read";
import { formToken } from "@/server/csrf";
import { MutationForm } from "@/components/mutation-form";
import { LoginFields } from "@/components/login-fields";
import { roles, type Role } from "@/domain/session";
import { Unavailable } from "@/components/catalog";
import type { SearchInput } from "@/domain/catalog";
import { facilitySearchIntent, loginDestination, type FacilitySearchIntent } from "@/domain/login-flow";
import { Hidden } from "@/components/forms";
import { MedicalIllustration } from "@/components/medical-illustration";

export const dynamic = "force-dynamic";
export default async function LoginPage({ searchParams }: { searchParams: Promise<SearchInput> }) {
  const query = await searchParams;
  let intent: FacilitySearchIntent | null = null, invalidSearch = false;
  try { intent = facilitySearchIntent(query); } catch { invalidSearch = true; }
  const user = await currentUser(); if (user) redirect(loginDestination(user.role, intent));
  let token = ""; try { token = await formToken(); } catch { /* security configuration unavailable */ }
  const { peran } = query;
  const selectedRole = typeof peran === "string" && roles.includes(peran as Role) ? peran as Role : "pasien";
  return <section className="container migration-page login-page reference-login"><div className="login-shell">
    <aside className="login-story" aria-label="Tentang akses akun Sehat Akses">
      <Link href="/" className="login-story-brand"><span className="login-brand-cross" aria-hidden="true"><svg viewBox="0 0 46 46" width="46" height="46" focusable="false"><rect width="46" height="46" rx="13" fill="#fff" /><path d="M18 9h10v9h9v10h-9v9H18v-9H9V18h9Z" fill="#0b807b" /></svg></span><span>SehatAkses</span></Link>
      <div className="login-story-copy"><span className="login-story-eyebrow">UNTUK WARGA SIDOARJO</span><h2>Layanan kesehatan<br /><span>lebih mudah.</span></h2><p>Cari fasilitas dan pantau antrean.</p></div>
      <div className="login-story-visual"><MedicalIllustration compact /></div>
    </aside>
    <div className="login-panel"><span className="eyebrow">AKUN SEHAT AKSES</span><h1>Masuk ke SehatAkses</h1>
      {intent && <p className="login-search-context" role="status">Pencarian Anda tersimpan. Masuk sebagai Pasien untuk melanjutkan{intent.q ? `: “${intent.q}”` : ""}{intent.district ? ` · ${intent.district}` : ""}.</p>}
      {invalidSearch && <p role="alert">Filter pencarian tidak valid. Anda tetap dapat masuk atau mengulangi pencarian melalui direktori.</p>}
      {token ? <MutationForm action="masuk" token={token} className="login-form" submit="Masuk →">{intent && <><Hidden name="after_login" value={intent.after_login} /><Hidden name="q" value={intent.q} /><Hidden name="district" value={intent.district} /></>}<LoginFields selectedRole={selectedRole} /></MutationForm> : <Unavailable />}
      <p className="login-register">Belum punya akun? <Link href="/daftar">Daftar sebagai pasien</Link></p><Link className="login-back" href="/fasilitas">Jelajahi direktori tanpa masuk →</Link>
    </div>
  </div></section>;
}
