# Deployment ke shared hosting PHP/MySQL

> **Arsip target lama.** Sejak 4 Desember 2026, target migrasi pengguna adalah
> Next.js + PostgreSQL/Neon + Vercel. Gunakan
> [`next/docs/DEPLOYMENT.md`](next/docs/DEPLOYMENT.md) untuk target baru dan
> [`docs/MIGRATION-VERCEL-AUDIT.md`](docs/MIGRATION-VERCEL-AUDIT.md) untuk audit.
> Catatan status di bawah adalah historis, bukan bukti kondisi hosting sekarang.
> Tidak ada deployment Sehat Akses yang dinyatakan sudah berhasil.

**Status:** panduan kesiapan sampai akun/dashboard tahap 6. Aplikasi belum diunggah ke hosting dan belum
memiliki URL publik. PHP/MySQL tidak memakai deployment Vercel lama. Hosting,
akun/domain, dan kredensial perlu disiapkan ketika deployment benar-benar dimulai.

Penyesuaian SmartBin batch 1 tidak menambah migrasi. Unggah source dan aset baru
bersama-sama, termasuk `public/assets/vendor/bootstrap/` (Bootstrap 5.3.8 lokal),
bridge CSS dan panduan `/cara-kerja`. Cek GET/HEAD bukti `/struktur-data` dan
`/hubungan`: guest 302 ke login, pasien/petugas 403, admin 200 dalam dashboard.
Detail dan keterbatasan hasil uji: `docs/SMARTBIN-BATCH-1.md`.

## 1. Persyaratan

PHP 8.2+, PDO MySQL, session, JSON, mbstring; MySQL 8.0.16+ atau MariaDB 10.4+;
Apache 2.4 dengan mod_rewrite. Pastikan provider mendukung CHECK, generated stored
columns, InnoDB, dan foreign key. Shared hosting tidak memerlukan Node/Composer.

## 2. Unggah source

**Direkomendasikan:** simpan seluruh source di luar public_html, lalu arahkan
document root domain ke `sehat-akses/public/`. `public/.htaccess` menangani routing;
aset ada di `/assets`. Bootstrap relatif terhadap direktori source, tidak absolut.

**Jika provider hanya memberi public_html:** unggah isi proyek ke public_html
atau subfolder (misalnya public_html/sehat-akses). Jangan hilangkan root `.htaccess`.
Konfigurasi, database, source internal, tests, storage, dan dotfile harus menerima
403/404 tanpa isi file. Verifikasi melalui browser sebelum mengizinkan pengguna mengakses.
Jika provider mengabaikan `.htaccess`, **jangan lanjutkan** metode root proyek;
gunakan pemisahan document root atau konfigurasi deny yang didukung provider.

Jangan unggah `.git`, backup ZIP/SQL di lokasi publik, session lokal, hasil test,
atau `.env` pengembangan. SQL produksi diimpor melalui panel, bukan ditautkan web.

## 3. Buat database online

Di panel hosting, buat database dan user MySQL khusus; hubungkan user ke database
itu. Nama bisa berprefix, misalnya `akun_sehat_akses`. User runtime cukup SELECT,
INSERT, UPDATE, DELETE. Hak DDL hanya untuk akun/proses instalasi jika tersedia.
Jangan memakai root atau membagikan kredensial dalam repo/chat.

## 4. Impor SQL

Pilih database kosong lewat phpMyAdmin hosting. Impor `database/sehat_akses.sql`.
File tidak berisi CREATE DATABASE, DROP, atau TRUNCATE. Periksa sembilan tabel domain
dan tabel pendukung `auth_rate_limits` (total 10 tabel),
foreign key, index, dan data DEMO. Jangan mengimpor ulang ke database berisi data;
perubahan schema berikutnya harus memakai migration SQL yang ditinjau.

Jika memakai database tahap 1 yang sudah ada, backup lalu impor migrasi
`database/migrations/002_auth_rate_limits.sql`, lalu `003_catalog.sql`, lalu
`004_undo.sql`, lalu `006_accounts.sql` sekali saja. Jika database tahap 2, jalankan
003 → 004 → 006; tahap 3: 004 → 006; tahap 4/5: **hanya 006_accounts.sql**.
Instalasi baru memakai SQL
lengkap, tanpa menjalankan migrasi lagi. Jangan mengimpor ulang schema penuh.
DDL dapat commit per statement; periksa schema sebelum mengulang impor parsial.
Tahap 4 → 5 tidak menambah schema/migrasi: perbarui source/aset saja. Jangan
impor ulang SQL atau mencari migrasi 005 yang tidak diperlukan. Tabel queues dan
queue_counters dari schema lama sekarang dipakai QueueService. Periksa dengan
`php tests/diagnose.php`. **Tahap 6 memerlukan 006_accounts.sql** sebelum
source baru: menambah users.row_version dan session_version (total 93 kolom).
Seeder DEMO hanya CLI local/testing dan sengaja menolak production;
nonaktifkan akun DEMO sebelum membuka akses publik. Pada lingkungan lokal privat,
buat admin non-DEMO melalui `/kelola/akun`, uji login, kemudian nonaktifkan admin
DEMO memakai akun admin baru. Jangan menaruh password plaintext di SQL/dokumen.
Provisioning awal production tetap prosedur pengelola secara privat, bukan
endpoint pembuatan admin tanpa autentikasi. Seeder menolak production.

## 5–6. Konfigurasi production dan base URL

Buat `.env` privat atau atur environment di panel (environment mengalahkan file):

```dotenv
APP_ENV=production
APP_DEBUG=false
APP_URL=https://DOMAIN-ANDA
APP_TIMEZONE=Asia/Jakarta
DB_HOST=HOST-DATABASE-DARI-PROVIDER
DB_PORT=3306
DB_DATABASE=NAMA-DATABASE-DARI-PANEL
DB_USERNAME=USER-DATABASE-KHUSUS
DB_PASSWORD=ISI-SECARA-PRIVAT
```

Contoh di atas adalah placeholder, **bukan URL deployment nyata**. Jika aplikasi
dipasang pada subfolder, APP_URL harus menyertakan subfolder tanpa trailing slash.
Jangan tambahkan `/public` bila document root sudah public/. Tidak perlu hardcode
localhost/path Windows di file lainnya. Environment parser sederhana tidak
menginterpolasi nilai; nilai dengan spasi dapat memakai kutip pembungkus.

## 7. Permission dan error

`storage/logs` dan `storage/sessions` harus writable oleh user PHP. Umumnya folder
0755, file 0644, `.env` 0600/0640 sesuai user server. Jangan memakai 0777 sebagai
solusi default. Session/log tidak boleh readable via HTTP. `display_errors` mati,
error teknis tercatat di storage/logs/app.log; periksa juga log Apache/provider.
APP_DEBUG tidak menampilkan exception ke pengguna, termasuk pada development.

## 8. HTTPS

Aktifkan sertifikat SSL melalui panel/provider, verifikasi domain, lalu paksa HTTPS
melalui fitur panel atau aturan redirect yang sesuai reverse proxy provider.
Atur APP_URL dengan https untuk cookie Secure. Jangan mempercayai sembarang
X-Forwarded-Proto; konfigurasi trusted proxy harus mengikuti provider. HSTS baru
diaktifkan setelah HTTPS seluruh domain benar-benar berfungsi.

Limiter saat ini menggunakan REMOTE_ADDR. Jika provider memakai reverse proxy,
periksa IP yang diterima PHP dan siapkan trusted proxy secara benar; jangan membuka
kepercayaan pada header proxy bebas. Kebijakan session: idle 30 menit, absolut 8 jam.

## 9. Smoke test sesudah unggah

Fondasi yang sudah tersedia:

- `/`, `/fasilitas`, `/tentang` tampil dan link/aset benar (root maupun subfolder).
- Direktori berasal dari database, badge DEMO jelas; tidak boleh HTTP 503.
- URL tidak dikenal 404; POST pada halaman GET-only 405.
- `.env`, `/config/app.php`, `/database/sehat_akses.sql`, `/storage`, `/tests` ditolak.
- Tidak ada error/stack trace/password database di HTML.
- Cookie HttpOnly/SameSite dan Secure melalui HTTPS; menu mobile/keyboard berfungsi.
- Registrasi hanya pasien, role POST tidak dapat menjadi admin/petugas.
- Login seluruh role menuju dashboard yang sesuai, password salah ditolak.
- Logout POST+CSRF menghapus session, GET logout ditolak 405.
- Guest tidak dapat membuka dashboard, role lain ditolak 403.
- Data pasien/petugas terisolasi; parameter user_id/facility_id tidak membuka data lain.
- Percobaan login berlebih memberi 429, cookie baru tidak mereset pembatasan.
- Halaman dashboard no-store, private; perubahan status/role langsung berlaku.
- `/layanan`, `/fasilitas/detail?id=…`, serta pencarian/filter/paginasi berasal dari DB.
- `/kelola/fasilitas`, `/kelola/kategori`, `/kelola/layanan` hanya admin; POST wajib
  CSRF. Perubahan kedaluwarsa 409, parent bersiklus dan data invalid ditolak.
- Hapus data berelasi ditolak tanpa merusak riwayat. Audit gagal harus rollback.
- Leaflet/CSS/JS lokal terunggah beserta lisensi; `/peta/data` JSON aman.
- Ubin `https://tile.openstreetmap.org` hanya dimuat setelah tombol muat; tidak ada
  marker untuk koordinat yang belum dibuktikan. Attribution OSM tetap terlihat.
- Periksa ketentuan ubin OSM: https://operations.osmfoundation.org/policies/tiles/.
  Tidak ada bulk download/prefetch/offline tile cache atau service worker.

- `/struktur-data` membaca hasil class nyata; `/hubungan` BFS/DFS tidak mengklaim
  rute jalan dan tidak menciptakan jarak. Source `/app/DataStructures/*` tetap privat.
- `/kelola/aktivitas` hanya admin dan log milik sendiri; undo POST+CSRF+konfirmasi.
  Periksa pemulihan nilai sebenarnya, versi monoton, penolakan intent lama/admin lain,
  dan atomic rollback jika audit gagal. Migrasi 004 tidak mengaktifkan log historis.

- Pasien dapat menyimpan nomor di `/antrean/ambil`, membaca detail/riwayat sendiri,
  dan membatalkan menunggu dengan konfirmasi; CSRF/owner/role invalid ditolak.
- Petugas `/operasional/antrean` hanya penugasan aktif. Pemanggilan FIFO satu per
  scope, selesai dahulu sebelum berikutnya, tanggal lain read-only; revoke assignment
  harus langsung menolak akses. Admin tidak mengoperasikan antrean.
- Uji konkurensi beberapa koneksi di database staging: nomor unik/kapasitas,
  duplicate pasien lintas session, panggil/batal/selesai race, edit kapasitas admin
  bersamaan. Gunakan suite pada DB khusus testing `*_auth_test`, **bukan production**.
- Audit failure harus rollback counter+row+status. Periksa mode InnoDB, isolation,
  time zone Asia/Jakarta, lock timeout dan native PDO. Jangan menurunkan counter
  atau menghapus antrean lama untuk merapikan nomor.

- Admin dapat membuat/mengubah/nonaktifkan akun dan menambah/mencabut penugasan
  petugas; semua write memerlukan CSRF+konfirmasi+password admin saat ini. Pasien/
  petugas ditolak dari `/kelola/akun`. Akun sendiri tidak dapat diturunkan aksesnya
  atau dihapus melalui operasi admin; perubahan profil/password melalui `/profil`.
- Verifikasi dua sesi akun yang sama: setelah ubah profil/password atau update
  admin, sesi lama ditolak. Email belum diverifikasi; jangan mengklaim email resmi.
- Deleting akun bersejarah harus ditolak, tidak cascade riwayat. Uji dua admin
  saling menonaktifkan/demote agar minimal satu admin aktif tetap ada.

**Belum tersedia pada tahap 6:** verifikasi/reset email, MFA,
notifikasi, estimasi tunggu, realtime, atau integrasi antrean resmi fasilitas.
Test autentikasi/dashboard/katalog/peta/struktur/undo/antrean/akun dijalankan lokal,
**belum pada hosting nyata**. Pembatasan booking anti-abuse khusus belum tersedia;
auth limiter bukan pengganti review traffic/retensi sebelum akses publik.
Jangan mengklaim deployment akhir lulus sebelum checklist dijalankan di hosting.

## 10. Backup dan pemulihan

Ekspor database via phpMyAdmin atau mysqldump ke penyimpanan privat terenkripsi;
backup source/config terpisah dari document root. Jangan commit `.env`, data akun,
atau dump ke GitHub. Tetapkan retensi dan uji restore ke database uji, bukan
langsung menimpa production. Backup sebelum migration/pembaruan. Jangan memasukkan
session dan log yang mengandung detail sensitif dalam backup source publik.
