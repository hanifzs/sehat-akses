import Link from "next/link";
import { redirect } from "next/navigation";
import { formToken } from "@/server/csrf";
import { currentUser } from "@/server/session-read";
import { MutationForm } from "@/components/mutation-form";
import { Field, Confirm } from "@/components/forms";
import { Unavailable } from "@/components/catalog";

export const dynamic = "force-dynamic";
export default async function RegisterPage() {
  const user = await currentUser(); if (user) redirect(`/dashboard/${user.role}`);
  let token = ""; try { token = await formToken(); } catch { /* no insecure fallback */ }
  return <section className="container migration-page"><div className="auth-card"><span className="eyebrow">AKUN PASIEN</span><h1>Mulai dengan akses yang lebih mudah.</h1><p>Buat akun Pasien, lalu pilih layanan dan ambil nomor Antrean Sehat Akses. Nama akun menjadi nama pada tiket dan dapat dilihat admin serta petugas yang ditugaskan, bukan publik. Antrean ini hanya internal aplikasi, bukan pendaftaran resmi fasilitas. Untuk pengujian, gunakan nama fiktif; jangan masukkan informasi medis pribadi.</p>
    {token ? <MutationForm action="daftar" token={token} submit="Buat akun pasien"><Field name="name" label="Nama" autoComplete="name" maxLength={120} /><Field name="email" label="Email" type="email" autoComplete="email" maxLength={190} /><Field name="password" label="Password baru" type="password" autoComplete="new-password" /><small>Minimal 10 karakter dengan huruf dan angka, maksimal 72 byte. Password manager dan paste diperbolehkan.</small><Field name="password_confirmation" label="Konfirmasi password" type="password" autoComplete="new-password" /><Confirm label="Saya menyetujui pembuatan akun pasien." /></MutationForm> : <Unavailable />}
    <p>Sudah memiliki akun? <Link href="/masuk">Masuk</Link></p></div></section>;
}
