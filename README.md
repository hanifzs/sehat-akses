# Sehat Akses

Platform informasi fasilitas kesehatan dan antrean internal untuk Kabupaten
Sidoarjo, Jawa Timur. Proyek mata kuliah Struktur Data, mendukung **SDG 3**.
Bukan sistem resmi fasilitas kesehatan, bukan rekam medis, bukan alat diagnosis.

## Aplikasi terkini: Next.js + PostgreSQL/Neon + Vercel

- **Repository source:** https://github.com/hanifzs/sehat-akses (publik).
- **Website staging:** https://sehat-akses-staging.vercel.app/
- **Login dan akun uji untuk dosen:** [`docs/AKUN-UJI.md`](docs/AKUN-UJI.md) — termasuk Admin dengan hak tulis; baca peringatan sebelum memakai.
- **Source aplikasi terkini dan cara menjalankan:** [`next/README.md`](next/README.md).
- **Pemetaan enam struktur data dan bukti fitur:** [`next/docs/ASSESSMENT.md`](next/docs/ASSESSMENT.md).
- **Operasi, alasan pemilihan, dan kompleksitas:** [`next/docs/STRUCTURES.md`](next/docs/STRUCTURES.md).
- **Pengujian:** [`next/docs/TESTING.md`](next/docs/TESTING.md).
- **Status dan batas verifikasi terbaru:** [`next/docs/STATUS.md`](next/docs/STATUS.md).
- **Panduan pengumpulan proyek:** [`docs/SUBMISSION.md`](docs/SUBMISSION.md).

Repository memuat implementasi Next.js di `next/` dan source PHP lama yang tetap
dipertahankan. Database, session, log, snapshot dan data pasien asli tidak
disertakan. Pengecualian atas permintaan pemilik: kredensial delapan akun uji
staging dicantumkan di `docs/AKUN-UJI.md` untuk penilaian. `.env`, token dan
folder `private/` tetap tidak diunggah. Gunakan `.env.example` sebagai template.
Upload source ke GitHub tidak memindahkan database atau mengganti website Vercel.

Untuk menjalankan dari source:

```powershell
git clone https://github.com/hanifzs/sehat-akses.git
cd sehat-akses/next
npm.cmd ci
npm.cmd run db:generate
```

Lanjutkan konfigurasi database privat dan langkah menjalankan aplikasi pada
[`next/README.md`](next/README.md#jalankan-lokal). Akun/database staging tidak
ikut tersalin saat clone.

## Dokumentasi versi PHP lama

Bagian di bawah merupakan catatan versi PHP/MySQL, **bukan status UI/deployment
Next.js terkini**. Audit migrasi: [`docs/MIGRATION-VERCEL-AUDIT.md`](docs/MIGRATION-VERCEL-AUDIT.md).

## Status saat ini: tahap 6 + adaptasi referensi UI SehatAkses

Tersedia: fondasi PHP OOP/PDO, routing, layout responsif, direktori,
registrasi pasien, login/logout POST, session, CSRF, role guard, pembatasan
percobaan login, dashboard dasar pasien/petugas/admin, **CRUD fasilitas/kategori/
layanan khusus admin**, pencarian/filter, detail, serta peta Leaflet/OpenStreetMap.
Enam struktur data OOP sudah terintegrasi: Linked List pada direktori, Tree dan
Recursion pada kategori, adjacency-list Graph, Queue pada BFS dan pemanggilan pasien FIFO, serta Stack pada
aktivitas/undo admin dan DFS. SQL berisi sembilan
tabel domain dan satu tabel pendukung `auth_rate_limits` (total **10 tabel**).

Undo memulihkan **update fasilitas/layanan milik admin sendiri**, dengan transaksi,
snapshot dan pemeriksaan versi. Tidak mendukung create/delete/kategori/akun/antrean.
Booking pasien, nomor transaksional, riwayat pribadi, pembatalan menunggu, serta
panggil/selesai oleh petugas sesuai penugasan sudah tersedia sebagai **simulasi**.
Admin dapat **CRUD akun, mengubah peran/status dan menambah/mencabut penugasan
petugas**. Semua peran dapat mengubah profil/password sendiri dengan password
saat ini; sesi lama dicabut setelah perubahan. Penghapusan akun bersejarah ditolak.
**Belum tersedia:** verifikasi/reset email, MFA, serta integrasi
antrean fasilitas nyata, notifikasi dan estimasi waktu tunggu.
Tidak ada klaim aplikasi sudah online.

Referensi PDF SmartBin sudah diperiksa. Batch 1: **bukti struktur data dan Graph
khusus admin** melalui dashboard, Bootstrap 5 lokal, navigasi/CTA beranda, dan
halaman **Cara kerja** (`/cara-kerja`). Tidak ada perubahan schema pada batch ini.
Panel detail peta kini tersedia pada pembaruan UI di bawah; laboratorium enam tab
operasi interaktif masih belum diselesaikan.
Rincian referensi, cakupan dan hasil uji: [SMARTBIN-BATCH-1.md](docs/SMARTBIN-BATCH-1.md).

Penyegaran UI sebelumnya mengikuti referensi gambar pengguna: mint/lime, kartu putih membulat,
tombol teal, ilustrasi SVG lokal, akses cepat beranda/dashboard sesuai peran, serta
menu dashboard lipat di HP. Login/daftar dan komponen publik memakai tema yang sama.
Fitur backend dan schema tidak berubah. Cakupan/uji: [UI-MINT.md](docs/UI-MINT.md).

**Referensi terbaru, PDF SehatAkses 18 halaman:** tampilan netral abu muda/panel
putih, sidebar dan aksen admin ungu, layanan teal, pencarian beranda, serta
dashboard sesuai peran. `/peta` langsung menampilkan **skema DEMO nongeografis**,
daftar fasilitas dan panel detail; OpenStreetMap tetap opsional setelah persetujuan.
Akun yang masuk membuka peta dalam dashboard. `/kelola/laporan` khusus admin
menampilkan agregat tujuh hari, grafik, status antrean dan aktivitas admin terbaru.
Tidak ada migrasi atau angka mockup yang dimasukkan ke database.
Cakupan, pembatasan dan hasil uji: [UI-REFERENCE.md](docs/UI-REFERENCE.md).

**Pembaruan pasien sesuai dua gambar pengguna:** ruang pasien kini **tanpa sidebar**,
dengan logo/peran dan akun/logout di header. Beranda menampilkan pencarian layanan
atau fasilitas/kecamatan, daftar fasilitas, kartu antrean pribadi, dan panduan.
Detail fasilitas, konfirmasi, tiket, riwayat, profil, direktori, layanan dan peta
memakai kerangka pasien yang sama. Sidebar admin/petugas tetap ada.
Rincian dan uji: [UI-PATIENT.md](docs/UI-PATIENT.md).

## Teknologi dan persyaratan

- PHP **8.2+**, ekstensi PDO MySQL, session, JSON, mbstring.
- MySQL **8.0.16+** atau MariaDB **10.4+**, InnoDB, utf8mb4.
- Apache 2.4, `mod_rewrite`, `AllowOverride All` untuk konfigurasi `.htaccess`.
- HTML5, **Bootstrap 5.3.8 lokal** + CSS custom, JavaScript tanpa framework backend/build step/CDN runtime.
- XAMPP dan phpMyAdmin untuk lingkungan lokal.
- Leaflet **1.9.4** disertakan lokal (BSD-2-Clause); ubin OpenStreetMap memerlukan
  internet setelah pengguna menekan tombol muat peta. Tidak membutuhkan API key.

## Instalasi XAMPP

1. Salin seluruh folder proyek menjadi `sehat-akses` di folder `htdocs` milik
   instalasi XAMPP yang Anda gunakan. Source utama tetap di workspace OpenCode.
2. Jalankan **Apache** dan **MySQL** melalui XAMPP Control Panel.
3. Salin `.env.example` ke `.env`. Isi konfigurasi sesuai MySQL lokal:

   ```dotenv
   APP_ENV=local
   APP_DEBUG=false
   APP_URL=http://localhost/sehat-akses
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=sehat_akses
   DB_USERNAME=root
   DB_PASSWORD=
   ```

   Root/password kosong adalah default pengembangan beberapa instalasi XAMPP,
   **bukan konfigurasi production**. Bila root Anda punya password, isi password itu.
4. Buka phpMyAdmin, buat database **`sehat_akses`** dengan collation
   `utf8mb4_unicode_ci`. Pilih database tersebut lalu impor
   **`database/sehat_akses.sql`**. Impor hanya ke database kosong; file sengaja
   tidak berisi perintah penghapusan tabel. SQL tidak membuat database otomatis
   agar kompatibel dengan prefix nama database pada shared hosting.
5. Pastikan `storage/logs` dan `storage/sessions` bisa ditulis PHP.
6. Buka **`http://localhost/sehat-akses/`**. Direktori di `/fasilitas`, kategori/
   layanan di `/layanan`, peta di `/peta`, panduan di `/cara-kerja`, masuk di
   `/masuk`, pasien di `/daftar`. **Login admin** untuk membuka bukti struktur
   `/struktur-data` dan Graph `/hubungan` melalui sidebar dashboard.
7. Jalankan pemeriksaan CLI (sesuaikan lokasi PHP XAMPP):

   ```powershell
   & 'C:\xampp\php\php.exe' tests/diagnose.php
   & 'C:\xampp\php\php.exe' tests/run.php
   ```

Jika Apache memakai port berbeda, sertakan port pada `APP_URL`. Jangan membuka
file PHP dengan `file://`. Jika direktori mengembalikan HTTP 503, periksa `.env`,
status MySQL, impor schema, serta `storage/logs/app.log`.

### Upgrade database lama

Backup dahulu, lalu pilih database lama:

- Dari tahap 1: impor `database/migrations/002_auth_rate_limits.sql`, kemudian
   `003_catalog.sql`, `004_undo.sql`, lalu `006_accounts.sql`, masing-masing **sekali**, berurutan.
- Dari tahap 2: impor `003_catalog.sql`, `004_undo.sql`, lalu `006_accounts.sql` sekali.
- Dari tahap 3: impor `004_undo.sql`, lalu `006_accounts.sql` sekali.
- Dari tahap 4/5: impor **hanya** `database/migrations/006_accounts.sql` sekali.
- Tidak ada migrasi 005 (tahap 5 tidak mengubah schema). Tahap 6 menambah dua kolom
  `users.row_version` dan `users.session_version`; **wajib migrasi sebelum source baru**.
- Instalasi baru: SQL lengkap sudah memuat seluruh kolom; **jangan** jalankan migrasi.

Migrasi 003 menambah bukti sumber koordinat, sumber layanan, serta versi row pada
tiga tabel katalog. Migrasi 004 menambah `activity_logs.undo_expected_version`;
tidak mengaktifkan undo pada log lama. Migrasi 006 mempertahankan password/data,
menambah versi optimistic locking dan pencabutan sesi. Migrasi tidak menghapus row. Jangan impor ulang SQL lengkap pada
database lama. DDL MySQL dapat commit per statement: hentikan dan periksa schema
jika impor terputus; jangan mengulang seluruh migrasi secara buta.

## Alternatif development tanpa Apache

PHP built-in hanya untuk lokal; bukan deployment:

```powershell
$env:APP_URL='http://127.0.0.1:8000'
& 'C:\xampp\php\php.exe' -S 127.0.0.1:8000 -t public tests/dev-router.php
```

`APP_URL` harus sesuai mount path. Koneksi database tetap memerlukan MySQL/MariaDB.
Variabel environment proses mengalahkan `.env`.

## Struktur folder

```text
app/
  Controllers/        # Menangani request
  Core/               # Router, PDO, View, Environment, Security
  Models/             # Akses database
  Services/           # Logika aplikasi
  DataStructures/     # Implementasi tahap 4
  Helpers/            # Escaping dan URL
  Views/              # Layout dan template
config/               # Konfigurasi dari environment
database/
  sehat_akses.sql      # Schema + seed DEMO, tanpa akun
  seeders/            # Seeder akun DEMO, hanya CLI
  migrations/         # Upgrade database lama, tidak menghapus data
public/               # Front controller dan aset publik
storage/              # Session dan log privat, diabaikan Git
tests/                # Test CLI, diagnosis, development router
docs/                 # Arsitektur, database, asumsi, hasil uji
```

Dashboard tetap melalui router dan role guard, bukan file PHP terpisah yang
dapat terlewat pemeriksaan akses. Pemisahan controller/model/service/view tetap dijaga.

## Akun dan role

Registrasi publik hanya membuat **pasien**; field role dari request tidak digunakan.
Password memakai `password_hash()` / `password_verify()`. Password minimal 12
karakter dan maksimal 72 byte untuk menghindari pemotongan diam-diam oleh bcrypt.
Session ID dan CSRF dirotasi saat login; logout wajib POST+CSRF. Batas session:
idle 30 menit, absolut 8 jam. Status aktif dan role dibaca ulang setiap request.

| Role | Akses yang tersedia pada tahap 6 |
| --- | --- |
| Pasien | Registrasi/login, dashboard, booking simulasi, bukti/riwayat sendiri, batal saat menunggu, lihat profil |
| Petugas | Dashboard, baca antrean sesuai penugasan, panggil FIFO/selesai/batal menunggu hari ini, lihat profil |
| Admin | Ringkasan global, profil, CRUD katalog/akun, penugasan, aktivitas sendiri dan undo katalog terbatas, bukti struktur data/Graph |

Semua peran mendapat `/profil` untuk nama/email/password sendiri. Dashboard
menampilkan kosong bila tidak ada data; tidak mengisi statistik dengan angka palsu.
Belum ada verifikasi email, kirim email, reset password, MFA, atau remember-me.

### Membuat akun DEMO admin/petugas/pasien

SQL tidak membuat akun dengan password bawaan. Pada `.env` privat, pastikan
`APP_ENV=local`, lalu isi `DEMO_PASSWORD` sendiri (12 karakter minimum, 72 byte
maksimum). Jalankan:

```powershell
& 'C:\xampp\php\php.exe' database/seeders/demo.php
```

| Email DEMO | Role |
| --- | --- |
| admin@sehat-akses.example.invalid | admin |
| petugas@sehat-akses.example.invalid | petugas (fasilitas DEMO id 1) |
| pasien@sehat-akses.example.invalid | pasien |

Ketiga akun baru menggunakan password yang Anda isi sendiri, tidak dicetak di log
atau halaman web. Seeder idempotent: akun lama **tidak diganti passwordnya**.
Jika seeder dijalankan ulang dengan DEMO_PASSWORD berbeda, password akun lama
tetap password semula. Seeder menolak production, konflik identitas, atau fasilitas
seed yang bukan DEMO/aktif. Akun uji otomatis dibersihkan setelah suite selesai;
akun tersebut bukan akun demo yang dapat digunakan untuk login manual.

### Pembatasan percobaan

Login dibatasi 8 percobaan per kombinasi IP+email dan 40 per IP selama 15 menit,
termasuk login berhasil. Registrasi valid dibatasi 10 percobaan per IP per jam.
Pelanggaran mengembalikan HTTP 429; cookie/session baru tidak mereset batasnya.
Gunakan REMOTE_ADDR, bukan header proxy pengguna. Lihat `docs/AUTHENTICATION.md`.

## Data demonstrasi

Seed berisi **3 fasilitas fiktif DEMO**, 10 kategori, 5 layanan DEMO, dan 3 edge
hubungan DEMO. Nama kecamatan adalah cakupan wilayah, **bukan bukti lokasi**
fasilitas. Alamat nyata, telepon, jam buka, koordinat, dan jarak tidak diisi.
Tidak ada marker palsu atau klaim rute tercepat. Detail di `docs/DATA_POLICY.md`.

## Mengelola direktori dan peta

Login sebagai admin, lalu gunakan **Kelola fasilitas**, **Kelola kategori**, dan
**Kelola layanan** pada sidebar. Form menolak sumber non-HTTPS, informasi non-DEMO
tanpa sumber/tanggal pemeriksaan, parent bersiklus, dan kapasitas simulasi invalid.
Penghapusan memerlukan konfirmasi POST+CSRF; data berelasi ditolak dan sebaiknya
dinonaktifkan. Perubahan menggunakan versi row dan audit transaksi agar perubahan
kedaluwarsa tidak menimpa data terbaru. **Aktivitas & undo** di sidebar menampilkan
50 log sendiri dan puncak Stack kandidat update. Periksa snapshot, centang konfirmasi,
lalu pulihkan satu update. Konflik menolak undo tanpa mengubah data; riwayat tidak
dihapus dan versi row terus naik. Detail: `docs/DATA_STRUCTURES.md`.

Peta tidak mengarang marker untuk seed. Untuk marker nyata, pengelola harus
memeriksa koordinat dari sumber lokasi yang dapat ditautkan dan mencatat tanggal;
pasangan koordinat tanpa bukti tidak ditampilkan. Pemeriksaan isi sumber tetap
manual, bukan otomatis dijamin oleh validasi URL. Detail: `docs/CATALOG.md`.

## Memakai simulasi antrean

1. **Pasien:** masuk → `/layanan` → **Ambil antrean simulasi** → pilih tanggal
   hari ini hingga 7 hari ke depan (Asia/Jakarta), centang pemahaman simulasi,
   lalu simpan. Nomor baru ditampilkan setelah transaksi berhasil.
2. **Antrean saya** (`/antrean/saya`) menampilkan riwayat/paginasi/filter status.
   Detail hanya milik akun sendiri. Pembatalan wajib konfirmasi, hanya saat
   menunggu dan bukan tanggal lampau. Nomor lama tetap tersimpan.
3. **Petugas:** **Operasional antrean** (`/operasional/antrean`) → pilih layanan
   penugasan → centang dan panggil nomor terdepan. Hanya satu dipanggil per
   layanan/tanggal; selesaikan dahulu sebelum panggil berikutnya. Operasi hanya
   hari ini; tanggal lain hanya baca. Admin tidak memanggil atas nama petugas.

Satu antrean **aktif** per pasien/layanan/tanggal. Kuota dihitung dari menunggu,
dipanggil dan selesai; pembatalan membebaskan slot, bukan menurunkan counter.
Nomor unik per fasilitas–layanan–tanggal, bukan global. Akhir pekan boleh untuk
simulasi, bukan bukti fasilitas buka. Status terminal tidak dapat dikembalikan,
antrean tidak mendukung undo. Muat ulang untuk status terbaru; belum realtime.
Detail aturan, transaksi, retry dan batas: `docs/QUEUES.md`.

## Akun & penugasan (tahap 6)

- Admin → **Kelola akun & penugasan** (`/kelola/akun`): cari nama/email, buat akun
  pasien/petugas/admin, ubah akses atau nonaktifkan. Semua write memerlukan CSRF,
  konfirmasi dan **password admin yang sedang masuk**, bukan password target.
- Pada detail akun petugas, tambah/cabut fasilitas penugasan. Pencabutan segera
  membatasi akses request berikutnya; petugas tidak dapat menugaskan dirinya.
- Admin tidak dapat mengubah akses/menghapus dirinya sendiri. Akun dengan antrean,
  audit atau penugasan tidak bisa dihapus (FK RESTRICT); gunakan nonaktifkan.
- Semua peran → **Profil & keamanan** (`/profil`): ubah nama/email atau ganti
  password sendiri. Password saat ini wajib; setelah berhasil harus masuk ulang,
  dan sesi lain dicabut. Email belum diverifikasi; periksa penulisannya.
- Tidak ada reset password admin/email, password bawaan, atau undo akun/penugasan.
  Registrasi publik tetap hanya pasien. Detail: `docs/ACCOUNTS.md`.

## Pengujian

```powershell
& 'C:\xampp\php\php.exe' tests/run.php
& 'C:\xampp\php\php.exe' tests/catalog_unit.php
& 'C:\xampp\php\php.exe' tests/structures.php
& 'C:\xampp\php\php.exe' tests/queue_unit.php
& 'C:\xampp\php\php.exe' tests/unavailable.php
```

Untuk integration test, buat database terpisah `sehat_akses_test`, impor SQL ke
sana, dan arahkan environment CLI. **Jangan gunakan database utama**:

```powershell
$env:DB_DATABASE='sehat_akses_test'
& 'C:\xampp\php\php.exe' tests/database.php
Remove-Item Env:DB_DATABASE
```

Test database menolak nama yang tidak berakhiran `_test`; semua perubahan data
di-rollback. Auto-increment test dapat meninggalkan gap, bukan kehilangan data.
Test constraint ini sendiri bukan bukti concurrency service. Uji booking/FIFO
nyata memakai `tests/queue_database.php`, `tests/queue_http.py` dan
`tests/queue_browser.py` pada database khusus `*_auth_test`, APP_ENV testing,
server/CLI sama, dan **suite tidak berjalan bersamaan**.
Lihat `docs/TESTING.md` untuk cakupan dan hasil pengujian aktual.

Test `unavailable.php` sengaja menghasilkan entri error koneksi pada log privat
untuk memeriksa penanganan kegagalan, bukan error runtime pada jalur normal.

## Dokumentasi lanjutan

- `docs/ARCHITECTURE.md`: alur request, batas tiap tahap, integrasi struktur data.
- `docs/DATABASE.md`: relasi, constraint, rancangan transaksi.
- `docs/DATA_POLICY.md`: asumsi, DEMO, verifikasi.
- `docs/STAGE-1.md`: daftar file dan hasil tahap 1.
- `docs/STAGE-2.md`: file berubah dan hasil tahap autentikasi.
- `docs/AUTHENTICATION.md`: alur akun, keamanan, dan batas implementasi.
- `docs/STAGE-3.md`: daftar perubahan, migrasi, dan hasil tahap katalog/peta.
- `docs/CATALOG.md`: rute, validasi, pencarian, transaksi, dan batas peta.
- `docs/DATA_STRUCTURES.md`: API, integrasi, kompleksitas, dan batas undo.
- `docs/STAGE-4.md`: manifest perubahan dan hasil tahap struktur data.
- `docs/QUEUES.md`: rute, aturan, keamanan, transaksi dan kompleksitas antrean.
- `docs/STAGE-5.md`: manifest perubahan dan hasil tahap antrean.
- `docs/ACCOUNTS.md`: aturan akun, penugasan, profil dan pencabutan sesi.
- `docs/STAGE-6.md`: manifest dan pengujian tahap akun/dashboard.
- `DEPLOYMENT.md`: panduan shared hosting PHP/MySQL.

Tidak ada repo GitHub atau deployment baru yang dibuat pada tahap ini.
