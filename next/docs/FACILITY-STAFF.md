# Tiga akun Petugas terpisah — 7 Desember 2026

Atas permintaan pemilik, staging memiliki satu akun Petugas aktif per fasilitas:

| Fasilitas | Konfigurasi |
| --- | --- |
| RSUD R.T. Notopuro Sidoarjo (423) | Akun Petugas lama dipertahankan, password tidak diubah |
| Puskesmas Taman Sidoarjo (424) | Akun Petugas tersendiri |
| Klinik Medis Gelora Sidoarjo (426) | Akun Petugas tersendiri |

Ketiganya memakai role dan halaman yang sama: Beranda, Antrean Pasien,
Profil & keamanan, dan Riwayat. Tidak ada pemilih bebas untuk berpindah
identitas/fasilitas setelah login. Identitas akun dan assignment dari database
menentukan akses. Pasien yang mengambil layanan Klinik hanya masuk scope
petugas Klinik; RSUD/Puskesmas ditolak ketika mencoba URL layanan Klinik.
Pemilihan layanan dan tanggal dalam fasilitas sendiri tetap tersedia.

## Provisioning dan perlindungan data

- Dua akun baru dibuat lewat `manageAccount(create)` dan ditugaskan lewat
  `manageAccount(assign)`: admin reauth, konfirmasi, versi akun dan audit
  transaksional tetap dijalankan. Tidak ada endpoint setup publik.
- Password baru acak, berbeda, disimpan sebagai bcrypt. Tidak ada password
  default atau kredensial yang dipublikasikan dalam dokumentasi/chat.
- Detail akses hanya berada di `private/facility-staff-login.private.txt` dan
  manifest `private/facility-staff.private.json` (dikecualikan git/deployment).
  File login mencakup akun RSUD lama; jangan membagikan file secara publik.
- Script privat `private/provision-facility-staff.ts` default-nya dry-run;
  eksekusi memerlukan `--confirm-separate-facility-staff`. Manifest disimpan
  sebelum pembuatan akun untuk pemulihan tanpa reset password/duplikasi.
- Snapshot privat sebelum perubahan dibuat. Semua akun/password lama,
  assignment lama, pasien, tiket/status, counter dan katalog dibandingkan
  dan tidak berubah. Assignment arsip 1 milik akun RSUD tetap retained;
  tidak diaktifkan dan tidak menambah fasilitas aktif yang ditangani.
- Konfigurasi diverifikasi tepat satu fasilitas aktif per akun dan satu
  akun Petugas aktif per fasilitas 423/424/426. Ini konfigurasi akun staging,
  bukan constraint unik baru pada tabel assignment atau perubahan API admin.

## Verifikasi

`tests/facility-staff.test.ts`: tiga tes PostgreSQL lokal terisolasi lulus.
Pasien mengambil antrean pada tiga fasilitas dengan nama layanan dan nomor
yang sama. Setiap Petugas hanya melihat pasiennya sendiri; 18 percobaan
panggil/selesai/batal lintas fasilitas ditolak tanpa perubahan tiket/audit.
Petugas masing-masing dapat menangani antrean sendiri dan hanya melihat
riwayat selesai milik fasilitasnya. Data uji ini tidak dibuat di staging.

```powershell
npm.cmd exec tsx -- scripts/verify-facility-staff.ts private/staging-runtime.private.env private/facility-staff.private.json --browser
```

- **73 pemeriksaan HTTPS/read scope** dan **1556 browser** lulus, satu role
  Petugas dengan tiga akun, empat viewport: 375, 768, 1440, 812-landscape.
- Login HTTPS masing-masing, redirect ke Beranda, fasilitas akun pada Beranda/
  Antrean Pasien, riwayat read-only, dan penolakan akses dua fasilitas lain.
- Screenshot fasilitas Klinik desktop dan antrean Puskesmas HP direview;
  gambar ketiganya tersedia di
  `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-13ycafi0` dengan pola
  `staff-{facilityId}-{home|queue|history}-{width}.png`.
- Verifier tidak membuat/memanggil/menyelesaikan/membatalkan tiket staging.
  Hanya sesi login/logout dan audit autentikasinya yang ditulis.
- Typecheck lulus. Tidak ada perubahan runtime UI/backend, migrasi atau
  deployment baru; pengaturan akun berlaku pada deployment staging yang ada.

Percobaan browser pertama gagal sebelum halaman publik siap; tunggu elemen
awal ditambahkan di harness dan rerun lengkap lulus. Bukan audit WCAG penuh.
