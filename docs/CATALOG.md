# Katalog fasilitas, kategori, layanan, dan peta — diperbarui tahap 5

Tahap 6: akun/penugasan dan profil/password tersedia (`ACCOUNTS.md`). Katalog/undo
tetap terpisah; source terkini memerlukan migrasi 006 bagi database lama.

## Rute

Semua URL di bawah relatif terhadap `APP_URL`, termasuk pemasangan `/sehat-akses`.

| Method/path | Akses dan perilaku |
| --- | --- |
| GET `/fasilitas` | Publik; fasilitas aktif, 12 per halaman |
| GET `/fasilitas/detail?id=ID` | Publik; fasilitas aktif dan maksimal 12 layanan aktif; tautan ke seluruh layanan |
| GET `/layanan` | Publik; kategori/subkategori, layanan aktif pada fasilitas aktif, 12 per halaman |
| GET `/peta` | Publik; halaman Leaflet dengan tombol persetujuan muat ubin |
| GET `/peta/data` | Publik; JSON marker, maksimal 200 kandidat per filter |
| GET `/kelola/{fasilitas,kategori,layanan}` | Admin; daftar 20 row per halaman |
| GET/POST `/kelola/{entitas}/buat` | Admin; form/tambah |
| GET/POST `/kelola/{entitas}/ubah?id=ID` | Admin; form/update dengan versi row |
| GET/POST `/kelola/{entitas}/hapus?id=ID` | Admin; konfirmasi/hapus dengan versi row |

GET hapus **tidak menghapus** row. Semua POST katalog memerlukan session admin
aktif dan CSRF. Guest diarahkan ke login; pasien/petugas menerima 403 pada seluruh
halaman dan write admin, termasuk petugas yang ditugaskan. Mereka tetap bisa
mengakses informasi publik. Role/status akun diperiksa ulang melalui AuthGuard.
ID array/nol/negatif/format invalid 400; ID valid yang tidak tersedia 404.
Validasi input 422; konflik versi/FK/lock 409; database gagal 503 tanpa SQL/password.
POST berhasil memakai redirect 303, lalu pesan sekali tampil (PRG).

## Pencarian dan pembacaan

- Fasilitas: `q` mencari **nama**, `type`, `district`, `facility_id`, `page`.
- Layanan: UI nama (`q`), fasilitas, kategori. Query juga mendukung jenis/kecamatan.
- Filter kategori memilih kategori tepat tersebut, **bukan otomatis turunannya**.
  Outline menampilkan path parent/subkategori dinamis, bukan daftar HTML hardcode.
- Filter peta: nama, jenis, kecamatan, ID fasilitas; seluruh hasil dibatasi 200,
  tidak mengikuti page direktori. Persempit filter bila batas tercapai.
- `q` maksimal 120 karakter UTF-8; direktori menggunakan pencarian substring
  case-insensitive UTF-8 melalui LinkedList (bukan accent-insensitive collation SQL).
  `%`, `_`, `!` literal. Layanan/peta tetap memakai LIKE dengan escape literal dan
  parameter PDO; tipe/kecamatan melalui allowlist.
- Filter array/jenis tidak dikenal/halaman invalid ditolak; hasil kosong tetap
  halaman 200 dengan pesan dan reset filter. Tidak membuat fallback fasilitas.
- Nonaktif fasilitas menghilangkan detail, direktori, layanan turunannya, dan marker
  dari publik tanpa menghapus row/riwayat. Nonaktif layanan tidak mengubah fasilitas.
- Kategori tidak memiliki flag aktif; kategori dengan anak/layanan dipertahankan,
  bukan dinonaktifkan atau dihapus paksa.
- Beranda mengambil hingga tiga fasilitas aktif dari database dengan badge DEMO.

## Validasi dan transaksi admin

`CatalogForm` menjelaskan field UI; **CatalogValidator** selalu memeriksa ulang di
server. Batas nama: fasilitas 180, kategori 120, layanan 150 karakter; deskripsi
4000, alamat/jam 1000, telepon 30. Flag hanya 0/1; kapasitas simulasi 1–10000.
Kolom write dan tabel melalui allowlist repository, tidak dari nama field POST.
Tidak ada remote fetch otomatis dari URL sumber (tidak ada SSRF lewat pencatatan URL).

Data non-DEMO fasilitas/layanan memerlukan HTTPS `source_url` dan `verified_at`
(2000 hingga hari ini). Validasi format **bukan** bukti keaslian sumber; admin wajib
memeriksa isi sumber resmi dan hanya mengisi fakta yang bisa diverifikasi.
Layanan non-DEMO tidak boleh ditautkan ke fasilitas/kategori DEMO. Badge layanan
juga memakai status DEMO efektif dari fasilitas/kategori. Nama fasilitas/layanan
DEMO diberi prefiks otomatis jika belum ada; panjang setelah prefiks diperiksa.
Sumber layanan non-DEMO lama yang kosong menyebabkan layanan disembunyikan dari publik.

Write menggunakan BEGIN, SELECT FOR UPDATE, pemeriksaan `row_version`, perubahan
row, insert log `catalog.create/update/delete`, COMMIT. Kegagalan apa pun rollback;
duplikat menjadi pesan validasi, FK menjadi konflik. Versi naik pada setiap update.
Form lama harus dimuat ulang ketika versi berbeda; tidak ada silent last-write-wins.
Perubahan parent mengunci kategori dan membangun Tree untuk menolak self-parent,
descendant-parent, parent hilang, siklus, serta topology melebihi kedalaman 64;
dua request tidak boleh membuat siklus. Aktor dikunci sebelum write/undo katalog.
Lock timeout/deadlock meminta pengguna memuat ulang, bukan mengulang write diam-diam.

Snapshot log berisi before/after katalog, tanpa password/session. Penghapusan row
tanpa relasi meninggalkan snapshot before. FK RESTRICT menjaga antrean, counter,
layanan, penugasan, dan hubungan graph. Layanan yang sudah berantrean tidak bisa
dipindahkan ke fasilitas lain. Gunakan nonaktifkan fasilitas/layanan, bukan menghapus
riwayat. Update fasilitas/layanan baru mendukung undo milik admin sendiri melalui
`/kelola/aktivitas`; create/delete/kategori dan log historis tetap tidak mendukung.
Lihat `DATA_STRUCTURES.md` untuk transaksi/conflict dan batas LIFO.

## Peta dan privasi

Leaflet **1.9.4** CSS/JS lokal, lisensi BSD-2-Clause pada
`public/assets/vendor/leaflet/LICENSE.txt`. Tidak ada CDN script runtime, npm,
geocoding, koordinat otomatis, lokasi pengguna, jarak, routing, atau diagnosis.
Titik tengah konteks Kabupaten Sidoarjo bukan marker fasilitas. `geolocation=()`
tetap berlaku. Ubin HTTPS OSM diminta browser **setelah** tombol muat diklik;
IP browser akan diketahui penyedia ubin. Attribution tetap tampil. Ketentuan:
https://operations.osmfoundation.org/policies/tiles/.

Untuk memasukkan marker melalui admin, koordinat harus berpasangan, desimal hingga
7 angka, latitude −90..90 dan longitude −180..180, dengan URL sumber lokasi HTTPS,
tanggal pemeriksaan, dan konfirmasi. Sumber lokasi terpisah dari sumber info umum.
Marker dibaca hanya bila bukti lokasi lengkap, tanggal valid/tidak masa depan,
dan fasilitas aktif. Data lama tanpa bukti tidak otomatis dipetakan.
**Seed tetap tanpa koordinat dan tanpa marker. Tidak ada lokasi yang dibuat-buat.**

Warna marker menurut jenis fasilitas, DEMO bergaris putus-putus dan berlabel teks.
Ada daftar teks tautan detail, tombol tampilkan tanpa drag, marker via Enter/Spasi,
zoom button/keyboard, status loading/error, retry, dan fallback direktori.
Data popup dibuat dengan DOM `textContent`, bukan interpolasi HTML dari database.
JSON endpoint tetap same-origin; CSP hanya mengizinkan gambar ubin eksternal pada
halaman `/peta`, tanpa wildcard atau unsafe-inline. Kegagalan data/ubin diumumkan,
daftar direktori tetap bisa digunakan. Data lama yang masih tampak setelah retry
gagal dinyatakan mungkin belum terbaru.

## Batas struktur data dan skala

LinkedList direktori memuat semua F fasilitas aktif: O(F) node/ruang dan O(F)
pengujian predicate (biaya teks mengikuti panjang nama/query), ditambah sorting
SQL dan output pagination. Ini sengaja integrasi akademik, bukan optimasi database
besar. Peta dan layanan tetap memakai SQL LIKE/offset; daftar pilihan dibaca penuh.
Tree dibangun O(C), rekursi traversal O(C), sorting kategori O(C log C × L), dan
path keluaran dapat memakai O(C×P) karakter. Detail semua operasi: `DATA_STRUCTURES.md`.

Enam class terintegrasi sejak tahap 4. Sejak tahap 5, tombol booking simulasi
pasien ditampilkan pada kartu layanan; petugas/admin tidak mengambil nomor atas
nama pasien. QueueService mengunci layanan/fasilitas yang sama dengan write/undo
katalog. Penurunan kapasitas tidak menghapus booking lama; jika kuota baru sudah
terpakai, booking tambahan ditolak. Deaktivasi menutup booking dan panggilan baru,
tetapi penyelesaian dipanggil dan pembatalan menunggu tetap tersedia hari ini.
CRUD akun/penugasan tetap tahap berikutnya. Test konkurensi antrean terpisah dari
katalog, lihat `QUEUES.md`/`TESTING.md`. Tidak ada deployment publik.
