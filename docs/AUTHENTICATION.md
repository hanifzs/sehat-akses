# Autentikasi dan role — tahap 2

## Alur request dan file

```text
public/index.php
  → Security::startSession()
  → AuthService::user() → User::findSessionUser()
  → Router GET/POST
  → AuthController (CSRF → input → AuthService)
  → DashboardController (AuthGuard → DashboardService)
  → View/layout public atau dashboard
```

Session hanya menyimpan id user, started_at, last_seen, token CSRF, dan flash
sukses registrasi. Hash/password tidak dimasukkan ke session/template. `user()`
membaca ulang role dan status aktif sekali per request, bukan mempercayai role
dari cookie/POST/session lama. Perubahan status/role di database langsung berlaku.

## Rute

| Method | Path | Aturan |
| --- | --- | --- |
| GET | /masuk | Form akun; yang sudah login diarahkan ke dashboard |
| POST | /masuk | CSRF, limiter, password_verify, regenerasi session, audit |
| GET | /daftar | Registrasi pasien saja |
| POST | /daftar | CSRF, validasi, limiter, insert+audit dalam transaksi |
| POST | /keluar | CSRF, audit, session/cookie dihancurkan |
| GET | /dashboard | Guest ke login; pengguna ke dashboard role sendiri |
| GET | /dashboard/pasien | Hanya pasien, filter user_id berasal dari session |
| GET | /dashboard/petugas | Hanya petugas, JOIN facility_staff memakai id login |
| GET | /dashboard/admin | Hanya admin, statistik global |
| GET | /struktur-data, /hubungan | Hanya admin; bukti/Graph dalam layout dashboard |
| GET | /cara-kerja | Publik, panduan dengan CTA sesuai role yang sedang masuk |

HEAD mengikuti GET. GET /keluar dan POST dashboard menerima 405. Tamu pada
dashboard menerima 302 ke /masuk, role salah menerima 403. Return URL dari request
tidak diterima sehingga tidak membuka redirect bebas. Direktori fisik /admin,
/pasien, /petugas tetap diblokir; dashboard adalah rute di bawah /dashboard.

## Password, formulir, dan session

- Registrasi memaksa SQL role literal pasien, meskipun request mengirim role=admin.
- Nama 2–120 karakter, tanpa tag/kontrol; email dinormalisasi trim/lowercase.
- Password ≥12 karakter UTF-8, ≤72 byte, tanpa null byte. Mendukung spasi, paste,
  password manager; tidak memaksa teka-teki/captcha. Konfirmasi wajib cocok.
- Email seed internal ditolak registrasi. Unique constraint menjadi perlindungan
  benturan email; transaksi rollback jika insert/audit gagal.
- Login memberi pesan generik yang sama untuk email tidak ditemukan, password
  salah, dan akun nonaktif. Akun yang tidak ditemukan tetap memverifikasi dummy hash.
- password_needs_rehash ditangani saat login berhasil. Hash tidak pernah dicetak.
- CSRF diverifikasi sebelum perubahan, termasuk logout. Token baru setelah login.
- ID session di-regenerasi dengan penghapusan session lama; cookie HttpOnly,
  SameSite=Lax, Secure untuk HTTPS, strict mode. Cookie tidak permanen.
- Batas idle 1800 detik dan umur absolut 28800 detik. GC session privat disetel
  28800 detik agar tidak lebih pendek dari batas idle aplikasi.
- Logout tetap menghancurkan session walaupun pencatatan audit database gagal.
- Halaman memakai Cache-Control: no-store, private; dashboard meta noindex.
- Semua output dinamis di-escape. Error server tidak dikirim ke browser.

Form gagal menampilkan summary terfokus dengan link ke field, error inline,
aria-invalid, dan menyimpan nama/email saja—tidak mengisi ulang password. Tombol
lihat/sembunyikan password memiliki aria-pressed dan tetap opsional tanpa JS.

## Rate limiter persisten

Tabel pendukung `auth_rate_limits` menambah total schema menjadi 10 tabel, bukan
struktur data akademik tambahan. Satu key SHA-256 per scope, attempts, expires_at.
Upsert increment atomik mencegah reset dengan cookie baru dan lost update dasar.
Clock/jendela dihitung oleh database (TIMESTAMPADD), tidak bergantung jam browser.

- login IP+email: 8 / 15 menit; login IP: 40 / 15 menit.
- registrasi valid IP: 10 / jam.
- Percobaan login berhasil ikut menghitung; batas tidak dihapus otomatis oleh login.
- REMOTE_ADDR dipakai; belum ada dukungan trusted proxy. Deployment di belakang
  proxy harus menilai konfigurasi IP terlebih dahulu agar semua pengguna tidak
  dianggap satu IP. Jangan mempercayai X-Forwarded-For sembarangan.
- HTTP 429 dengan Retry-After (900 login, 3600 registrasi). Key kedaluwarsa direset
  saat dipakai kembali. Untuk retensi tabel, pengelola dapat menjalankan berkala:
  `DELETE FROM auth_rate_limits WHERE expires_at < CURRENT_TIMESTAMP` melalui
  koneksi admin/CLI terjadwal, bukan endpoint publik.

Limiter adalah perlindungan dasar, bukan mitigasi bot/distributed attack menyeluruh.

## Dashboard dan isolasi data

Patient query selalu WHERE queues.user_id=id login. Staff query memakai INNER JOIN
facility_staff dengan user_id login; input facility_id/user_id URL diabaikan.
Petugas tanpa penugasan mendapat data kosong, bukan fallback akses semua fasilitas.
Admin mendapat enam hitungan global dan maksimal sepuluh antrean terakhir. Tidak
ada tombol booking/panggil/CRUD yang berpura-pura berfungsi. Semua statistik dibaca
dari database, tidak menampilkan angka contoh saat database kosong.

Tahap 5 membuka booking nyata **dalam simulasi** untuk pasien dan operasional FIFO
petugas melalui QueueController. Riwayat/detail pasien memakai user_id login di
SQL; parameter user_id tidak bisa mengganti owner. Petugas wajib role aktif dan
assignment aktual di database, bukan facility_id request. Query data pribadi
operasional juga menyertakan JOIN facility_staff. Nama pasien hanya muncul dalam
scope petugas, tanpa email/medis. Admin hanya membaca ringkasan global, bukan
menjadi operator atau mengambil nomor atas nama pasien. Semua write memerlukan
POST+CSRF+konfirmasi dan memvalidasi role/status kembali dalam transaksi; revoke
role/aktif/assignment berlaku untuk aksi selanjutnya. Lihat `QUEUES.md`.

Audit `auth.register`, `auth.login`, `auth.logout` menyimpan deskripsi konstan,
tanpa password, token, hash password, atau isi formulir. Audit autentikasi tidak
undoable. Sejak tahap 4, riwayat akun admin sendiri menggunakan Stack, tetapi
auth log tetap tidak menjadi kandidat undo. Undo terbatas pada update fasilitas/
layanan melalui `/kelola/aktivitas`, dengan admin guard, POST+CSRF+konfirmasi dan
pemeriksaan ownership/version. Lihat `DATA_STRUCTURES.md`.

## Seeder

`database/seeders/demo.php` hanya CLI, hanya local/testing. DEMO_PASSWORD diisi
pengelola; tiga akun reserved, petugas ke fasilitas DEMO id 1. Hash bukan plaintext;
pengulangan tidak mengganti password, role, nama, atau mengaktifkan ulang akun.
Konflik identitas/fasilitas menyebabkan rollback. Jangan memakai akun DEMO untuk
production. Provisioning/pengelolaan akun non-DEMO disempurnakan bersama CRUD admin
sebelum deployment akhir. Tidak ada endpoint web pembuatan admin tersembunyi.

## Batas tahap 2

Bagian berikut adalah catatan historis. Sejak tahap 3, CRUD katalog fasilitas/
kategori/layanan khusus admin, pencarian, detail, serta peta sudah tersedia;
lihat `CATALOG.md`. Sejak tahap 5, fitur antrean juga tersedia (`QUEUES.md`);
CRUD pengguna/penugasan dan profil/password tersedia sejak tahap 6 (`ACCOUNTS.md`).

Belum ada CRUD pengguna/fasilitas, perubahan password/profil, verifikasi email,
reset password melalui email, MFA, booking, panggil/status antrean, peta, atau
struktur data akademik. Tampilan riwayat adalah pembacaan tabel yang sudah ada;
data antrean pada integration/browser test adalah fixture DEMO yang dibersihkan,
bukan bukti service booking sudah diimplementasikan.

## Akun dan sesi tahap 6

`/kelola/akun` admin-only; `/profil` untuk semua peran, owner selalu dari session.
POST+CSRF+konfirmasi+password aktor diwajibkan pada write akun/penugasan/profil.
Limiter persisten terpisah 30 percobaan admin / 15 menit per aktor dan 10 percobaan
profil / 15 menit per aktor, termasuk gagal reauth; 429 tidak terhapus oleh cookie
baru. Limiter bukan mitigasi distributed abuse. Tidak ada reset password oleh admin.

Login menyimpan session_version database, tidak menyimpan hash password. Setiap
request memeriksa versi itu, role dan is_active database. Profile/password update
serta admin update menaikkan versi sehingga seluruh sesi lama dicabut, termasuk
jika akun kemudian diaktifkan lagi. Assignment tidak perlu logout: JOIN dan guard
write mengecek scope terkini. Sesi legacy tanpa version dianggap 1 untuk migrasi;
tidak dapat dipakai lagi sesudah session_version target meningkat.

Read AccountRepository memilih kolom tanpa password/hash. Reauth dilakukan dalam
transaksi terhadap hash row terkunci, bukan hash dari form/session. Password baru
12 karakter..72 byte, konfirmasi sama, hash PASSWORD_DEFAULT, tidak diisi ulang
saat gagal; ganti password menolak nilai yang sama. Tidak ada verifikasi/reset
email/MFA/remember-me. Audit account.*/profile.* hanya metadata ID/peran/status/
penugasan/password_changed, tanpa nama/email/password/hash, dan tidak undoable.
Minimal satu admin aktif dipertahankan; admin tidak dapat mengubah akses sendiri
atau menghapus diri. Akun dengan referensi audit/antrean/penugasan tidak dihapus.
