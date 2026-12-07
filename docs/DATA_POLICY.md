# Kebijakan sumber dan DEMO

Sampai tahap 6 **belum mengimpor data fasilitas nyata**. Keputusan aman: tiga fasilitas
fiktif dengan prefiks DEMO, flag database is_demo=1, dan badge pada direktori.
Nama kecamatan Tarik, Krian, Sidoarjo menyatakan contoh cakupan kabupaten, bukan
bukti suatu fasilitas berada pada alamat tersebut.

- Alamat: teks eksplisit tidak disediakan, bukan alamat palsu.
- Telepon, jam operasional, latitude, longitude: NULL.
- Peta Leaflet sudah tersedia, tetapi seed tidak menghasilkan marker fasilitas.
  Titik tengah wilayah hanya konteks peta, bukan lokasi fasilitas atau jarak.
- Kategori/layanan adalah contoh akademik DEMO, tidak menyatakan semua fasilitas
  mempunyai seluruh jenis layanan.
- Edge graph adalah hubungan DEMO berarah, tanpa jarak buatan. Bukan rute jalan,
  rekomendasi medis, rujukan resmi, atau rute tercepat.
- Tidak menyimpan NIK, diagnosis, keluhan, riwayat medis, atau data sensitif lain.

Sebelum menambahkan fasilitas nyata, pengelola wajib memverifikasi nama, jenis,
alamat/kecamatan melalui sumber resmi yang dapat ditautkan, menyimpan source_url
dan verified_at. Koordinat, telepon, jam buka diperiksa secara terpisah; field yang
belum terverifikasi tetap NULL, jangan mengisi perkiraan sebagai fakta. Tampilkan
sumber dan tanggal pemeriksaan pada halaman detail. Keberadaan fasilitas nyata
tidak mengubah sifat akademik simulasi antrean dan layanan aplikasi ini.

Jarak graph hanya boleh diisi jika ada sumber yang sesuai beserta keterangannya.
Jarak garis lurus, jarak jalan, dan durasi perjalanan tidak boleh saling dipertukarkan.
Halaman khusus admin `/hubungan` menampilkan adjacency list serta kunjungan BFS/DFS, bukan
jalur jalan atau rekomendasi rujukan. Bobot tanpa URL HTTPS aman ditampilkan NULL
(tidak diketahui), tidak dianggap nol. Validasi URL bukan verifikasi isi sumber.
Belum ada CRUD edge; seed tiga edge tetap DEMO tanpa bobot.

## Validasi dan batas pemeriksaan tahap 3

Admin dapat mencatat informasi melalui form. Data non-DEMO memerlukan URL HTTPS
dan tanggal pemeriksaan valid (bukan masa depan). URL tanpa username/password,
kontrol karakter, atau skema aktif seperti `javascript:`. Server **tidak mengambil
URL otomatis**, tidak mengukur keaslian situs, dan tidak menyimpulkan bahwa URL
valid membuktikan isi benar. Pengelola tetap wajib memeriksa sumber resmi tersebut.
Jangan mengubah flag DEMO menjadi non-DEMO hanya untuk menghilangkan badge.

Untuk koordinat, wajib diisi pasangan latitude/longitude desimal dalam rentang,
`coordinate_source_url`, `coordinates_verified_at`, dan konfirmasi pemeriksaan.
Peta menolak row nonaktif, koordinat parsial/invalid, sumber lokasi tidak aman,
serta tanggal bukti invalid/masa depan. DEMO yang kelak diberi koordinat tetap
berlabel DEMO; jangan membuat marker agar seed tampak berlokasi nyata.
Telepon/jam operasional tetap opsional dan tidak dibuat otomatis.

Marker dibedakan menurut jenis fasilitas dan mempunyai daftar teks alternatif.
Tidak ada geolocation, geocoding alamat otomatis, routing, perhitungan jarak,
tracking, atau integrasi antrean resmi. Ubin OSM baru diminta setelah persetujuan
tombol muat; permintaan gambar tersebut mengungkap IP browser kepada penyedia ubin.
Lihat kebijakan layanan OSM sebelum penggunaan publik/berskala besar.

Pengujian marker positif memakai **JSON sintetis di browser uji terisolasi**,
bukan row database atau informasi fasilitas nyata. Tidak ada koordinat fixture
yang ditambahkan ke seed atau database preview.

## Antrean simulasi tahap 5

Nomor, tanggal, kapasitas dan status adalah data operasional **simulasi aplikasi**,
bukan bukti booking/rujukan nyata atau jadwal buka fasilitas. Hari ini..+7 termasuk
akhir pekan hanya rentang akademik. Tidak menghitung durasi/jarak/waktu tunggu,
tidak mencatat keluhan/diagnosis/NIK, tidak menghubungi fasilitas dan tidak mengirim
notifikasi. Nama pasien hanya ditampilkan kepada petugas fasilitas penugasan;
riwayat pasien hanya miliknya. Audit queue.* memuat ID/scope/nomor/status, bukan
nama/email atau informasi medis. Fixture concurrency memakai fasilitas/akun DEMO
terpisah yang dibersihkan, bukan akun/pemesanan tetap milik pengguna.

Tahap 6 menyediakan pengelolaan identitas akun oleh admin dan profil sendiri.
Email belum diverifikasi; tidak boleh dianggap alamat kontak fasilitas resmi.
Audit akun/profil/penugasan hanya metadata ID/peran/status/penugasan, tanpa nama,
email atau hash/password. Akun bersejarah nonaktif, bukan dihapus paksa. Tidak
menambah kolom NIK, keluhan, diagnosis, data medis atau sumber fasilitas baru.
