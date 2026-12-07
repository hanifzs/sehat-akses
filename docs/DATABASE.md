# Rancangan database sehat_akses

SQL: `database/sehat_akses.sql`, sembilan tabel domain + satu tabel pendukung
`auth_rate_limits` sejak tahap 2, InnoDB/utf8mb4. SQL tidak
mengandung DROP/TRUNCATE/CREATE DATABASE dan harus diimpor pada database kosong.
Fitur CHECK dan generated stored column memerlukan versi minimum di README.

## Relasi

```text
users 1 ── N queues N ── 1 services N ── 1 facilities
users 1 ── N activity_logs       │
users 1 ── N facility_staff N ── 1 facilities
categories 1 ── N categories (parent_id)
categories 1 ── N services
services 1 ── N queue_counters
facilities 1 ── N facility_connections (source_id dan destination_id)
```

| Tabel | Aturan utama |
| --- | --- |
| users | Email unik case-insensitive, role enum, hash VARCHAR(255), flag aktif, row_version dan session_version |
| facilities | Jenis enum, nama+kecamatan unik, koordinat nullable berpasangan dan tervalidasi range |
| categories | Self-FK, parent_scope generated agar nama sibling/root tidak ganda |
| services | Nama unik per fasilitas, kapasitas harian positif, FK kategori/fasilitas |
| queues | Nomor unik per fasilitas+layanan+tanggal; angka positif; status enum |
| queue_counters | Satu counter per fasilitas+layanan+tanggal |
| activity_logs | User, entity, snapshot JSON before/after, flag undo, undone_at, undo_expected_version |
| facility_connections | Edge berarah unik, tidak boleh self-edge, jarak positif/NULL |
| facility_staff | Penugasan user–fasilitas unik |

Composite FK `(service_id, facility_id)` pada queues dan counters mencegah
penyisipan layanan milik fasilitas lain. Index unique `(id, facility_id)` pada
services mendukung relasi ini. `active_user_id` generated mencegah pasien memiliki
dua booking aktif untuk layanan/tanggal yang sama; booking selesai/batal tetap
tersimpan tanpa menggunakan ulang nomor sebelumnya.

Semua foreign key menggunakan **RESTRICT**: tidak menghapus data riwayat diam-diam.
Operasi katalog memakai nonaktifkan fasilitas/layanan jika punya riwayat,
dan pesan validasi yang jelas. Penghapusan permanen hanya jika tidak ada referensi.
FK tidak dapat memastikan user yang ditugaskan benar-benar role petugas; service
penugasan/otorisasi memeriksanya melalui AccountService sejak tahap 6.

`source_url`, `verified_at`, `is_demo` memisahkan data fiktif dan terverifikasi.
Flag non-DEMO fasilitas menuntut sumber/tanggal di database; validasi URL, label,
kelayakan isi sumber, siklus kategori, dan transisi status tidak dianggap selesai
oleh constraint. Tahap 3 memvalidasi URL/tanggal/siklus di service; pemeriksaan isi
sumber tetap manual. Sejak tahap 5, transisi status antrean divalidasi QueueService.

Semua DATETIME menggunakan Asia/Jakarta (UTC+7), ditetapkan di PHP dan sesi PDO.
Database online boleh bernama prefix hosting; `DB_DATABASE` menentukan koneksi.
Nomor, kapasitas, dan status disimpan sebagai nilai domain, bukan teks label UI.

## Tambahan tahap 2

`auth_rate_limits(key_hash PRIMARY KEY, attempts, expires_at)` untuk pembatasan
login/registrasi yang tidak bergantung cookie. Index expires_at mendukung retensi.
Instalasi lama memakai migrasi `002_auth_rate_limits.sql` sekali; instalasi baru
memakai SQL lengkap. Migrasi diuji pada schema tahap 1: 9 → 10 tabel, tiga fasilitas
DEMO tetap tersimpan. Tidak mengubah/menghapus row pengguna/fasilitas lainnya.

activity_logs sekarang juga dipakai untuk auth.register/login/logout. Entry
autentikasi tanpa snapshot sensitif dan is_undoable=0; bukan implementasi Stack.

## Tambahan tahap 3

Migrasi `003_catalog.sql` (setelah 002) menambah:

- `facilities.coordinate_source_url` dan `coordinates_verified_at`: bukti sumber
  lokasi terpisah dari sumber informasi umum. Pasangan koordinat lama tanpa kolom
  bukti ini **tidak otomatis ditampilkan** pada peta.
- `services.source_url`, `verified_at`: referensi layanan; API write menolak layanan
  non-DEMO tanpa sumber/tanggal atau yang terhubung ke fasilitas/kategori DEMO.
  Baris layanan non-DEMO lama tanpa sumber disembunyikan dari pembacaan publik.
- `row_version INT UNSIGNED DEFAULT 1` pada fasilitas, kategori, layanan: versi
  optimistic locking. Transaksi mengunci row, membandingkan versi dari form, dan
  menaikkan versi saat update. Tidak memakai DATETIME sebagai versi konflik.

CRUD dan insert `activity_logs` before/after berada pada transaksi yang sama.
Kegagalan log membatalkan create/update/delete. Constraint FK tetap RESTRICT;
layanan berantrean tidak bisa dipindahkan ke fasilitas lain lewat update.
Kategori dikunci saat memeriksa parent untuk menghindari siklus lintas request.
Lock timeout/deadlock menjadi konflik 409; tidak ada retry write tersembunyi.
Pada tahap 3, undo belum aktif (`is_undoable=0`); log tersebut tetap tidak diaktifkan oleh upgrade tahap 4.

Uji upgrade tahap 2 mempertahankan 3 fasilitas, 10 kategori, 5 layanan, dan
0 akun/antrean. Impor baru ke database uji kosong menghasilkan 10 tabel; 90
definisi kolomnya sama dengan hasil migrasi (urutan fisik kolom dapat berbeda).
Migrasi bersifat sekali jalan, bukan idempotent. Backup sebelum DDL; MySQL dapat
commit setiap ALTER TABLE sehingga impor parsial harus diperiksa manual.

## Tambahan tahap 4

Migrasi `004_undo.sql` setelah 003 menambah satu kolom nullable
`activity_logs.undo_expected_version INT UNSIGNED`, tanpa menghapus/mengubah log
lama. Instalasi baru memakai SQL lengkap saja. Jumlah tabel tetap 10.

Update fasilitas/layanan baru mencatat flag reversible dan versi after. Undo
mengunci aktor, maksimum 100 kandidat terbaru miliknya, lalu row target. Stack
memilih puncak; ID intent, versi, snapshot kolom editable dan created_at harus cocok.
Pemulihan memakai allowlist dan validasi ulang, FK tetap RESTRICT, versi naik.
Restore + undone_at + audit `catalog.undo` berada dalam satu transaksi.
Jika predecessor milik aktor yang sama mempunyai rantai versi/state tepat, hanya
expected version-nya diperbarui agar undo berurutan aman; before/after asli tidak
diubah. Perubahan admin lain tidak dilewati. Konflik membatalkan semua perubahan.
Tidak ada redo, force-undo, skip-puncak, atau undo penghapusan/antrean.

## Transaksi antrean tahap 5 (sudah diimplementasikan)

1. BEGIN; validasi tanggal hari ini..+7 (Asia/Jakarta), kunci dan validasi pasien aktif.
2. Kunci layanan/fasilitas/kategori dengan urutan lock konsisten untuk menghadapi
   perubahan kapasitas/admin secara bersamaan.
3. Buat counter via INSERT ... ON DUPLICATE KEY UPDATE; SELECT counter FOR UPDATE.
4. Periksa booking aktif pasien dan kapasitas (semua row selain dibatalkan)
   dalam scope yang sama. Layanan terkunci sebelum consistent read kapasitas.
5. Increment last_number, insert queues dengan nomor baru, commit keduanya.
6. Jika gagal, rollback; unique constraint menjadi perlindungan tambahan.
7. Retry seluruh transaksi maksimum tiga percobaan hanya kode 1205/1213;
   rollback sebelum retry dan jangan memberi nomor sebelum commit. Audit wajib atomik.

Counter tidak dikurangi ketika dibatalkan. Reset tanggal terjadi melalui row
counter baru. Jangan memakai MAX(queue_number)+1 tanpa lock. Panggil berikutnya:
kunci scope, query menunggu ORDER BY queue_number, bangun Queue, dequeue, update
status secara atomik; petugas harus terbukti aktif dan ditugaskan sebelum membaca/
mengubah. Hanya hari ini, maksimum satu dipanggil per scope. ID intent harus tetap
front; canceled/replayed intent tidak diam-diam memanggil orang berikutnya.

Legacy row tanpa counter atau bernomor lebih tinggi direkonsiliasi terhadap row
nomor terbesar **di bawah lock layanan dan counter**, bukan MAX+1 tanpa lock.
Counter lebih tinggi tidak pernah diturunkan. Batas UINT ditolak tanpa wrap.

State menunggu → dipanggil → selesai atau menunggu → dibatalkan. Terminal tidak
diubah kembali; queuedate lampau tetap riwayat, tidak ada auto-expiry/no-show.
Pembatalan tidak menghapus row, selesai tetap memakai kuota. Log queue.* tidak
undoable dan hanya menyimpan ID/scope/nomor/status, bukan nama/email/medis.
Tidak ada perubahan schema dari tahap 4 ke 5: **10 tabel, 91 kolom**, tanpa migrasi
baru. Perbarui source/aset saja jika sudah tahap 4; tahap 3 tetap perlu 004.
Uji concurrency layanan nyata ada di `TESTING.md`; batas/test rinci di `QUEUES.md`.

## Tambahan tahap 6

Migrasi `006_accounts.sql` (tidak ada 005) menambah users.row_version dan
users.session_version, INT UNSIGNED NOT NULL DEFAULT 1. Total 10 tabel/93 kolom.
Password/data lama tidak diubah. Fresh SQL lengkap; DB tahap 4/5 perlu 006 sekali,
tahap 3 perlu 004 lalu 006. Backup dan migrasi sebelum source baru.

AccountService memeriksa row_version dan menaikkan session_version untuk mencabut
sesi lama sesudah update admin/profil/password. Assignment menaikkan row_version
saja; scope queue dinamis. Audit account.*/profile.* atomik nonundoable tanpa
nama/email/hash/password. Akun bersejarah FK RESTRICT, role switch dengan antrean/
penugasan ditolak. Lock admin/aktor/target menjaga admin aktif. Lihat `ACCOUNTS.md`.
