import Link from "next/link";
export default function ForbiddenPage() {
  return <section className="container migration-page"><h1>Akses ditolak</h1><p>Halaman ini hanya tersedia untuk peran yang berwenang.</p><Link href="/">Kembali ke beranda</Link></section>;
}
