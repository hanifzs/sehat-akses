import type { Metadata } from "next";
import Link from "next/link";
import "./migration.css";
import { currentUser } from "@/server/session-read";
import { formToken } from "@/server/csrf";
import { MutationForm } from "@/components/mutation-form";
import { NavigationLink } from "@/components/navigation-link";
import { HeaderScroll } from "@/components/header-scroll";
import { PageTransition } from "@/components/page-transition";
import { ToastViewport } from "@/components/toast";

export const metadata: Metadata = {
  title: { default: "Sehat Akses", template: "%s — Sehat Akses" },
  description: "Direktori fasilitas kesehatan Kabupaten Sidoarjo dan informasi antrean.",
  icons: { icon: "/assets/images/logo.svg" },
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  let viewer: Awaited<ReturnType<typeof currentUser>> = null, token = "";
  try { viewer = await currentUser(); if (viewer) token = await formToken(); } catch { /* private routes fail closed in their own guard */ }
  return <html lang="id"><head>
    {/* Original styles/assets retained; the final layer follows the supplied reference. */}
    <link rel="stylesheet" href="/assets/vendor/bootstrap/bootstrap.min.css" />
    {["bootstrap-bridge", "app", "account", "catalog", "journey", "mint-theme", "reference-theme", "patient", "reference-refresh", "staff-desk", "navigation", "motion", "patient-home"].map(name =>
      <link key={name} rel="stylesheet" href={`/assets/css/${name}.css`} />)}
    <noscript><style>{`[data-reveal="pending"]{opacity:1!important;transform:none!important}`}</style></noscript>
  </head><body className="reference-refresh">
    <a className="skip-link" href="#konten">Lewati ke konten utama</a>
    <HeaderScroll />
    <div className="notice-bar"><div className="container">Kabupaten Sidoarjo</div></div>
    <header className="site-header"><div className="container header-inner">
      <Link className="brand" href={viewer ? `/dashboard/${viewer.role}` : "/"}><img src="/assets/images/logo.svg" width="42" height="42" alt="" /><span>Sehat<span className="brand-accent">Akses</span><small>INFORMASI FASILITAS KESEHATAN</small></span></Link>
      {viewer?.role === "pasien" ? <nav className="navigation migration-navigation patient-account-nav" aria-label="Akun pasien"><span className="phase-badge">PASIEN</span><NavigationLink href="/profil">{viewer.name}</NavigationLink>{token && <MutationForm action="keluar" token={token} submit="Keluar" />}</nav> : <nav className="navigation migration-navigation" aria-label="Navigasi utama">
        {!viewer && <><NavigationLink href="/">Beranda</NavigationLink><NavigationLink href="/fasilitas">Fasilitas kesehatan</NavigationLink><NavigationLink href="/layanan">Layanan</NavigationLink><NavigationLink href="/peta">Peta</NavigationLink></>}
        {viewer ? <><NavigationLink className="nav-account" href={`/dashboard/${viewer.role}`}>Dashboard</NavigationLink>{token && <MutationForm action="keluar" token={token} submit="Keluar" />}</> : <NavigationLink className="nav-account" href="/masuk">Masuk / Daftar →</NavigationLink>}
      </nav>}
    </div>{viewer?.role === "pasien" && <nav className="container patient-section-nav" aria-label="Navigasi pasien"><NavigationLink href="/dashboard/pasien">Beranda</NavigationLink><NavigationLink href="/fasilitas">Fasilitas kesehatan</NavigationLink><NavigationLink href="/layanan">Layanan</NavigationLink><NavigationLink href="/antrean">Antrean saya</NavigationLink><NavigationLink href="/profil">Profil &amp; keamanan</NavigationLink></nav>}</header>
    <main id="konten"><PageTransition>{children}</PageTransition></main>
    <footer className="site-footer"><div className="container reference-footer-inner">
      <p>© SehatAkses · Informasi fasilitas kesehatan Kabupaten Sidoarjo</p>
      <nav className="footer-project-links" aria-label="Navigasi footer">{viewer?.role === "pasien" ? <><NavigationLink href="/dashboard/pasien">Beranda pasien</NavigationLink><NavigationLink href="/antrean">Antrean saya</NavigationLink><NavigationLink href="/profil">Profil</NavigationLink></> : <NavigationLink href="/">Beranda</NavigationLink>}<NavigationLink href="/fasilitas">Fasilitas</NavigationLink>{viewer?.role !== "pasien" && <NavigationLink href="/peta">Peta</NavigationLink>}<NavigationLink href="/cara-kerja">Bantuan</NavigationLink><NavigationLink href="/tentang">Tentang</NavigationLink></nav>
    </div></footer>
    <ToastViewport />
  </body></html>;
}
