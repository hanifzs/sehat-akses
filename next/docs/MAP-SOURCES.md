# Sumber lokasi fasilitas

Pemeriksaan daring untuk pin direktori pada 4 Desember 2026. Bukan survei lapangan,
petunjuk pintu masuk/IGD, navigasi jalan, atau bukti integrasi fasilitas. Tidak ada
geocoding otomatis saat build atau permintaan pengguna. Pin disimpan di PostgreSQL
dengan URL sumber dan tanggal pemeriksaan, melalui transaksi berversi dan audit.

| ID | Fasilitas | Latitude | Longitude | Bukti lokasi |
|---|---|---|---|---|
| 423 | RSUD R.T. Notopuro Sidoarjo | -7.4654187 | 112.7162526 | [Kontak resmi RSUD](https://rsudrtnotopuro.sidoarjokab.go.id/pages/hubungi-kami) menyematkan Google Maps dengan place ID `ChIJE0ia3dTm1y0RP8WTr-2ukYA`; [listing lokasi yang sama](https://www.google.com/maps/place?q=place_id:ChIJE0ia3dTm1y0RP8WTr-2ukYA) memuat koordinat ini dan alamat Mojopahit 667. |
| 424 | Puskesmas Taman Sidoarjo | -7.347416 | 112.69084 | [Direktori lokasi LewatMana](https://lewatmana.com/lokasi/45621/puskesmas-taman/) memuat titik eksplisit `q=-7.347416,112.69084`; nama, Ngelom 50, telepon dan identitas pin cocok dengan [kontak resmi](https://puskesmastaman.sidoarjokab.go.id/?page=kontak). Koordinat pusat kamera pada iframe situs resmi **tidak** dipakai sebagai titik fasilitas. |
| 426 | Klinik Medis Gelora Sidoarjo | -7.4496342 | 112.7036789 | [Profil resmi klinik](https://linktr.ee/klinikmedisgelora) menautkan [lokasi klinik](https://maps.app.goo.gl/VBu5dv8NSbSB7Qr27). Redirect Google Maps memuat titik `!3d-7.4496342!4d112.7036789`, bukan koordinat kamera pada bagian `@`. |

Koordinat lain pada direktori pelatihan Kemenkes untuk RSUD berbeda dari pin
yang disematkan situs rumah sakit sendiri; tidak dipakai untuk menentukan pin.
Tidak menyalin API key embed milik situs sumber, ulasan, jam, kuota, atau layanan.
Alamat/telepon/jam/layanan yang tersimpan tidak diubah oleh penambahan koordinat.
Data fasilitas DEMO nonaktif tetap diarsipkan dan tidak diberi pin geografis.
