import { NavigationLink as Link } from "./navigation-link";
import type { Role } from "@/domain/session";

export function Workspace({ user, title, children, className = "" }: { user: { role: Role; name: string }; title: string; children: React.ReactNode; className?: string }) {
  const admin = user.role === "admin";
  return <div className={`container migration-page workspace role-${user.role} ${user.role === "pasien" ? "patient-workspace" : ""} ${className}`}>
    {user.role !== "pasien" && <aside className="workspace-sidebar" aria-label="Navigasi pengelola"><strong>Sehat Akses</strong><p><span className="phase-badge">{user.role.toUpperCase()}</span></p>
      <nav><Link href={`/dashboard/${user.role}`}>Beranda</Link>
        {admin ? <><Link href="/kelola/facilities">Fasilitas</Link><Link href="/kelola/categories">Kategori Layanan</Link><Link href="/kelola/services">Layanan</Link><Link href="/kelola/antrean">Antrean Pasien</Link><Link href="/kelola/akun">Akun &amp; penugasan</Link><Link href="/kelola/laporan">Laporan</Link><Link href="/aktivitas">Aktivitas &amp; Undo</Link><Link href="/struktur-data">Ringkasan pengelolaan</Link><Link href="/hubungan">Hubungan Fasilitas</Link></> : <Link href="/operasional">Antrean Pasien</Link>}
        <Link href="/profil">Profil &amp; keamanan</Link>{admin ? <Link href="/fasilitas">Direktori publik</Link> : <Link href="/riwayat">Riwayat</Link>}
      </nav></aside>}
    <section className="workspace-content"><span className="eyebrow">{user.role.toUpperCase()} · RUANG KERJA</span><h1>{title}</h1>{children}</section>
  </div>;
}
