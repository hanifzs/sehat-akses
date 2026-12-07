# Penyesuaian SmartBin — batch 1

3 Desember 2026. Lanjutan proyek yang sudah mencapai tahap 6, bukan proyek baru
atau pernyataan bahwa seluruh roadmap SmartBin sudah selesai.

> Snapshot historis batch 1. Panel detail peta dan penyegaran dashboard/laporan
> kemudian ditambahkan melalui [UI-REFERENCE.md](UI-REFERENCE.md). Laboratorium
> enam tab operasi backend tetap belum selesai.

## Acuan PDF

`Contoh Web Struktur Data .pdf`, 21 halaman berupa gambar, telah dibaca secara
visual. PDF tetap di lokasi pengguna; tidak disalin ke aset publik.

| Halaman | Pola referensi | Adaptasi Sehat Akses |
| --- | --- | --- |
| 1–3 | Login multi-peran, statistik dan pengelolaan penugasan | Reuse autentikasi dan modul akun/penugasan, tidak membuat role dari input klien |
| 4–7 | Peta, popup, panel terpilih, filter/ringkasan | Peta Leaflet yang ada dipertahankan; panel detail menjadi batch berikutnya |
| 8–10 | Perangkat/sensor dan kontrol simulasi | Tidak menyalin sensor, MQTT, AI atau proses persampahan ke bisnis kesehatan |
| 11 | Direktori yang terhubung dengan peta/detail | Reuse direktori dan detail fasilitas, label sumber/DEMO tetap berlaku |
| 12–13 | Enam struktur, operasi, log dan visualisasi | Akses bukti dipindah ke admin sekarang; enam tab operasi backend belum selesai |
| 14–15 | Alur/status dan Graph berbobot | Panduan status sesuai QueueRules; Graph BFS/DFS tetap DEMO, tidak mengklaim rute tercepat/rujukan |
| 16–17 | Cara kerja dan penjelasan tahap proses | Halaman `/cara-kerja` baru dengan enam langkah, status, CTA dan FAQ |
| 18–21 | Dashboard petugas/warga dan riwayat | Reuse dashboard petugas/pasien; tidak menampilkan kalender atau angka layanan buatan |

Identitas visual tetap teal Sehat Akses, latar terang, garis tegas dan tipografi
sistem. Tidak menyalin logo, foto, angka, alamat atau identitas pengguna SmartBin.
Pola langkah/CTA dipakai sebagai panduan yang tidak mengunci navigasi pengguna.

## Selesai pada batch ini

- Inject AuthGuard ke StructureController: `/struktur-data` dan `/hubungan`
  hanya admin, guard sebelum parsing input/query. GET dan HEAD guest 302 ke login,
  pasien/petugas 403. POST tetap 405 karena halaman ini read-only.
- Halaman bukti/Graph menggunakan layout dashboard, noindex/no-store. Sidebar
  hanya admin, tepat satu menu aktif. URL lama tetap bekerja untuk admin.
- Hapus tautan bukti/Graph dari footer publik, direktori, detail fasilitas,
  halaman tentang serta sidebar nonadmin. Integrasi struktur data internal tidak
  dihapus; fasilitas/layanan/antrean masih memakai class yang sama.
- Navigasi publik mendapat Cara kerja. Beranda mendapat link peta/panduan dan
  tiga kartu hero yang benar-benar dapat diklik. Tidak mengembalikan dua section
  beranda atau item menu atas Tentang proyek yang sudah diminta dihapus.
- Cara kerja: enam langkah dengan anchor, tautan yang sesuai role, alur status
  sesuai aturan antrean, empat FAQ native details/summary yang dapat dioperasikan
  keyboard. Tidak ada contoh nomor yang disajikan sebagai booking nyata.
- Bootstrap **5.3.8** CSS dan bundle JS resmi, lokal, lisensi MIT Bootstrap/Popper
  dan hash vendor. Tidak memerlukan CDN runtime, Node, Composer atau build step.
  Grid/utilities dipakai pada panduan; bridge CSS mempertahankan geometri/heading
  komponen lama dan warna/focus. Menu lama tetap satu implementasi JS, bukan
  toggle Bootstrap ganda. Header tablet membungkus sebelum link bertabrakan.
- Copy dashboard admin yang masih menyebut akun/penugasan “menyusul” diperbaiki.
- Development router mendukung APP_URL subfolder dan PNG lokal yang di-allowlist;
  ini alat uji saja, bukan pengganti `.htaccess` Apache.

## Tidak mengubah schema/data pengguna

Tidak ada migrasi baru. Schema tetap **10 tabel/93 kolom**; jangan reimport SQL
atau mengulang migrasi untuk batch ini. Preview yang memiliki akun pengguna
**tidak dipakai untuk fixture**. Suffix `_auth_test` tidak membuktikan database
boleh dibersihkan.

Database khusus baru `sehat_akses_smartbin_batch1_auth_test` dibuat dari fresh SQL;
uji mutasi berjalan berurutan pada server PHP lokal terpisah 8096 (root) dan
8097 (`/sehat-akses`). Database preview 8086/8087 hanya menerima smoke publik dan
inventaris read-only. Tidak ada penyalinan ke htdocs pengguna atau deployment.

Inventaris akhir:

| Data | Preview | Database batch-1 setelah cleanup fixture sendiri |
| --- | --- | --- |
| Fasilitas/kategori/layanan/edge | 3 / 10 / 5 / 3 | 3 / 10 / 5 / 3 |
| Akun/activity log | **1 / 5**, sama dengan audit awal | 0 / 0 |
| Antrean/counter/assignment/koordinat | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 |

## Pengujian aktual

| Pemeriksaan | Hasil |
| --- | --- |
| Lint seluruh PHP, termasuk root index | **110 file**, lulus |
| Parse suite Python | **11 file**, lulus |
| Fondasi / katalog / struktur data / antrean unit | **23 / 20 / 36 / 23**, total **102**, lulus |
| `smartbin_http.py` | **50/50 per mount**, total 100 |
| `structures_http.py`, expectation akses sudah diperbarui | **60/60 per mount**, total 120 |
| Smoke publik | **15/15 pada empat alamat**: 8096, 8097/subfolder, 8086/subfolder, 8087; total 60 |
| Browser responsif | **120 per mount**, total 240, empat viewport |
| Browser native antrean pada subfolder 8097 | **64/64**, booking/cancel/rebook/call/complete dan row PDO nyata |
| Browser native akun pada subfolder 8097 | **53/53**, create/assign/revoke/delete/profile/password serta row PDO nyata |
| Fault koneksi `catalog_unavailable.php` | **34/34**, termasuk guard bukti dan panduan tanpa DB |
| Bootstrap | Dua hash vendor diverifikasi, aset lokal HTTP 200, tidak ada kebutuhan CDN |

Viewport: 375×812, 768×1024, 1440×900, 812×375. Uji panduan mencakup enam kartu,
anchor valid, FAQ keyboard Enter, Bootstrap grid aktif, reduced-motion dan tanpa
overflow. Menu mobile: buka/tutup Escape, target ≥44px. Bukti admin: layout,
menu aktif, pencarian kategori dari DB, BFS/DFS, URL/input invalid serta penolakan
guest/nonadmin/spoof role. Form antrean/akun: label, konfirmasi, fokus error,
persistensi dan tanpa exception JS/CSP. Leaflet nyata tetap consent-gated;
**18/18 ubin OSM** dimuat pada masing-masing mount, tanpa marker seed buatan.

Suite structures_http mengirim request terpisah dari thread klien; server PHP
built-in Windows batch ini menangani request secara serial. Hasilnya bukan bukti
interleaving transaksi server konkuren baru. Uji concurrency Apache/PDO tahap
sebelumnya tetap historis; tidak digantikan klaim load/concurrency baru.

### Pemulihan pengujian

Percobaan awal fault suite melewati timeout 120 detik; dijalankan ulang dengan
batas cukup sampai 34/34. Ada dua kesalahan test harness yang diperbaiki: asumsi
satu spasi pada banner versi vendor, serta sintaks selector JS. Aktivasi Enter
CDP untuk summary memerlukan karakter `\r`; FAQ aplikasinya memakai kontrol native.
Percobaan browser melalui pipeline terputus pada timeout 240 detik dan meninggalkan
fixture milik percobaan itu di DB batch-1. Hanya fixture ber-tag yang dibuat
percobaan tersebut dibersihkan. Root browser diselesaikan melalui resume: **11
check sebelumnya + 109 check tersisa**; subfolder kemudian lulus 120 sekaligus.
Tidak menyimpulkan pass dari command yang terputus. Inventaris akhir mengonfirmasi
tidak ada akun/antrean/log fixture yang tertinggal; screenshot/session/log tetap
privat di storage. Tidak menghapus artefak atau akun pengguna.

## Berkas utama

Baru: `app/Views/pages/how-it-works.php`,
`public/assets/css/{bootstrap-bridge,journey}.css`,
`public/assets/vendor/bootstrap/` (distribusi, lisensi dan provenance),
`tests/smartbin_http.py`, dokumen ini.

Diperbarui: StructureController, PublicController, DashboardService,
`public/index.php`, dua layout, template home/facilities/facility-detail/about/
structures/graph; tests/dev-router.php, structures_http.py, browser_smoke.py,
catalog_unavailable.php; README, deployment dan dokumentasi arsitektur/auth/
struktur data/pengujian/audit. Tidak menulis ulang service transaksi, struktur
data, autentikasi, akun, atau database.

## Berikutnya, belum selesai

1. Panel detail peta yang sinkron dengan pilihan marker/daftar, filter dan
   keadaan loading/error/empty, tanpa koordinat buatan.
2. Laboratorium **enam tab khusus admin** dengan operasi class PHP sesungguhnya,
   state demo terisolasi, visualisasi/log/hasil/kompleksitas. Bukan JS-only dan
   bukan cara admin memanggil atau membatalkan antrean pasien nyata.
3. Panel pendaftaran terbaru dan penyempurnaan dashboard sesuai audit.
4. Hosting PHP/MySQL/HTTPS, backup/retensi/restore dan hardening production.
   Belum ada hosting publik, data lokasi nyata, realtime, sensor, AI, rute
   terpendek, reset email atau integrasi resmi fasilitas.
