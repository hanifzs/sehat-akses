# Antrean Sehat Akses — keputusan pengelola 6 Desember 2026

## Lingkup dan arti kuota

Pemilik menyetujui antrean internal aplikasi dengan **15 pendaftaran per layanan
per tanggal** untuk seluruh 53 layanan aktif pada fasilitas 423/424/426. Angka ini
adalah konfigurasi aplikasi, **bukan fakta dari rumah sakit/klinik/puskesmas**.
Tidak ada integrasi, kapasitas resmi, jadwal dokter, janji tindakan atau penerimaan
fasilitas yang diklaim. Tanggal aplikasi (hari ini sampai +7, Asia/Jakarta) tidak
berarti jadwal praktik fasilitas. Pada 7 Desember, atas permintaan pemilik,
blok penjelasan panjang yang berulang di seluruh halaman serta catatan
ringkasan Petugas dihapus. Label tanggal/kuota aplikasi, sumber fasilitas,
persetujuan dan validasi booking tetap; penghapusan copy bukan perubahan
status integrasi atau penambahan jaminan layanan medis.

Keputusan ini **menggantikan status information-only** pada batch pengisian
layanan sebelumnya. NULL tetap berarti layanan tanpa booking; guard itu tidak
dihapus. Kapasitas arsip tidak diubah. Semua sumber/tanggal/deskripsi layanan
tetap identik. Belum ada cutover production/data akun PHP.

## Alur akun dan privasi

1. Pasien mendaftar sendiri di `/daftar`: nama, email, password, konfirmasi.
   Role selalu Pasien dari server, bukan pilihan yang memberi izin.
2. Sesudah masuk, pasien memilih layanan dan tanggal, melihat nama akun serta
   sisa kuota **internal**, lalu menyetujui pengambilan nomor.
3. Nomor/nama/tanggal/status terlihat pada tiket dan riwayat sendiri. Pasien lain
   tidak dapat membuka tiket atau riwayat tersebut. Nama tidak muncul pada
   direktori publik atau data peta.
4. Admin membuka **Antrean Pasien** (`/kelola/antrean`): nama, nomor, fasilitas,
   layanan dan status; filter tanggal/fasilitas/status dan pagination 20 baris.
   Halaman read-only, guard admin dijalankan sebelum membaca data pasien.
5. Petugas tetap memakai `/operasional` dan hanya fasilitas penugasannya untuk
   melihat nama/memanggil FIFO/menyelesaikan/membatalkan. Tidak ada penugasan
   otomatis baru; admin dapat mengatur penugasan melalui Akun & penugasan.

Nama selalu dari relasi akun saat dibaca (bukan snapshot nama saat booking).
Payload nama/user_id tidak dapat mengganti pemilik tiket. Tidak menambah NIK,
tanggal lahir, nomor BPJS, diagnosis atau data medis lain. Admin list hanya
memilih nama pasien, bukan email/password. Gunakan identitas fiktif untuk uji.
Tidak membuat akun bersama/default atau mengganti password pengguna.

## Konfigurasi dan preservasi

`scripts/lib/enable-internal-queues.ts` memeriksa admin aktif/sessionVersion,
manifest 53 layanan, identitas/status fasilitas, sumber/deskripsi, versi dan kuota
lama NULL/15. Kuota berbeda atau fakta yang berubah membuat batch ditolak, bukan
ditimpa. Update kapasitas + increment rowVersion + before/after audit berjalan
dalam satu transaksi dengan advisory lock yang dipakai mutasi aplikasi lain.
Batch idempotent; kegagalan audit me-rollback seluruh perubahan. Audit batch
non-undoable; tidak berpura-pura sebagai edit form individual pada Stack.

Wrapper privat mengecek origin staging dan admin dengan password privat, membuat
snapshot pemulihan sebelum perubahan, lalu membandingkan fakta lama, kuota arsip,
fasilitas/kategori/tiket/counter/assignment/hubungan sebelum dan sesudah. Hanya
53 kapasitas, versi, waktu update dan audit baru yang berubah. Tidak ada migrasi
skema baru, record pasien/tiket tambahan, penghapusan, atau perubahan kata sandi.
Jangan mengulang importer information-only untuk menimpa kuota; importer lama
akan menolak perbedaan, sesuai desain.

Penerapan kuota terkonfirmasi **53/53**. Snapshot/receipt di `private/`, tidak
dibagikan atau diunggah. Belum ada tiket aktif nyata yang dibuat oleh pengujian
batch ini. Saat pasien benar-benar mendaftar, barisnya akan muncul otomatis;
halaman admin bukan daftar nama buatan.

### Tiga pasien fiktif yang disetujui kemudian

Setelah pemilik melihat daftar kosong dan menyetujui pengisian tiga contoh,
wrapper privat `private/create-fictional-patients.ts` mendaftarkan **tepat tiga
akun baru** melalui HTTPS API daftar, lalu login dan booking masing-masing lewat
CSRF/Origin/limiter/ownership/kuota/audit normal. Tidak mengisi 15 orang otomatis,
tidak mengubah jadwal, tidak mengubah nama/password akun lama dan tidak memasukkan
baris tabel tampilan palsu. Semua nama diberi penanda **(Fiktif)** pada akun.

| Nomor | Akun fiktif | Status | Tanggal |
|---|---|---|---|
| 001 | Raka Pratama (Fiktif) | menunggu | 2026-12-06 |
| 002 | Nadia Putri (Fiktif) | menunggu | 2026-12-06 |
| 003 | Dimas Saputra (Fiktif) | menunggu | 2026-12-06 |

Ketiganya pada **RSUD R.T. Notopuro Sidoarjo / Poliklinik Spesialis** sehingga
urutan nomor berada pada scope layanan/tanggal yang sama. Ini tetap antrean
internal aplikasi, bukan pasien atau booking resmi fasilitas. Nama dan tiket
terlihat pada akun masing-masing dan admin. Assignment petugas tidak ditambah.
Ticket/status disimpan sebagaimana operasi normal; tidak otomatis dipindahkan
ke hari lain atau dikembalikan ke status semula oleh script.

Atas permintaan berikutnya, suffix **(Fiktif)** dihapus dari nama ketiga akun
melalui service admin/reautentikasi/konfirmasi/versi/audit normal. Nama terkini:
**Raka Pratama**, **Nadia Putri**, **Dimas Saputra**. Tabel di atas merekam nama
saat dibuat, bukan label tampilan terakhir. Metadata privat menyimpan
`originalName` dan `isFictional: true`; provenance uji tidak dihapus. Seluruh
email/hash password/role/status akun, nomor/status/tanggal/riwayat tiket dan
counter dibandingkan sebelum/sesudah identik; akun lain tidak berubah. Sesi
ketiga akun dicabut sesuai perilaku normal edit akun, bukan reset password.
Login dengan password sama dan nama tanpa suffix pada daftar admin serta tiket
sendiri telah diverifikasi lewat HTTPS. Salinan akses privat diperbarui tanpa
mencetak password. Tidak membutuhkan deployment/migrasi baru. Script seed lama
akan menolak manifest yang telah diganti namanya; jangan digunakan untuk
mengembalikan label atau membuat antrean tambahan.

Password unik acak dibuat sebelum registrasi dan disimpan hanya pada
`private/fictional-patients.private.json`, dengan salinan mudah dibaca
`private/fictional-patients-login.private.txt`. Jangan upload/paste file tersebut.
Snapshot sebelum operasi tersimpan privat. Script menyimpan receipt per akun/
tiket, memakai kembali tiket yang sudah dibuat pada tanggal sama dan menolak
rerun lintas tanggal atau status yang telah berubah, bukan menggandakan history.
Tiap registrasi/booking adalah transaksi audit mandiri; bukan klaim seluruh
batch 3 akun/tiket berada dalam satu transaksi besar.

**45 pemeriksaan HTTPS** lulus: nama/nomor/status pada tiket sendiri dan daftar
admin, penolakan tiket pasien lain/daftar admin untuk pasien, privasi halaman
publik, serta audit registrasi/booking. Akun/password/tiket lama, fakta fasilitas/
layanan/kategori, assignment dan hubungan dibandingkan sebelum/sesudah identik.
Sesudah pengisian, verifier reguler **99 HTTPS + 1453 browser** tetap lulus tanpa
menambah tiket; screenshot admin 375/1440px menampilkan ketiga nama. Tidak ada
deployment baru: hanya akun dan tiket baru yang disetujui pemilik.

## Semantik nomor dan pengujian

- Kuota menghitung semua pendaftaran selain dibatalkan, termasuk yang selesai.
  Membatalkan melepaskan slot tetapi nomor tidak dipakai ulang; nomor dapat
  melampaui 015 meskipun pendaftaran nonbatal per layanan/tanggal dibatasi 15.
- Ownership, duplicate-active, validasi tanggal, assignment, FIFO, single-called,
  CSRF/Origin, sesi, limiter dan transaksi audit tetap berlaku. Keenam struktur
  data tetap aktif; tidak mengganti Queue dengan daftar nomor buatan.
- Empat regresi tambahan: guard konfigurasi, rollback audit 53 baris, idempotence
  dan preservasi fakta, serta 16 booking bersamaan (tepat 15 lolos), pembatalan,
  nomor monotonic dan pemanggilan FIFO sesuai assignment. **150/150** tes lulus.
- HTTP lokal mencakup daftar akun→login→booking→tiket bernama→admin/petugas,
  spoof nama/pemilik, privasi pasien lain/publik, admin-only, filter dan pagination.
  **178 HTTP + 1157 browser** lulus pada PostgreSQL terisolasi, bukan Neon.
- Staging hanya membaca katalog/kuota/form serta login/logout akun penguji:
  **99 HTTPS + 1453 browser**, tiga role/empat viewport, peta nyata otomatis.
  Tidak melakukan booking/cancel/reset password untuk verifikasi di staging.
  Screenshot admin berdata fiktif lokal serta admin/konfirmasi staging diperiksa
  pada 375/1440px; tidak ada overflow viewport. Smoke ini bukan audit WCAG penuh.

```powershell
npm.cmd exec tsx -- scripts/verify-staging.ts private/staging-runtime.private.env private/staging-access.private.json --catalog-only --live-map --verified-services --internal-queues
```

Catatan UI: pencarian skill Next.js untuk tabel/otorisasi tidak menghasilkan
match terverifikasi setelah retry; implementasi menggunakan pola proyek yang
sudah ada (guard server, label native, tabel semantik, pagination/filter GET dan
kontainer scroll), bukan mengklaim rekomendasi dataset yang tidak ditemukan.
