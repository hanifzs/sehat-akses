# Tahap 6 — Akun, penugasan, profil dan dashboard

## Hasil

- CRUD akun admin, pencarian/paginasi, peran/status, tambah/cabut penugasan petugas.
- Profil nama/email/password sendiri, reauth dan pencabutan seluruh sesi lama.
- POST+CSRF+konfirmasi, row_version, transaksi/audit redacted nonundoable, limiter,
  FK RESTRICT, proteksi admin aktif terakhir dan owner/role/assignment guard.
- Sidebar/dashboard terhubung. Statistik dari DB, tanpa angka contoh baru atau
  data fasilitas nyata. Simulasi, bukan layanan resmi.
- Migrasi **006_accounts.sql** menambah dua kolom users: **10 tabel/93 kolom**.
  Tidak ada 005. Instalasi XAMPP pengguna tetap perlu update manual.

## Manifest

Baru:

```text
app/Controllers/AccountController.php
app/Helpers/AccountRules.php
app/Models/AccountRepository.php
app/Services/AccountService.php
app/Views/accounts/{list,form,profile,feedback,identity,password,reauth}.php
public/assets/css/accounts.css
database/migrations/006_accounts.sql
tests/{account_fixture,account_database}.php
tests/{account_http,account_browser}.py
docs/{ACCOUNTS,STAGE-6}.md
```

Diperbarui:

```text
app/Models/User.php
app/Services/AuthService.php
app/Views/layouts/dashboard.php
app/Views/dashboard/overview.php
app/Views/pages/about.php
public/index.php
database/sehat_akses.sql
tests/{diagnose,catalog_unavailable}.php
tests/browser_smoke.py  # resume setelah restart, default tidak berubah
README.md
DEPLOYMENT.md
docs/{ARCHITECTURE,AUTHENTICATION,DATABASE,TESTING,QUEUES,CATALOG,DATA_POLICY}.md
```

Screenshot/log/session privat. Tidak membuat repo/commit/push/deployment, menyalin
otomatis ke htdocs atau meninggalkan akun berpassword bawaan.

## Hasil pengujian aktual

| Pemeriksaan | Hasil |
| --- | --- |
| Lint PHP / parse Python | 109 file / 10 suite |
| Akun PDO, fault rollback dan limiter | 26/26 preview + 26/26 fresh tahap 6 |
| Akun HTTP | 61/61 subfolder + 61/61 public root |
| Akun browser native | 53/53 subfolder + 53/53 public root |
| Parity fresh / synthetic tahap 5+006 / preview upgrade | 93 definisi kolom sama |
| Preservation migration | field/password lama sama, versi baru default 1 |
| Fondasi / struktur / constraints | 23/23 + 36/36 + 19/19 |
| Queue PDO / seeder-limiter / undo PDO | 30/30 + 9/9 + 23/23 |
| HTTP subfolder auth / queue / struktur-undo / katalog | 38/38 + 80/80 + 50/50 + 122/122 |
| Publik HTTP | 15/15 masing-masing pola instalasi |
| DB unavailable termasuk akun/profil | 31/31 |
| Responsive umum subfolder | 104/104: 15 tersimpan + 89 dilanjutkan |
| Peta langsung setelah consent | 18/18 ubin, nol marker seed |

HTTP memeriksa actual commit, escaping, tanpa password/hash echo, CSRF/role/owner/
array/version, nonaktif/reaktivasi tanpa membangkitkan sesi lama, assignment/revoke,
profil tidak menaikkan role/status/owner, ganti password serta pencabutan dua sesi.
Dua admin edit versi sama: satu commit + satu 409. Dua admin saling demote: satu
commit, lainnya ditolak 403/302 sesuai timing guard; satu admin aktif bertahan.
Audit nonundoable tanpa identitas/hash. Fault audit mengembalikan hash/data/versi;
limiter benar-benar diuji melewati 30/10 percobaan.

Browser native: admin create → assign → revoke → delete akun tanpa referensi;
pasien save profil → login ulang → server password error fokus/link benar dan
field rahasia kosong → ganti password → login baru. Nilai dibaca balik dari DB,
tanpa intercept write. Lima halaman/state × empat viewport 375/768/1440/812:
overflow, satu main, ID unik, label, tombol 44px. Screenshot privat ditinjau; tanpa
JS exception/CSP violation. Bukan audit Lighthouse atau benchmark/load test.

Server harness restart saat regresi browser umum. Log tersimpan membuktikan
katalog 122/122, publik 15/15 kedua pola serta 15 checks browser sudah selesai;
tidak diulang. Akun/migrasi juga selesai sebelum restart. Browser dilanjutkan
`--resume-after 15`; 89 checks tersisa lulus, sehingga 104 tercakup tanpa mengulang
checks tersimpan. Mobile menu open/Escape/44px sudah lulus pada bagian pertama.
Tidak ada row user/queue fixture tersisa saat pemeriksaan pemulihan.

Pemeriksaan penutup pada preview/fresh/migrated tahap 6: masing-masing 3 fasilitas,
10 kategori, 5 layanan, 3 edge; 0 user, antrean, counter, activity log, koordinat
fasilitas dan trigger. Diagnose berhasil. Log terbaru hanya fault koneksi yang
sengaja disuntikkan pada suite DB-unavailable, bukan error normal flow baru.

## Instalasi dan batas

Fresh: SQL lengkap ke DB kosong, tanpa migrasi. Tahap 4/5: backup, impor **006
sekali** sebelum source baru. Tahap 3: 004 lalu 006. Tahap 1/2 ikuti README.
Admin `/kelola/akun`, semua peran `/profil`. Seeder CLI memerlukan password pilihan
sendiri. Preview lokal bukan deployment hosting.

Belum ada verifikasi/reset email, MFA, remember-me, reset password admin, notifikasi/
realtime/jadwal resmi atau integrasi medis. Riwayat tidak dihapus paksa. Undo hanya
katalog terbatas, bukan akun/profil/assignment. Hosting, retensi/backup dan hardening
production tahap akhir belum dikerjakan/diklaim. Detail `ACCOUNTS.md`.
