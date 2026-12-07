# Tahap 2 — Autentikasi dan role

## Implementasi

- Form registrasi pasien dan login bersama, validasi/escaping/CSRF.
- User model, AuthService, AuthGuard, limiter database persisten, audit autentikasi.
- Password hash/verify, session regeneration, timeout, logout POST.
- Dashboard dasar tiga role dengan sidebar dan scope query sesuai pengguna.
- Seeder CLI DEMO, aman diulang tanpa menimpa akun atau password lama.
- Migrasi tambahan tanpa menghapus database tahap 1.

## File baru

```text
app/Core/{AuthGuard,FormException}.php
app/Helpers/AuthValidator.php
app/Models/User.php
app/Services/{AuthService,AuthRateLimiter,DashboardService,DemoAccountSeeder}.php
app/Controllers/{AuthController,DashboardController}.php
app/Views/auth/form.php
app/Views/layouts/dashboard.php
app/Views/dashboard/overview.php
public/assets/css/account.css
database/migrations/002_auth_rate_limits.sql
database/seeders/demo.php
tests/auth_fixture.php
tests/auth_http.py
tests/auth_database.php
tests/auth_unavailable.php
docs/{AUTHENTICATION,STAGE-2}.md
```

## File diubah

```text
app/Core/{Router,View,Security}.php
app/Helpers/functions.php
public/index.php
app/Views/layouts/public.php
app/Views/pages/{home,about}.php
public/assets/js/app.js
database/sehat_akses.sql
database/seeders/README.md
tests/{run,database,diagnose}.php
tests/{smoke_http,browser_smoke}.py
README.md, DEPLOYMENT.md
docs/{ARCHITECTURE,DATABASE,TESTING}.md
```

Tidak ada proyek lain, database pengguna, atau konfigurasi global XAMPP yang
diubah. Server uji menggunakan file temporary terpisah dan database *_test.

## Instalasi manual

1. Jika database baru: impor SQL lengkap. Jika database tahap 1 sudah ada: backup,
   lalu impor `database/migrations/002_auth_rate_limits.sql` sekali saja.
2. Isi `.env` sesuai XAMPP. Untuk akun DEMO, isi sendiri DEMO_PASSWORD dan gunakan
   APP_ENV=local; jalankan `php database/seeders/demo.php`.
3. `/daftar` membuat pasien, `/masuk` untuk semua role. `/dashboard` memilih role.

Preview sementara: `http://127.0.0.1:8086/sehat-akses/masuk`. Ini bukan URL online.
Akun fixture pengujian tidak dapat dipakai login manual karena sudah dibersihkan.

## Batas

Dashboard dasar sudah membaca data, bukan CRUD atau service antrean. Tahap 3
berikutnya adalah pengelolaan fasilitas/layanan, pencarian, detail, dan peta.
Rincian hasil uji aktual diperbarui di `TESTING.md`.

Hasil aktual: 41 file PHP lolos lint; 23 unit, 19 constraint database, 9 seeder/
limiter, 76 skenario HTTP autentikasi (38 per pola pemasangan), 30 HTTP publik,
3 fault autentikasi, serta 32 tampilan responsif lulus. Login dan registrasi masing-
masing mencapai Lighthouse accessibility/best practices/SEO 100/100/100.
