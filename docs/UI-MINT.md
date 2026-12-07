# Penyegaran UI — mint/lime

> Catatan historis. Referensi visual terbaru dan cakupan peta/laporan sekarang
> dijelaskan dalam [UI-REFERENCE.md](UI-REFERENCE.md). Hasil uji di bawah merupakan
> hasil batch mint, bukan pernyataan warna/status fitur saat ini.

3 Desember 2026. Adaptasi gaya gambar referensi pengguna, bukan penyalinan
fitur medis dari referensi atau penyelesaian batch peta/laboratorium SmartBin.

## Cakupan

- Tema `public/assets/css/mint-theme.css` dimuat setelah CSS lama pada layout
  publik/dashboard. Palet mint lembut, aksen lime, tombol teal, kartu putih
  membulat, font sistem; tetap Bootstrap 5 lokal dan PHP Native.
- Beranda: ilustrasi tas kesehatan SVG lokal dan empat tautan akses cepat ke
  direktori, layanan, peta, panduan. CTA layanan/peta/panduan tetap berfungsi.
  Dua section yang dihapus dan menu atas Tentang proyek tidak dikembalikan.
- Login/daftar: panel ilustrasi, kartu form, input/tombol lebih jelas. Field,
  autocomplete, validasi, error summary, CSRF, dan aturan registrasi pasien tetap.
- Dashboard: sapaan, kartu akses cepat **sesuai peran**, kartu statistik dan
  panel riwayat/profil. Nilai tetap dari database, tidak mengisi angka palsu.
- Menu akun dilipat pada lebar <=800px setelah JavaScript siap. Bisa dibuka,
  ditutup, dan ditutup dengan Escape sambil mengembalikan fokus ke tombol.
  Tanpa JavaScript, navigasi publik maupun dashboard tetap terlihat.
- Direktori, detail, filter, peta dan panduan mendapat warna/radius yang konsisten;
  tidak mengubah kebijakan koordinat terverifikasi atau persetujuan ubin OSM.
- Satu partial `app/Views/partials/quick-links.php` dipakai beranda/dashboard.
  Ikon `ui-icons.svg` dan ilustrasi `health-kit.svg` dibuat lokal untuk proyek,
  tanpa foto dokter, identitas fasilitas, font eksternal atau dependensi baru.

Token utama: background `#f4f8f2`, teks `#173e39`, muted `#526c63`, teal
`#08756d`, lime `#d9f29d`. Rasio pasangan yang dihitung: muted/background
**5,31:1**, teks tombol putih/teal **5,56:1**, deskripsi kartu/lime **5,30:1**.
Batas kontrol `#728e78`/putih **3,59:1**. Ini pemeriksaan pasangan warna,
bukan klaim sertifikasi audit aksesibilitas keseluruhan aplikasi.

## Pengujian aktual

- PHP lint **111 file**, tanpa error.
- Unit fondasi `tests/run.php`: **23/23** lulus.
- Smoke HTTP publik preview: **15/15** pada `8086/sehat-akses` dan **15/15**
  pada root `8087`; tidak menjalankan fixture di database preview pengguna.
- Browser publik awal: **44** pemeriksaan pada preview subfolder.
- Browser lengkap terakhir: **120** pemeriksaan pada server uji terpisah
  `8097/sehat-akses`, menggunakan database khusus
  `sehat_akses_smartbin_batch1_auth_test`; ukuran **375×812**, **768×1024**,
  **1440×900**, **812×375**. Login nyata untuk pasien, petugas, admin.
- Pemeriksaan tambahan dalam suite: shortcut sesuai role/fragment, tepat satu
  menu aktif, bukti hanya tampil untuk admin, menu HP buka/Escape/fokus/44px,
  navigasi tanpa JavaScript, toggle password mempertahankan nilai/state,
  aset lokal termuat, reduced motion, tidak ada overflow halaman,
  serta pemeriksaan JS/CSP pada halaman publik/dashboard/bukti.
- Peta: persetujuan sebelum permintaan ubin, tidak ada marker seed buatan,
  Leaflet/atribusi/zoom bekerja, **18/18 ubin OSM** termuat pada run terakhir.
- Screenshot diperiksa untuk desktop beranda/login/dashboard serta dashboard
  pasien HP; disimpan privat di `storage/test-results/` (`mint-*.png`,
  `dashboard-*.png`). Screenshot dashboard memuat fixture uji, bukan akun default.

Fixture dibuat/dibersihkan hanya di database uji yang diverifikasi kosong sebelum
run. Setelah cleanup: 3 fasilitas; 0 akun, log aktivitas, antrean, counter,
penugasan dan limiter. Server uji sementara dihentikan setelah selesai.

## Batas perubahan

Tidak ada migrasi, reimport SQL, edit kredensial, penggantian password pengguna,
perubahan controller/service/otorisasi backend, atau penyalinan otomatis ke htdocs.
Tidak ada deployment publik. Tidak menambah obat, dokter/jadwal, rekam medis,
notifikasi, estimasi tunggu, panel detail peta, atau laboratorium enam tab.
Tabel panjang tetap dapat digeser horizontal dalam kontainer berlabel/focusable;
bukan memaksakan seluruh kolom muat pada layar HP.

Untuk penyesuaian warna berikutnya, edit token pada `mint-theme.css`; jangan
menghapus CSS modul, struktur field, atau guard akses sebagai bagian dari desain.
Screenshot/kredensial/sesi tetap berada di storage privat dan tidak dijadikan aset.
