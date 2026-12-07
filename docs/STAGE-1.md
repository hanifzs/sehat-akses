# Tahap 1 — Analisis dan fondasi

## Pekerjaan

- Memeriksa workspace: direktori `sehat-akses` belum ada; proyek lain tidak diubah.
- Menemukan PHP 8.2.12, PDO MySQL dan MariaDB 10.4.32 dari XAMPP.
- Memisahkan controller, model, service, view, core, helper, config, database, tests.
- Membuat schema sembilan tabel dan seed DEMO; tanpa kredensial/akun bawaan.
- Membuat tiga rute publik, layout responsif teal, penanganan 404/405/503/500.
- Menyediakan PDO, env loader, session/CSRF foundation, escaping dan proteksi HTTP.
- Menulis panduan XAMPP, arsitektur, database, data DEMO, pengujian, deployment.

## File yang dibuat (semuanya file baru)

```text
.env.example, .gitignore, .htaccess, index.php, README.md, DEPLOYMENT.md
config/{app,database}.php
app/bootstrap.php
app/Core/{Database,Environment,Router,Security,View}.php
app/Helpers/functions.php
app/Controllers/PublicController.php
app/Models/Facility.php
app/Services/DirectoryService.php
app/Views/layouts/public.php
app/Views/pages/{home,facilities,about}.php
app/Views/errors/message.php
app/DataStructures/README.md
public/{index.php,.htaccess}
public/assets/css/app.css
public/assets/js/app.js
public/assets/images/logo.svg
database/sehat_akses.sql
database/seeders/README.md
storage/{logs,sessions,test-results}/.gitkeep
tests/{run,database,diagnose,dev-router}.php
tests/unavailable.php
tests/{smoke_http,browser_smoke}.py
docs/{ARCHITECTURE,DATABASE,DATA_POLICY,STAGE-1,TESTING}.md
```

Tidak ada repository/deployment baru atau perubahan global konfigurasi XAMPP pada
tahap ini. Konfigurasi Apache uji dan datadir MariaDB uji berada di direktori
temporary OpenCode, bukan konfigurasi global XAMPP.

## Konfigurasi manual

Untuk URL localhost standar: salin folder ke htdocs XAMPP aktif, buat `.env` dari
contoh, jalankan Apache/MySQL, buat database `sehat_akses`, impor SQL. Detail di
README. Proses uji agen memakai database/server terisolasi agar tidak menyentuh
database atau konfigurasi XAMPP yang sudah ada.

## Batas tahap

Tahap ini bukan aplikasi lengkap. Belum ada autentikasi, dashboard internal, CRUD,
struktur data nyata, peta, atau booking. Rincian test aktual di `TESTING.md`.

Hasil: 24 file PHP lolos lint, 17 test fondasi, 19 integration database, 30 HTTP
(dua pola document root), satu fault injection, serta 12 pemeriksaan responsif
lulus. Lighthouse beranda: accessibility/best practices/SEO 100/100/100.

Preview lokal sementara (bukan deployment publik):
`http://127.0.0.1:8086/sehat-akses/`. Preview menggunakan database uji dan hanya
tersedia selama proses Apache/MariaDB uji berjalan. Untuk penggunaan tetap pada
URL `http://localhost/sehat-akses/`, lakukan instalasi XAMPP sesuai README.
