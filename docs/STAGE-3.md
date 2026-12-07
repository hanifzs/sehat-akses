# Tahap 3 — Katalog fasilitas, layanan, pencarian, dan peta

## Yang selesai

- Admin: tambah/baca/ubah/hapus fasilitas, kategori/subkategori, dan layanan.
  Fasilitas/layanan dapat dinonaktifkan; penghapusan berelasi ditolak.
- Validasi server, allowlist query/tabel/kolom, prepared statements, escaping,
  guard admin, POST+CSRF, PRG, konfirmasi hapus, inline error/ringkasan fokus.
- Transaksi katalog dan audit before/after atomik; versi row mencegah lost update,
  lock kategori mencegah perubahan bersamaan membentuk siklus.
- Publik: direktori/filter nama–jenis–kecamatan, detail fasilitas, layanan menurut
  nama/kategori/fasilitas, outline kategori dinamis, paginasi, fasilitas dari DB
  di beranda, dan navigasi baru.
- Leaflet 1.9.4 lokal + OpenStreetMap setelah tombol persetujuan; filter marker,
  popup aman, pembeda jenis/DEMO, kontrol keyboard, daftar teks, error/retry.
- Bukti sumber koordinat terpisah, sumber layanan, validasi URL/tanggal. Isi
  sumber tetap diperiksa manual oleh pengelola, bukan dijamin oleh URL valid.
- SQL lengkap untuk instalasi baru dan migrasi aditif 003 untuk tahap 2.

**Dataset tetap tiga fasilitas fiktif DEMO tanpa alamat nyata, telepon, jam buka,
koordinat, atau jarak buatan. Peta belum mempunyai marker fasilitas seed.**

## File baru

```text
app/Controllers/{CatalogController,MapController}.php
app/Helpers/{CatalogForm,CatalogValidator}.php
app/Models/{CatalogRepository,HealthService}.php
app/Services/{CatalogService,MapService}.php
app/Views/admin/{catalog-list,catalog-form,catalog-delete}.php
app/Views/pages/{facility-detail,services,map}.php
app/Views/partials/{facility-card,facility-filters,pagination}.php
public/assets/css/catalog.css
public/assets/js/map.js
public/assets/vendor/leaflet/{leaflet.js,leaflet.css,LICENSE.txt,README.txt}
database/migrations/003_catalog.sql
tests/catalog_unit.php
tests/catalog_database.php
tests/catalog_fixture.php
tests/catalog_http.py
tests/catalog_browser.py
tests/catalog_unavailable.php
docs/{CATALOG,STAGE-3}.md
```

## File diubah

```text
public/index.php
app/Controllers/PublicController.php
app/Helpers/functions.php
app/Models/Facility.php
app/Services/DirectoryService.php
app/Views/layouts/{public,dashboard}.php
app/Views/pages/{home,facilities,about}.php
app/Views/dashboard/overview.php
database/sehat_akses.sql
tests/{browser_smoke.py,diagnose.php}
README.md, DEPLOYMENT.md
docs/{ARCHITECTURE,AUTHENTICATION,DATABASE,DATA_POLICY,TESTING}.md
```

Library pihak ketiga diunduh dari distribusi/tag resmi Leaflet 1.9.4; lisensi dan
sumber disertakan. Tidak ada npm/Node/framework atau script CDN saat runtime.
Screenshot/log/session hasil test berada di storage yang diabaikan Git, bukan seed.

## Upgrade manual XAMPP

1. Backup database lama.
2. Tahap 2 → 3: pilih database lama pada phpMyAdmin, impor
   **`database/migrations/003_catalog.sql` sekali**.
3. Jika masih tahap 1: impor 002 terlebih dahulu, baru 003.
4. Instalasi baru: impor SQL lengkap ke database kosong; **jangan** jalankan migrasi.
5. Jalankan `php tests/diagnose.php`; sesuaikan PHP/koneksi `.env` lokal Anda.
6. Login admin melalui `/masuk` dan buka menu Kelola pada sidebar. Akun DEMO tetap
   dibuat lewat seeder CLI dengan password yang dipilih sendiri, tanpa default.

DDL MySQL dapat commit per ALTER; bila impor terputus, periksa kolom yang sudah
masuk sebelum melanjutkan. Jangan mengulang seluruh migrasi atau SQL penuh secara
buta pada database berisi data. Tidak ada automatic migration pada request web.

Preview terisolasi: `http://127.0.0.1:8086/sehat-akses/fasilitas` dan `/peta`.
Ini **bukan deployment online** dan bukan bukti instalasi XAMPP standar sudah
dilakukan di htdocs pengguna. Database preview khusus test pada loopback port 3307.
Akun fixture dibersihkan setelah pengujian; tidak dapat dipakai login manual.

## Hasil aktual

| Pengujian | Hasil |
| --- | --- |
| Lint seluruh PHP | 62 file, 0 syntax error |
| Unit fondasi + unit katalog/peta | 23/23 + 20/20 |
| Constraint/schema | 19/19 pada database hasil migrasi dan 19/19 pada impor baru |
| Seeder/limiter regresi | 9/9 |
| Transaksi katalog, kegagalan audit/rollback, perlindungan riwayat | 12/12 |
| HTTP katalog subfolder 8086 | 122/122 |
| HTTP katalog public document root 8087 | 122/122 |
| HTTP autentikasi regresi | 38/38 per pola pemasangan (76) |
| HTTP publik regresi | 15/15 per pola pemasangan (30) |
| Fault database katalog/peta | 9/9 |
| Fault autentikasi dan direktori regresi | 3/3 + 1/1 |
| Responsive + reduced-motion, 4 viewport | 92/92 |
| Interaksi peta/marker/error/retry dan fokus form gagal | 18/18 |
| Ubin OSM nyata setelah persetujuan | 18/18 gambar termuat, attribution/zoom tampil |
| Lighthouse fasilitas, layanan, peta awal | Masing-masing accessibility/best practices/SEO 100/100/100 |

Uji konkurensi memakai dua session berbeda sehingga tidak hanya diserialisasi
oleh lock session PHP: satu dari dua edit facility dengan versi sama ditolak;
reparent kategori berlawanan tidak menghasilkan siklus. Ini **bukan** uji booking.
Marker positif menggunakan JSON test yang diintersep dalam browser terisolasi,
bukan database/koordinat fasilitas nyata. Uji live OSM memakai data marker kosong
dari database asli preview. Uji kegagalan ubin/JSON memakai fault terkontrol.

Upgrade menjaga 3 fasilitas/10 kategori/5 layanan serta akun/antrean yang tetap
kosong. Impor baru menghasilkan 10 tabel; 90 definisi kolom sama dengan migrasi
(mengabaikan urutan fisik). Database test tambahan `sehat_akses_stage3_fresh_test`
dibuat kosong pada MariaDB temporary untuk verifikasi; tidak menyentuh DB pengguna.

Audit awal peta menemukan atribut aria-label pada div generik (97 accessibility);
diperbaiki menjadi region berlabel, audit ulang 100. Audit Lighthouse peta adalah
keadaan awal sebelum tombol muat; interaksi setelah muat diuji terpisah. Audit
otomatis bukan pengganti audit screen reader atau penilaian keamanan menyeluruh.
Satu perintah gabungan test melewati timeout harness setelah kedua suite HTTP
lulus; browser suite dijalankan ulang terpisah dengan timeout cukup dan lulus.

## Belum selesai

Enam class struktur data akademik/integrasinya, traversal rekursif akademik, undo,
booking/counter/FIFO/status antrean, CRUD akun/penugasan, profil/password editable,
verifikasi/reset email/MFA, data fasilitas nyata, dan hosting publik.
Outline sekarang memakai array dan penelusuran parent iteratif, bukan klaim class
Tree/Recursion. Audit menyimpan snapshot tetapi **belum undo** (`is_undoable=0`).
Tahap berikutnya: **Tahap 4 — implementasi dan integrasi struktur data nyata**.
