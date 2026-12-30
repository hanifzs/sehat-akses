# Sehat Akses — Next.js / PostgreSQL

**Migrasi fitur utama sudah diimplementasikan; staging Neon/Vercel sudah terbit.**
Versi PHP dan data MySQL lama tetap utuh. Jangan menyamakan build lokal dengan
deployment online. Status dan hasil terbaru: [`docs/STATUS.md`](docs/STATUS.md).

Staging: **https://sehat-akses-staging.vercel.app/**. Atas permintaan eksplisit
pemilik pada 30 Desember 2026, kredensial akun uji untuk penilaian tersedia di
[`../docs/AKUN-UJI.md`](../docs/AKUN-UJI.md), termasuk akun Admin dengan hak
perubahan data/akun. File `private/`, konfigurasi dan token tetap tidak dibagikan.
Ini tetap simulasi akademik, bukan sistem
pendaftaran resmi; bukan cutover data pasien/akun PHP ke production.

Alur beranda: **Cari fasilitas → halaman masuk → pilih Admin/Petugas/Pasien →
masuk dengan akun sesuai peran**. Keyword/kecamatan pencarian diteruskan ke
direktori fasilitas Pasien sesudah login. Tombol **Jelajahi tanpa masuk** tetap membuka
direktori publik; pilihan role tidak memberikan hak akses dan tidak mengisi
credential privat secara otomatis.

Beranda/login sudah diselaraskan dengan gambar referensi: teal, ilustrasi medis,
kartu fasilitas ringkas dan footer sederhana. Pencarian tersedia dalam disclosure
**Cari fasilitas**; data, hak akses dan keenam Struktur Data tetap dipertahankan.
Rincian perubahan visual: [REFERENCE-UI.md](docs/REFERENCE-UI.md).

Katalog staging aktif kini hanya fasilitas **423, 424, 426**, dengan **423**
diutamakan pada beranda. Fasilitas DEMO 1/2/3 dinonaktifkan, bukan dihapus;
arsipnya tersedia melalui filter **Nonaktif/Semua** pada Kelola fasilitas.
Layanan contoh tidak dipindahkan ke fasilitas nyata; informasi layanan yang
belum terverifikasi tetap ditampilkan sebagai belum tersedia.
Kini tersedia **53 informasi layanan bersumber**: 24 RSUD, 23 Puskesmas Taman,
dan 6 Klinik Medis Gelora. Sumber/tanggal tampil pada daftar/detail. Atas keputusan
pemilik, **Antrean Sehat Akses** diaktifkan dengan **15 pendaftaran internal per
layanan per hari**, bukan kuota/antrean resmi fasilitas. Nama dari akun tampil
pada tiket sendiri, daftar admin dan operasional petugas yang ditugaskan; tidak
ke publik. Pasien mendaftar sendiri di `/daftar`; admin memakai `/kelola/antrean`.
Rincian: [sumber](docs/SERVICE-SOURCES.md), [antrean internal](docs/INTERNAL-QUEUES.md).
Audit lengkap dan rencana parity: [`../docs/MIGRATION-VERCEL-AUDIT.md`](../docs/MIGRATION-VERCEL-AUDIT.md).

## Implementasi

Untuk penilaian dosen, lihat [bukti enam Struktur Data](docs/ASSESSMENT.md) dan
[kontrak/kompleksitas](docs/STRUCTURES.md). UI memakai nama fitur profesional;
kode algoritma, database, dan otorisasi tidak diubah untuk mengganti tulisan.

- Next.js App Router + TypeScript strict, Prisma 7 PostgreSQL, adapter `pg` untuk
  Node runtime/Vercel. Node **24.x**, sama dengan versi build dan deployment teruji.
- Prisma schema dan tiga migration SQL: **10 tabel lama + session**, 97 kolom.
  91 kolom domain lama dipertahankan; dua generated columns diganti expression/
  partial unique index; enam kolom session ditambahkan. CHECK, FK RESTRICT,
  composite service/facility, case-folded uniqueness dan single-called index.
  Migrasi ketiga menjadikan kapasitas opsional (NULL = informasi tanpa booking),
  tanpa mengubah angka kapasitas atau riwayat yang sudah tersimpan.
- Enam implementasi TypeScript dari kontrak PHP: node-based Stack/Queue/LinkedList,
  Tree, Recursion bounded, Graph berarah dengan BFS Queue dan DFS Stack.
- Integrasi read: direktori LinkedList (nama fasilitas **atau layanan**), outline
  Tree/Recursion pada layanan, struktur/Graph admin-only memakai session guard DB.
- Endpoint booking/cancel, pemanggilan FIFO/selesai, kapasitas/nomor monotonic,
  ownership/assignment dan audit dalam transaksi Prisma.
- CRUD katalog tervalidasi, versi optimistik, kategori anti-siklus, Stack undo
  update fasilitas/layanan sendiri dengan snapshot/version/predecessor chain.
- Login, registrasi pasien saja, logout, sesi opaque/hash di PostgreSQL,
  CSRF HMAC terikat cookie/session, Origin allowlist, rate limiter persisten.
- Tiga dashboard, pasien tanpa sidebar (HTML), admin/petugas dengan sidebar,
  profil/password, reauth, akun/penugasan dan proteksi admin aktif terakhir.
- Petugas memakai **Meja kendali antrean**: ringkasan menunggu/dipanggil/selesai,
  filter layanan/tanggal/status, daftar bernama, pemanggilan berurutan, selesai/
  batal dengan konfirmasi, refresh manual/opsional 30 detik. Hanya assignment
  petugas; RSUD sudah ditambahkan dengan persetujuan, arsip tetap retained.
  [Rincian](docs/STAFF-DESK.md).
- Admin dapat mengganti password akun lain dari **Akun & penugasan → Kelola →
  Ganti password akun**, dengan password admin untuk konfirmasi. Semua sesi
  target dicabut; riwayat tetap disimpan. Password lama tidak dapat ditampilkan.
- Laporan tujuh tanggal kunjungan, agregat status dan aktivitas admin terbaru.
- Beranda, direktori, layanan, detail, panduan, tentang, peta otomatis Leaflet/OSM
  ketika `/peta` dibuka (atribusi dan pemberitahuan koneksi pihak ketiga tetap ada).
  Header tanpa tautan Cara kerja; panduan tetap melalui Bantuan di footer.
  Aset CSS/SVG/Bootstrap lama disalin identik; PHP tidak diunggah lewat Next.
- Filter kecamatan publik/beranda/Pasien hanya **Semua kecamatan, Sidoarjo,
  Taman**; validasi dan editor admin tetap memuat kecamatan lain untuk data
  retained. [Rincian](docs/CATALOG-FILTERS.md).
- Motion ringan: fade-up hero, float dekoratif, transisi header, underline nav,
  lift kartu, feedback tombol/input, scroll reveal, pulse marker peta, spinner,
  toast (pesan sukses tetap tampil setelah redirect) dan fade route. Satu paket
  Motion for React + CSS; `prefers-reduced-motion` dan hover-capable dihormati.
  [Rincian](docs/MOTION.md).
- Koneksi gagal memberikan unavailable state, bukan fasilitas/tiket pengganti.
  `/peta/data` mengembalikan 503 aman bila database belum dikonfigurasi.
- Session memeriksa expiry/idle/role/status/version per request; profile/access
  changes mencabut sesi. CSP nonce per request, no-store untuk konten dinamis.
- Export katalog MySQL **read-only**, validator/dry-run/import ke PostgreSQL kosong,
  konversi DATETIME Jakarta, sequence sync, dan provisioning admin melalui CLI privat.

## Batas dan prasyarat online

- Migrasi Neon, pooled Prisma/TLS dan 20 integration tests pada branch verifikasi
  sudah lulus. Staging Vercel dan HTTP HTTPS tersedia; hasil browser/revisi terkini
  tercatat pada `docs/STATUS.md`, tidak diasumsikan dari build lokal.
- Transfer default **katalog saja**: akun/password DEMO, session, queue/history,
  limiter dan audit lokal tidak dipublikasikan. Data tersebut tetap utuh di sumber.
  Tidak ada importer akun/riwayat massal tanpa persetujuan dan rencana cutover khusus.
- Verifikasi/reset email, MFA, notifikasi, diagnosis/rekam medis, estimasi waktu
  tunggu dan integrasi fasilitas nyata bukan fitur aplikasi ini.
- Guard 403 memakai `experimental.authInterrupts` Next 16; perlu diuji ulang saat
  upgrade. Versi Next dikunci lockfile untuk menghindari perubahan diam-diam.

`/hubungan` dan `/struktur-data` tidak dapat diakses guest; tidak ada bootstrap
admin via HTTP. Session PHP bukan session Next; tidak dipindahkan.

## Jalankan lokal

PowerShell, dari direktori `sehat-akses/next`:

```powershell
npm.cmd ci
npm.cmd run db:generate
npm.cmd test
npm.cmd run dev
```

Buka `http://localhost:3000`. Tanpa environment database, shell UI berjalan tetapi
data akan menampilkan unavailable. Ini **bukan** bukti fitur DB/auth bekerja.

Untuk menggunakan database PostgreSQL/Neon, salin `.env.example` → **`.env.local`**,
isi `DATABASE_URL` pooled, `DIRECT_URL` direct dan `AUTH_SECRET` random ≥32 byte
secara privat. `APP_URL` harus persis origin aplikasi; `APP_ENV=local` hanya untuk
localhost, bukan setting Vercel. Di Vercel gunakan `APP_ENV=production`.
Jangan memakai `.env` pada folder PHP. Next serta Prisma CLI membaca file
`next/.env.local`; env proses/Vercel memiliki prioritas.

Sebelum menghubungkan app, gunakan branch/database PostgreSQL **kosong**:

```powershell
npm.cmd run db:validate
npm.cmd run db:status
npm.cmd run db:deploy
```

`db:deploy` adalah mutasi skema DB yang dituju `DIRECT_URL`; jangan dijalankan
pada DB lama/tidak dikenal. Jangan `db push`, `migrate reset`, atau salin SQL MySQL
langsung ke PostgreSQL. Migration ini tidak berisi akun, password, atau seed.
Database kosong akan menampilkan empty state, bukan mengarang enam fasilitas.

Preview lokal lengkap dengan **salinan katalog aktual** dan PostgreSQL terisolasi:

```powershell
npm.cmd run build
npm.cmd run preview:local -- private/catalog-retained-20261204.json
```

URL `http://127.0.0.1:3095`. Akun tiga role mempunyai password acak yang disimpan
hanya pada file privat temporary; script mencetak **path** file, tidak credential.
Jangan kirim isi file ke chat/repo/hosting. Perubahan preview bersifat sementara
dan hilang saat proses ditutup; MySQL sumber tidak dimodifikasi. Snapshot katalog
privat tidak disertakan di Git/Vercel, jadi di mesin lain export dahulu.

Tooling transfer dan admin pertama: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Pengujian

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run db:validate
npm.cmd run build
npm.cmd run test:e2e
npm.cmd audit
```

Unit/SQL memakai PostgreSQL WASM terisolasi. Integration suite menggunakan Prisma
dan adapter `pg` melalui socket PostgreSQL lokal, termasuk transaksi/race/rollback.
`test:e2e` menyalakan production Next dengan database uji sementara dan menjalankan
HTTP + browser tiga role (Edge/Chrome dan Python websocket-client yang sudah ada).
PGlite memultiplex koneksi atas satu backend: bukan pengganti uji race pada Neon
multi-backend/TLS jaringan. Tidak memakai database MySQL retained sebagai fixture.

Setelah build, smoke HTTP tanpa database (khusus mode unavailable):

```powershell
npm.cmd start -- --hostname 127.0.0.1 --port 3000
# terminal lain:
npm.cmd run test:http -- http://127.0.0.1:3000
```

Lihat [`docs/TESTING.md`](docs/TESTING.md) untuk hasil aktual dan batasannya.
Panduan Neon/Vercel: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Struktur

```text
src/app/                 App Router, halaman publik dan bukti admin guarded
src/components/          komponen React/Leaflet, Leaflet browser-only
src/domain/structures/   keenam struktur data; bebas framework/database
src/domain/              aturan direktori/kategori/antrean/undo/session/peta
src/server/              Prisma, TLS env, read services, guard session DB
src/services/            write transaction, auth, queue, catalogue/undo, accounts/import
prisma/                  schema + SQL migration beserta invariants manual
tests/                   unit, SQL dan integration Prisma/PostgreSQL terisolasi
public/assets/           salinan aset desain lama, bukan source PHP
```

`effect` dioverride ke patch 3.22.6 kompatibel untuk memperbaiki advisory
GHSA-7589-6fvf-x4pw pada dependency CLI Prisma, tanpa `audit fix --force` atau RC.
Jangan menyimpan data medis, dump privat, credential, atau log di `public/`.
