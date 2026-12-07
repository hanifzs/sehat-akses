import Link from "next/link";

export default function GuidePage() {
  return <section className="container migration-page"><span className="eyebrow">PANDUAN PENGGUNAAN</span><h1>Panduan Sehat Akses</h1><div className="info-card">
    <ol><li><Link href="/daftar">Buat akun pasien</Link> dengan nama, email dan password, lalu masuk. Untuk pengujian gunakan identitas fiktif.</li><li>Cari fasilitas dan periksa informasi layanan serta sumbernya.</li><li>Pilih layanan dan tanggal antrean aplikasi, lalu konfirmasikan. Nama pasien otomatis mengikuti akun; nama tidak ditampilkan ke publik.</li><li>Nomor, tanggal dan status muncul pada tiket serta riwayat pasien. Admin melihat daftar melalui menu Antrean Pasien; petugas hanya menangani fasilitas yang ditugaskan.</li></ol>
    <p>Nomor tidak dibuat hanya dengan membuka detail. Booking dibatasi hari ini sampai tujuh hari ke depan (Asia/Jakarta), tanpa janji waktu tunggu.</p>
  </div></section>;
}
