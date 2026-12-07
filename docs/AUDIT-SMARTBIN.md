# Audit awal pengembangan lanjutan Sehat Akses

Tanggal pemeriksaan: 3 Desember 2026. Acuan permintaan: kelengkapan/interaktivitas
SmartBin, bisnis kesehatan Sidoarjo, dan **bukti/demonstrasi struktur data hanya admin**.
Dokumen ini baseline sebelum perubahan berikutnya, bukan klaim fitur rencana telah selesai.

**Pembaruan sesudah audit:** PDF `Contoh Web Struktur Data .pdf` (21 halaman)
telah diterima/diperiksa. Temuan di bawah tetap baseline historis; penyelesaian
akses admin, navigasi, Bootstrap dan Cara kerja dicatat di `SMARTBIN-BATCH-1.md`.

## 1. Lingkup dan keselamatan

- Inventaris workspace, pencarian nama/path/teks referensi SmartBin dan nama entri
  tujuh ZIP tingkat root tanpa mengekstrak atau mengubah arsip. Tidak menemukan
  referensi SmartBin yang dapat diidentifikasi. SmartRetailPOS bukan SmartBin.
  Perbandingan visual/fitur langsung belum dapat dilakukan tanpa file/link/gambar acuan.
- Audit source Sehat Akses: routing, controller/service/model/view, class struktur
  data, schema/migrasi, aset frontend, keamanan, test dan panduan instalasi.
  File vendor/biner tidak diperiksa baris demi baris; .env, isi session dan hash
  akun tidak dibuka untuk laporan. Proyek workspace lain tidak diubah.
- Tidak membuat proyek baru, mengganti framework, menjalankan migrasi, mengubah
  source aplikasi atau melakukan cleanup database pada tahap audit ini.
- Query inventaris domain berjalan dalam transaksi READ ONLY. Database preview
  saat ini memiliki **1 akun dan 5 activity log**: anggap sebagai data pengguna,
  bukan fixture yang boleh dibuang. Suite integrasi lanjutan wajib memakai DB/server
  uji terpisah; suffix `_auth_test` saja tidak membuktikan DB masih disposable.

## 2. Fondasi terverifikasi

Proyek aktif `sehat-akses/`, front controller `public/index.php`, root bridge
`index.php`, namespace App dan autoload sendiri. PHP Native OOP, PDO MySQL native
prepared statements, session, HTML/CSS/JavaScript. Tidak perlu Node/Composer.

Inventaris: 9 controller, 13 service, 6 model, 8 class/node struktur data + README,
33 template PHP. Leaflet 1.9.4 lokal, ubin OpenStreetMap setelah persetujuan muat.
**Bootstrap 5 belum terpasang**: nama `app/bootstrap.php` adalah bootstrap aplikasi
PHP, bukan library Bootstrap CSS/JS. Styling saat ini CSS custom.

Runtime preview: PHP 8.2.12, MariaDB 10.4.32 melalui PDO. Dua mount yang diperiksa:
`http://127.0.0.1:8086/sehat-akses` dan `http://127.0.0.1:8087` (document root public).
Tidak ada deployment publik yang diverifikasi.

Schema: **10 tabel, 93 kolom**, migrasi 002/003/004/006; tidak ada 005. Fresh SQL
lengkap, upgrade tidak boleh reimport schema atau mengulang migrasi yang sudah ada.
Data saat audit: 3 fasilitas DEMO, 10 kategori, 5 layanan, 3 edge, 1 akun, 5 log;
0 penugasan/antrean/counter/koordinat fasilitas. Tidak ada data fasilitas nyata
yang sudah bersumber dan dapat ditampilkan sebagai marker.

## 3. Pemetaan kebutuhan

| Kebutuhan | Kondisi sekarang | Penyesuaian berikutnya |
| --- | --- | --- |
| Login multi-role | Tersedia: pasien, petugas, admin, role guard, hash, logout POST, limiter, invalidasi sesi | Pertahankan; uji kembali guard setelah perubahan navigasi/API |
| Dashboard admin | Enam statistik pengguna/pasien/petugas/fasilitas/layanan/antrean; tautan CRUD katalog dan akun/penugasan | Feed pendaftaran terbaru khusus, detail statistik/status/tanggal, copy konsisten |
| Peta interaktif | Filter jenis/kecamatan/fasilitas, circle marker berbeda warna, popup, tooltip, keyboard, daftar alternatif, link detail | Panel detail terpilih; sinkronisasi filter/pilihan/loading/error; dataset bersumber bila tersedia |
| Direktori/detail | Pencarian/filter/paginasi, alamat/layanan, label DEMO, tombol peta dan booking per layanan | Sederhanakan journey dan konsistensi CTA, tanpa duplikasi komponen |
| Antrean simulasi | Booking/counter/kuota/audit transaksional; status, FIFO class Queue, batal, selesai, riwayat | Pertahankan aturan dan concurrency; perbaikan tampilan, bukan menulis ulang |
| Demo enam struktur data | Class nyata dan integrasi sudah ada; halaman bukti kartu/traversal, pencarian rekursif, graph BFS/DFS | Belum enam tab dengan operasi, visualisasi, log proses, hasil dan kompleksitas per tab; akses belum admin-only |
| Cara kerja | Belum ada route/halaman tersendiri | Halaman `/cara-kerja` dengan alur fasilitas → layanan → login → booking → dipanggil → selesai |
| Dashboard petugas | Statistik harian, penugasan, riwayat; layar operasional call/finish/cancel dalam scope | Pertahankan pembatasan; integrasi CTA/tampilan operasional lebih jelas |
| Dashboard pasien | Statistik aktif/riwayat/selesai; receipt/detail/status dan riwayat sendiri, CTA layanan | Kartu antrean aktif lebih menonjol; status saat ini diperbarui manual, belum realtime |
| Deployment | Panduan, konfigurasi env, deny file privat, root/subfolder, shared-hosting PHP/MySQL | Uji staging hosting/HTTPS/permission/restore nyata; belum dapat disebut sudah deployed |

Pengelolaan petugas **sudah ada** melalui `/kelola/akun` dan assignment fasilitas.
Tidak perlu membuat modul users atau tabel petugas kedua. Admin tidak otomatis
menjadi operator antrean atau mengambil nomor atas nama pasien.

## 4. Temuan prioritas

### P0 — akses bukti struktur data belum sesuai instruksi terbaru

`StructureController` saat ini tidak menerima AuthGuard. Guest mendapat HTTP 200
pada `/struktur-data` dan `/hubungan` di kedua mount. Isi yang ditampilkan berupa
katalog/graph, bukan daftar antrean pribadi, tetapi ini tidak memenuhi kebijakan
baru admin-only.

Tautan bukti/graph masih terdapat di footer publik, sidebar semua peran, direktori,
detail fasilitas dan halaman tentang. Menyembunyikan menu saja tidak cukup:
controller halaman **dan setiap endpoint operasi** harus requireUser('admin').
Guest diarahkan login, pasien/petugas 403; AJAX ditangani dengan respons sesuai
kontrak API tanpa data. Graph demonstrasi juga ditempatkan dalam area admin.
Integrasi internal LinkedList/Tree/Queue/Stack pada fitur publik/operasional tetap
berfungsi; yang dibatasi adalah halaman pembuktian/laboratoriumnya.

### P1 — Bootstrap 5 perlu integrasi, bukan diasumsikan sudah ada

Pasang distribusi CSS/JS Bootstrap 5 lokal beserta lisensi dan versi terkunci,
tanpa build Node/CDN runtime. Pertahankan custom CSS dan identitas Sehat Akses.
Periksa konflik `.container`, `.lead`, `.pagination`, breakpoint, form dan focus;
jangan sekaligus merombak semua template yang sudah bekerja. Pastikan CSP,
keyboard/reduced motion dan perangkat kecil tetap benar.

### P1 — demo bukan sekadar animasi JavaScript

Reuse Stack, Queue, LinkedList, Tree, Recursion dan adjacency-list Graph di
`app/DataStructures/`. Setiap operasi dikirim ke backend PHP ber-guard/CSRF,
backend menjalankan class nyata dan mengembalikan state, hasil serta langkah
proses. Frontend hanya menggambar hasil yang dihitung backend.

Laboratorium harus **terpisah dari antrean/undo/katalog riil**: sesi/state demo
per admin, ukuran node/log dibatasi, input divalidasi dan di-escape, tanpa nama/
email pasien. Push/pop demo tidak boleh menghapus audit, dequeue demo tidak boleh
memanggil pasien riil. Operasi asli tetap pada halaman operasional yang sudah ada.
Tidak menduplikasi class; tambahan method hanya bila diperlukan dan diuji.

### P1 — peta kosong karena data, bukan karena Leaflet belum dibuat

`/peta/data` saat ini mengembalikan 0 marker. MapService mensyaratkan koordinat
berpasangan, rentang valid, HTTPS sumber dan tanggal pemeriksaan; seed tidak
memilikinya. Jangan mengisi titik tengah kecamatan/alamat/telepon/jam palsu agar
peta tampak penuh. Panel detail dapat dikembangkan dan diuji dengan fixture browser/
DB uji yang jelas, tanpa mempublikasikannya sebagai fasilitas resmi. Penambahan
data nyata memerlukan verifikasi sumber tersendiri.

### P2 — konsistensi UI dan data terbaru

- DashboardService::admin masih menyebut pengelolaan akun/penugasan “menyusul”,
  padahal sudah tersedia. Ini copy usang, bukan fitur belum dibuat.
- Dashboard menampilkan maksimal 10 riwayat antrean, bukan panel khusus akun baru.
  Urut queue_date/nomor bukan urutan created_at pendaftaran lintas fasilitas.
  Gunakan label dan urutan yang tepat untuk akun baru vs booking terbaru.
- Beranda telah mengikuti permintaan sebelumnya: dua section “Dari informasi
  menuju akses” dan callout bawah dihapus; menu atas “Tentang proyek” dihapus.
  Halaman `/tentang` dan link batasan footer masih ada. Jangan mengembalikan bagian
  yang dihapus; Cara kerja baru berupa halaman tersendiri.
- Halaman bukti masih memakai label tahap 4 walaupun aplikasi mencapai tahap 6.

## 5. Keamanan yang harus dipertahankan

Role/is_active/session_version dibaca ulang, session regeneration, hash password,
CSRF semua write, konfirmasi aksi sensitif, SQL parameterized, output escaping,
private no-store, konfigurasi/session/log tidak publik. Pasien hanya owner sendiri;
petugas JOIN assignment aktual dan validasi ulang di transaksi.

QueueService sudah memakai lock aktor → layanan → fasilitas, counter scope dan
validasi duplicate aktif/kuota; nomor committed tidak diulang saat batal. Call
memakai Queue nyata + intent front, satu dipanggil per service/tanggal, status
monotonic, audit atomik dan retry lock terbatas. Jangan mengganti dengan MAX+1
tanpa lock atau mempercayai nomor/status/user_id dari JavaScript.

AccountService memakai versi row/session, reauth/limiter, FK RESTRICT dan proteksi
admin terakhir. Undo tetap terbatas update katalog milik admin sendiri dengan
snapshot/version; bukan delete log atau undo akun/antrean.

## 6. Pengujian audit ini

- Lint **109 PHP**: 108 di app/config/database/public/tests + root index.php.
- Parse **10** suite Python.
- Unit fondasi 23/23, katalog 20/20, struktur data 36/36, antrean 23/23:
  **102 pemeriksaan lulus**. Test pasangan transisi memeriksa yang diizinkan dan
  yang wajib ditolak, bukan mengizinkan semua transisi.
- Diagnose: koneksi, storage dan kolom schema sampai tahap 6 tersedia.
- **14 GET read-only**: home/fasilitas/layanan/peta/data/bukti/graph pada dua mount,
  semuanya 200. Akses publik bukti/graph dicatat sebagai gap, bukan hasil yang
  diharapkan setelah perubahan role nanti.
- Tidak menjalankan ulang suite fixture mutasi akun/antrean/concurrency selama
  audit. Hasil integration/browser tahap 6 ada di STAGE-6.md sebagai **historis**,
  bukan klaim pengujian itu baru dijalankan pada audit ini.
- Tidak menguji shared hosting, data lokasi nyata, seluruh kombinasi tombol atau
  perbandingan langsung SmartBin; jangan menganggap semuanya telah diverifikasi.

## 7. Urutan implementasi selanjutnya

1. **Admin-only evidence:** guard halaman dan operasi, rapikan semua tautan publik/
   nonadmin, pertahankan URL lama melalui route guarded/redirect aman. Perbarui
   expectation test lama yang sebelumnya memang menganggap bukti publik.
2. **Utama/navigasi/Cara kerja + Bootstrap 5:** reuse layout/komponen, tambah CTA
   pencarian fasilitas/peta/antrean dan halaman alur terpisah. Pertahankan penghapusan
   section/menu yang diminta sebelumnya. Uji mobile/desktop/link/keyboard.
3. **Panel peta:** state pilihan marker/list sinkron, panel detail/layanan/link,
   loading/error/empty/retry, filter dan navigasi detail, tanpa lokasi buatan.
4. **Laboratorium admin enam tab:** Stack push/pop/peek; Queue enqueue/dequeue/front;
   LinkedList append/prepend/search/delete; Tree insert/find/traversal; rekursi
   traversal/search langkah; Graph vertex/edge/BFS/DFS. Visualisasi/log/hasil/
   kompleksitas berasal dari backend. Test operasi/state/CSRF/role/empty/limit.
5. **Dashboard/refinement:** pendaftaran akun/booking terbaru yang jelas, statistik
   terfilter bila diperlukan, kartu aktif dan alur petugas. Reuse modul yang ada.
6. **Regresi dan hosting:** DB/server uji benar-benar terpisah dari preview berakun,
   backup+migrasi hanya jika diperlukan, concurrency ulang, lalu checklist staging
   PHP/MySQL/HTTPS/permission/restore. Tidak deploy tanpa hosting/otorisasi.

Setiap batch kecil diuji sebelum batch berikutnya. Tahap awal guard/navigasi/panel
tidak memerlukan penambahan schema; kebutuhan migrasi laboratorium diputuskan dari
state persistence, bukan menambah tabel spekulatif. Acuan SmartBin perlu dikirim
agar kelengkapan dan interaksinya dapat dibandingkan secara nyata, bukan ditebak.
