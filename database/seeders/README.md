# Seeder akun DEMO

Jalankan `php database/seeders/demo.php` dari CLI setelah mengimpor SQL dan
mengatur `.env`: `APP_ENV=local`, `DEMO_PASSWORD` minimal 12 karakter/maksimal
72 byte. Script tidak dapat dipanggil melalui web atau pada APP_ENV=production.

| Email | Peran |
| --- | --- |
| admin@sehat-akses.example.invalid | admin |
| petugas@sehat-akses.example.invalid | petugas, fasilitas DEMO id 1 |
| pasien@sehat-akses.example.invalid | pasien |

Password di-hash dengan `password_hash()`, tidak dicetak/dicatat. Tidak ada
password bawaan di source code. Pengulangan seeder tidak mengganti password akun
lama. Konflik email/nama/role menyebabkan rollback, bukan menimpa akun. Domain
seed internal ditolak pada registrasi publik agar akun seed tidak dapat didahului
oleh registrasi orang lain. Hapus/nonaktifkan akun DEMO sebelum deployment.
