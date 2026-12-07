# Penyelarasan UI dengan gambar referensi — 5 Desember 2026

## Ruang lingkup

- Beranda: hero dua kolom, ilustrasi tas medis, tiga kartu fasilitas, bagian
  pengantar peta, tiga langkah, dan ajakan masuk di panel gelap.
- Halaman masuk: panel teal dengan ilustrasi, panel formulir putih, kartu role
  ringkas Admin/Petugas/Pasien, input berlabel dan tombol masuk penuh.
- Header/footer: garis pemisah ringan, navigasi lama tetap tersedia, footer satu
  baris yang membungkus secara responsif di layar sempit.
- Lapisan CSS baru: `public/assets/css/reference-refresh.css`. CSS, logo dan
  aset lama tetap disimpan tanpa ditimpa. Tidak menambah font remote/package.
- Gambar ruang petugas berikutnya diadaptasi melalui `staff-desk.css` dan komponen
  meja kendali: ringkasan nyata, urutan berikutnya, filter serta tabel/tindakan.
  Tetap gaya website; tidak menyalin nama/jam/ruang/contoh dari gambar. Scope ini
  memiliki read projection baru dan assignment RSUD yang disetujui, berbeda dari
  batch beranda/login yang presentation-only. [STAFF-DESK.md](STAFF-DESK.md).
- Penanda posisi menu berikutnya berlaku pada sidebar Admin/Petugas dan menu
  mendatar Pasien (tetap tanpa sidebar), plus header/footer. Mint/teal mengikuti
  route dengan `aria-current`, bukan highlight permanen. Permintaan lanjutan:
  tautan peta dihilangkan dari nav/footer Pasien tetapi tetap di beranda publik.
  [NAVIGATION.md](NAVIGATION.md).
- Lapisan motion terakhir menambah gerak pada elemen yang sudah ada tanpa
  mengubah komposisi warna/tipografi/layout: fade-up, float, underline, lift kartu,
  reveal saat scroll, pulse peta, spinner/toast dan fade route. Satu library
  Motion for React untuk interaksi yang perlu orkestrasi; CSS untuk transisi
  sederhana. Reduced motion langsung menampilkan keadaan akhir. [MOTION.md](MOTION.md).
- Filter kecamatan publik/beranda/Pasien disederhanakan menjadi Sidoarjo dan Taman
  sesuai direktori bersumber; validasi dan editor admin tetap lengkap untuk data
  retained. [CATALOG-FILTERS.md](CATALOG-FILTERS.md).
- SVG dekoratif: `src/components/medical-illustration.tsx`, dipakai ulang pada
  beranda/login. Ilustrasi peta tidak merepresentasikan titik lokasi fasilitas.

## Penyesuaian isi terhadap referensi

- Judul **Fasilitas pilihan**, bukan **populer**: tidak ada data statistik untuk
  mengklaim fasilitas paling sering dicari. Prioritas editorial ID 423 tetap.
- Kartu hanya memakai fasilitas/jenis/kecamatan/layanan dari `readDirectory`.
  Nama fasilitas, layanan, atau badge Rawat Jalan/IGD/KIA dari gambar tidak
  disalin jika tidak tersedia dalam katalog. Data kosong tetap diberi pesan.
- Ilustrasi tidak mengklaim "terdekat". Peta nyata tetap di `/peta`, dengan
  sumber koordinat dan atribusi OpenStreetMap. Mulai 6 Desember, atas permintaan
  pemilik, peta dimuat otomatis tanpa tombol consent; pemberitahuan koneksi
  pihak ketiga tetap ditampilkan. Header tanpa Cara kerja, panduan via Bantuan.
- Form pencarian dipertahankan dalam disclosure **Cari fasilitas** yang dapat
  dioperasikan secara native tanpa JavaScript. GET tetap menuju `/masuk` dan
  intent pencarian tervalidasi tetap dilanjutkan setelah login Pasien.
- Direktori tanpa login tetap dapat dibuka melalui navigasi, kartu, tautan
  pencarian, dan tautan pada halaman masuk. Role radio tidak mengisi password
  atau memberikan hak akses; otorisasi tetap berasal dari database.

## Batas perubahan

Tidak ada perubahan algoritma keenam Struktur Data, skema database, layanan
backend, guard role, CSRF, sesi atau data katalog. `Field` hanya menerima prop
placeholder opsional; label, tipe, batas panjang dan autocomplete tetap ada.
Pilihan role tetap radio native (keyboard), indikator centang dan fokus terlihat.
Breakpoint responsif mempertahankan akses semua halaman pada HP/landscape.

Bukti teknis keenam materi tetap terpisah di [ASSESSMENT.md](ASSESSMENT.md).
Hasil pengujian dan deployment terakhir dicatat pada [STATUS.md](STATUS.md)
dan [TESTING.md](TESTING.md), bukan disimpulkan hanya dari build.
