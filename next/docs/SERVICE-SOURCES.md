# Sumber layanan fasilitas — diperiksa 6 Desember 2026

## Hasil publikasi

**53 informasi layanan** ditambahkan ke fasilitas yang sudah ada, bukan fasilitas
baru: RSUD R.T. Notopuro Sidoarjo (423) **24**, Puskesmas Taman Sidoarjo (424)
**23**, Klinik Medis Gelora Sidoarjo (426) **6**. Halaman `/layanan`, detail
fasilitas, pencarian nama layanan dan kartu beranda menggunakan baris database
yang sama. Nama fasilitas, alamat, telepon, koordinat dan jam tidak ditimpa.

| Fasilitas | Sumber pihak pertama yang dibaca | Ruang lingkup |
|---|---|---|
| RSUD R.T. Notopuro | [Standar pelayanan](https://rsudrtnotopuro.sidoarjokab.go.id/pages/standar-pelayanan) | Pilihan 24 jenis layanan klinis/penunjang; bukan klaim seluruh unit, seluruh spesialisasi atau jadwal dokter. |
| Puskesmas Taman | [Daftar layanan](https://puskesmastaman.sidoarjokab.go.id/?page=layanan) | Seluruh 23 judul pada indeks layanan, termasuk umum, gigi, KIA, imunisasi, MTBS, TB, UGD, farmasi, laboratorium, rawat inap, gizi, rujukan dan layanan lainnya. |
| Klinik Medis Gelora | [Profil akun fasilitas](https://www.threads.com/@klinikmedisgelora) | Bio menyebut poli umum, gigi, KIA dan imunisasi. Identitas akun sesuai handle pada [halaman kontak fasilitas](https://linktr.ee/klinikmedisgelora), yang juga dipakai sebagai sumber lokasi sebelumnya. |
| Klinik Medis Gelora | [Publikasi Pap Smear, 19 November 2026](https://www.threads.com/@klinikmedisgelora/post/Df6_L4WDN5O) | Publikasi pemeriksaan Pap Smear; tidak menyalin klaim bebas biaya atau persyaratan BPJS sebagai jaminan. |
| Klinik Medis Gelora | [Kontak fasilitas](https://linktr.ee/klinikmedisgelora) | Tautan “Konsultasi Online (WhatsApp)” dipublikasikan oleh fasilitas. |

Daftar lengkap nama, ringkasan, kategori editorial, URL dan petikan pendukung
tersimpan di `scripts/data/verified-services-20261206.ts`. Ringkasan diparafrase
secara terbatas; tidak menambahkan dokter, alat, biaya, estimasi waktu, kapasitas,
jam praktik, hak asuransi atau tindakan yang tidak disebut sumber. Tidak
menggunakan rating/direktori umum untuk menyimpulkan layanan klinis.

Tanggal “Diperiksa” adalah tanggal pembacaan sumber publik, bukan hasil survei,
sertifikasi atau konfirmasi operasional langsung. Jadwal, syarat dan ketersediaan
harian harus dikonfirmasi kepada fasilitas. Kategori adalah pengelompokan
editorial Sehat Akses, bukan struktur resmi organisasi fasilitas.

## Informasi tidak sama dengan pemesanan

**Pembaruan keputusan pemilik:** setelah batch sumber ini, pemilik secara
eksplisit menyetujui **15 pendaftaran internal per layanan/hari**. Kuota telah
diaktifkan pada 53 layanan, dengan label Antrean Sehat Akses dan tanpa klaim
integrasi resmi. Uraian NULL di bawah adalah kondisi saat impor, bukan kondisi
aktif terakhir. Lihat [INTERNAL-QUEUES.md](INTERNAL-QUEUES.md).

Tidak ditemukan bukti kuota yang ditetapkan pengelola untuk antrean **melalui
Sehat Akses**. Tidak ada integrasi resmi pemesanan dengan ketiga fasilitas.
Karena itu seluruh 53 baris baru memakai `dailyCapacity = NULL`, bukan kuota
contoh 30/0. Layanan tetap aktif sebagai informasi dengan `isDemo = false`,
`sourceUrl` dan `verifiedAt`; tidak ada pemindahan layanan arsip.

- Migration `202612060001_information_services` hanya melepas NOT NULL/default
  kolom kapasitas. Tidak mengubah satu pun nilai kapasitas lama, FK, indeks,
  batas positif/range atau riwayat. Tidak menambah tabel/kolom baru.
- Validator/editor menerima kosong sebagai informasi tanpa antrean. Nilai
  terisi tetap harus 1–10000. Kuota baru harus ditetapkan pengelola untuk layanan
  yang benar-benar dioperasikan melalui aplikasi, bukan ditebak dari nama poli.
- `book` menolak kapasitas NULL dengan 409 **sebelum** menulis tiket/counter.
  Halaman konfirmasi tidak merender form booking untuk layanan tersebut.
- Detail dan daftar layanan menampilkan sumber/tanggal serta keterangan
  pendaftaran melalui fasilitas, tanpa tombol yang mengesankan antrean resmi.
- Booking, FIFO Queue, Stack undo, LinkedList search, Tree/Recursion kategori,
  Graph dan otorisasi tetap terimplementasi dan diuji pada fixture terisolasi.

## Cara penerapan dan bukti

Importer `scripts/lib/import-researched-services.ts` admin-only, atomik dan
idempotent: mengecek identitas/status/versi fasilitas, membuat 8 kategori baru
(1 induk + 7 anak), lalu membuat layanan serta audit dalam transaksi sama.
Benturan data yang berbeda ditolak, bukan ditimpa. Identitas, kuota, arsip dan
histori lama tidak diubah. Snapshot sebelum schema/import dan receipt ID baru
disimpan privat; tidak masuk Git/Vercel. Tidak ada password yang diubah.

Penerapan schema → deployment pembaca baru → import berhasil. Seluruh baris
katalog lama, fasilitas, tiket, counter, assignment dan hubungan dibandingkan
sebelum/sesudah dan identik. Jangan mengisi NULL secara massal dengan angka
agar bisa rollback; pertahankan arti “belum tersedia untuk booking”.

Verifikasi batch sumber sebelum pengaktifan antrean internal: **146/146** unit/integration/SQL, build/typecheck,
**146 HTTP + 1116 browser** lokal, dan **94 HTTPS + 1392 browser** staging,
empat viewport/tiga role. Staging juga memeriksa metadata 53 layanan, filter
tiap jenis fasilitas, halaman hasil ke-5, serta konfirmasi tanpa form booking.
Tidak melakukan mutasi antrean pada fasilitas nyata untuk pengujian.

```powershell
npm.cmd exec tsx -- scripts/verify-staging.ts private/staging-runtime.private.env private/staging-access.private.json --catalog-only --live-map --verified-services
```
