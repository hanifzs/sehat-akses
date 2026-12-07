# Pengujian Sehat Akses

## Pembaruan pasien tanpa sidebar

Lihat [UI-PATIENT.md](UI-PATIENT.md). Hasil akhir batch pasien: **116 PHP** lint,
**11 Python** parse, **168** responsive browser, **108** browser native antrean,
**79** HTTP SmartBin/pasien, **80** HTTP antrean, **38** autentikasi,
**22** read model dashboard/pencarian, **36** fault, **23** unit fondasi,
dan **15** public smoke pada preview subfolder. Semua lulus.
Fixture hanya di database disposable khusus batch-1, berurutan.

## Hasil terbaru — referensi PDF SehatAkses

Rincian: [UI-REFERENCE.md](UI-REFERENCE.md). Lint **114 PHP**, parse **11 Python**,
unit **102**, responsive browser **144** pada mount subfolder disposable dan
**44** publik pada root preview, HTTP `smartbin_http.py` **68**, browser interaktif
katalog/peta **27**, read model dashboard **14**, fault injection **36**.
Seluruh fixture dijalankan berurutan hanya di database khusus batch-1.

`tests/dashboard_reference.php` menolak database selain
`sehat_akses_smartbin_batch1_auth_test`; menguji periode tujuh hari, konsistensi
grafik/status, pembatalan/kuota, cakupan petugas, tiket dan privasi pasien.
`browser_smoke.py` kini juga menguji skema offline, panel detail, peta di layout
akun, laporan admin-only, no-JS navigation, dan toggle password.
`catalog_unavailable.php`: `/peta` kini 503 bila data direktori gagal, tanpa
membuat fasilitas pengganti; laporan guest 302 dan session DB-failure 503.

## Penyesuaian SmartBin batch 1 — historis

Lihat [SMARTBIN-BATCH-1.md](SMARTBIN-BATCH-1.md) untuk hasil, lingkup, pemulihan
timeout dan keterbatasan aktual. `tests/smartbin_http.py` memakai helper fixture
akun yang sudah ada dan menolak CLI selain testing + database khusus
`sehat_akses_smartbin_batch1_auth_test`. CLI/server wajib ke target yang sama.
`browser_smoke.py` juga menguji Cara kerja, keyboard FAQ dan bukti admin-only.
`structures_http.py` sekarang membutuhkan admin untuk pembacaan bukti/Graph.

**Peringatan:** contoh konfigurasi dan hasil tahap lama di bawah bersifat
historis. Preview `sehat_akses_auth_test` saat ini mengandung akun pengguna;
jangan arahkan fixture/reset limiter ke sana. Gunakan database kosong khusus
yang benar-benar disposable; suffix nama saja tidak cukup. Semua suite fixture
harus berurutan, jangan berbagi DB secara paralel.

## Suite

- `tests/run.php`: test unit fondasi tanpa database; escaping, URL root/subfolder,
  routing, CSRF, env parsing.
- `tests/database.php`: test integration PDO dan schema; hanya nama database `_test`,
  seluruh perubahan row di-rollback. Database harus kosong dari data pengguna,
  sudah diimpor seed SQL dan tidak dipakai aplikasi lain.
- `tests/diagnose.php`: diagnosis CLI, tidak tersedia dari web.
- `tests/dev-router.php`: router development dengan allowlist aset.
- `tests/unavailable.php`: fault injection koneksi gagal, verifikasi 503 tanpa
  kebocoran error/detail konfigurasi atau data DEMO pengganti.
- `tests/smoke_http.py`: stdlib Python; beranda, direktori, navigasi/aset, cookie,
  header keamanan, 404/405 dan blokir file privat terhadap server HTTP nyata.
- `tests/browser_smoke.py`: opsional, Python + websocket-client yang telah tersedia
  pada lingkungan uji; headless Edge/Chrome dengan profil baru, bukan profil login
  pengguna. Uji viewport/reduced-motion, menu mobile, Escape, ukuran tombol menu.
  Ini alat pengujian, bukan dependensi runtime aplikasi PHP.
- `tests/auth_database.php`: seeder, idempotensi, konflik akun, penugasan, dan
  limiter persisten/expiry; hanya APP_ENV=testing dan database *_auth_test.
- `tests/auth_fixture.php`: helper CLI suite, tidak ada endpoint fixture web.
- `tests/auth_http.py`: integrasi nyata HTTP+PDO, akun fixture sementara dan cleanup.
- `tests/auth_unavailable.php`: login/register fail-closed 503 dan logout tetap
  menghancurkan session saat koneksi database gagal (fault injection lokal).
- `tests/catalog_unit.php`: validator/filter/URL/DEMO/kelayakan marker tanpa DB.
- `tests/catalog_database.php`: atomic audit+CRUD, rollback ketika audit gagal,
  FK riwayat, pindah fasilitas layanan berantrean, versi, dan parent kategori.
- `tests/catalog_fixture.php`: inspect/cleanup katalog, helper CLI *_auth_test.
- `tests/catalog_http.py`: CRUD/CSRF/role/filter/detail/paginasi/audit/konkurensi
  melalui Apache/PHP/MySQL nyata, hanya fixture ber-tag yang dibersihkan.
- `tests/catalog_browser.py`: browser terisolasi, interaksi marker dan error peta
  memakai JSON sintetis lokal browser; fokus dan inline error form admin nyata.
- `tests/catalog_unavailable.php`: request subprocess dengan koneksi gagal,
  termasuk JSON anonim/terautentikasi yang tetap memberi 503 tanpa kebocoran.

## Hasil tahap 1 (historis)

Lingkungan: PHP 8.2.12/PDO MySQL, MariaDB 10.4.32, Apache 2.4 dari XAMPP.
MariaDB memakai datadir baru di temporary OpenCode, loopback port 3307, database
`sehat_akses_test`; bukan database XAMPP pengguna. Apache memakai konfigurasi uji
terpisah pada loopback 8086/8087, tanpa mengubah httpd.conf pengguna.

Hasil yang telah dijalankan:

| Pengujian | Hasil |
| --- | --- |
| Lint seluruh source PHP | 24 file, 0 syntax error |
| Impor SQL ke database kosong MariaDB | Berhasil, sembilan tabel |
| Fondasi PHP, termasuk cookie Secure/HttpOnly/SameSite | 17/17 lulus |
| Integration PDO/schema/constraint | 19/19 lulus, perubahan test rollback |
| Fault injection database tidak tersedia | Lulus: HTTP 503, tidak membocorkan detail, tidak memakai fallback |
| HTTP Apache, root proyek pada subfolder `/sehat-akses` (8086) | 15/15 lulus |
| HTTP Apache, document root `public/` (8087) | 15/15 lulus |
| Responsive tiga halaman pada 375×812, 768×1024, 1440×900, 812×375 | 12/12 lulus tanpa horizontal overflow |
| Menu mobile 375px | Buka/tutup Escape dan tombol ≥44px lulus |
| Reduced-motion pada 12 tampilan | Aktif, scroll behavior auto |
| Lighthouse beranda | Accessibility 100, Best Practices 100, SEO 100 |

Kontras angka langkah diperbaiki setelah audit pertama (95 → 100 accessibility).
Skor otomatis bukan bukti aksesibilitas menyeluruh atau hasil seluruh aplikasi.
Foto mobile tersimpan lokal pada `storage/test-results/mobile-home.png` (diabaikan
Git). Tidak ada audit performa, dan belum ada uji MySQL 8 atau hosting online.

Contoh menjalankan HTTP suite sesudah server lokal aktif:

```powershell
python tests/smoke_http.py http://localhost/sehat-akses
python tests/browser_smoke.py http://localhost/sehat-akses
```

Python hanya untuk alat bantu uji, bukan syarat menjalankan aplikasi di XAMPP.
Pengujian visual desktop/tablet diperiksa dari screenshot browser; mobile diuji
dengan browser headless nyata. Dynamic text zoom dan audit screen reader manual
belum dilakukan.

## Hasil tahap 2

Lingkungan sama: PHP 8.2.12, MariaDB 10.4.32, Apache 2.4.58. Database baru khusus
`sehat_akses_auth_test` di datadir temporary port 3307; Apache temporary port
8086 (subfolder) dan 8087 (document root public). Tidak menyentuh data pengguna.

| Pengujian aktual | Hasil |
| --- | --- |
| Lint seluruh file PHP tahap 2 | 41 file, 0 syntax error |
| Unit fondasi, router POST, validasi akun | 23/23 lulus |
| Integration constraint/schema versi tahap 2 | 19/19 lulus |
| Seeder dan rate limiter database | 9/9 lulus |
| HTTP autentikasi pada subfolder 8086 | 38/38 lulus |
| HTTP autentikasi pada public document root 8087 | 38/38 lulus |
| HTTP regresi publik | 15/15 pada masing-masing pola, total 30 |
| Fault login/register/logout saat DB gagal | 3/3 lulus |
| Responsive 5 halaman publik/form + 3 dashboard × 4 viewport | 32/32 lulus |
| Menu mobile, Escape, target tombol ≥44px, reduced-motion publik | Lulus |
| Migrasi schema lama | 9 → 10 tabel, tiga fasilitas tetap ada |
| Lighthouse /masuk | Accessibility 100 / Best Practices 100 / SEO 100 |
| Lighthouse /daftar | Accessibility 100 / Best Practices 100 / SEO 100 |

Cakupan 38 skenario HTTP: guest, tiga role, role dari POST, hashing password,
duplikat email, error aman, input array/SQL injection, pesan login generik, rotasi
session dan CSRF, cross-role 403, data pasien sendiri, lingkup fasilitas petugas,
petugas tanpa assignment, admin global, logout POST/CSRF, replay session lama
(termasuk positive control cookie valid), pencabutan role/nonaktif, expiry idle/
absolut, serta rate limit yang tetap berlaku setelah cookie baru.

Responsive diuji pada 375×812, 768×1024, 1440×900, 812×375 di browser headless nyata,
dengan login role sebenarnya dan data fixture di database. Antrean fixture
701–703 bukan nomor yang dihasilkan service booking. Data fixture dibersihkan
setelah suite; foto pengujian saja tersimpan di storage/test-results (Git ignored).
Tabel pada mobile boleh digeser di region scroll, tanpa horizontal overflow halaman.

Fault test sengaja menambah error koneksi ke log privat. Error tersebut diharapkan;
tidak ditemukan warning/fatal PHP atau query gagal pada alur normal yang diuji.
Audit Lighthouse otomatis bukan pengganti screen reader manual atau audit keamanan.
Belum ada uji pada MySQL 8, HTTPS hosting nyata, kirim email, atau load test.

### Menjalankan integration autentikasi

Buat **database kosong khusus** berakhiran `_auth_test`, impor SQL lengkap dan
arahkan server HTTP serta CLI ke database yang sama. Jangan arahkan ke data nyata;
suite membuat/menghapus fixture dan mereset limiter pada database uji tersebut.
Jangan jalankan suite yang memakai database yang sama secara paralel.

```powershell
$env:APP_ENV='testing'
$env:DB_DATABASE='sehat_akses_auth_test'
# Sesuaikan DB_PORT, DB_USERNAME, DB_PASSWORD jika perlu.
& 'C:\xampp\php\php.exe' tests/auth_database.php
python tests/auth_http.py http://localhost/sehat-akses 'C:\xampp\php\php.exe'
python tests/browser_smoke.py http://localhost/sehat-akses --auth 'C:\xampp\php\php.exe'
& 'C:\xampp\php\php.exe' tests/auth_unavailable.php
Remove-Item Env:APP_ENV
Remove-Item Env:DB_DATABASE
```

Python+websocket-client hanya diperlukan untuk responsive browser suite opsional;
runtime PHP dan pengujian unit/database tidak menggunakannya. PHP fixture menolak
akses web, APP_ENV selain testing, atau nama database tanpa suffix yang disyaratkan.

## Hasil tahap 3

Lingkungan XAMPP yang sama, Apache sementara 8086/8087, database
`sehat_akses_auth_test` pada MariaDB temporary port 3307. Upgrade 003 telah
diterapkan **hanya pada database uji**. Impor baru diuji pada database tambahan
kosong `sehat_akses_stage3_fresh_test`. Tidak ada konfigurasi global XAMPP atau
database pengguna yang diubah.

| Pengujian aktual | Hasil |
| --- | --- |
| Lint PHP | 62 file, tidak ada syntax error |
| Unit fondasi | 23/23 |
| Unit katalog/marker | 20/20 |
| Constraint/schema | 19/19 (hasil migrasi), 19/19 (fresh import) |
| Seeder/limiter | 9/9 |
| CatalogService transaksi/rollback | 12/12 |
| HTTP katalog subfolder | 122/122 |
| HTTP katalog public root | 122/122 |
| HTTP auth regresi | 38/38 + 38/38 |
| HTTP publik regresi | 15/15 + 15/15 |
| Fault katalog/peta | 9/9 |
| Fault auth/direktori regresi | 3/3 + 1/1 |
| Responsive 23 halaman × 4 viewport | 92/92 |
| Browser interaksi | 18/18 |
| Live OpenStreetMap setelah tombol muat | 18/18 ubin termuat, nol marker seed |
| Lighthouse /fasilitas | A11y 100 / Best Practices 100 / SEO 100 |
| Lighthouse /layanan | A11y 100 / Best Practices 100 / SEO 100 |
| Lighthouse /peta awal | A11y 100 / Best Practices 100 / SEO 100 |

HTTP katalog mencakup guard GET/POST, CSRF create/update/delete, ID invalid dan
missing, persisted create/update/delete ketiga entitas, penolakan duplikat,
normalisasi DEMO, escaping stored HTML, wildcard literal/SQL injection, filter
gabungan, soft deactivation, relasi layanan, parent self/descendant/missing,
penghapusan berelasi, JSON/seed tanpa marker, audit before/after, konflik versi,
dua penulis bersamaan dan reparent berlawanan tanpa siklus. Service database test
menunjukkan kegagalan audit benar-benar memulihkan entity/versi, termasuk delete.

Responsive: 8 halaman publik, 3 dashboard dengan login nyata, dan 12 halaman
admin (list/buat/ubah/konfirmasi hapus tiap entitas), masing-masing pada 375×812,
768×1024, 1440×900, 812×375. Reduced-motion publik dan menu mobile tetap diuji.
Screenshot mobile form menggunakan capture viewport untuk menghindari artefak
full-page CDP mobile yang mengulang potongan gambar; pengukuran overflow memakai DOM.

Marker positif, tiga warna jenis, label DEMO, keyboard/popup aman, dan tombol
tanpa drag diuji dengan **JSON sintetis di browser uji saja**. Tidak menyisipkan
koordinat rekaan ke database. Fault JSON/ubin juga diintersep lokal browser.
Form gagal diuji dengan autentikasi admin sebenarnya, fokus ke ringkasan dan
inline error. Peta live diuji terpisah dengan endpoint asli yang mengembalikan
marker kosong serta ubin OSM sungguhan. Tidak ada JS exception/CSP violation
pada flow yang diperiksa. Pengujian interaktif final juga lulus pada public root.

Audit peta semula 97 karena aria-label di div generik; role region memperbaikinya
menjadi 100. Lighthouse tidak menguji marker/ubin setelah tombol muat; tidak ada
skor performance atau klaim semua halaman aplikasi telah diaudit. Audit paralel
tool sempat gagal internal dan dijalankan ulang serial. Test gabungan sempat
timeout setelah dua suite HTTP lulus; responsive dijalankan ulang terpisah dan lulus.

Migrasi mempertahankan row (3 fasilitas, 10 kategori, 5 layanan; akun/antrean 0).
Fresh import: 10 tabel dan 90 definisi kolom sama dengan hasil migrasi, tanpa
koordinat seed. Semua fixture akun/antrean/katalog dibersihkan setelah suite.
Log koneksi gagal berasal dari fault injection; tidak ada warning/fatal PHP
pada alur normal yang diuji.

### Menjalankan suite tahap 3

Gunakan database khusus berakhiran `_auth_test`, `APP_ENV=testing`, SQL tahap 3,
dan server/CLI pada database yang sama. **Jangan jalankan suite fixture bersamaan**.
Tidak ada test credentials yang dipersistenkan atau default password.

```powershell
& 'C:\xampp\php\php.exe' tests/catalog_unit.php
& 'C:\xampp\php\php.exe' tests/catalog_unavailable.php
$env:APP_ENV='testing'
$env:DB_DATABASE='sehat_akses_auth_test'
# Sesuaikan DB_HOST/DB_PORT/DB_USERNAME/DB_PASSWORD untuk database uji.
& 'C:\xampp\php\php.exe' tests/catalog_database.php
python tests/catalog_http.py http://localhost/sehat-akses 'C:\xampp\php\php.exe'
python tests/browser_smoke.py http://localhost/sehat-akses --auth 'C:\xampp\php\php.exe'
python tests/catalog_browser.py http://localhost/sehat-akses 'C:\xampp\php\php.exe'
Remove-Item Env:APP_ENV
Remove-Item Env:DB_DATABASE
```

Python+websocket-client+Edge/Chrome hanya untuk browser suite opsional, bukan
dependensi runtime. Folder `storage/test-results` dibuat otomatis untuk foto
uji dan harus writable (diabaikan Git). Temp profile dibuat khusus, tidak memakai
profil browser pengguna. Beri waktu cukup bila menggabungkan banyak suite.

## Batas historis tahap 3

CRUD akun/penugasan, ubah profil/password, enam struktur data, traversal rekursif,
transaksi/concurrency booking, panggil FIFO, undo, dan deployment publik:
implementasi direncanakan tahap 4–7. Constraint unik database
bukan pengganti test concurrency aplikasi yang nanti harus memakai beberapa
koneksi/request paralel terhadap layanan antrean nyata.

## Hasil aktual tahap 4 — 3 Desember 2026

Runtime uji: PHP XAMPP 8.2, Apache, MariaDB loopback 3307, Windows, Python dan
Edge/Chrome CDP untuk browser. Bukan uji hosting publik. Server subfolder
`http://127.0.0.1:8086/sehat-akses` dan public document root `http://127.0.0.1:8087`
menggunakan database fixture yang sama, diuji **bergiliran**.

| Pemeriksaan | Hasil |
| --- | --- |
| Lint PHP | 82/82 file |
| Parse Python test | 6/6 file |
| Fondasi / unit katalog regresi | 23/23 + 20/20 |
| Enam struktur data dan CategoryService | 36/36 |
| Transaksi katalog regresi | 12/12 |
| Undo database nyata / fault audit | 23/23 |
| HTTP tahap 4 | 50/50 per pola instalasi, 100 total |
| HTTP katalog regresi | 122/122 per pola, 244 total |
| HTTP auth / publik regresi | 38/38 + 15/15 per pola, 76 + 30 total |
| Seeder / persistent limiter | 9/9 |
| Fault katalog/struktur/undo | 13/13 |
| Fault auth / direktori | 3/3 + 1/1 |
| Responsive: 26 halaman × 4 viewport | 104/104 |
| Interaksi browser, termasuk form update/undo nyata | 26/26 per pola instalasi |
| Live OSM setelah consent | 18/18 ubin, nol marker seed |
| Lighthouse `/struktur-data` | Accessibility 100 / Best Practices 100 / SEO 100 |
| Lighthouse `/hubungan` | Accessibility 100 / Best Practices 100 / SEO 100 |
| Constraint DB | 19/19 pada migrated preview, fresh tahap 4 dan synthetic tahap 3+004 |
| Paritas schema | 91 definisi kolom sama di ketiga database (tanpa urutan fisik) |

Unit membuktikan LIFO/FIFO, empty/underflow/reuse, tautan node sebenarnya,
append/prepend/delete head–middle–tail, predicate search, orphan/cycle/depth bound,
urutan preorder/postorder dan pencarian rekursif. Graph memeriksa siklus, vertex
terisolasi, arah, bobot NULL/invalid, BFS/DFS, dan rantai 300 vertex.

Undo PDO memeriksa restore field fasilitas/layanan, versi monoton, audit utuh,
undo berturut-turut, chain setelah update baru, larangan skip/aktor lain,
konflik edit admin lain atau external state tanpa kenaikan versi, row terhapus,
nama lama dipakai, relokasi layanan dengan queue baru, snapshot incomplete/
unsafe/noncanonical, role/status tidak aktif, serta audit insert gagal. Kasus
terakhir memakai trigger test-only bernama acak, scope aktor fixture, dan
membuktikan entity, versi **serta undone_at** rollback seluruhnya.

HTTP concurrency memakai dua session berbeda (bukan diserialisasi session PHP):
duplikasi undo menghasilkan tepat satu 303 dan satu 409; update-vs-undo stale
juga satu commit dan satu konflik, tidak keduanya menimpa. Isolasi log aktor,
CSRF, checkbox konfirmasi, log_id intent, GET 405 dan source privat turut diuji.
Ini **bukan** concurrency booking/nomor/FIFO pasien.

Browser native form membuat fasilitas DEMO test, mengubah deskripsi, membuka
snapshot, mengonfirmasi undo, dan membaca form edit kembali untuk membuktikan
nilai asli serta row_version 3. Expanded snapshot pada 375px dan aktivitas
desktop tidak overflow. Responsive mencakup 10 halaman publik, 3 dashboard,
12 halaman katalog admin, serta aktivitas; viewport 375×812, 768×1024,
1440×900 dan 812×375. Map positive markers tetap browser-only intercepted JSON;
tidak ada koordinat sintetik disimpan ke database.

Migrasi 004 dijalankan satu kali pada preview. Verifikasi terpisah membuat
`sehat_akses_stage4_fresh_test` dari SQL penuh dan
`sehat_akses_stage4_migrated_test` dari schema sebelum kolom 004 (synthetic tahap 3),
lalu menguji log historis non-undoable sebelum/sesudah ALTER. Fixture log/akun
migrasi dibersihkan; 91 definisi kolom disamakan dengan preview migrated asli.
Tidak membandingkan urutan fisik kolom atau counter auto-increment sebagai schema.

Catatan perbaikan selama pengujian: selector JavaScript dalam harness browser
sempat salah kutip dan diperbaiki sebelum rerun 26/26. Lighthouse awal gagal
target-size tautan footer (96); jarak/tinggi klik diperbaiki, audit akhir 100.
Skrip migrasi ad-hoc pertama berhenti karena fixture log belum mempunyai user_id;
schema parsial diperiksa, akun fixture dibuat, lalu hanya langkah yang belum
diterapkan dilanjutkan—tidak mengulang ALTER. Fatal ini berasal dari skrip CLI
ad-hoc, bukan request aplikasi. Fault koneksi yang sengaja diuji tercatat di log
privat; tidak ada warning/fatal pada flow aplikasi normal yang diuji.

### Menjalankan suite tahap 4

Unit tidak memerlukan database. Fixture lain memerlukan SQL tahap 4 (atau migrasi
004), APP_ENV testing, nama database berakhiran `_auth_test`, dan server/CLI yang
menunjuk database sama. Jangan memakai database utama atau menjalankan beberapa
suite fixture bersamaan. Suite undo fault memerlukan hak trigger pada database uji.

```powershell
& 'C:\xampp\php\php.exe' tests/structures.php
$env:APP_ENV='testing'
$env:DB_DATABASE='sehat_akses_auth_test'
# Sesuaikan DB_HOST/DB_PORT/DB_USERNAME/DB_PASSWORD secara privat.
& 'C:\xampp\php\php.exe' tests/undo_database.php
python tests/structures_http.py http://localhost/sehat-akses 'C:\xampp\php\php.exe'
python tests/catalog_browser.py http://localhost/sehat-akses 'C:\xampp\php\php.exe'
python tests/browser_smoke.py http://localhost/sehat-akses --auth 'C:\xampp\php\php.exe'
Remove-Item Env:APP_ENV
Remove-Item Env:DB_DATABASE
```

Setiap suite membersihkan akun/data test miliknya; gap auto-increment wajar.
Capture disimpan privat di `storage/test-results`, bukan file aset publik. Laporan
ini tidak menyatakan seluruh kemungkinan interleaving race, audit semua halaman,
performance/load production, MySQL versi lain, atau deployment hosting sudah diuji.

## Batas historis setelah tahap 4

Booking/counter transaksional/FIFO/status pasien, CRUD akun/penugasan, ubah
profil/password, dataset fasilitas nyata dan hosting publik. Undo tidak mencakup
delete/create/kategori/akun/antrean, redo/force atau discard/rebase konflik.

## Hasil aktual tahap 5

Runtime tetap PHP XAMPP 8.2, Apache, MariaDB 3307 loopback, Windows dan browser
Edge/Chrome CDP opsional. Dua pola instalasi di 8086/sehat-akses dan 8087 public
root memakai DB fixture sama secara bergiliran. Bukan deployment hosting publik.

| Suite | Hasil |
| --- | --- |
| Lint PHP / parse Python | 96/96 + 8/8 file |
| queue_unit.php | 23/23 |
| queue_database.php | 30/30 preview + 30/30 fresh tahap 5 |
| queue_http.py | 80/80 tiap pola instalasi (160 total) |
| queue_browser.py | 64/64 tiap pola instalasi (128 total) |
| browser_smoke.py regresi umum | 104/104 |
| Fondasi, katalog unit, enam struktur | 23/23 + 20/20 + 36/36 |
| Katalog PDO / Undo PDO / seeder-limiter | 12/12 + 23/23 + 9/9 |
| HTTP katalog / struktur-undo / auth / publik | 122/122 + 50/50 + 38/38 + 15/15 tiap pola |
| Fault katalog/struktur/queue | 22/22 |
| Fault auth / direktori | 3/3 + 1/1 |
| Interaksi browser katalog/peta/undo | 26/26 |
| Live OSM | 18/18 ubin sesudah consent, nol marker seed |
| Constraint DB preview / fresh tahap 5 | 19/19 masing-masing |
| Schema parity SQL penuh tahap 5 / migrated tahap 4 | 91 definisi kolom sama, total 10 tabel |

### Cakupan dan keterbatasan

Queue unit menguji kalender Jakarta, batas +7, invalid/leap date, status allowlist,
semua 16 pasangan transisi, serta Queue FIFO nyata. PDO menguji atomic booking/
counter/audit, duplicate active, kapasitas, cancel/rebook tanpa nomor ulang,
scope tanggal/service, legacy row 701 tanpa counter, counter lebih tinggi, overflow
UINT, role/active/owner/assignment, FIFO, one-called, terminal states, date guards,
deactivation/capacity lowering, dan empat jenis fault audit rollback. Trigger kode
1213 menguji retry seluruh transaksi (dua retry) dan berhenti pada batas tiga.
Tidak mengklaim trigger tersebut adalah genuine deadlock dua transaksi aktual.

HTTP: role/guest/owner/CSRF/confirmation, input invalid/array, payload user_id/
facility_id/queue_number/status tidak dipercaya, private no-store/noindex, output
scope tanpa email pasien, legacy/replay status, dan audit tanpa flag undo. Race
memakai barrier thread dan session berbeda: 8-way booking (capacity 3 dan 8),
duplicate account dua session, dua petugas call/finish, cancel-vs-call, serta admin
edit kapasitas vs booking. Counter, status, jumlah booking, nomor dan audit diperiksa
balik, bukan hanya status HTTP. Semua request fixture suite dijalankan bergiliran
dengan suite lain agar tidak berbagi limiter/fixture yang sedang dibersihkan.

Browser antrean 64 checks/pola termasuk 48 assertion layout/form (6 tampilan/state
× 4 viewport × 2). Alur native login-book-cancel-rebook-call-finish mengecek data
PDO, nomor 1 tidak dipakai ulang, status dan counter 2, focus ringkasan error,
tanpa JS exception/CSP violation. Tidak mengintersep jaringan booking. Tidak ada
audit Lighthouse antrean atau benchmark performance/load pada tahap 5. Regresi
peta tetap menggunakan browser-only synthetic marker JSON untuk kasus positif;
koordinat tidak disimpan ke DB. SQL fresh diuji pada DB terpisah
`sehat_akses_stage5_auth_test`, bukan DB pengguna.

Selama pengembangan, race harness pertama gagal karena lambda Python menangkap
form/CSRF client terakhir (late binding). Binding per client diperbaiki dan suite
diulang 80/80 pada kedua pola. Ini kesalahan harness, bukan hasil kapasitas service
yang diterima sebagai lulus. Fault koneksi sengaja masuk log privat. Semua akun,
queue/counter/layanan/fasilitas fixture dan trigger milik suite dibersihkan; gap
auto-increment normal. Tidak membuktikan seluruh interleaving, traffic production,
semua versi MySQL/provider, atau konfigurasi hosting nyata.

### Perintah tahap 5

```powershell
& 'C:\xampp\php\php.exe' tests/queue_unit.php
$env:APP_ENV='testing'
$env:DB_DATABASE='sehat_akses_auth_test'
# Sesuaikan DB_HOST, DB_PORT, DB_USERNAME, DB_PASSWORD secara privat.
# Server dan CLI harus memakai DB khusus yang sama; jalankan suite bergiliran.
& 'C:\xampp\php\php.exe' tests/queue_database.php
python tests/queue_http.py http://localhost/sehat-akses 'C:\xampp\php\php.exe'
python tests/queue_browser.py http://localhost/sehat-akses 'C:\xampp\php\php.exe'
Remove-Item Env:APP_ENV
Remove-Item Env:DB_DATABASE
```

Fixture hanya CLI, APP_ENV testing, suffix `_auth_test`, tag unik. Fault/retry PDO
memerlukan CREATE/DROP TRIGGER pada **DB uji saja**; runtime tidak memerlukan hak
DDL. Browser opsional membutuhkan Python websocket-client dan Edge/Chrome, bukan
dependensi runtime aplikasi. Detail API/locking/biaya/batas: `QUEUES.md`.

Belum tersedia: CRUD akun/penugasan, profil/password edit, email/reset/MFA,
notifikasi/realtime/jadwal/no-show/multi-counter, limiter booking khusus,
transport-idempotency umum, integrasi fasilitas atau hosting publik. Auth limiter
tidak berarti booking sudah terlindungi terhadap semua bentuk abuse.

## Hasil aktual tahap 6

Source terkini membutuhkan migrasi `006_accounts.sql` bagi DB tahap 4/5; tidak ada
005. Fresh SQL 10 tabel/93 kolom. Preview testing di-upgrade, bukan DB XAMPP pengguna.

| Pemeriksaan | Hasil |
| --- | --- |
| Lint PHP / Python parse | 109/109 file + 10/10 suite |
| account_database.php | 26/26 preview + 26/26 fresh |
| account_http.py | 61/61 per pola instalasi, total 122 |
| account_browser.py | 53/53 per pola instalasi, total 106 |
| Schema fresh / synthetic tahap 5+006 / preview upgrade | 93 definisi kolom sama |
| Migrasi akun lama | field/hash tetap, dua versi default 1 |
| Regresi fondasi / struktur / constraints | 23/23 + 36/36 + 19/19 |
| Queue PDO / seeder-limiter / undo PDO | 30/30 + 9/9 + 23/23 |
| HTTP subfolder auth / queue / struktur-undo / katalog | 38/38 + 80/80 + 50/50 + 122/122 |
| Publik HTTP | 15/15 kedua pola instalasi |
| DB-unavailable termasuk akun/profil | 31/31 |
| Responsive umum subfolder | 104/104 gabungan sebelum/sesudah restart |
| Live OSM sesudah consent | 18/18 ubin, nol marker seed |

Pengujian khusus akun membuktikan hash, role/owner/CSRF/konfirmasi/password aktor,
form stale, FK delete/role switch, assignment/revoke, deactivation/reaktivasi tanpa
memulihkan sesi lama, profil mengabaikan role/status/user_id, password baru serta
dua sesi dicabut. Dua admin mengedit versi sama hanya satu commit; saling demote
menyisakan satu admin aktif. Fault audit rollback account/session version dan hash.
Limiter per aktor melewati 30/10 percobaan benar-benar menghasilkan 429.

Browser memakai native form create/assign/revoke/delete serta profile/password
dan login ulang. DB dibaca balik, tidak intercept write. Lima state × 4 viewport
memeriksa overflow/main/ID unik/label/44px; error password fokus/link benar, semua
field rahasia kosong. Screenshot ditinjau; tanpa JS exception/CSP violation. Bukan
Lighthouse atau load benchmark. Fixture hanya DB testing, sequential suite,
cleanup scoped; trigger fault tidak perlu hak production. Perintah `ACCOUNTS.md`.

Server harness restart saat browser_smoke setelah 15 checks. Katalog/publik sudah
selesai dan hasil log dipertahankan, tidak diulang. `browser_smoke.py --resume-after
15` melanjutkan 89 checks sisanya dengan fixture/sesi browser baru; semuanya lulus.
Gabungan 104 checks, bukan klaim satu eksekusi tanpa interupsi. Mode resume hanya
melewatkan checks yang sudah tercatat; setup/login tetap diperlukan. Pemeriksaan
pemulihan tidak menemukan user/queue fixture tersisa. Tidak ada deployment publik.
