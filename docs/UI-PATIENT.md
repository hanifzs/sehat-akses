# UI pasien tanpa navigasi samping

3 Desember 2026. Mengikuti dua gambar pengguna: beranda pasien dan detail
fasilitas/tiket. Pembaruan inkremental, bukan mengganti backend antrean.

## Hasil

- Layout dashboard menghilangkan sidebar dan tombol menu **dari HTML pasien**,
  bukan sekadar menyembunyikannya dengan CSS. Admin/petugas tetap memakai sidebar.
- Header pasien: logo menuju beranda pasien, badge PASIEN, avatar/nama menuju
  profil, dan logout POST dengan CSRF. Header HP menjadi dua baris agar tidak
  bertumpuk. Tautan beranda, antrean/riwayat, layanan dan profil tetap ada di footer.
- `/dashboard/pasien`: sapaan, pencarian layanan **atau** fasilitas dan kecamatan,
  kartu fasilitas di kiri, antrean aktif pribadi dan bantuan di kanan. Tidak lagi
  menumpuk statistik, akses cepat, tabel riwayat, dan profil pada beranda.
  Halaman riwayat/profil tetap tersedia melalui tautan, tidak dihapus.
- Pencarian memakai read model `DashboardService::patientDirectory`, prepared
  statements, escaping wildcard LIKE, dan validator filter yang ada. Hasil hanya
  fasilitas aktif; pencarian layanan memakai aturan visibilitas HealthService
  (aktif dan DEMO atau memiliki metadata sumber). Maksimal 12 kartu per halaman,
  pagination, label DEMO, jumlah/nama layanan dari database, empty state dan reset.
- `/fasilitas/detail` untuk pasien memakai panel informasi di kiri dan pilihan
  layanan/tanggal di kanan. GET menuju konfirmasi yang sudah ada, tidak membuat
  nomor saat membuka detail atau memilih tanggal. Tautan semua layanan tetap ada
  untuk fasilitas yang memiliki lebih dari 12 layanan.
- Form konfirmasi tetap POST `antrean/ambil`, hidden service_id, CSRF, tanggal
  Asia/Jakarta hari ini sampai +7, dan checkbox konfirmasi eksplisit. Tiket mint
  baru ditampilkan setelah penyimpanan berhasil; pembatalan/refresh tetap tersedia.
- Tiket menampilkan informasi pendaftaran di kiri dan nomor/status/pengelolaan
  pribadi di kanan. Nomor aktif beranda diberi padding tampilan tiga digit saja;
  angka pada database tidak diubah.
- Direktori, semua layanan, peta, riwayat dan profil pasien memakai header yang
  sama. Pengunjung dan role lain tetap memakai layout/otorisasi sebelumnya.

Tidak menyalin nama fasilitas, alamat, jam, angka antrean atau durasi contoh dari
gambar ke database. Tidak membuat status buka/dilayani, estimasi tunggu, slot jam,
atau tiket sebelum transaksi. Data kontak/jam yang kosong tetap ditulis belum
tersedia. Layanan tetap simulasi akademik, bukan integrasi fasilitas kesehatan.

File utama: `app/Views/dashboard/patient.php`,
`app/Views/pages/patient-facility-detail.php`, layout dashboard, form/tiket antrean,
`public/assets/css/patient.css`, DashboardController/DashboardService dan
PublicController. Bootstrap, session, controller/service/model/view dan mesin
transaksi antrean yang sudah ada dipertahankan. Tidak ada migrasi.

## Hasil uji aktual

| Suite | Hasil |
| --- | --- |
| PHP lint | 116 file lulus |
| Parse Python | 11 suite lulus |
| `browser_smoke.py --auth` | 168 lulus pada 375×812, 768×1024, 1440×900, 812×375 |
| `queue_browser.py` | 108 lulus, native search → detail → konfirmasi → tiket → batal/rebook → panggil/selesai |
| `smartbin_http.py` | 79 lulus, termasuk layout tujuh URL pasien, empty/XSS/input array, guest tidak bisa spoof layout pasien |
| `queue_http.py` | 80 lulus, termasuk CSRF, ownership, tanggal, FIFO, kuota dan audit |
| `auth_http.py` | 38 lulus, termasuk session rotation/replay, cross-role, nonaktif, expiry dan throttle |
| `dashboard_reference.php` | 22 lulus, termasuk pencarian layanan vs fasilitas, wildcard literal, injeksi, kecamatan, halaman kosong dan layanan nonaktif |
| `catalog_unavailable.php` | 36 lulus, fault DB tanpa data pengganti/kebocoran |
| `run.php` | 23 lulus |
| `smoke_http.py` preview 8086/subfolder | 15 lulus, read-only publik |

Pemeriksaan browser mencakup tidak adanya sidebar pasien, satu main, overflow,
label form, target tombol 44px, JS/CSP, navigasi/pencarian tanpa JS, serta sidebar
admin/petugas yang tetap bekerja. Screenshot desktop dan HP beranda/detail,
konfirmasi dan tiket diperiksa. Live OSM terakhir 12/12 ubin; seed tetap nol marker.

Run awal terkendala salah kutip ekspresi uji JS, kemudian diperbaiki. Satu run
terputus timeout menyisakan lima akun fixture milik run tersebut; hanya row dengan
identitas fixture tepat itu yang dipulihkan, bukan reset database. Run lain sempat
menyelesaikan 168 assertion namun timeout saat shutdown browser; shutdown CDP kini
tidak menunggu acknowledgement Browser.close yang bisa hilang saat socket ditutup.
**Rerun akhir lengkap selesai normal dan lulus**, termasuk cleanup.

Seluruh fixture serial di `sehat_akses_smartbin_batch1_auth_test`, bukan preview
pengguna `sehat_akses_auth_test`. Setelah pengujian DB disposable kembali tiga
fasilitas, nol users/logs/queues/counters/assignments dan nol koordinat. Preview
tetap tiga akun dan satu penugasan, tanpa antrean/koordinat. Schema tetap
**10 tabel/93 kolom**. Akun pasien preview tidak dibuat ulang atau diganti password.

Screenshot privat `storage/test-results/dashboard-patient-{375,1440}.png`,
`patient-facility-{375,1440}.png`, `queue-booking-{375,1440}.png`, dan
`queue-receipt-{375,1440}.png` memakai akun/antrean fixture, bukan data pengguna.
Hasil server development serial bukan bukti concurrency server paralel baru.
Tidak ada penyalinan ke XAMPP terpisah atau deployment publik.
