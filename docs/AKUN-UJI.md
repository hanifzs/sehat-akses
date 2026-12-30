# Akses website dan akun uji untuk penilaian

- **Website:** <https://sehat-akses-staging.vercel.app/>
- **Halaman masuk:** <https://sehat-akses-staging.vercel.app/masuk>
- **Source dan dokumentasi:** <https://github.com/hanifzs/sehat-akses>

## Peringatan akses publik

Atas permintaan eksplisit pemilik pada **30 Desember 2026**, kredensial akun
uji staging yang diberikan pemilik dicantumkan di repository publik untuk
penilaian mata kuliah. Ini bukan akun bawaan instalasi baru dan bukan akun
layanan resmi fasilitas kesehatan. Data pasien di daftar ini fiktif.

**Akun ini bukan read-only. Akun Admin dapat mengubah data dan akun lain;
Petugas dapat mengubah status antrean sesuai penugasan; Pasien dapat membuat
pendaftaran. Siapa pun yang membaca halaman ini dapat memakai hak tersebut.**
Jangan memasukkan data pribadi/medis asli atau menggunakan ulang password ini
pada layanan lain. Setelah penilaian, ganti password atau nonaktifkan akun yang
tidak diperlukan melalui pengelolaan akun. Menghapus halaman ini saja tidak
menghilangkan kredensial dari riwayat Git atau salinan repository.

## Cara masuk

1. Buka halaman masuk di atas.
2. Pilih peran **Admin**, **Petugas**, atau **Pasien** sesuai tabel.
3. Salin email dan password persis seperti yang tercantum, tanpa spasi tambahan.
4. Klik tombol masuk untuk membuka ruang kerja peran tersebut.

## Akun utama

| Pilihan peran | Email | Password | Keterangan |
|---|---|---|---|
| Admin | `admin@staging.example.invalid` | `skate-alibi-muse-opal-opal-5223` | Pengelolaan katalog, akun, penugasan dan antrean |
| Petugas | `petugas@staging.example.invalid` | `line-cone-broom-bath-bride-2604` | RSUD R.T. Notopuro Sidoarjo |
| Pasien | `pasien@staging.example.invalid` | `Stage6160e5af71881313cc6bf2ed8844ff95952dca59c66df746` | Ruang kerja dan antrean akun sendiri |

## Petugas fasilitas lainnya

Pilih peran **Petugas**. Setiap akun hanya menangani fasilitas penugasannya.

| Fasilitas | Email | Password |
|---|---|---|
| Puskesmas Taman Sidoarjo | `petugas-puskesmas-2beb5045f110@staging.example.invalid` | `Stafffe48a241747dd5c7886da976112aa7a23cf351981f62a95e` |
| Klinik Medis Gelora Sidoarjo | `petugas-klinik-2beb5045f110@staging.example.invalid` | `Staff3caedec90845ce0d59d1fa8c640dddb923f69b78d4bb9569` |

## Akun pasien fiktif dengan tiket historis

Pilih peran **Pasien**. Tiket yang disampaikan pemilik bertanggal
**6 Desember 2026**, sehingga bukan antrean aktif hari ini. Nomor di bawah
adalah nomor tiket historis tersebut; nomor yang sama dapat muncul pada
layanan atau tanggal lain. Tidak dibuat ulang tiket agar terlihat aktif.

| Nama | Email | Password | Nomor historis | Tautan tiket milik akun |
|---|---|---|---|---|
| Raka Pratama | `patient-1-6fca8a3468@fictional.staging.example.invalid` | `Patient6640df411cd2791331bacc5b56fd10585280e16c` | 001 | [Tiket 9](https://sehat-akses-staging.vercel.app/antrean/detail?id=9) |
| Nadia Putri | `patient-2-6fca8a3468@fictional.staging.example.invalid` | `Patient7f4213f486a9170efa4ebe4fcf8081361bcd9033` | 002 | [Tiket 10](https://sehat-akses-staging.vercel.app/antrean/detail?id=10) |
| Dimas Saputra | `patient-3-6fca8a3468@fictional.staging.example.invalid` | `Patientfdf3980d14fec328f57e4bb0fd794ba37668294d` | 003 | [Tiket 11](https://sehat-akses-staging.vercel.app/antrean/detail?id=11) |

Tiket harus dibuka setelah masuk sebagai pasien pemiliknya; akun pasien lain
tidak diberikan akses ke tiket tersebut.

## Batas pembaruan ini

Kredensial di atas disalin dari informasi yang diberikan pemilik, bukan diambil
dari `.env`, token GitHub/Vercel, atau konfigurasi database. Pembaruan ini hanya
dokumentasi: tidak membuat akun/tiket baru, mengganti password, mengubah role,
mengubah penugasan, atau menonaktifkan proteksi login. Login akun-akun ini belum
diuji ulang pada tanggal pembaruan; jika password berubah, daftar perlu diperbarui.

Untuk LMS, sertakan link website dan halaman akun uji ini. Pencantuman di GitHub
tidak otomatis mengirimkan tugas atau memperbarui lampiran di LMS.
