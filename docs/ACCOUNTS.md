# Akun, penugasan dan profil — tahap 6

## Cara menggunakan

- Admin: sidebar **Kelola akun & penugasan** (`/kelola/akun`). Cari nama/email,
  buat akun pasien/petugas/admin, ubah nama/email/peran/status atau nonaktifkan.
  Daftar 20 akun per halaman. Password awal harus dipilih sendiri, bukan bawaan.
- Pada akun **petugas**, tambah/cabut fasilitas penugasan. Penugasan baru hanya
  untuk petugas dan fasilitas aktif; pencabutan tetap boleh saat nonaktif.
- Semua peran: **Profil & keamanan** (`/profil`). Ubah nama/email sendiri atau
  password baru. Setelah sukses, masuk kembali; seluruh sesi lama dicabut.
- Semua write membutuhkan password **aktor yang sedang masuk**, CSRF dan
  checkbox konfirmasi. Admin tidak memasukkan password target untuk mengeditnya.
  Password tidak diisi ulang saat gagal. Simulasi, tanpa NIK/keluhan/rekam medis.

## Rute

| Method | Rute | Guard |
| --- | --- | --- |
| GET | `/kelola/akun?q=…&page=…` | Admin |
| GET/POST | `/kelola/akun/buat` | Admin, create |
| GET/POST | `/kelola/akun/ubah?id=…` | Admin, update/version |
| GET/POST | `/kelola/akun/hapus?id=…` | Admin, konfirmasi/delete/version |
| POST | `/kelola/akun/tugas?id=…` | Admin, tambah facility_id/version |
| POST | `/kelola/akun/cabut?id=…` | Admin, cabut facility_id/version |
| GET/POST | `/profil` | Semua peran, owner dari session |
| POST | `/profil/password` | Semua peran, password/version |

Guest 302 ke login; role salah 403; ID/filter invalid 400; akun hilang 404;
validasi/reauth gagal 422; stale/unique/FK/lock konflik 409; limiter 429; DB gagal
503 generik. GET delete tidak mengubah data. GET endpoint POST-only 405. Sukses
303 PRG. Semua halaman akun no-store/private, noindex; output di-escape.

## Aturan perlindungan

- Registrasi publik tetap hanya pasien. Role/is_active tidak dapat diubah melalui
  profil; user_id POST tidak mengganti aktor. Admin update mengabaikan password
  baru; ganti password hanya lewat profil sendiri. Tidak ada reset password admin/
  email atau endpoint bootstrap publik.
- Admin tidak boleh mengubah akses/menghapus dirinya melalui operasi admin.
  Gunakan Profil untuk identitas/password sendiri. Query mengunci aktor/target/
  semua admin ORDER BY id. Validasi admin aktif diulang sesudah lock; dua admin
  saling demote tidak bisa sama-sama menghilangkan seluruh admin aktif. Ini
  serialisasi dataset kecil, bukan klaim skalabilitas tinggi.
- Role switch ditolak bila target mempunyai antrean atau penugasan. Cabut
  penugasan dahulu; riwayat antrean tidak dihapus untuk memaksa perubahan peran.
- DELETE hanya tanpa referensi: antrean, audit maupun penugasan FK RESTRICT.
  Akun yang pernah login lazimnya tidak bisa dihapus karena auditnya; gunakan
  nonaktifkan. Tidak ada cascade, force delete, penghapusan riwayat atau undo akun.
- Penugasan unik user+fasilitas, hanya petugas. Service mengunci user sebelum
  fasilitas/assignment. Revoke tidak perlu logout: read/write queue selalu
  memeriksa assignment. Request yang sudah memegang lock sebelum revoke dapat
  selesai dahulu, sesuai urutan transaksi.
- row_version wajib cocok pada update/delete/assignment/profile/password; write
  menaikkan versi. Form lama ditolak, bukan last-write-wins.
- Profile/password dan semua update admin menaikkan **session_version**.
  AuthService membandingkannya setiap request, selain role/is_active. Sesi lama
  tetap tidak berlaku walau akun diaktifkan lagi. Login menyimpan versi terkini;
  sesi pra-migrasi tanpa version dianggap 1. Assignment menaikkan row_version saja.
- Password minimal 12 karakter/maksimal 72 byte, tanpa NUL, hash PASSWORD_DEFAULT,
  konfirmasi cocok. Ganti password menolak nilai lama. Reauth memakai hash row
  terkunci, bukan hash session/form. Password manager dan paste diperbolehkan.
- Limiter persisten per aktor: 30 operasi admin/15 menit, 10 profil/password/15
  menit, termasuk salah password/validasi. Limiter di luar transaksi mutasi agar
  rollback tidak menghapus percobaan. Cookie baru tidak meresetnya; bukan mitigasi
  distributed attack menyeluruh.

## Transaksi dan privasi

AccountController → AccountService → AccountRepository + AccountRules. Prepared
statements native, allowlist kolom/peran/status, row lock dan validasi server.
Mutasi akun/assignment/password dan audit **satu transaksi**; fault audit rollback
termasuk hash dan kedua versi. Duplicate email/penugasan, FK 1451/1452 dan deadlock/
timeout 1213/1205 menghasilkan 409 setelah rollback, tanpa retry otomatis. Periksa
keadaan terbaru sebelum kirim ulang setelah koneksi putus.

Audit account.*/profile.* nonundoable hanya ID/peran/status/facility_id/assigned/
password_changed, tanpa nama/email/password/hash/form. AccountRepository tidak
membaca hash. Admin dapat membaca identitas untuk pengelolaan; pasien/petugas
tidak mendapat daftar akun dan hanya profil sendiri. Email belum diverifikasi atau
dikirimi pesan. Source/session/log privat. Error summary terfokus, terhubung ke
input dengan error inline. UI memakai CSS proyek yang sama.

## Migrasi dan batas

**DB tahap 4/5:** backup, impor `database/migrations/006_accounts.sql` **sekali**
sebelum source tahap 6. Menambah users.row_version dan session_version default 1,
tidak mengubah password/data lama. Tidak ada 005. Tahap 3 perlu 004 lalu 006;
tahap lama ikuti README. Fresh SQL lengkap saja ke DB kosong, jangan migrasi lagi.
Total tetap **10 tabel, 93 kolom**. DDL dapat commit parsial; periksa schema bila
terputus, jangan mengulang buta. `tests/diagnose.php` memeriksa kolom baru.

Preview testing sudah di-upgrade; htdocs/phpMyAdmin pengguna **tidak** otomatis.
Seeder DEMO tetap CLI local/testing, DEMO_PASSWORD sendiri, tidak mereset password
lama. Provisioning production prosedur pengelola privat, bukan endpoint tanpa login.
Belum ada verifikasi/reset email, MFA, remember-me, forced-password reset, notifikasi,
hard-delete data bersejarah atau transport idempotency-key. Belum deployment publik.

## Uji khusus

```powershell
$env:APP_ENV='testing'
$env:DB_DATABASE='sehat_akses_auth_test'
# CLI/server: DB uji dan kredensial sama, bukan DB pengguna; suite bergiliran.
& 'C:\xampp\php\php.exe' tests/account_database.php
python tests/account_http.py http://localhost/sehat-akses 'C:\xampp\php\php.exe'
python tests/account_browser.py http://localhost/sehat-akses 'C:\xampp\php\php.exe'
Remove-Item Env:APP_ENV
Remove-Item Env:DB_DATABASE
```

Fixture CLI-only, APP_ENV testing, suffix `_auth_test`, tag DEMO unik, cleanup scoped.
Fault audit memerlukan CREATE/DROP TRIGGER di DB uji saja, bukan runtime. Browser
opsional websocket-client + Edge/Chrome, bukan dependensi aplikasi. Hasil/manifest
di `STAGE-6.md`.
