# Audit migrasi Sehat Akses ke Vercel

Tanggal: 4 Desember 2026. Target baru diminta pengguna: Next.js, TypeScript,
PostgreSQL/Neon, Prisma, Leaflet/OpenStreetMap. Dokumen ini menggantikan **target**
deployment PHP/shared hosting, bukan menghapus implementasi PHP.

## Baseline sebelum perubahan

- Inventaris statis membaca 171 file sumber/dokumentasi/test: `app` 90 file/3885
  baris, `config` 2/25, `database` 7/277, `docs` 20/2857, `public` 19/2164,
  `tests` 33/3375. Vendor/aset biner, session, log, kredensial tidak diaudit sebagai
  kode aplikasi. Inventaris bukan bukti seluruh perilaku sudah lulus regresi.
- 116 file PHP lolos lint. Unit PHP dijalankan tanpa fixture/database:
  struktur data **36/36**, antrean **23/23**, katalog **20/20**.
- Entry point `public/index.php`: controller → service → repository/PDO → MySQL.
  Semua rute publik, auth, dashboard, akun/penugasan, katalog, undo, laporan,
  antrean pasien/operator, peta, dan struktur data diinventarisasi.
- SQL instalasi: 10 tabel/93 kolom; **tiga fasilitas DEMO**, 10 kategori, lima
  layanan, tiga hubungan; **tanpa akun**. SQL ini tidak memuat tiga fasilitas nyata
  yang ditambahkan ke database lokal. Jangan menganggap seed sebagai backup.
- Database lokal `sehat_akses_auth_test` berisi data pengguna yang harus dilindungi,
  bukan database disposable. Audit ini **tidak** menghubunginya atau mengubahnya.
- `.env` PHP saat audit mengarah ke hosting lama/production. Tidak diubah atau
  diwariskan ke aplikasi Next. Password hosting pernah muncul di percakapan;
  rotasi melalui provider diperlukan. Jangan salin credential itu ke Neon.

## Fitur dan kontrak yang harus dipertahankan

| Area | Sumber PHP utama | Kontrak migrasi |
|---|---|---|
| Auth | AuthService, AuthRateLimiter, Security | Hash password, registrasi pasien saja, rotasi token, idle 30 menit/absolut 8 jam, role/status/version dibaca ulang, CSRF, rate limit persisten |
| Dashboard | DashboardService, DashboardController | Pasien tanpa sidebar; admin/petugas dengan sidebar; scope data tidak dari parameter pengguna |
| Direktori | DirectoryService, Facility, HealthService | Search/paginasi, status aktif, label DEMO, informasi kosong bukan fakta buatan |
| Katalog | CatalogService, CatalogValidator, CategoryService | Admin-only, versi optimistik, audit atomik, FK RESTRICT, kategori bebas siklus/depth ≤64 |
| Antrean | QueueService, QueueRepository, QueueRules | Jakarta hari ini–+7, duplikat aktif ditolak, nomor unik/monoton, kapasitas transaksional, FIFO, satu dipanggil, ownership/assignment |
| Undo | UndoService, AdminActivityService | LIFO update fasilitas/layanan milik admin sendiri; intent/versi/snapshot; audit; tanpa undo create/delete/akun/antrean |
| Akun | AccountService, AccountRules | Reauth, proteksi admin terakhir, invalidasi session, penugasan dibatasi, riwayat dilindungi |
| Peta | MapService, map.js | Leaflet browser-only; koordinat bersumber/terverifikasi; OSM opt-in, atribusi; bukan navigasi/nearest/diagnosis |
| Laporan | DashboardService::report | Tujuh tanggal kunjungan nyata, agregat status dan aktivitas admin; tidak mengarang ekspor/rentang |
| Bukti | StructureController, AuthGuard | Struktur data/Graph hanya admin di server, termasuk API/HEAD; bukan menyembunyikan menu saja |

## Enam struktur data: temuan nyata

| Struktur | Implementasi PHP | Pemakaian aktual | Port TypeScript |
|---|---|---|---|
| Stack | Node + pointer top | Kandidat undo; DFS | Node + top, bukan array.pop sebagai implementasi |
| Queue | Node + head/tail | Call-next FIFO; BFS | enqueue/dequeue O(1), reset tail setelah kosong |
| Linked List | Node + head/tail | Pencarian direktori | append/searchAll/traversal, bukan filter array sebagai pengganti struktur |
| Tree | Forest di bawah sentinel 0 | Kategori, validasi parent | Validasi orphan/duplicate/cycle/depth sebelum publikasi tree |
| Recursion | Traversal/search memanggil diri | Outline/path dan validasi tree | Preorder/postorder/search rekursif nyata, bounded 64 |
| Graph | Directed adjacency list | Hubungan fasilitas BFS/DFS | Queue/Stack aktual, bobot tidak diketahui tetap null |

Struktur request-local tidak menjadi database, session, atau global mutable state.
Biaya materialisasi node/query tetap O(n); tidak mengklaim transaksi FIFO/undo O(1).

## Perubahan arsitektur yang diperlukan

1. Aplikasi Next terisolasi di **`next/`**. PHP, SQL MySQL, test, aset dan data lama
   tetap ada. Vercel Root Directory harus menunjuk `sehat-akses/next`, bukan root PHP.
2. App Router/Server Components untuk read; Route Handler/Server Action untuk
   mutation dengan validasi, CSRF/Origin dan server-side authorization. Jangan
   menerima actor/role dari form sebagai identitas tepercaya.
3. Prisma PostgreSQL (Node runtime) + Neon pooled URL untuk request, direct URL
   untuk migrasi. Tidak menulis session/log runtime ke filesystem Vercel.
4. Tambah tabel session persisten: simpan hash token opaque, bukan token plaintext.
   Tidak memigrasikan session PHP. Perlu login ulang, cookie HttpOnly/Secure/Lax.
5. MySQL auto increment unsigned → PostgreSQL bigint identity + CHECK positif;
   flag → boolean; enum → native enum; JSON → JSONB; DATE tetap DATE.
   DATETIME lama adalah waktu dinding Asia/Jakarta: importer harus konversi secara
   eksplisit ke timestamp bertimezone, bukan menganggapnya UTC.
6. Ganti generated `parent_scope` dengan unique expression index, dan generated
   `active_user_id` dengan partial unique index. Kolom turunan tidak perlu diimpor.
   Composite FK service/facility dan audit harus tetap dilindungi database.
7. Tambah partial unique index satu antrean `dipanggil` per service/tanggal.
   Prisma schema saja tidak menyatakan semua CHECK/expression/partial index:
   custom migration SQL adalah bagian kontrak; jangan memakai `db push`.
8. Password bcrypt PHP `$2y$` perlu adapter teruji atau reset aman sebelum port
   akun. Tidak ada migrasi hash/session otomatis pada batch fondasi.
9. React meng-escape teks; popup Leaflet memakai DOM textContent. Tidak ada fetch
   sumber URL admin di server (menghindari SSRF), tidak ada koordinat DEMO geografis.

## Koreksi catatan deployment sebelumnya

- Error FTP `app\\bootstrap.php` menunjukkan path Windows dikirim tanpa normalisasi;
  bukan bukti semua file PHP diblokir. Webroot InfinityFree pada screenshot `htdocs`,
  bukan asumsi `public_html`. Tidak dilanjutkan karena target kini berubah.
- SSL website lama belum diverifikasi, source upload belum lengkap, schema hosting
  belum terbukti terimpor. Tidak ada deployment Sehat Akses yang dinyatakan berhasil.
- File session boleh pada shared PHP hosting yang persisten; masalah filesystem
  ephemeral/shared session khusus Vercel. Redis bukan kewajiban: PostgreSQL cukup.
- HTTPS website tidak mengenkripsi koneksi database terpisah. Neon harus TLS dan
  server certificate diverifikasi. Jumlah kolom tidak menentukan kebutuhan 10 MB.
- Softaculous/WordPress tidak menginstal aplikasi custom ini. Tidak dipakai.

## Urutan batch dan gerbang penerimaan

1. **Audit**: dokumen ini, baseline, inventaris rute/fitur, tanpa mutasi DB lama.
2. **Fondasi**: Next/TS, Prisma + migration PostgreSQL, enam struktur dan domain,
   direktori/layanan/detail/peta publik, test unit dan SQL PostgreSQL terisolasi.
3. **Auth dan role**: session DB + CSRF/rate limiter + registrasi/login/logout,
   tiga dashboard, profil, port akun/penugasan/reauth/admin terakhir.
4. **Write parity**: katalog dan siklus kategori, FIFO/kuota/booking/cancel,
   undo dengan snapshot/version + audit atomic + uji race/rollback.
5. **Cutover data**: export read-only terkontrol → dry-run importer → Neon branch
   kosong → rekonsiliasi counts/ids/sequence/constraints. Pilih katalog-saja atau
   akun/riwayat secara eksplisit. Tidak mengekspor data pengguna ke public/repo.
6. **Vercel staging**: konfigurasi private env → migrate → build → HTTP/browser
   seluruh role/CSRF/ownership/assignment/DB fault/mobile/concurrency. Production
   hanya sesudah gate selesai dan kredensial demo tidak bisa dipakai publik.

**Batas batch fondasi:** skema dan read UI bukan pengganti port autentikasi/CRUD/
transaksi. Build lulus bukan bukti Neon tersambung atau seluruh fitur siap online.
Status aktual diperbarui di `next/README.md` dan `next/docs/DEPLOYMENT.md`.

## Kemajuan setelah audit (4 Desember 2026)

Auth/roles, write katalog/akun/queue, undo terbatas dan laporan telah dipindahkan.
Uji lokal dan browser authenticated dilakukan melalui login normal, bukan bypass.
Katalog aktual diekspor read-only (6 fasilitas/10 kategori/5 layanan/3 hubungan)
dan dimasukkan ke database Neon baru; akun/riwayat retained tidak dipublikasikan.
Branch Neon verifikasi terpisah lulus 20 integration tests jaringan pooled/TLS.
Staging telah terbit di https://sehat-akses-staging.vercel.app/ pada proyek baru,
bukan mengganti aplikasi lain. Rincian hasil, batas dan akses privat pada
[`../next/docs/STATUS.md`](../next/docs/STATUS.md). Temuan/batas baseline di atas
tetap historis, bukan klaim bahwa deployment terbaru belum pernah dilakukan.
