# Hasil pengujian

Status fitur/pengujian terbaru ada di [STATUS.md](STATUS.md). Tabel di bawah
menyimpan baseline **batch fondasi**, bukan status fitur terkini. Batch lanjutan
menambahkan integration Prisma via socket PostgreSQL lokal, transaksi/race/rollback,
export katalog read-only dan browser authenticated. Hasil gagal selama iterasi
tidak dinyatakan lulus sebelum rerun.

## Batch lanjutan: cara mengulang

Hasil lanjutan: 20/20 integration tests jaringan Neon pada branch disposable;
sebelum arsip DEMO, 103 HTTPS HTTP + 597 pemeriksaan browser tiga role pada alias Vercel. Uji Leaflet
langsung juga menunjukkan 0 request ubin sebelum consent dan 12/12 ubin berhasil
sesudah consent, dengan atribusi. File credential privat staging 404 via HTTP.
Verifikasi lintas tiga role terakhir (7 Desember 2026, penghapusan blok teks panjang di seluruh halaman,
`--live-map --verified-services --internal-queues --staff-desk`) lulus **104 HTTPS HTTP + 2363 browser**, termasuk asersi tanpa teks
DEMO/simulasi/akademik dan istilah struktur/algoritma pada halaman yang diuji.
Screenshot Aktivitas/Hubungan/Ringkasan pada 375/1440px direview.
Beranda/login juga direview pada 375/1440px. Asersi tambahan memeriksa ilustrasi,
tiga langkah, pengantar peta tanpa muatan ubin, dan disclosure pencarian yang
dapat dibuka tanpa overflow. Build/typecheck dan 170/170 tes lokal lulus.
Catatan desain: [REFERENCE-UI.md](REFERENCE-UI.md).

Batch filter kecamatan: tiga tes unit memastikan publik hanya menawarkan Sidoarjo
dan Taman, validasi lama tetap menerima semua kecamatan Kabupaten Sidoarjo untuk
data retained, serta editor admin tidak dipangkas. Browser memeriksa opsi select
persis `Semua kecamatan/Sidoarjo/Taman` di beranda, direktori, layanan dan
dashboard Pasien pada empat viewport, sementara editor katalog admin tetap
memuat daftar lengkap. Staging lulus dengan file credential privat tetap 404.
Detail: [CATALOG-FILTERS.md](CATALOG-FILTERS.md).

Batch perapian peta: asersi browser 1440px membandingkan tiga tombol **Lihat pin**
dan memastikan posisi atas/bawah serta lebar identik (selisih <2 px). Screenshot
peta 1440px lokal dan staging direview. Hanya CSS; aksi pin/popup/OSM tidak diubah.

Batch rekonsiliasi layanan admin: browser memeriksa kolom **Fasilitas/Tampil publik**,
opsi filter `semua/publik/arsip`, dan memastikan filter publik hanya berisi baris
`Ya` serta filter arsip hanya fasilitas berlabel `(arsip)`. Staging juga mencocokkan
angka ringkasan dengan hitungan database (`58/53/5`) dan memastikan halaman
`status=publik` tetap 200. Tidak ada mutasi layanan atau fasilitas.

Batch awal pemangkasan teks Pasien (sebelum penghapusan global): browser memastikan `.queue-notice` tidak lagi
dirender di `/dashboard/pasien`, `/antrean`, dan `/layanan` pada empat viewport,
sementara halaman tiket/konfirmasi, detail fasilitas, panduan, dan meja
Petugas/Admin tetap memuat peringatan “bukan nomor antrean resmi”. Screenshot
`/antrean` 1440px direview. Tidak ada perubahan logika antrean atau data.

Batch Beranda Pasien: browser memastikan `/dashboard/pasien` tidak lagi merender
`.filter-bar` atau `.facility-grid`, tetapi tetap menampilkan kartu antrean aktif
dan panduan pada empat viewport. Login intent `q`/`district` diuji mendarat di
`/fasilitas`, sehingga hasil pencarian tetap terlihat setelah login. Tidak ada
mutasi data.

Batch filter antrean Admin: dropdown fasilitas hanya memuat fasilitas aktif;
browser memeriksa tidak ada opsi Contoh/Inactive/Nonaktif pada empat viewport.
Riwayat antrean dan data arsip tidak dihapus atau dibatasi oleh perubahan ini.

Batch Ambil antrean Pasien: tombol utama di Beranda dan riwayat membuka
`/antrean/baru`. HTTP menguji penolakan role Admin/Petugas, fasilitas arsip,
ID tidak valid/duplikat, pengecualian layanan informasi tanpa kapasitas, serta
batas tanggal +7. Browser empat viewport memilih layanan dan tanggal besok,
mengirim GET ke konfirmasi, lalu memeriksa kedua pilihan tetap sama tanpa
mengirim POST booking. Screenshot form 375px direview. Staging read-only:
tidak membuat pasien/tiket baru atau mengubah data retained.

Batch label persetujuan: hanya copy checkbox konfirmasi yang diganti, tanpa
mengubah form/backend. `npm run typecheck` dan tes terarah
`tests/booking-copy.test.ts` lulus; suite 170 tes sebelumnya tidak direrun.
Browser staging empat viewport memastikan label baru, checkbox required, dan
keterangan bukan antrean resmi fasilitas tetap tampil. Tidak ada POST booking.

Batch header akun/Beranda Petugas: build/typecheck dan enam tes terarah
navigation/booking-copy lulus; suite integrasi penuh tidak direrun. Local E2E
lulus 219 HTTP + 1737 browser: header tiga role tidak lagi memuat empat link
publik, logout tetap; pengunjung belum login tetap memiliki empat link publik.
Beranda Petugas hanya penugasan aktif miliknya (termasuk empty state lokal),
tanpa tabel/filter/refresh/aksi antrean. Operasional tetap diuji terpisah.
Screenshot staging Beranda Petugas 375/1440px direview setelah penyesuaian ukuran
judul dengan kelas staff-workspace yang sudah ada. Verifier staging read-only.

Batch Riwayat Petugas: build/typecheck, enam tes baru `staff-history.test.ts`
dan lima tes navigasi lulus (suite penuh tidak direrun). Mencakup role/sesi/
akun nonaktif, akses fasilitas lain, assignment dicabut/kosong, arsip retained,
status akhir saja, filter invalid/duplikat, pagination stabil dan snapshot
read-only tiket/counter/user/assignment/audit. Local E2E 232 HTTP + 1855 browser;
browser empat viewport memeriksa menu Riwayat aktif menggantikan Direktori
publik, filter selesai tanpa pembatalan, tidak ada form mutasi, tabel scroll
internal minimal 720px dan region focusable. Screenshot HP berisi data lokal
direview. Staging read-only 104 HTTPS + 2211 browser, tanpa seed tiket/riwayat.

Batch tiga Petugas terpisah: tiga tes integrasi PostgreSQL
`tests/facility-staff.test.ts` dan typecheck lulus (suite penuh tidak direrun).
Nama layanan/nomor sama tidak mencampurkan pasien antar-fasilitas; panggil,
selesai dan batal lintas-fasilitas ditolak; riwayat selesai tetap terisolasi.
Verifier tambahan `scripts/verify-facility-staff.ts ... --browser` lulus
**73 HTTPS/read scope + 1556 browser**, tiga akun satu role pada empat viewport.
Tidak seed tiket/pasien atau mutasi antrean staging; hanya autentikasi. Seluruh
akun/password lama, assignment, tiket/counter/katalog tidak berubah. Screenshot
Klinik desktop dan Puskesmas HP direview. Detail: [FACILITY-STAFF.md](FACILITY-STAFF.md).

Batch penghapusan blok teks panjang global: komponen QueueNotice dan catatan
ringkasan Petugas dihapus dari semua pemakaian beserta CSS tak terpakai. Dua
tes terarah booking-copy/queue-copy + build/typecheck lulus; tes baru memindai
seluruh TSX app/components agar blok tidak muncul lagi. Browser memeriksa
ketiadaan blok di setiap halaman yang diuji; validasi consent, nama akun,
kuota, ownership, FIFO dan scope tidak berubah. Local E2E **232 HTTP + 1979
browser**, staging **104 HTTPS + 2363 browser**; tiga Petugas terpisah juga
rerun **73 HTTPS/read scope + 1652 browser**. Tidak ada mutasi data antrean
staging. Suite unit/integrasi penuh tidak direrun untuk batch copy ini.

Batch sapaan Petugas terkini: judul Beranda konsisten menggunakan nama fasilitas
aktif, bukan nama akun lama. Typecheck dan dua tes copy terarah lulus; build
deployment READY. Verifier tiga akun **73 HTTPS/read scope + 1652 browser**
lulus; asersi HTTP dan browser memeriksa judul tepat untuk RSUD/Puskesmas/Klinik
pada empat viewport. Screenshot RSUD desktop direview. Tidak ada perubahan
nama akun/password/assignment/tiket/katalog. Suite penuh dan E2E lokal tidak
direrun; hitungan lokal serta lintas-role di bawah berasal dari batch sebelumnya.

Batch hapus pilihan Contoh di operasional: read projection hanya menawarkan
fasilitas aktif yang ditugaskan; query pasien/count juga mengulang syarat ini.
Typecheck + 15 tes desk/history/facility-staff lulus: pilihan arsip hilang,
URL arsip 403, fasilitas dinonaktifkan menghasilkan empty state tanpa pasien,
dan history tetap dapat membaca arsip retained sesuai scope. Staging tiga
akun **73 HTTPS/read scope + 1652 browser** lulus; opsi dropdown diverifikasi
selalu berawalan fasilitas aktif akun sendiri dan tidak mengandung Contoh.
Tidak ada penghapusan akun/assignment/katalog/antrean. Suite penuh dan E2E
lokal tidak direrun untuk batch ini; build Vercel READY.

Batch kartu referensi Beranda Pasien (7 Desember): lima tes render server baru
`tests/patient-home.test.ts` + satu tes queue-copy lulus. Memastikan nomor/tanggal/
fasilitas/layanan/nama akun berasal dari data, escaping nama, tahap menunggu dan
dipanggil sesuai status, pembatalan tidak ditandai selesai, serta empty state
tanpa nomor/badge/tahapan rekaan. Build production lulus; suite unit/integrasi
penuh tidak direrun. E2E lokal **238 HTTP + 1987 browser** pada empat viewport
menguji kartu menunggu/dipanggil lewat alur booking/panggil aktual pada database
disposable dan booking besok lokal untuk review screenshot kartu aktif 375/1440.
Staging read-only **104 HTTPS + 2371 browser** tiga role/empat viewport lulus
dengan `--catalog-only --live-map --verified-services --internal-queues
--staff-desk`; kartu kosong dan panduan 375/1440 direview. Harness memeriksa
detail/tahapan saat tiket tersedia, empty state tanpa badge/progress jika tidak,
dan target tautan minimal 44px. Tidak ada seed pasien/tiket, mutasi katalog atau
password staging. Verifier khusus tiga Petugas tidak direrun untuk batch ini.
Screenshot aktif lokal: `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-2_k5bn9x`;
staging: `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-h7r17a41`.

Batch motion: enam tes unit menguji anggaran gerak, stagger, bahasa notifikasi,
keyframes, guard reduced-motion dan hover hanya pada perangkat hover-capable. Harness
browser memakai reduced motion sebagai baseline (keadaan akhir langsung terbaca),
lalu mematikan emulasi sekali untuk membuktikan animasi hero/transisi kartu/
underline/reveal/header/fade route benar-benar berjalan, lalu mengembalikannya.
Staging 104 HTTPS + 2363 browser dengan peta nyata; 232 HTTP + 1979 browser lokal.
Screenshot beranda/peta/desktop & mobile direview. Backend, skema, aset lama dan
halaman struktur data tidak diubah. Detail: [MOTION.md](MOTION.md).

Batch navigasi aktif: lima tes unit mencakup route tepat/nested/batas prefix dan
menu role. Browser memeriksa maksimum satu item sesuai URL di setiap nav, Pasien
tanpa sidebar dan tanpa tautan peta di header/footer, tautan peta publik tetap
ada di beranda, dan perpindahan client-side Dashboard→Profil→Dashboard tanpa
highlight lama. Screenshot Admin/Pasien 375/1440px dan beranda desktop direview,
backend/data tidak diubah. Detail: [NAVIGATION.md](NAVIGATION.md).

Batch informasi layanan: migration mempertahankan kapasitas lama dan memakai
NULL untuk kuota yang belum ditetapkan. Service/API menolak booking NULL tanpa
tiket/counter; halaman konfirmasi tidak menyediakan form. Enam regresi tambahan
menguji schema, guard antrean/undo NULL, manifest sumber, import admin-only,
rollback audit, idempotence dan penolakan overwrite. Browser memeriksa halaman
layanan terisi, sumber dan tanpa form booking di detail pada empat viewport.
Staging memeriksa metadata semua 53 layanan, filter tiga jenis dan halaman
hasil ke-5. Screenshot daftar 375/1440px direview. [Sumber](SERVICE-SOURCES.md).

Batch lanjutan: pemilik menyetujui 15 pendaftaran internal per layanan/hari.
Empat regresi tambahan memeriksa guard/preservasi/idempotence/rollback audit
konfigurasi 53 baris, 16 booking concurrent (15 diterima), pembatalan/nomor tidak
diulang dan FIFO assignment. E2E akun baru→booking→nama di tiket/admin/petugas,
penolakan spoof nama/pemilik, privasi pasien lain/publik dan filter/pagination
admin lulus lokal. Staging hanya membaca kuota/form/daftar dan auth, tidak
membuat tiket. Notice non-integrasi sengaja dibolehkan oleh tes bahasa UI;
bukan regresi label lama. [Detail](INTERNAL-QUEUES.md).

Pengisian tiga contoh berikutnya disetujui terpisah oleh pemilik: tepat tiga
akun dengan nama bertanda (Fiktif), password unik privat, dan tiga tiket menunggu
001/002/003 pada 2026-12-06. Script privat menggunakan HTTPS daftar/login/booking
normal, bukan SQL insert langsung. **45 pemeriksaan HTTPS** memastikan tiket/
riwayat sendiri, nama di admin, privacy/403/404 dan audit serta preservasi data
lama. Rerun verifier reguler tetap **99 HTTPS + 1453 browser**, tidak membuat
tiket lain; screenshot admin terisi direview 375/1440px. Password tidak dicetak.
Ini perubahan data yang disetujui, bukan pengujian massal pada pasien nyata.

Batch petugas: enam regresi read projection mencakup assignment/role/stale sesi,
default aktif bukan arsip, summary lintas pagination/filter, riwayat/nonaktif/
kosong/parameter invalid dan tidak ada mutation. HTTP lokal menguji panggil→
selesai/count/tombol sesuai status. Browser memeriksa ringkasan, filter, timestamp
aktual, first-in-line-only serta refresh manual/opt-in 30 detik/pause input dan
fokus; semua refresh berupa GET, bukan mutation. Pemilik terpisah menyetujui
assignment RSUD 423 bagi petugas, mempertahankan assignment arsip 1. Staging
memeriksa tiga nama/count DB, assignment dan penolakan layanan 424 tanpa
panggil/selesai/batal. Screenshot 375/1440px direview. [Detail](STAFF-DESK.md).

Mulai 6 Desember, `/peta` memuat Leaflet/ubin otomatis tanpa klik aktivasi, atas
permintaan pemilik. Guest dan tiga role diverifikasi; pin/keyboard/fit-bounds,
popup terkontain, sumber dan atribusi tetap diuji. Uji jaringan hanya melarang
ubin pada dokumen selain `/peta` (dibatasi `loaderId`, bukan event tersisa dari
halaman sebelumnya). Live-map menunggu ubin selesai setelah resize/fit-bounds
sebelum screenshot. Header tidak lagi menampilkan tautan Cara kerja; panduan
tetap melalui Bantuan. Pernyataan consent di riwayat lama bukan perilaku terkini.

Batch password akun: lima regresi service memastikan admin-only/reautentikasi,
validasi password, bcrypt, pencabutan seluruh sesi target tanpa mencabut sesi
admin, versi optimistik/concurrency, audit tanpa secret, history retained, dan
rollback hash/versi/sesi bila audit gagal. HTTP menguji CSRF/Origin/role,
konfirmasi admin salah, konfirmasi baru salah, checkbox wajib, redirect/sukses,
sesi lama ditolak, versi stale dan login dengan password baru pada akun disposable.
Browser menguji form terpisah, input kosong/autocomplete, label, overflow dan
sidebar tanpa nama akun pada empat viewport. Staging hanya memeriksa UI form
akun penguji read-only; tidak mereset password pasien/pengguna staging.
Hasil unit lokal terkini ada pada STATUS.md.

Batch bahasa produk: **135/135 unit/integration** dan build/typecheck lulus.
SHA-256 **33 file algoritma/layanan/read service/skema** identik sebelum/sesudah.
Tiga tes label presentasi ditambahkan tanpa menghapus tes keenam struktur.
Panduan penilaian dosen: [ASSESSMENT.md](ASSESSMENT.md).

Alur beranda/login role diuji pada desktop/mobile: tombol Cari fasilitas membuka
halaman login terpisah, radio role mendukung keyboard, dan keyword/kecamatan
diteruskan setelah login Pasien. Tiga regresi HTTP memastikan RSC/prefetch tanpa
cookie tidak menerbitkan seed CSRF. Konfigurasi `skipProxyUrlNormalize: true`
wajib mempertahankan header internal Next.js untuk guard Proxy tersebut.

Setelah keputusan pemilik menonaktifkan fasilitas DEMO 1/2/3, deployment katalog
nyata lulus **80 HTTPS HTTP + 639 browser**. Verifikasi staging wajib menggunakan
mode tanpa mutasi antrean/katalog berikut (file privat hanya dibaca lokal):

```powershell
npm.cmd exec tsx -- scripts/verify-staging.ts private/staging-runtime.private.env private/staging-access.private.json --catalog-only
# dengan jaringan tile OSM nyata (uji muatan otomatis + atribusi):
npm.cmd exec tsx -- scripts/verify-staging.ts private/staging-runtime.private.env private/staging-access.private.json --catalog-only --live-map
# termasuk 53 layanan bersumber, kuota internal 15, meja kendali + assignment petugas (read-only):
npm.cmd exec tsx -- scripts/verify-staging.ts private/staging-runtime.private.env private/staging-access.private.json --catalog-only --live-map --verified-services --internal-queues --staff-desk
```

Mode ini memeriksa hanya fasilitas 423/424/426 yang aktif, prioritas beranda 423,
arsip Nonaktif/Semua di admin, serta guard/login/CSRF dan respons 404 file privat.
Jangan aktifkan ulang DEMO untuk menjalankan pengujian. Antrean/undo tetap diuji
pada fixture PostgreSQL lokal terisolasi: rerun terbaru **232 HTTP + 1979 browser**
(dengan asersi popup peta terkontain, nama fixture panjang, dan tanpa teks
DEMO/simulasi/akademik maupun istilah struktur data pada halaman yang diuji).
Pemanggilan dan undo tetap dijalankan via POST sesungguhnya; dua asersi tambahan
memeriksa tombol label natural saat antrean/perubahan menunggu tersedia.
Browser memeriksa teks, judul dan aria-label pada empat viewport, serta kedua
pilihan BFS/DFS berlabel natural dan halaman editor kategori.

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run db:validate
npm.cmd run build
npm.cmd run test:e2e
```

`test:e2e` membuat PostgreSQL WASM/socket dan menjalankan build production Next
pada port loopback acak, menguji login normal (tanpa endpoint bypass), tiga role,
CSRF/Origin, ownership, transaksi, private-file 404 dan browser empat viewport.
Akun fiktif `example.invalid` mempunyai password acak yang diberikan ke browser
via stdin; tidak dicetak. Browser memakai profil terpisah, bukan profil pengguna.
PGlite memultiplex koneksi atas satu backend: kelulusan concurrency lokal bukan
bukti locking Neon multi-backend. Uji jaringan Neon terpisah wajib sebelum live.

## Riwayat batch fondasi

4 Desember 2026. Mesin Windows, Node v24.21.0, npm, PHP XAMPP lokal untuk unit
baseline saja. **Tidak ada koneksi/mutasi MySQL lokal atau Neon selama batch ini.**

## Hasil yang sudah dijalankan

| Pemeriksaan | Hasil | Ruang lingkup |
|---|---|---|
| Baseline PHP lint | 116 file lulus | PHP lama sebelum perubahan; source PHP tidak diedit |
| Baseline PHP unit | 36 struktur + 23 antrean + 20 katalog lulus | Tanpa fixture DB/HTTP lama |
| `npm test` | **100/100 lulus** | 33 struktur, 30 domain, 26 PostgreSQL, 5 session, 6 aset |
| `prisma validate` / generate | Lulus | Schema PostgreSQL/Prisma client, bukan remote DB |
| Guard konfigurasi migrate | Lulus | `migrate status` ditolak sebelum koneksi bila `DIRECT_URL` tidak diisi (exit nonzero yang diharapkan) |
| TypeScript strict | Lulus | Seluruh source/tests/scripts TypeScript |
| Next production build | Lulus | Generate client + compile/typecheck/render route; tidak migrate/seed/connect DB |
| HTTP production server | **25/25 lulus** | Localhost port 3095, tanpa konfigurasi DB |
| Browser read-only | **21 halaman/viewport, 149 cek lulus** | 7 halaman × 375/768/1440px; 2 cek no-JS |
| `npm audit` | **0 vulnerabilities** | Setelah patch dependency `effect` 3.22.6; tidak memakai `--force` |

Browser memeriksa overflow, navigasi/style terload, label form dan satu main/h1,
no-sidebar publik, reduced-motion, exception JS, CSP/security error dan tidak ada
permintaan OSM tanpa persetujuan. Cek no-JS: navigation terlihat dan form GET.
Screenshot diperiksa manual; perbaikan override header HP dilakukan setelah
menemukan header terlalu tinggi, meskipun tidak overflow. Ini menegaskan smoke
otomatis bukan pengganti review visual/aksesibilitas lengkap.

## Detail SQL PostgreSQL

PGlite menjalankan PostgreSQL WASM di memori; kedua migration SQL diterapkan ke DB
baru. Fixture fiktif `example.invalid`, tidak dibuat akun login yang dapat dipakai.
Tidak menggunakan environment koneksi, tidak menghubungi MySQL, tidak mengeksport
data pengguna. Semua 91 kolom domain non-generated MySQL dipetakan ke PostgreSQL.

Checks meliputi role/default, email casefold, IDs/versions, root category uniqueness,
FK/orphan/self-parent, Tree/Recursion dari hasil query, evidence/coordinates,
quota/evidence service, composite scope FK, partial active-booking/single-called,
nomor tetap unik meski canceled, cancellation membebaskan slot aktif, unsigned
counter range, FK RESTRICT history, Graph dari row SQL, LinkedList dari query,
rollback audit+ticket+counter, kontrak snapshot undo, session hash/expiry, attempts.

Sequence fixture harus disinkronkan setelah memasukkan ID eksplisit. Pengujian
awal menemukan sequence belum maju; setup diperbaiki dengan `setval`. Hal yang
sama diwajibkan untuk cutover data, bukan menambah `skip` atau menghapus constraint.

## Detail HTTP

Shell publik HTTP 200/HTML Indonesia, source/config/dump/log/tests 404, role spoof
guest GET/HEAD ke Graph/struktur redirect login. API peta tanpa DB memberi 503
generik `no-store, private`, POST 405. Aset desain tersedia dan filter berulang
ditolak secara aman. Guest redirect **bukan** bukti uji pasien/petugas/admin login.

## Cara mengulang

```powershell
cd sehat-akses/next
npm.cmd ci
npm.cmd run db:generate
npm.cmd run db:validate
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd audit
npm.cmd start -- --hostname 127.0.0.1 --port 3095
# terminal lain, tanpa DATABASE_URL terkonfigurasi:
npm.cmd run test:http -- http://127.0.0.1:3095
python scripts/browser-smoke.py http://127.0.0.1:3095
```

Browser script membutuhkan Edge/Chrome dan Python `websocket-client` yang **sudah
terpasang**; tidak menginstal browser/package atau memakai profil login pengguna.
Profile/screenshot uji disimpan pada `%LOCALAPPDATA%/Temp/opencode/sehat-next-browser-*`.
Script HTTP/browser dibatasi localhost, tidak menyiapkan akun atau mengubah DB.
Mode HTTP khusus DB belum dikonfigurasi; jangan mengubah env production hanya
untuk menjalankannya. Gunakan proses lokal terisolasi.

## Belum diuji pada batch fondasi (historis)

- Adapter Prisma ↔ server PostgreSQL/Neon nyata, pooling/TLS jaringan/migrasi remote.
- Impor enam fasilitas aktual, akun/hash/password, waktu Asia/Jakarta dan audit PHP.
- Login/CSRF/rate-limit/refresh/logout dan tiga role browser dengan DB.
- CRUD/account/assignment dan last-admin race, booking/kuota/FIFO/nomor concurrency,
  audit atomik di service write, undo snapshot/predecessor/version races.
- Leaflet dengan data remote dan klik consent terhadap tile server nyata.
- Dashboard pasien tanpa sidebar dan admin/petugas sidebar versi Next.
- Kesesuaian visual seluruh halaman berdata, screen reader, audit a11y menyeluruh.
- Deployment Vercel/HTTPS/cookie/cutover production.

Lulusnya unit/SQL/build **tidak** menandakan 10 requirement migrasi selesai.
Lanjutkan batch auth/roles, write parity, data cutover, lalu staging sesuai audit.
