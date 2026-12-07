# Meja kendali antrean petugas — 6 Desember 2026

## Arah tampilan

Mengambil pola kerja dari gambar pemilik (ringkasan, pasien yang dipanggil,
filter, daftar dan tindakan), bukan menyalin desain pixel-for-pixel. Tetap
memakai header, sidebar role, font/aset lokal dan teal/mint Sehat Akses. CSS baru
`public/assets/css/staff-desk.css` dibatasi pada `.staff-workspace`/`.staff-desk`,
tidak mengganti aset CSS lama atau tampilan Pasien/Admin. Pencarian skill pertama
kurang cocok (landing/testimonial); retry domain style menghasilkan match
`data-dense-dashboard`, dipakai sebatas pola ringkasan+tabel/filter yang relevan.
Tidak menambahkan font remote, paket UI, grafik palsu atau data contoh dari gambar.

Pembaruan 7 Desember: `/dashboard/petugas` tidak lagi memakai komponen meja
kendali. Beranda hanya sapaan, daftar fasilitas aktif dalam assignment akun,
dan tombol **Buka Antrean Pasien**. Tidak mengambil data pasien atau menyediakan
filter/refresh/tindakan. Assignment arsip retained tetapi tidak ditampilkan di
ringkasan Beranda. Menu header publik disembunyikan setelah login; sidebar tetap.

`/operasional` tetap memakai komponen server meja kendali:

Menu **Direktori publik** pada sidebar Petugas diganti **Riwayat** (`/riwayat`)
pada 7 Desember. Halaman ini khusus Petugas, read-only untuk tiket selesai atau
dibatalkan di fasilitas dalam assignment saat ini, termasuk arsip retained.
Filter fasilitas, tanggal opsional, status dan pagination 20 baris. Bukan
rekap siapa petugas yang menyelesaikan tiket; data itu tidak disimpulkan.
Admin/Pasien tidak mendapat menu ini; role dan assignment dicek di server.

- Judul **Meja kendali antrean**, konteks fasilitas/layanan/tanggal penugasan.
- Ringkasan **Menunggu**, **Sedang dipanggil** (nomor dan nama), **Selesai**.
  Semuanya dari tiket database; `—` saat belum ada yang dipanggil, bukan nomor
  atau ruang periksa buatan. Ringkasan mencakup seluruh layanan/tanggal pilihan,
  tidak berubah karena pagination/status filter tabel.
- Urutan berikutnya dengan nama pasien dan tombol **Panggil pasien berikutnya**.
  Di tabel hanya pasien pertama yang memiliki tombol panggil; pasien berikutnya
  menunggu giliran. Setelah dipanggil, tombol **Tandai selesai** memerlukan
  konfirmasi. Batalkan berada dalam disclosure dan tetap memerlukan konfirmasi.
- Filter layanan, tanggal dan status; pagination 20 baris. Jam **Didaftarkan**
  memakai timestamp tiket dalam WIB, bukan estimasi durasi menunggu atau jadwal
  praktik fasilitas. Tanggal lampau/mendatang/nonaktif tidak menawarkan tindakan.
- Sidebar tetap petugas-only; tidak menambahkan jadwal dokter atau riwayat tugas
  yang datanya tidak ada. Empty state mengarahkan pengaturan assignment oleh admin.
- HP: kartu ringkasan disusun vertikal, filter membungkus, tabel scroll di dalam
  kartu dengan petunjuk dan region berlabel yang dapat difokuskan. Tidak membuat
  overflow seluruh viewport. Tampilan landscape/reduced-motion tetap diperiksa.

## Pembaruan data

**Perbarui data** memakai `router.refresh()` (GET/RSC) tanpa mutation. Opsi
**Otomatis tiap 30 detik** awalnya **off** agar tidak mengesankan koneksi realtime
atau menghasilkan traffic tanpa pilihan operator. Ketika dinyalakan, interval
dihentikan saat komponen dilepas dan pembaruan dilewati saat tab tersembunyi,
refresh sedang berjalan, ada fokus pada form, input berbeda dari nilai awal,
disclosure konfirmasi terbuka, mutasi pending, atau form memiliki error.
Pesan jeda meminta operator menerapkan filter/menyelesaikan form dahulu. Tidak
menimpa checkbox konfirmasi atau hasil error demi refresh. Tanpa JS, filter dan
tindakan tetap form GET/POST biasa dan ada petunjuk memuat ulang halaman.

## Data dan otorisasi

`src/services/staff-desk.ts` adalah read projection baru, bukan pengganti Queue.
Role/status/sessionVersion petugas diperiksa sebelum query pasien. Parameter
service harus termasuk assignment dari DB; setiap query tabel, ringkasan,
dipanggil dan berikutnya kembali dibatasi assignment. Tidak memilih email,
hash password atau informasi medis pasien. Default mengutamakan layanan aktif
bertiket menunggu/dipanggil, bukan layanan arsip ber-ID lebih kecil. Layanan
arsip tidak lagi ditawarkan pada dropdown operasional (revisi 7 Desember).
Parameter layanan fasilitas arsip ditolak 403. Data dan assignment tetap
retained; riwayat finalnya tersedia lewat menu **Riwayat** sesuai penugasan.

Tidak mengubah `src/services/queues.ts`, endpoint mutation, schema, hashing,
CSRF/Origin, sesi, limiter atau enam algoritma. Backend tetap memeriksa FIFO,
single-called, expected ticket ID, tanggal Jakarta, assignment serta audit
transaksional pada setiap tindakan; tampilan bukan sumber otorisasi. Pada
7 Desember pemilik meminta penghapusan blok penjelasan panjang di seluruh
website: notice dan catatan ringkasan di bawah meja Petugas kini dihapus.
Data, scope, tindakan dan mekanisme pembaruan tidak berubah.

## Assignment yang disetujui pemilik

Pemeriksaan read-only menemukan akun petugas staging hanya ditugaskan ke fasilitas
arsip **1** yang nonaktif. Pemilik secara eksplisit memilih **tambahkan RSUD**.
`private/assign-staff-rsud.ts` menambahkan **423** melalui `manageAccount(assign)`
dengan admin reauth, konfirmasi, rowVersion dan audit. Assignment **1** tidak
dihapus; tidak memberikan akses ke Puskesmas Taman/Klinik Medis Gelora. Snapshot
sebelum operasi tersimpan privat. Nama/email/password/role/sessionVersion petugas,
seluruh tiket/status dan counter dibandingkan dan identik; hanya assignment,
rowVersion/waktu update petugas dan audit yang bertambah.

Sesudah deployment, layar petugas menampilkan **3 menunggu, belum dipanggil,
0 selesai**, nama Raka Pratama/Nadia Putri/Dimas Saputra, layanan Poliklinik
Spesialis RSUD dan urutan pertama 001. Itu data uji yang telah disetujui sebelumnya,
bukan seed baru. Tidak ada panggil/selesai/batal/reset password pada staging untuk
menguji desain. Provenance internal akun uji dan audit lama tetap dipertahankan.

## Verifikasi

Pembaruan 7 Desember: pemilik meminta Petugas terpisah untuk RSUD, Puskesmas,
dan Klinik. Akun RSUD lama dipertahankan; dua akun tambahan masing-masing
ditugaskan ke fasilitas 424 dan 426, bukan menambahkan tiga fasilitas ke akun
yang sama. Semua halaman memakai komponen yang sama, scope ditentukan akun.
Lihat [FACILITY-STAFF.md](FACILITY-STAFF.md) untuk provisioning, perlindungan
data lama, 73 HTTPS/read-scope + 1556 browser tambahan dan file akses privat.

- Build/typecheck dan **156/156** unit/integration/SQL lulus. Enam tes baru
  mencakup role/stale session/assignment, pemilihan aktif vs arsip, count lintas
  halaman/status, current/first tidak berubah oleh filter, empty/nonaktif/tanggal,
  validasi parameter dan read-only tanpa perubahan tiket/counter/user/audit.
- PostgreSQL lokal terisolasi: **190 HTTP + 1195 browser**. Alur panggil/selesai,
  status/count, riwayat tanpa form aksi dan summary lintas pagination diuji.
- Staging: **104 HTTPS + 1491 browser**, empat viewport/tiga role, peta OSM nyata.
  `--staff-desk` memeriksa assignment 1+423, layanan RSUD/data pasien, count dari
  DB, summary tetap pada filter selesai, serta layanan 424 menghasilkan 403.
- Browser memeriksa tiga kartu, filter, waktu valid, hanya first-in-line bisa
  dipanggil, opt-in refresh/manual/periodik dan pause saat filter berubah/fokus
  form. Refresh tidak menghasilkan POST mutation. Screenshot 375/1440px direview
  di `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-65trj95o`;
  lokal `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-lyszr35f`.
- Smoke ini bukan audit screen-reader/keyboard/WCAG penuh. Tidak mengklaim
  cutover production atau integrasi resmi fasilitas.

```powershell
npm.cmd exec tsx -- scripts/verify-staging.ts private/staging-runtime.private.env private/staging-access.private.json --catalog-only --live-map --verified-services --internal-queues --staff-desk
```
