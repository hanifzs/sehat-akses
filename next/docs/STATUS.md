# Status migrasi — 6 Desember 2026

## Implementasi lokal

- Direktori/detail/pencarian fasilitas dan layanan, sumber/DEMO, peta Leaflet otomatis pada `/peta`.
- Registrasi pasien saja, login/logout, sesi PostgreSQL opaque/hash, expiry/idle,
  version revocation, cookie HttpOnly, CSRF/Origin dan limiter PostgreSQL.
- Dashboard tiga role; Pasien tanpa sidebar, Admin/Petugas memakai sidebar.
- Profil/password/reautentikasi, admin akun/penugasan, proteksi admin terakhir.
- CRUD katalog/versi, parent kategori anti-siklus, update undo sendiri LIFO dan
  snapshot/predecessor chain; tidak ada generic undo bagi create/delete/akun/queue.
- Antrean simulasi: tanggal Jakarta hari ini s.d. +7, kapasitas transaksional,
  nomor tidak digunakan ulang, ownership, assignment, FIFO, satu dipanggil, audit
  atomik. Advisory transaction lock lintas domain sengaja menserialisasi write
  aplikasi akademik ini; bukan desain throughput tinggi.
- Laporan tujuh tanggal kunjungan, riwayat, admin-only Graph dan bukti struktur.
- Stack, Queue, LinkedList, Tree, Recursion dan Graph dipakai oleh fitur, bukan
  hanya tampilan bukti. Detail pada [STRUCTURES.md](STRUCTURES.md) dan panduan
  penilaian dosen [ASSESSMENT.md](ASSESSMENT.md).
- Export katalog read-only, validator/dry-run/import atomik ke tujuan kosong,
  konversi DATETIME Jakarta dan sinkronisasi sequence. Akun/riwayat lokal tetap
  utuh di MySQL, tidak diekspor otomatis untuk hosting publik.
- Atas pilihan pemilik, fasilitas staging DEMO 1/2/3 dinonaktifkan secara atomik
  dengan versi/audit dan snapshot privat; tidak ada tiket aktif saat operasi.
  Fasilitas aktif publik kini **423, 424, 426**. ID 423 diutamakan pada beranda
  sebagai pilihan editorial, bukan klaim jarak atau kualitas layanan.
- Admin fasilitas default menampilkan **Aktif**, dengan filter **Nonaktif/Semua**
  untuk mengakses arsip. Flag data fiktif tetap dipertahankan di database/logika;
  nama/label tampilan sudah dibersihkan pada iterasi berikutnya.
  Seluruh riwayat, layanan, penugasan dan Graph retained; fakta fasilitas nyata
  tidak berubah. Tidak memindahkan layanan contoh ke fasilitas nyata. Karena
   katalog nyata saat itu belum memiliki layanan bersumber, booking belum tersedia.
   Mulai 6 Desember, 53 layanan ditambahkan sebagai informasi tanpa kuota (lihat
    batch di bawah). Sesudahnya pemilik menyetujui 15 pendaftaran internal per
    layanan/hari; kini aktif sebagai Antrean Sehat Akses, bukan antrean resmi.
    Mutasi antrean untuk verifikasi tetap hanya pada fixture lokal.
- Koordinat tiga fasilitas aktif diperbarui dari sumber tertaut yang didokumentasikan
  pada [MAP-SOURCES.md](MAP-SOURCES.md): 423 = -7.4654187/112.7162526 (embed resmi
  RSUD, place ID `ChIJE0ia3dTm1y0RP8WTr-2ukYA`), 424 = -7.347416/112.69084 (LewatMana
  cocok kontak resmi), 426 = -7.4496342/112.7036789 (Linktree klinik → redirect
  Google). Ditulis atomik dengan versi/audit/snapshot; koordinat map-center/Kemenkes
  asing ditolak. Tidak ada layanan/jam/kapasitas yang ditambahkan.
- Pembersihan teks UI atas permintaan pemilik: bar paling atas hanya
  **Kabupaten Sidoarjo**; footer hanya identitas + lingkup ringkas; seluruh kata
  DEMO/simulasi/akademik dan disclaimer sejenis dihapus dari tampilan.
  Badge/label/kolom admin dihapus, editor memakai label netral "Kategori data",
  dan validator tidak lagi menambahkan prefix DEMO pada nama. Flag `isDemo`
  di database/logika tetap ada agar data arsip tidak menjadi terverifikasi.
- Label pada 18 baris arsip (3 fasilitas, 10 kategori, 5 layanan) dibersihkan
  lewat script privat atomik dengan pemeriksaan versi, audit, dan snapshot;
  fasilitas nyata 423/424/426, status aktif, 8 tiket, kapasitas, dan sumber
  tidak diubah. Kalimat disclaimer pada deskripsi fasilitas nyata disaring saat
  render (`displayDescription`), bukan mengubah fakta/sumber tersimpan.
  Fungsi antrean tidak berubah.
- Penyempurnaan bahasa produk (5 Desember): sidebar/halaman memakai **Aktivitas &
  Undo**, **Antrean Pasien**, **Kategori Layanan**, **Hubungan Fasilitas**, dan
  **Ringkasan pengelolaan**. Penjelasan struktur/algoritma dihapus dari UI, termasuk
  panduan, Tentang, pemanggilan, dan label aktivitas/laporan. Kode audit tersimpan
  dipetakan ke label natural hanya saat render; data audit asli tidak diubah.
  URL lama `/struktur-data` tetap berjalan dan admin-only. BFS/DFS tetap dua
  pilihan penelusuran dengan nilai form yang sama; preorder/postorder tetap
  dihitung oleh read service, tidak dicetak sebagai materi kuliah di UI.
- Pemeriksaan SHA-256 sebelum/sesudah: **33 file** pada `src/domain`,
  `src/services`, `src/server`, dan `prisma` identik byte-for-byte. Tidak ada
  perubahan algoritma, migrasi skema, atau penulisan katalog/antrean staging
  pada batch bahasa produk. CSS/aset juga tidak diedit. Bukti implementasi,
  contoh dan pemetaan test dipisahkan ke `docs/ASSESSMENT.md` (tidak dipublikasikan).
- Penyelarasan gambar referensi: beranda memakai hero/ilustrasi medis, kartu
  fasilitas ringkas, pengantar peta dan tiga langkah; login memakai panel teal
  dan kartu role ringkas. Header/footer disederhanakan lewat lapisan CSS baru,
  tanpa menimpa aset lama. Form pencarian tetap tersedia dalam **Cari fasilitas**.
  Data dan keenam struktur tidak diubah. Rincian: [REFERENCE-UI.md](REFERENCE-UI.md).
- Perbaikan kelola akun: bagian **Ganti password akun** terpisah dari edit
  nama/email/peran/status. Admin wajib memasukkan password admin yang sedang
  masuk dan konfirmasi; password pasien sebelumnya tidak dibutuhkan/tidak dapat
  ditampilkan. Validasi kekuatan/konfirmasi, bcrypt, versi optimistik dan audit
  transaksional diterapkan; semua sesi target dicabut tanpa mengubah riwayat,
  identitas, peran atau status. Akun sendiri tetap melalui Profil. Pesan gagal
  konfirmasi admin diperjelas. Sidebar hanya menampilkan badge role, bukan nama
  akun penguji; data nama pada database/profil tidak diubah.
- 6 Desember: tautan **Cara kerja** di header dihapus; panduan tetap tersedia
  lewat Bantuan di footer/tautan Panduan pasien dan URL lama. Peta langsung
  dimuat ketika `/peta` dibuka, tanpa tombol muat/tutup. Atribusi OpenStreetMap,
  sumber koordinat, pin, keyboard, tombol lihat-semua dan kartu tetap tersedia.
  Pemberitahuan koneksi pihak ketiga tetap ringkas; tidak memuat peta nyata di
  beranda/halaman lain. Tanpa JS, alamat/sumber masih terbaca. Tidak mengubah
  database, algoritma, layanan backend, password atau riwayat pengguna.
- Pengisian layanan (6 Desember): **53 informasi layanan** dari sumber pihak
  pertama, **24 RSUD / 23 Puskesmas Taman / 6 Klinik Medis Gelora**, serta 8
  kategori editorial baru. Tiap layanan memiliki sumber dan tanggal pemeriksaan
  pada daftar/detail. Tidak menambahkan jadwal, biaya, dokter atau kuota tebakan.
  Kapasitas NULL memisahkan informasi dari layanan berantrean; migrasi ketiga
  hanya membuat kolom kapasitas opsional/tanpa default, menjaga semua angka lama.
  Backend menolak booking NULL sebelum menulis tiket/counter; UI tidak menawarkan
  pengambilan antrean. Import admin-only atomik/idempotent, snapshot privat dan
  audit; seluruh katalog lama/fasilitas/tiket/counter/assignment/hubungan terbukti
  identik sebelum/sesudah. Tidak mengubah akun, password atau keenam algoritma.
  Sumber, daftar dan batas informasi: [SERVICE-SOURCES.md](SERVICE-SOURCES.md).
- Batch terbaru: atas persetujuan pemilik, seluruh 53 layanan sekarang memakai
  **15 pendaftaran internal per layanan/tanggal**. Bukan kuota resmi dari sumber
  fasilitas, bukan integrasi, bukan jaminan jadwal/penerimaan. Nama dari akun
  terlihat pada konfirmasi/tiket/riwayat sendiri; admin punya menu **Antrean
  Pasien** dengan filter/pagination. Petugas tetap dibatasi assignment; nama
  pasien tidak ke publik. Registrasi mandiri Pasien tetap memakai hash/CSRF/
  limiter, tanpa akun/password default. Kuota diaktifkan atomik/idempotent dengan
  audit/versi/snapshot privat; fakta/sumber layanan, kuota arsip, fasilitas,
  kategori, tiket, counter, assignment, hubungan dan akun tidak ditimpa. Tidak
  membuat tiket atau akun pasien baru sebagai pengujian staging. Guard kapasitas
  NULL tetap ada untuk layanan yang belum diaktifkan. Tidak ada perubahan skema
  atau enam algoritma pada batch ini. [INTERNAL-QUEUES.md](INTERNAL-QUEUES.md).
- Pengisian contoh atas persetujuan berikutnya (6 Desember): **tepat 3 akun
  pasien fiktif + 3 tiket menunggu** dibuat melalui HTTPS daftar/login/booking
  aplikasi, bukan nama hardcoded pada tabel. Raka Pratama (Fiktif) **001**, Nadia
  Putri (Fiktif) **002**, Dimas Saputra (Fiktif) **003**, pada RSUD R.T. Notopuro /
  Poliklinik Spesialis, tanggal **2026-12-06**. Password unik acak disimpan hanya
  di `private/fictional-patients.private.json` dan salinan akses lokal
  `private/fictional-patients-login.private.txt`, tidak dicetak/dipublikasikan.
  Snapshot privat sebelum operasi; semua user/password/tiket lama serta katalog,
  assignment dan hubungan dibandingkan dan tidak berubah. Audit registrasi dan
  booking tiap akun terverifikasi. **45 pemeriksaan HTTPS** memeriksa tiket/
  riwayat sendiri, admin melihat tiga nama, pasien lain 404, daftar admin 403
  untuk pasien, serta nama tidak masuk halaman publik. Verifier reguler setelah
  pengisian tetap lulus **99 HTTPS + 1453 browser** tanpa mutasi antrean tambahan.
  Screenshot admin berisi ketiga nama direview pada 375/1440px:
  `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-34xekhv7`.
  Tidak ada perubahan UI/backend/deployment pada batch data ini; tiket hanya
  muncul untuk tanggalnya dan tidak digandakan otomatis pada hari berikutnya.
- Permintaan berikutnya: suffix **(Fiktif)** pada tiga nama dihapus menggunakan
  service akun admin yang sama dengan UI (reauth/konfirmasi/versi/audit).
  Nama terkini Raka Pratama, Nadia Putri, Dimas Saputra; provenance akun uji tetap
  ada di snapshot/metadata privat (`originalName`, `isFictional`). Hash password,
  email, role/status akun, semua tiket/nomor/status/tanggal/counter dan akun lain
  terbukti tidak berubah. Sesi target dicabut sesuai edit akun biasa; login ulang
  dengan password sama berhasil. Daftar admin serta tiket masing-masing sudah
  diverifikasi HTTPS menampilkan nama baru tanpa suffix. Typecheck lulus, tidak
  ada perubahan kode aplikasi/deployment atau pemesanan tambahan.
- Meja kendali petugas (6 Desember, pemisahan Beranda pada 7 Desember):
  `/operasional` memakai ruang kerja teal/mint selaras website, mengambil pola ringkasan/tabel
  dari gambar tanpa menyalin persis. Ringkasan menunggu/dipanggil/selesai,
  urutan berikutnya, filter layanan/tanggal/status, jam daftar aktual, pagination
  dan tindakan sesuai status. Pembaruan manual + opt-in berkala 30 detik dengan
  guard fokus/form berubah/pending/error/tab tersembunyi. Read projection baru
  memeriksa role/session/assignment dan mengutamakan antrean aktif daripada arsip.
  Backend FIFO/CSRF/transaksi/algoritma/skema tidak diubah. Pemilik menyetujui
  assignment tambahan RSUD **423** untuk akun petugas staging; assignment lama
  **1** retained. Penambahan memakai admin reauth/versi/audit/snapshot privat.
  Nama/email/password/role/sesi petugas serta tiket/status/counter tidak berubah.
  Staging menunjukkan ketiga pasien menunggu dengan nama tanpa suffix; tidak
  membuat/memanggil/menyelesaikan/membatalkan tiket untuk pengujian desain.
  Detail dan batas: [STAFF-DESK.md](STAFF-DESK.md).
- Beranda Petugas kini ringkasan penugasan aktif sesuai akun, sapaan, dan tombol
  **Buka Antrean Pasien**. Tidak membaca/menampilkan daftar pasien, filter,
  refresh atau tombol tindakan antrean. Tanpa penugasan ada arahan ke admin.
  Menu publik Beranda/Fasilitas kesehatan/Layanan/Peta di header atas hanya
  tampil sebelum login; sesudah login Admin/Petugas mempertahankan Dashboard
  dan Keluar, sedangkan navigasi horizontal Pasien tetap. Footer tidak diubah.
- Penanda navigasi aktif Admin/Pasien/Petugas mengikuti route menggunakan
  `NavigationLink` + `aria-current="page"`, bukan warna permanen di satu menu.
  Sidebar Admin/Petugas diberi mint/garis teal pada item sesuai halaman. Pasien
  tetap tanpa sidebar, dengan menu mendatar Beranda/Fasilitas/Layanan/
  Antrean saya/Profil. Atas permintaan berikutnya, tautan Peta dihapus dari
  header/menu/footer Pasien; peta tetap tersedia dari beranda publik dan role
  Admin/Petugas. Header/footer juga menunjukkan posisi bila cocok;
  detail/konfirmasi mempertahankan bagian induk dan query filter tidak mengubah
  highlight. Lulus perpindahan client-side Dashboard→Profil→Dashboard serta
  review screenshot desktop/HP. Tidak ada perubahan data/kredensial/assignment
  pada batch ini. [NAVIGATION.md](NAVIGATION.md).
- Peningkatan motion/micro-interaction (6 Desember): audit dulu menunjukkan
  tanpa library animasi dan hanya dua transisi lama. Satu paket Motion for React
  dipakai selektif + CSS transition; desain/layout/warna/aset lama tidak diubah.
  Hero fade-up + float dekoratif, header saat scroll, underline nav, lift kartu,
  feedback tombol/input, scroll reveal, pulse popup peta, spinner, toast sukses/
  gagal yang tetap tampil setelah redirect, dan fade route tanpa RSC fetch tambahan.
  `prefers-reduced-motion` memakai media query hidup + guard CSS sebelum hidrasi;
  hover dibatasi perangkat hover-capable, tanpa layout shift. Backend, skema,
  kata sandi, CSRF/sesi dan halaman struktur data tidak disentuh.
  [MOTION.md](MOTION.md).
- Revisi teman kelompok: filter kecamatan pada pencarian publik (beranda,
  direktori, layanan) dan dashboard Pasien kini hanya menawarkan **Semua
  kecamatan, Sidoarjo, Taman**. Daftar validasi backend dan editor katalog admin
  tetap memuat seluruh kecamatan untuk menjaga data retained; tidak ada filter/
  fasilitas yang dihapus. [CATALOG-FILTERS.md](CATALOG-FILTERS.md).
- Perapian kartu lokasi peta: tombol **Lihat pin …** sejajar di bawah dan sama
  lebar pada ketiga kartu (isi kartu kolom fleksibel, tombol `margin-top:auto`).
  Hanya CSS adaptif di `migration.css`; peta, popup dan aksi tidak berubah.
- Rekonsiliasi hitungan layanan: admin `/kelola/services` kini menampilkan kolom
  **Fasilitas** dan **Tampil publik**, ringkasan `58 tersimpan · 53 tampil publik ·
  5 pada fasilitas arsip`, serta filter **Semua / Tampil publik / Fasilitas arsip**.
  Selisih 5 berasal dari layanan fasilitas demo yang sudah diarsipkan; tidak ada
  layanan arsip yang dihapus atau dipindahkan ke fasilitas aktif.
- Atas permintaan pemilik, paragraf peringatan antrean yang panjang dihapus dari
  halaman indeks Pasien: `/dashboard/pasien`, `/antrean`, dan `/layanan` (beserta
  subjudul “Informasi direktori dan antrean internal aplikasi”). Pada 7 Desember
  pemilik memperluas permintaan: blok panjang tersebut dihapus dari seluruh
  halaman, termasuk tiket/konfirmasi, panduan, detail fasilitas dan meja
  Petugas/Admin, beserta catatan ringkasan di bawah meja Petugas. Komponen dan
  CSS yang tidak dipakai dihapus. Label tanggal/kuota aplikasi serta alur dan
  persetujuan pendaftaran tetap; tidak menambahkan klaim integrasi resmi.
- Beranda Pasien tidak lagi menduplikasi direktori fasilitas (kartu Klinik/
  Puskesmas/Rumah sakit, pencarian, dan paginasi). Isinya kini hanya sapaan,
  antrean aktif, dan tautan panduan; pencarian fasilitas tetap tersedia di menu
  **Fasilitas kesehatan** dan **Layanan**. Kelanjutan pencarian setelah login
  Pasien kini diarahkan ke `/fasilitas?q=…&district=…`, bukan lagi ke Beranda
  yang tidak menampilkan hasil.

## Hasil terverifikasi

- **170/170** unit, aset, SQL dan integration Prisma lulus pada rerun terakhir.
  Termasuk positive-flow akun/assign/unassign/deactivate dan perubahan password
  yang mencabut sesi lama serta menolak password sebelumnya.
- Integration Prisma menggunakan driver `pg` melalui protokol socket PostgreSQL
  ke PGlite terisolasi: autentikasi, bcrypt PHP `$2y$`, quota/duplicate/FIFO,
  race last-admin/last-slot, undo berantai/foreign update, revocation dan rollback
  kegagalan audit. Semua fixture terpisah dari data MySQL retained.
- Export read-only data retained: **6 fasilitas, 10 kategori, 5 layanan, 3 hubungan**;
  dry-run valid. Tidak menciptakan kembali fasilitas 425. Tidak menambah fakta
  layanan/jam pada langkah export; koordinat hanya ditambahkan kemudian melalui
  script khusus dengan sumber bertaut (lihat MAP-SOURCES.md). File export bersifat privat.
- Build production setelah perbaikan CSRF lulus.
- **232 pemeriksaan HTTP** production/auth/role/scoping dan **1979 pemeriksaan
  browser** lulus: tiga role, 375/768/1440px dan landscape 812px. Login melalui
  form biasa, bukan auth bypass. Sidebar scope, labels/landmarks, overflow,
  reduced-motion, CSP/exception dan Leaflet otomatis/attribution diuji. Setiap
  halaman publik dan dashboard juga diverifikasi tidak menampilkan kata
  DEMO/simulasi/akademik atau disclaimer sejenis. Regresi bahasa produk juga
  memeriksa teks/label aksesibilitas tanpa Stack/Queue/FIFO/LIFO/Linked List/
  Tree/Recursion/Graph/BFS/DFS pada semua viewport, kedua pilihan penelusuran,
  serta tombol pemanggilan dan pemulihan saat datanya tersedia. Ubin OSM diblokir pada smoke
  browser lokal (bukan bukti jaringan tile server nyata); jaringan nyata diuji
  terpisah lewat mode `--live-map` staging.
- Review screenshot mobile pasien/admin dilakukan; aset visual lama tetap identik.
- Rerun lokal alur beranda/login role lulus: keyword/kecamatan tersimpan melalui
  login Pasien, radio role dapat dioperasikan dengan keyboard, tanpa autofill
  credential privat. Review screenshot beranda desktop dan login desktop/mobile.
  Tiga test unit continuation tambahan juga lulus; build/typecheck/schema valid.
- Lima regresi service password admin mencakup bcrypt/login baru/penolakan lama,
  sesi target dicabut (sesi admin tetap), riwayat retained, penolakan role lain/
  password admin salah/reset diri sendiri, kekuatan/konfirmasi, konflik versi
  bersamaan dan rollback hash/versi/sesi bila audit gagal. Audit tidak menyimpan
  password atau hash. E2E HTTP memakai akun disposable, termasuk CSRF/Origin.

## Deployment dan batas verifikasi

- Mismatch CSRF browser telah diperbaiki dan rerun lulus. Request prefetch/RSC
  tidak boleh membuat/mengganti cookie keamanan form yang terlihat.
- Rerun alur beranda baru mendeteksi header RSC/prefetch disembunyikan dari Proxy
  oleh normalisasi Next.js. `skipProxyUrlNormalize: true` kini mempertahankan
  header tersebut agar guard penerbitan seed efektif. Tiga regresi HTTP tanpa
  cookie (RSC, prefetch, gabungan) lulus pada build lokal dan deployment final;
  browser tetap memeriksa kecocokan HMAC token/cookie tanpa mengungkap secret.
- Smoke aksesibilitas bukan audit screen-reader/keyboard/WCAG menyeluruh.
- Deployment penghapusan blok teks panjang lulus **104 HTTPS + 2363 browser**, tiga
  role/empat viewport: `--catalog-only --live-map --verified-services
  --internal-queues --staff-desk`. Assignment lama+RSUD, scope layanan 424 ditolak,
  angka ringkasan vs DB, nama pasien, filter dan refresh read-only diperiksa.
  Penanda navigasi dan motion juga diuji: kondisi akhir reduced-motion, lalu
  animasi penuh secara eksplisit, tanpa mutasi. Screenshot beranda/peta/Admin/
  Pasien 375/1440px direview:
  `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-mlrnvs7c`. Tidak ada mutasi
  antrean/katalog/password oleh verifier; assignment adalah perubahan terpisah
  yang disetujui pemilik, bukan bypass untuk smoke test.
- Proyek Neon khusus `sehat-akses-staging` dibuat pada **Free plan** di Singapore.
  Branch verifikasi sementara (expiry satu hari) lulus **20/20 integration tests**
  melalui Prisma/Neon pooled, TLS certificate verification; termasuk last-slot,
  duplicate booking dan last-admin concurrency serta rollback audit.
- Database staging baru telah dimigrasi dan diisi **katalog saja**: 6/10/5/3.
  Runtime memakai role terpisah tanpa CREATE schema/akses `_prisma_migrations`;
  credential migrasi tidak dikirim ke Vercel. Tiga akun penguji staging mempunyai
  password acak privat, bukan akun/default password PHP.
- Staging sudah terbit di **https://sehat-akses-staging.vercel.app/**, proyek Vercel
  tersendiri `sehat-akses-staging`, Node 24 dan function Singapore. `--prod` hanya
  menunjuk deployment channel stabil pada **proyek staging ini**, bukan cutover
  aplikasi production lain. Alias publik dapat dibuka tanpa login Vercel.
- Sebelum penonaktifan DEMO, **103 pemeriksaan HTTP HTTPS** lulus: login/logout semua role, cookie
  Secure, guest/role guards, CSRF/Origin, private-file 404, serta antrean dan undo
  pada DEMO saja. Tiga path file credential staging juga diperiksa: seluruhnya 404.
- Sebelum penonaktifan DEMO, **597 pemeriksaan browser HTTPS** lulus untuk tiga role/empat viewport.
  Overflow nama layanan panjang pada operasional mobile diperbaiki dan diuji
  ulang di URL deployment, bukan hanya localhost. Screenshot pasien/petugas
  berdata aktual juga direview.
  Termasuk klik pencarian beranda menuju login terpisah, pilihan role/keyboard,
  serta keyword/kecamatan yang dibawa ke dashboard Pasien setelah login.
- Deployment katalog nyata sebelumnya lulus **80 pemeriksaan HTTPS + 639 browser**
  untuk tiga role/empat viewport dengan `--catalog-only`: publik hanya 423/424/426,
  halaman fasilitas nonaktif 404, urutan beranda 423 dahulu, filter admin aktif/
  nonaktif/semua, login/logout, guards/CSRF, serta file privat 404. Tidak melakukan
  mutasi antrean/katalog pada fasilitas nyata. Review beranda desktop/mobile aktual.
- Batch layanan bersumber sebelum aktivasi antrean internal lulus
  **94 pemeriksaan HTTPS + 1392 browser** dengan `--catalog-only --live-map --verified-services`:
  sama seperti di atas plus marker peta bertipe RS/K/P untuk 423/424/426,
  kartu lokasi dengan sumber/`checkedAt`, popup terkontain di 375/1440, tombol
  pilih-lokasi, filter admin, dan asersi tanpa teks DEMO/simulasi/akademik maupun
  istilah struktur data pada halaman publik/dashboard serta halaman admin yang
  diuji. Kedua pilihan penelusuran aktif. Tidak ada mutasi antrean/katalog.
  Screenshot Aktivitas, Ringkasan, Hubungan direview pada 375/1440px.
  Beranda/login aktual juga direview pada 375/1440px; disclosure pencarian dan
  bagian ilustrasi/tiga langkah diperiksa tanpa overflow. Screenshot staging:
  `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-b5n3gsbe`.
  Daftar layanan mobile/desktop direview; metadata seluruh 53 layanan, filter tiga
  jenis, halaman hasil ke-5 dan konfirmasi layanan tanpa form booking diperiksa.
  Script verifikasi tidak menulis katalog/antrean; pengisian data dilakukan lewat
  importer terpisah dengan snapshot dan audit sebelum verifikasi ini.
  Form password akun penguji diperiksa read-only pada empat viewport; nama akun
  tidak muncul di sidebar. Tidak melakukan reset password akun staging/pengguna
  sebagai pengujian; alur mutasi hanya dijalankan pada fixture lokal terisolasi.
- Deployment terbaru (antrean internal 15 + admin daftar pasien) lulus **99 HTTPS
  + 1453 browser** dengan `--catalog-only --live-map --verified-services
  --internal-queues`. Kuota 53 layanan diperiksa 15; form konfirmasi pasien
  tersedia dengan nama akun dan notice non-integrasi. Admin/Petugas tidak
  mendapatkan form booking, halaman daftar pasien admin-only; guest redirect,
  Pasien/Petugas 403. Mutasi booking/katalog/password tidak dijalankan oleh
  verifier staging. Screenshot admin/konfirmasi 375/1440px direview:
  `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-fyl8_cc0`.
  E2E lokal berdata fiktif juga menguji pendaftaran→nama pada tiket/admin/petugas,
  spoof nama/pemilik, pasien lain tidak dapat membaca tiket, privasi publik,
  filter/pagination; screenshot `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-2_h0xs4v`.
- Peta diuji pada deployment **tanpa memblokir jaringan OSM**: ubin OSM nyata
  termuat otomatis tanpa klik muat, dengan atribusi Leaflet (`live_map_tiles: true`).
  Guest dan tiga role diuji; tidak ada request ubin dari dokumen halaman lain.
  Tinjauan screenshot map-375/map-1440 menunjukkan tiga pin pada lokasi sumber,
  tanpa overflow. Pengujian sebelum 6 Desember memakai consent; perilaku tersebut
  diganti atas permintaan pemilik. Asersi jaringan kini memakai loader dokumen
  aktif agar request halaman sebelumnya saat navigasi tidak dianggap regresi.
- Penyediaan akun privat staging/production dan cutover akun/history bukan sesuatu
  yang terjadi otomatis saat build. Tidak ada password default/public.
- Credential InfinityFree lama pernah terekspos dan tetap harus dirotasi sendiri;
  tidak digunakan ulang oleh Next/Neon. Jangan menjalankan PHP dengan `.env` remote
  lama tanpa isolasi atau explicit local overrides.

## Menjalankan lokal

Lihat [README](../README.md), [TESTING](TESTING.md), dan [DEPLOYMENT](DEPLOYMENT.md).
Preview isolated menggunakan `npm run preview:local -- <private-export.json>`;
akun sementara acak hanya ada di file temporary privat, tidak dicetak dalam chat.
Perubahan preview hilang saat berhenti; MySQL sumber dan versi PHP tetap disimpan.

## Akses staging

- **Pembaruan 30 Desember 2026:** pemilik secara eksplisit meminta kredensial
  delapan akun uji yang diberikannya dipublikasikan untuk penilaian. Lihat
  [`AKUN-UJI.md`](../../docs/AKUN-UJI.md). Termasuk akun Admin dengan hak tulis,
  sehingga akses ini tidak read-only. File `.env`, token dan folder `private/`
  tetap tidak diunggah. Catatan penyimpanan privat di bawah adalah prosedur
  sebelumnya; tidak berlaku sebagai klaim kerahasiaan kredensial yang kini
  dipublikasikan. Tidak ada reset password, mutasi akun/assignment/tiket, atau
  pengujian login ulang dalam pembaruan dokumentasi ini. Penyerahan link dan
  akun ke LMS tetap dilakukan pemilik secara terpisah.

- URL masuk: https://sehat-akses-staging.vercel.app/masuk
- Pilih kartu **Admin**, **Petugas**, atau **Pasien**, lalu isi akun sesuai peran.
  Server mencocokkan pilihan dengan role aktual di database; role yang dikirim
  browser tidak menjadi sumber otorisasi. Tidak ada tombol pengisian password
  admin/petugas publik atau autologin.
- Beranda dan halaman masuk terpisah. CTA/form **Cari fasilitas** membuka login;
  keyword/kecamatan yang tervalidasi diteruskan ke hasil dashboard Pasien setelah
  masuk. Admin/Petugas tetap ke dashboard sendiri. Tidak menerima URL redirect
  dari pengguna; direktori publik tetap tersedia lewat **Jelajahi tanpa masuk**.
- Akun/password acak tiga role: `next/private/staging-access.private.json`.
  Buka lokal, jangan kirim isinya ke chat/repo atau bagikan publik.
- Atas permintaan pemilik, password staging Admin/Petugas diganti menjadi frasa
  acak lima kata pendek + empat angka (huruf kecil, sekitar 65 bit entropi).
  Salinan mudah dibaca: `next/private/staging-login.private.txt`; JSON utama juga
  diperbarui. Perubahan melalui service profil/reautentikasi/audit; password lama
  ditolak, sesi lama dicabut, login HTTPS kedua role serta logout telah diverifikasi.
  Akun Pasien tidak diubah. File pemulihan rotasi tetap privat dan tidak dipublikasi.
- Konfigurasi runtime: `next/private/staging-runtime.private.env`; credential
  migrasi terpisah: `next/private/staging-owner.private.env`. Keduanya diabaikan
  Git/Vercel; jangan menaruh file pada public. Runtime Vercel hanya menerima
  `DATABASE_URL`, `AUTH_SECRET`, `APP_URL`, `APP_ENV`, `APP_TIMEZONE`, tidak
  `DIRECT_URL`/password provisioning.
- Akun penguji dan antrean hasil verifikasi staging bukan data pasien resmi.
  Buat akun pengelola pribadi melalui admin dan reauth sebelum pemakaian lebih luas.

## Catatan operasional

- Proyek Sehat Akses baru memakai paket gratis; tidak membeli/upgrade layanan.
  Kuota gratis/cold start tetap berlaku dan harus dipantau.
- Luaran pengumpulan (10 Desember 2026): video YouTube
  <https://youtu.be/n1mLUxfHbzY>, artikel “Pengembangan SehatAkses sebagai Sistem
  Informasi Pencarian dan Pemetaan Fasilitas Kesehatan Berbasis Web di Kabupaten
  Sidoarjo”, dan bukti submit JUTIK nomor 6338 (8 Desember 2026) sudah tersedia,
  melengkapi source/dokumentasi GitHub. Repository kini publik sehingga
  dosen/pemeriksa dapat mengakses source dan dokumentasi tanpa undangan akses.
  Rincian dicatat di `../docs/SUBMISSION.md`.
- Branch `verification-20261204` hanya memuat fixture fiktif, dengan expiry satu
  hari. Staging tidak bergantung pada branch tersebut. Branch utama proyek staging
  tidak mempunyai expiry satu hari; namanya `production` adalah label default Neon,
  bukan bukti data pasien produksi sudah dipindahkan.
- Filter fasilitas pada `/kelola/antrean` hanya menawarkan fasilitas aktif;
  fasilitas Contoh yang diarsipkan tidak ditawarkan. Data dan pembacaan riwayat
  antrean tetap dipertahankan; tidak ada penghapusan atau pemindahan data.
- Beranda dan riwayat Pasien kini memiliki tombol **Ambil antrean** menuju
  `/antrean/baru`: pilih fasilitas aktif, pilih layanan yang tersedia untuk
  antrean internal, lalu tanggal hari ini sampai +7 (Asia/Jakarta). GET hanya
  membawa pilihan ke konfirmasi; nomor tetap dibuat oleh POST booking lama
  dengan CSRF, persetujuan, validasi kuota dan kepemilikan. Direktori tidak
  dikembalikan ke Beranda; tidak ada data/kapasitas/jadwal yang ditambahkan.
- Label persetujuan booking disederhanakan menjadi pemeriksaan fasilitas,
  layanan, dan tanggal serta persetujuan pendaftaran. Checkbox tetap wajib;
  keterangan bahwa nomor bukan antrean resmi fasilitas tetap di atas form.
  Typecheck dan satu tes regresi copy tambahan lulus; backend tidak diubah.
- Sidebar Petugas mengganti **Direktori publik** menjadi **Riwayat** (`/riwayat`).
  Hanya tiket selesai/dibatalkan di fasilitas yang saat ini ditugaskan; termasuk
  arsip retained jika masih dalam penugasan, bukan riwayat tindakan pribadi
  seorang petugas. Filter fasilitas/tanggal/status dan pagination 20 baris;
  tanpa tindakan mutasi. Role, sesi, assignment divalidasi di server. Sidebar
  Admin dan navigasi Pasien tidak diubah. Enam tes integrasi riwayat + lima tes
  navigasi terarah lulus; tidak membuat data riwayat baru di staging.
- Konfigurasi tiga Petugas terpisah (7 Desember): akun RSUD lama tetap dengan
  password/assignment arsip retained, dua akun baru khusus Puskesmas 424 dan
  Klinik 426 dibuat melalui pengelolaan akun teraudit. Tepat satu fasilitas
  aktif per akun dan satu Petugas aktif per fasilitas diverifikasi. Tiga
  tes isolasi PostgreSQL + typecheck lulus; **73 HTTPS/read scope + 1556
  browser** tambahan untuk ketiga akun/four viewport lulus. Tidak ada tiket,
  pasien, katalog atau password lama yang diubah. Detail dan file akses
  privat: [FACILITY-STAFF.md](FACILITY-STAFF.md). Tidak perlu redeploy karena
  runtime aplikasi tidak berubah; deployment di bawah tetap berlaku.
- Rerun setelah penghapusan blok: dua tes copy terarah + build/typecheck lulus;
  verifier tiga Petugas juga lulus **73 HTTPS/read scope + 1652 browser**,
  snapshot data lama tetap identik. Screenshot tambahan:
  `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-2_ux1s2h`.
- Sapaan Beranda Petugas kini mengikuti fasilitas aktif penugasannya:
  **Selamat bertugas, Petugas {nama fasilitas}.** Akun RSUD tidak lagi memakai
  label akun lama “Penguji staging petugas” pada judul. Nama akun di database,
  password dan assignment tidak diubah; tanpa satu penugasan aktif yang tunggal
  judul netral **Selamat bertugas.** Typecheck dan dua tes copy terarah lulus;
  verifier tiga akun/four viewport **73 HTTPS/read scope + 1652 browser** lulus,
  screenshot RSUD desktop direview di
  `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-483v0tzp`. Suite penuh tidak direrun.
- Dropdown layanan `/operasional` kini hanya fasilitas aktif dalam penugasan;
  fasilitas arsip “Contoh” tidak lagi muncul pada akun RSUD. Parameter layanan
  arsip ditolak dan semua query ringkasan/pasien mengulang scope fasilitas aktif.
  Assignment/record arsip tidak dihapus; menu Riwayat tetap read-only sesuai
  scope lamanya. Typecheck + 15 tes terarah desk/history/isolasi fasilitas lulus,
  staging tiga akun **73 HTTPS/read scope + 1652 browser** lulus termasuk opsi
  dropdown hanya fasilitas aktif akun sendiri. Screenshot:
  `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-evcnt2xh`.
- Kartu Beranda Pasien mengikuti referensi terbaru: nomor antrean besar, badge
  status, tanggal Indonesia (Asia/Jakarta), fasilitas/layanan/nama akun, serta
  empat tahapan dengan satu penanda aktif. Kartu panduan memakai latar mint dan
  ikon bantuan. Data berasal dari tiket milik akun; tanpa tiket aktif tampil
  empty state, bukan nomor/nama/tanggal dari referensi. Navigasi horizontal dan
  tombol Ambil antrean tetap; mobile menumpuk detail/tahapan tanpa overflow.
  Komponen server `patient-home-cards.tsx` + CSS terisolasi `patient-home.css`;
  query kepemilikan, backend, skema, password dan enam struktur tidak berubah.
  Build serta enam tes terarah patient-home/queue-copy lulus. Local E2E
  **238 HTTP + 1987 browser** pada PostgreSQL disposable menguji kartu menunggu,
  dipanggil, serta booking besok untuk screenshot empat viewport; tidak membuat
  tiket staging. Staging **104 HTTPS + 2371 browser** tiga role/empat viewport
  lulus dengan peta nyata. Screenshot kartu aktif lokal 375/1440px direview:
  `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-2_k5bn9x`; empty state staging:
  `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-h7r17a41`. Suite unit/integrasi
  penuh dan verifier khusus tiga Petugas tidak direrun pada batch visual ini.
- Deployment stabil terakhir: `dpl_HMuS8wjHr7nSnWSTFnisc6qjwni6` (Vercel READY),
  alias HTTPS di atas. Bukan deployment PHP/InfinityFree.
- Tidak ada session/limiter/audit runtime yang bergantung pada filesystem Vercel.
  Runtime DB role tidak punya izin DDL; migrasi susulan harus memberi GRANT untuk
  tabel/sequence baru lewat jalur owner yang terkontrol.
