# Arsitektur dan roadmap

## Fondasi arsitektur

PHP Native OOP, tanpa framework, Composer, Node, atau bundler. Namespace `App\`
di-autoload dari folder `app`. PDO terhubung secara lazy, sehingga beranda tetap
bisa menjelaskan aplikasi kepada tamu meskipun database belum siap. Session login
tetap memerlukan validasi user ke database dan gagal secara tertutup bila DB gagal. Halaman direktori
mengembalikan HTTP 503 jika koneksi/schema gagal; error teknis hanya masuk log.

```text
Request HTTP
  → Apache .htaccess (blokir direktori/file privat)
  → public/index.php (bootstrap, header keamanan, session)
  → Core/Router (method + path persis)
  → Controllers/PublicController
  → Services/DirectoryService
  → Models/Facility → Core/Database (PDO) → MariaDB/MySQL
  → Core/View → Views/pages/* + Views/layouts/public.php
```

Rute publik dasar: `GET /`, `GET /fasilitas`, `GET /tentang`. Sejak tahap 2,
ditambah GET/POST `/masuk`, GET/POST `/daftar`, POST `/keluar`, serta dashboard
berdasarkan role di `/dashboard/*`. HEAD mengikuti GET; method yang tidak
didukung menerima 405. Path yang tidak dikenali menerima 404. Daftar rute dan
guard lengkap ada di `AUTHENTICATION.md`.

Tahap 3 menambah `/fasilitas/detail?id=…`, `/layanan`, `/peta`, JSON `/peta/data`,
serta GET/POST admin `/kelola/{fasilitas,kategori,layanan}` beserta `/buat`, `/ubah`,
dan `/hapus`. `CatalogController → CatalogService → CatalogRepository` menangani
write transaksi, versi row, dan snapshot audit; `HealthService` model membaca
layanan; `MapService` menyeleksi marker dari fasilitas aktif. Lihat `CATALOG.md`.

Folder contoh di prompt disesuaikan: template ditempatkan di `app/Views`, satu
front controller, tanpa direct entry point admin/petugas/pasien. Ini memusatkan
session dan role guard yang diimplementasikan pada tahap 2. Konfigurasi dipisah dari
document root. Shared hosting root proyek dilindungi `.htaccess`; deployment
dengan document root `public/` lebih direkomendasikan.

## Keamanan fondasi yang sudah ada

- PDO exception mode, prepared statements native, charset utf8mb4.
- Cookie HttpOnly, SameSite=Lax, Secure untuk APP_URL HTTPS, strict session mode.
- Session tersimpan di `storage/sessions`, bukan direktori publik.
- Helper `e()` meng-escape output; URL same-origin berdasarkan APP_URL tepercaya.
- CSRF digunakan pada registrasi, login, logout, dan semua write katalog.
- CSP same-origin, X-Frame-Options, nosniff, referrer policy.
- Error pengguna generik, log privat; APP_DEBUG tidak membocorkan exception.

Role guard, login/session regeneration, rate limiter, dan scope pembacaan dashboard
telah ditambahkan pada tahap 2; lihat `AUTHENTICATION.md`. CRUD katalog tahap 3
khusus admin, memiliki validasi server, penolakan FK/versi lama, dan audit atomik.
Tahap 5 menambah booking/panggil/status melalui QueueController → QueueService →
QueueRepository; write memakai transaksi, guard role, ownership/assignment,
CSRF dan konfirmasi. CSP hanya membuka `img-src` ke
`https://tile.openstreetmap.org` pada halaman `/peta`; script dan CSS tetap lokal,
JSON tetap same-origin. Tidak ada `unsafe-inline` atau wildcard eksternal.
Geolocation tetap nonaktif; tidak ada fitur lokasi pengguna.

Tahap 6: `AccountController → AccountService → AccountRepository`, rute admin
`/kelola/akun` dan semua peran `/profil`. AccountRules menggunakan validasi
identitas/password yang sama dengan registrasi; peran/status tetap allowlist.
Service write mengunci aktor/target/semua admin berurut ID untuk menjaga admin
terakhir dan memvalidasi ulang reauth/password, versi row, role aktif, serta FK.
Assignment mengunci target petugas sebelum fasilitas/assignment. Deadlock/timeout
akun menghasilkan 409 (bukan retry otomatis seperti antrean). Audit atomik nonundoable
tanpa identitas/hash. Migrasi 006 menambah users.row_version dan session_version;
AuthService membandingkan versi session pada setiap request. Detail: `ACCOUNTS.md`.

## Tahapan

1. **Fondasi:** konfigurasi, schema, routing, layout, test fondasi.
2. **Autentikasi:** registrasi pasien, seeder admin/petugas, password hash, login,
   logout POST+CSRF, session regeneration, role guard dan dashboard dasar.
3. **Fasilitas/layanan (selesai):** CRUD katalog, filter, pencarian, detail, peta,
   pencatatan sumber/verifikasi manual. Seed tetap DEMO tanpa koordinat.
4. **Struktur data (selesai):** class nyata, tests, integrasi service, undo terbatas dan halaman bukti.
5. **Antrean (selesai):** transaksi counter, FIFO, status, riwayat, pembatasan petugas.
6. **Akun/dashboard (selesai):** CRUD akun, penugasan, profil/password, invalidasi sesi, integrasi dashboard.
7. **Kualitas/deployment:** integration/e2e/concurrency tests, hardening, hosting.

## Integrasi struktur data tahap 4

| File tahap 4 | Digunakan melalui | Penerapan dan kompleksitas class |
| --- | --- | --- |
| `Stack.php` | AdminActivityService / UndoService | LIFO audit; push/pop/peek O(1), getAll O(n) |
| `Queue.php` | Graph::bfs / FacilityGraphService / QueueService | Node head/tail; enqueue/dequeue/front O(1), list O(n); FIFO pasien dalam transaksi tahap 5 |
| `LinkedList.php` | DirectoryService | Node data/next nyata; append O(1), search/delete/traverse O(n) |
| `Tree.php` | CategoryService | Parent-child node/children; insert dengan pencarian O(n), traversal O(n) |
| `Recursion.php` | CategoryService / Tree | Recursive preorder, postorder, search; O(n), ruang O(tinggi) |
| `Graph.php` | FacilityGraphService | Adjacency list; BFS/DFS O(V+E), Queue dipakai BFS |

Database merupakan sumber kebenaran persisten. Struktur data dibangun dari
snapshot query dalam request/transaksi dan dipakai dalam operasi fitur, bukan
global state PHP yang diasumsikan tetap hidup antar-request.

Undo bukan sekadar pop log: ambil aksi terbaru milik admin aktif, kunci entity, bandingkan versi dan snapshot
after dengan data saat ini (tolak jika konflik), kembalikan before dalam transaksi,
tandai undone_at, commit. Batasi entity/kolom dengan allowlist dan tidak menyimpan
hash password atau data sensitif di audit. Hapus yang berelasi tidak di-undo
sembarangan; fitur yang didukung harus disebut eksplisit.

Tree perlu validasi parent bukan diri sendiri/descendant untuk mencegah siklus
di service. Graph awal berarah, bukan jaringan rujukan resmi atau rute jalan.
Bobot NULL berarti tidak diketahui, bukan 0 km.

`StructureController` menampilkan `/struktur-data` (hasil preorder/postorder/search)
dan `/hubungan` (adjacency list serta BFS/DFS). **Keduanya sekarang dijaga AuthGuard
admin** sebelum query/validasi input, dengan layout dashboard dan tanpa tautan
bukti pada navigasi publik/nonadmin. `ActivityController` menjaga GET
`/kelola/aktivitas` dan POST `/kelola/aktivitas/undo` dengan guard admin dan CSRF.
`CatalogService` mengunci kategori, membangun Tree dan memeriksa topology usulan;
tidak lagi memakai penelusuran parent iteratif tahap 3. Kedalaman maksimum 64.
`DirectoryService` membangun LinkedList dari semua fasilitas aktif, memfilter node,
lalu memaginasi. Layanan dan peta tetap memakai filter SQL.

Write katalog dan undo mengunci row aktor terlebih dahulu untuk serialisasi lintas
session admin yang sama. Hanya update fasilitas/layanan baru `is_undoable=1`;
log lama, auth, create/delete/kategori dan log undo sendiri tetap tidak reversible.
`undo_expected_version` menghubungkan undo berurutan tanpa menurunkan row_version
atau menulis ulang snapshot asli. Detail dan biaya nyata ada di `DATA_STRUCTURES.md`.

## Antrean tahap 5

QueueRules memvalidasi tanggal/status. QueueRepository membaca riwayat dengan
owner/assignment di SQL; controller mengabaikan user_id/facility_id/nomor/status
dari payload pasien. Booking, batal, callNext dan staffStatus memvalidasi role aktif
lagi dalam transaksi. Urutan lock: aktor → layanan → fasilitas → kategori bila
perlu → assignment/counter → row antrean. Lock layanan menserialisasi semua write
antrean dan edit/undo katalog layanan, termasuk antar-tanggal (tradeoff skala kecil).

GET pasien `/antrean/{ambil,saya,detail}`, POST `/antrean/{ambil,batal}`; petugas
GET `/operasional/antrean`, POST `/operasional/antrean/{panggil,selesai,batal}`.
callNext membangun Queue dari SELECT menunggu ORDER BY queue_number, membandingkan
front dengan ID intent, lalu dequeue dan update/audit atomik. Retry hanya deadlock/
timeout (maksimum tiga percobaan); koneksi gagal/hasil commit tidak pasti tidak
diulang otomatis. Schema tahap 4 sudah cukup, tidak ada migrasi 005.
Detail: `QUEUES.md`. Tidak ada integrasi fasilitas resmi, polling, jam pelayanan
otomatis, perkiraan waktu tunggu atau data medis.
