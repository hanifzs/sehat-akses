# Pengumpulan proyek Struktur Data

## Masalah, tujuan, dan solusi

Sehat Akses membantu pengguna menemukan informasi fasilitas/layanan kesehatan
di Kabupaten Sidoarjo dan mengelola pendaftaran antrean internal aplikasi.
Informasi yang tersebar dan pencatatan antrean merupakan masalah yang dituju.
Pengguna terdiri dari Pasien, Petugas fasilitas, dan Admin.

Tujuannya mendukung **SDG 3 — Kehidupan Sehat dan Sejahtera**, melalui akses
informasi layanan dan alur antrean yang lebih tertata. Ini kontribusi fitur,
bukan bukti peningkatan hasil kesehatan atau pengurangan waktu tunggu yang
belum diukur. Aplikasi tidak terintegrasi dengan antrean resmi fasilitas.

## Source dan dokumentasi GitHub

- Repository: https://github.com/hanifzs/sehat-akses (publik).
- Website yang dapat dicoba: <https://sehat-akses-staging.vercel.app/>.
- Login: <https://sehat-akses-staging.vercel.app/masuk>.
- Akun uji untuk dosen: [`AKUN-UJI.md`](AKUN-UJI.md). Kredensial diberikan
  pemilik untuk dipublikasikan pada 30 Desember 2026; termasuk akun Admin yang
  dapat mengubah data/akun. Baca peringatan akses publik pada halaman tersebut.
- Implementasi terkini: [`../next/`](../next/README.md).
- Instalasi dan konfigurasi: [`../next/README.md`](../next/README.md#jalankan-lokal).
- Stack, Queue, Linked List, Rekursif, Tree, Graph dan bukti penggunaannya:
  [`ASSESSMENT.md`](../next/docs/ASSESSMENT.md).
- Operasi dan kompleksitas waktu/ruang:
  [`STRUCTURES.md`](../next/docs/STRUCTURES.md).
- Pengujian dan batas verifikasi: [`TESTING.md`](../next/docs/TESTING.md).
- Sumber fasilitas/layanan: [`SERVICE-SOURCES.md`](../next/docs/SERVICE-SOURCES.md)
  dan [`MAP-SOURCES.md`](../next/docs/MAP-SOURCES.md).
- Source PHP/MySQL lama dipertahankan di luar `next/`; gunakan panduan sesuai versi.

Repository publik dapat diakses tanpa login GitHub. File privat tetap tidak
disertakan: jangan mengunggah `.env`, `private/`, token, password di luar
akun uji yang secara eksplisit dipublikasikan di `AKUN-UJI.md`, dump database,
sesi, log atau data pribadi. Template `.env.example` hanya berisi
placeholder. Dependency/build tidak disertakan; jalankan instalasi sesuai README.

Sertakan link website dan halaman akun uji pada **LMS** agar dosen bisa masuk.
Perubahan repository ini tidak otomatis memperbarui pengumpulan di LMS.

## Luaran lain sesuai lembar penilaian

Status terkini **10 Desember 2026**: kelima luaran sudah tersedia. Source dan
dokumentasi ada di repository publik di atas; tiga luaran berikut sudah
disiapkan oleh kelompok:

- Video demo/presentasi telah diunggah ke YouTube:
  <https://youtu.be/n1mLUxfHbzY>.
- Artikel proyek PDF: **“Pengembangan SehatAkses sebagai Sistem Informasi
  Pencarian dan Pemetaan Fasilitas Kesehatan Berbasis Web di Kabupaten
  Sidoarjo”**, file yang disubmit bernama *Artikel SehatAkses Final.pdf*.
- Bukti submit artikel: screenshot workflow jurnal **Jurnal Teknologi
  Informasi dan Komputer (JUTIK)**, submission **6338** (*Thalita et al.*),
  file 20836 dan tanggal **8 Desember 2026**.

Media tujuan mengikuti instruksi dosen dan menyebut minimal terindeks Sinta.
Isi identitas dan kontribusi anggota sesuai pekerjaan sebenarnya; cantumkan
atribusi pustaka, template atau kode pihak lain yang digunakan.
