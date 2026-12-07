# Adaptasi referensi PDF SehatAkses

> Pembaruan setelah batch ini: [UI-PATIENT.md](UI-PATIENT.md). Sidebar **pasien**
> kini dihilangkan sesuai gambar pengguna; sidebar admin/petugas dipertahankan.
> Angka pengujian di bawah adalah hasil batch referensi awal.

3 Desember 2026. Acuan: teks 18 halaman dan gambar halaman 11/14 yang diberikan
pengguna dalam percakapan. Kedua gambar dibaca secara visual; tidak mengklaim
telah memeriksa visual halaman PDF lain yang tidak tersedia sebagai gambar.
Ini implementasi inkremental pada aplikasi yang ada, bukan penggantian proyek.

## Yang diterapkan

| Acuan | Adaptasi yang tersedia |
| --- | --- |
| Halaman 1 | Hero akses kesehatan, panel pencarian nama fasilitas/kecamatan yang benar-benar menuju direktori, CTA layanan/peta/panduan |
| Halaman 2 | Form login yang sama untuk tiga peran, kartu penjelasan peran; role tetap dibaca dari akun, bukan dari input pilihan klien |
| Halaman 3–4 | Dashboard pasien dengan pencarian layanan/wilayah, tiket aktif terdekat miliknya, tautan fasilitas/riwayat; detail dan booking yang sudah ada tetap digunakan |
| Halaman 5, 7, 10, 15 | Kerangka dashboard putih/abu muda, sidebar, avatar, tombol logout POST di topbar, aksen ungu admin/teal layanan, statistik dan panel kapasitas aktual |
| Halaman 8, 12–13 | Modul akun/penugasan dan katalog yang ada diberi gaya konsisten, tanpa mengubah kewenangan backend atau menciptakan proses pengajuan/verifikasi |
| Halaman 11 | Skema DEMO langsung tampil tanpa internet, ringkasan direktori, pilihan fasilitas dan panel detail; peta OSM geografis tetap pilihan tambahan |
| Halaman 14 | Laporan admin-only `/kelola/laporan`: tujuh tanggal kunjungan, grafik batang SVG dengan tabel alternatif, empat status aktual, audit admin terbaru |
| Halaman 16, 18 | Tampilan operasional/riwayat memakai CSS konsisten; mesin status/FIFO yang ada tidak diubah |

Tema baru `public/assets/css/reference-theme.css` dimuat sesudah lapisan CSS
yang ada. CSS mint dipertahankan sebagai fondasi/histori, bukan menghapus komponen
atau pekerjaan sebelumnya. Sistem memakai font lokal, Bootstrap 5 lokal, dan SVG;
tidak menambah Node, framework frontend/backend, font/CDN runtime atau library grafik.
Menu HP bisa dilipat; menu tetap terlihat jika JavaScript tidak tersedia.

## Peta dan kejelasan data

- `/peta` tetap publik. Setelah login, URL yang sama memakai layout dashboard dan
  tepat satu menu Peta fasilitas aktif. Ini tetap direktori publik, bukan endpoint
  operasi akun/antrean. CSP peta mengizinkan gambar ubin OSM saja; script/CSS lokal.
- Skema hanya memplot kartu **fasilitas DEMO aktif yang benar-benar ada dalam hasil
  filter/halaman**. Label eksplisit: bukan lokasi geografis, koordinat, jarak,
  batas kecamatan, rujukan, atau navigasi. Letak skema tidak disimpan ke database.
  Fasilitas non-DEMO tidak diberi titik ilustrasi yang seolah-olah koordinatnya nyata.
- Daftar memakai DirectoryService/LinkedList yang ada, maksimal 12 fasilitas per
  halaman dan pagination. Ringkasan total mengikuti filter; hitungan koordinat
  secara eksplisit hanya dari halaman yang sedang terlihat.
- Klik skema/daftar mengubah panel detail dan status pilihan; marker OSM, popup,
  tombol daftar marker dan keyboard juga memperbarui panel. Marker di luar halaman
  daftar memakai ringkasan aman dari payload marker dan tautan detail same-origin.
  Nama/deskripsi dimasukkan sebagai teks, bukan HTML dari API.
- OSM baru diinisialisasi setelah tombol muat ditekan, masih menggunakan aturan
  MapService: koordinat lengkap, sumber HTTPS valid, dan tanggal pemeriksaan.
  Marker dibatasi 200. Tidak menambahkan koordinat seed.
- Tersedia kembali ke skema, loading, retry data/ubin, pesan kegagalan, hasil kosong,
  serta tautan detail yang bekerja tanpa JavaScript. Gangguan DB pada daftar
  menghasilkan 503 dan penjelasan, bukan data contoh pengganti.
- Aktif di direktori **bukan** klaim sedang buka. Alamat/kontak/jam yang tidak
  tersedia tidak dikarang; label DEMO dan batas simulasi tetap ditampilkan.

## Dashboard dan laporan

- Dashboard pasien mencari layanan melalui endpoint yang ada dan memilih satu
  tiket menunggu/dipanggil miliknya dengan tanggal hari ini/masa depan paling awal.
  Antrean lampau tetap pada riwayat; tidak otomatis dihapus/diubah status.
- Kapasitas maksimal enam layanan aktif, fasilitas aktif. Petugas hanya mendapatkan
  fasilitas penugasan melalui join server-side, bukan parameter klien. Terpakai
  menghitung menunggu/dipanggil/selesai hari ini, tidak menghitung pembatalan.
  Angka aktual tetap ditampilkan walau kuota pernah diturunkan; meter dibatasi max.
- Admin mendapat tabel enam fasilitas dan kapasitas aplikasi. Ini bukan fitur
  verifikasi fasilitas, pemanggilan antrean oleh admin, atau data pasien tambahan.
- Laporan menjalankan guard admin **sebelum query**: guest GET/HEAD 302 login,
  pasien/petugas 403, admin 200; POST tidak didaftarkan dan mendapat 405.
- Periode tetap tujuh hari termasuk hari ini, **berdasarkan queue_date**, bukan
  created_at. Grafik dan distribusi status berasal dari satu agregasi query agar
  totalnya konsisten dalam snapshot yang sama. Hari tanpa baris benar-benar nol.
- Audit menampilkan sepuluh aktivitas terbaru pengguna yang saat ini berperan
  admin, di luar batas periode grafik; hanya nama admin, waktu, kode aktivitas.
  Tidak menampilkan snapshot, password/hash, deskripsi bebas, atau identitas pasien.
- Tidak ada tombol unduh palsu, klaim realtime, estimasi waktu tunggu, status
  tidak hadir/dilayani, atau statistik durasi yang belum dicatat aplikasi.

## Pengujian aktual

| Pemeriksaan | Hasil |
| --- | --- |
| PHP lint, termasuk file uji baru | **114 file**, lulus; satu run paralel timeout, rerun tersendiri selesai |
| Parse Python | **11 suite**, lulus |
| Unit fondasi/katalog/struktur/antrean | **23/20/36/23**, total **102**, lulus |
| `dashboard_reference.php` | **14**, periode/rekonsiliasi/status/kuota/otorisasi data/tiket/inaktif, lulus |
| `smartbin_http.py` diperluas | **68**, guest dan tiga role, laporan GET/HEAD/POST/spoofing, filter dan peta dashboard, lulus |
| `browser_smoke.py --auth` pada disposable 8097/subfolder | **144**, viewport 375×812, 768×1024, 1440×900, 812×375, lulus |
| `browser_smoke.py` publik pada preview root 8087 | **44**, tanpa fixture preview, lulus |
| `catalog_browser.py` | **27**, marker sintetis hanya dalam browser, panel teks aman, error/retry, form/undo native, lulus |
| `catalog_unavailable.php` | **36**, kegagalan DB terisolasi tanpa mematikan DB sebenarnya, lulus |
| `smoke_http.py` preview subfolder 8086 | **15**, lulus |

Browser memeriksa overflow, reduced motion, menu/keyboard, navigasi tanpa JS,
toggle password, shortcut peran, satu menu aktif, skema/daftar/panel tersinkron,
laporan tiga antrean fixture, serta JS/CSP pada jalur yang diuji. Foto desktop
beranda/login/dashboard/peta/laporan dan foto HP disimpan privat di
`storage/test-results/`; nama fixture pada foto bukan akun default.

Live OSM pada subfolder: run pertama **12/12** ubin termuat, rerun terakhir
**7/12**. Uji publik root berikutnya **12/12**. Tidak mengklaim koneksi penyedia
ubin selalu berhasil. Jalur pesan error dan daftar yang tetap tersedia juga diuji
dengan gangguan jaringan sintetis. Tabel lebar tetap digeser di region berlabel,
bukan menyembunyikan kolom agar semua muat di HP. Tidak ada uji deployment hosting
atau bukti interleaving transaksi baru dari server built-in serial ini.

Fixture hanya dijalankan berurutan di `sehat_akses_smartbin_batch1_auth_test` yang
diverifikasi seed-clean sebelum mulai. Preview **sehat_akses_auth_test** berisi
akun pengguna serta admin/petugas yang sebelumnya dibuat atas permintaan pengguna;
tidak pernah menjadi target fixture/reset limiter. Seeder akun tidak dijalankan
ulang dan password akun yang ada tidak disentuh.

## Belum diimplementasikan dari rancangan

- Workflow pengajuan/verifikasi fasilitas, slot jam/jadwal/shift, dan wewenang
  petugas untuk CRUD layanan/kuota. Pengelolaan katalog tetap admin.
- Status dilayani/tidak hadir, panggil ulang, notifikasi, waktu tunggu/durasi,
  ekspor laporan serta filter periode kustom.
- Undo status antrean: undo tetap terbatas update fasilitas/layanan milik admin
  sendiri. Tidak mengubah aturan transaksi antrean menjadi undo bebas.
- Shortest path/Graph geografis: Graph tetap BFS/DFS demonstrasi, bukan rute
  tercepat atau jalur rujukan nyata; LinkedList tetap direktori, bukan slot jadwal.
- Laboratorium enam tab operasi backend. Halaman bukti enam struktur tetap admin.

Tidak ada migrasi/schema baru, reimport SQL, perubahan .env/kredensial permanen,
penghapusan data pengguna, penyalinan ke htdocs terpisah, atau deployment publik.
Ini bukan klaim seluruh 18 halaman beserta fitur bisnis tambahannya sudah selesai.
