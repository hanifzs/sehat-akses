# Antrean simulasi — tahap 5

**Pembaruan tahap 6:** akun/penugasan dan profil/password sudah tersedia. Source
terkini memerlukan migrasi 006 untuk DB lama, meskipun tahap 5 tidak mengubah
schema. Batas tahap 5 di bawah historis; lihat `ACCOUNTS.md`.

PHP Native OOP/PDO, session dan MySQL/MariaDB, tanpa framework. QueueController
mengurus guard/form/HTTP, QueueRules validasi tanggal/status, QueueService aturan
dan transaksi, QueueRepository query pembacaan serta status. `app/DataStructures/Queue`
benar-benar dipakai dalam pemanggilan FIFO. Ini **bukan** integrasi antrean resmi,
rekam medis, diagnosis, bukti jadwal buka atau janji pelayanan.

## Rute dan otorisasi

Semua URL relatif terhadap APP_URL; berlaku di subfolder maupun public document root.

| Method/rute | Akses dan fungsi |
| --- | --- |
| GET `/antrean/ambil?service_id=ID&queue_date=YYYY-MM-DD` | Pasien; form booking layanan aktif (tanggal opsional default hari ini) |
| POST `/antrean/ambil` | Pasien; service_id, queue_date, konfirmasi, token CSRF |
| GET `/antrean/saya?status=…&page=…` | Pasien; riwayat sendiri, 12 per halaman, filter status |
| GET `/antrean/detail?id=ID` | Pasien pemilik; nomor/scope/status dan form pembatalan bila tersedia |
| POST `/antrean/batal` | Pasien pemilik; queue_id, konfirmasi, CSRF |
| GET `/operasional/antrean?service_id=ID&queue_date=…&page=…` | Petugas; layanan penugasan, daftar 20 per halaman, front dan called seluruh scope |
| POST `/operasional/antrean/panggil` | Petugas ditugaskan; service_id, queue_date, queue_id **front yang dimaksud**, konfirmasi, CSRF |
| POST `/operasional/antrean/selesai` | Petugas ditugaskan; queue_id, konfirmasi, CSRF |
| POST `/operasional/antrean/batal` | Petugas ditugaskan; queue_id menunggu, konfirmasi, CSRF |

Guest → 302 login. Role lain → 403 (termasuk admin sebagai operator/pasien).
Tidak ada GET yang mengubah data; GET pada route POST-only → 405. HEAD mengikuti
GET read-only. Owner pasien lain/missing row → 404 pesan sama. Service di luar
penugasan petugas → 403 tanpa data pasien. ID invalid/array → 400, validasi → 422,
konflik state/kapasitas/intent/FK/lock → 409, DB gagal → 503 generik tanpa SQL.
Write sukses → 303 redirect (PRG), pesan sekali tampil dan data dibaca ulang.

Semua write wajib akun aktif, role tepat, POST, token CSRF, checkbox konfirmasi
server-side. Aktor dari session, bukan payload user_id; nomor/status/facility_id
pasien tidak dipercaya. Facility diturunkan dari service yang dikunci. Role dan
is_active diperiksa lagi di transaksi; assignment di-lock sebelum operasi petugas.
Read patient selalu WHERE user_id login, read private staff JOIN facility_staff
dengan user_id login; filter/query user_id/facility_id tidak memperluas akses.
Petugas hanya melihat nama pasien dalam scope, bukan email/profil/medis. Semua
halaman queue no-store/private dan noindex. Source/config/session tetap privat.

## Aturan domain yang dipilih

- Kalender **Asia/Jakarta**. Booking hari ini hingga +7 hari, keduanya inklusif
  (8 tanggal kalender). Tidak boleh lampau, +8, format palsu atau tanggal invalid.
  Akhir pekan boleh hanya untuk simulasi; aplikasi belum memiliki jadwal/hari libur.
- Fasilitas dan layanan harus aktif. Layanan non-DEMO memerlukan sumber HTTPS
  aman dan tanggal valid tidak masa depan. Validator tidak memverifikasi isi URL.
  Label DEMO efektif mengikuti layanan/fasilitas/kategori; tidak menciptakan fakta.
- Maksimum satu antrean **menunggu/dipanggil** untuk pasien+layanan+tanggal.
  Selesai/batal tetap tersimpan. Setelah selesai, pasien dapat mengambil nomor
  baru hanya jika kuota masih tersisa; bukan pembatasan satu kunjungan seumur hari.
- Daily capacity adalah kuota simulasi **semua row selain dibatalkan**: menunggu,
  dipanggil, selesai. Selesai tetap memakai kuota; batal membebaskan slot, tetapi
  counter tidak turun. Nomor bisa lebih besar dari kapasitas setelah rebooking.
- Nomor unik per fasilitas+layanan+tanggal, bukan global. Tanggal/service baru
  mulai dari 1. Auto-increment ID internal berbeda dengan nomor antrean.
- State: `menunggu → dipanggil → selesai` atau `menunggu → dibatalkan`.
  Tidak ada selesai langsung dari menunggu, batal dari dipanggil, undo, redo,
  return-to-waiting, panggil ulang, atau penghapusan riwayat.
- Pasien hanya membatalkan menunggu milik sendiri dengan tanggal hari ini/mendatang.
  Petugas hanya call/finish/cancel **hari ini**, dalam fasilitas penugasan. Tanggal
  lain read-only. Antrean lampau yang belum selesai tidak otomatis di-expire atau
  diubah menjadi batal; tetap riwayat dengan status terakhir. Belum ada no-show.
- Satu **dipanggil** per scope layanan/tanggal; selesaikan dahulu sebelum berikutnya.
  Nomor terdepan dipilih server, tidak ada input bebas nomor yang ingin dilompati.
  Beberapa called legacy eksternal harus diselesaikan dahulu sebelum call baru.
- Penurunan kapasitas tidak membatalkan booking lama. Jika jumlah yang memakai
  kuota sudah melampaui kapasitas baru, booking berikutnya ditolak sampai cukup.
  Deaktivasi menghentikan booking dan call baru, tetapi membolehkan finish yang
  dipanggil dan cancel menunggu hari ini. Pasien tetap bisa cancel menunggu sesuai
  tanggalnya. Referensi FK tetap RESTRICT.

## Transaksi dan concurrency

### Booking

1. BEGIN, validasi tanggal, SELECT aktor FOR UPDATE dan periksa pasien aktif.
2. SELECT layanan → fasilitas → kategori FOR UPDATE. Layanan menjadi mutex
   semua operasi queue pada service itu, termasuk antar-tanggal; sama dengan lock
   edit/undo katalog. Tidak mengandalkan PHP session lock atau angka di browser.
3. INSERT counter scope ON DUPLICATE KEY UPDATE noop, SELECT counter FOR UPDATE.
4. Lock/check antrean aktif pasien; hitung pemakai kuota setelah service lock.
   Jika duplicate/full, rollback (tidak menghabiskan nomor atau meninggalkan counter).
5. Baca nomor tersimpan terbesar ORDER BY queue_number DESC FOR UPDATE di bawah
   **kedua lock layanan dan counter**, termasuk row batal. Ambil terbesar dari
   nomor itu dan last_number. Ini merekonsiliasi data lama/import tanpa counter
   atau counter tertinggal, bukan MAX+1 tanpa lock. Counter lebih tinggi tidak turun.
6. Tolak bila last_number mencapai 4294967295; selain itu counter +1, INSERT queue
   menunggu, INSERT audit queue.book, COMMIT. Nomor hanya dikirim setelah commit.

Unique database scope-number dan active booking menjadi lapisan tambahan, bukan
pengganti transaksi. Queue-number alokasi yang rollback boleh dialokasikan kemudian
karena belum pernah diumumkan committed; ID auto-increment dapat mempunyai gap.
Tidak ada janji nomor tanpa gap untuk data legacy/SQL eksternal. Nomor committed
tidak dipakai ulang atau diturunkan karena pembatalan.

### Pemanggilan dan status

Petugas aktif dikunci, lalu service/facility dan assignment. Pastikan tanggal hari
ini. Bila ada dipanggil, tolak call. SELECT menunggu pada satu scope ORDER BY
queue_number,id FOR UPDATE → `QueueService::fifo()` enqueue setiap row → `front()`
cocokkan dengan queue_id intent dari form → `dequeue()` satu row → state dipanggil
+ audit → commit. Front di UI diambil dari **seluruh scope**, bukan hanya page aktif.
Tidak ada query pasien dari fasilitas lain untuk menentukan kandidat.

Cancel/finish membaca hint ID (tanpa mengembalikan ke klien), lock service/facility,
periksa owner/assignment, lock row, periksa lagi kecocokan service/facility row
dengan scope yang terkunci, validasi tanggal dan transisi. UPDATE status
conditional pada status sebelumnya + audit dalam transaksi. Hint tidak dipakai
sebagai otorisasi atau menggantikan pemeriksaan row terkunci. Created/updated DATETIME
bukan token concurrency: transisi monotonic, row lock dan intent ID adalah guard.

Dua call paralel, dua finish, cancel-vs-call, dan duplicate booking lintas session
tidak boleh sama-sama mengubah stale state. Jika front dibatalkan atau aksi lama
direplay, service mengembalikan 409, **tidak diam-diam memanggil pasien selanjutnya**.
Keberadaan antrean dipanggil juga menahan call dari petugas lain.

### Rollback, retry, dan ketidakpastian koneksi

Seluruh transaksi rollback pada Throwable, termasuk audit insert gagal. Audit
`queue.book/dipanggil/selesai/dibatalkan` menyimpan ID/scope/nomor/status before/after,
tanpa nama/email/password/medis, `is_undoable=0`. Log asli/riwayat tidak dibuang.
Counter, nomor, status dan audit tidak boleh tersimpan separuh.

Hanya error MySQL/MariaDB **1205/1213** yang mengulang seluruh transaksi, maksimum
tiga percobaan (dua retry), rollback dahulu dan jeda jitter 20–50ms. Aktor, tanggal,
assignment, kapasitas dan intent diperiksa ulang. Setelah batas → 409. Error lain
tidak diulang diam-diam. Koneksi putus/exception commit dapat mempunyai hasil yang
belum diketahui klien: tidak ada retry otomatis kode koneksi. Pengguna harus
memeriksa riwayat sebelum mencoba lagi. Proteksi duplicate active **bukan** general
idempotency-key lintas semua terminal state/seluruh retry transport.

## Kompleksitas dan batas skala

- Queue enqueue/front/dequeue O(1), tetapi query dan pembangunan **W node menunggu**
  pada satu scope O(W) waktu/ruang, belum biaya index scan/sort, lock wait atau audit.
- Booking memerlukan beberapa query, capacity COUNT dan pencarian nomor maksimum;
  bukan O(1) menyeluruh. Biaya bergantung index/data/DB; tidak mengklaim performa
  constant karena counter unik. History offset dan pilihan seluruh layanan penugasan
  juga bisa mahal. Halaman pasien 12 row dan petugas 20 row.
- Lock service menyederhanakan keselarasan admin/undo/status/kapasitas, tetapi
  menserialisasi semua tanggal pada service yang sama. Ini tradeoff dataset
  akademik kecil, bukan arsitektur multi-counter ber-throughput tinggi.
- Tampilan memakai beberapa SELECT tanpa snapshot transaksi read; bisa stale jika
  ada perubahan bersamaan. Semua write memvalidasi ulang. Status diperbarui dengan
  muat ulang, tidak WebSocket/polling. Nama/detail layanan pada receipt mengikuti
  katalog terkini, bukan dokumen medis/sertifikat historis immutable.
- Direct SQL dapat melanggar aturan domain (misalnya memasukkan beberapa called);
  operator tidak boleh mengedit queue/counter manual untuk mengakali fitur.

## Instalasi dan uji

Tidak ada schema/migrasi baru tahap 5. DB tahap 4 sudah mempunyai queues,
queue_counters, FK/index/active_user_id dan kolom audit yang diperlukan: 10 tabel,
91 kolom. Jangan reimport SQL ke DB berisi data. DB tahap 3 masih harus backup dan
impor **004_undo.sql sekali**, lalu perbarui source/aset. Fresh install SQL penuh.
CLI `tests/diagnose.php` memeriksa ketersediaan kolom, bukan pengganti semua uji.

```powershell
& 'C:\xampp\php\php.exe' tests/queue_unit.php
$env:APP_ENV='testing'
$env:DB_DATABASE='sehat_akses_auth_test'
# Server dan CLI memakai DB uji yang sama, sesuaikan kredensial secara privat.
& 'C:\xampp\php\php.exe' tests/queue_database.php
python tests/queue_http.py http://localhost/sehat-akses 'C:\xampp\php\php.exe'
python tests/queue_browser.py http://localhost/sehat-akses 'C:\xampp\php\php.exe'
Remove-Item Env:APP_ENV
Remove-Item Env:DB_DATABASE
```

Jalankan suite fixture **bergiliran**, bukan bersamaan, dan bukan pada data utama.
queue_support/queue_fixture hanya CLI, APP_ENV testing dan suffix `_auth_test`.
Data/fasilitas/aktor diberi tag unik DEMO dan dibersihkan. Database fault tests
memerlukan CREATE/DROP TRIGGER pada **DB uji saja**, bukan hak runtime production.
Retry 1213 diuji melalui trigger yang menyuntikkan kode tersebut dan session
variable nontransactional; itu bukan klaim semua interleaving deadlock nyata telah
direproduksi. Race HTTP memakai session/koneksi berbeda (termasuk 8 permintaan),
bukan session PHP yang sama. Browser memakai native form tanpa intercept dan
membaca balik row DB. Hasil aktual: `STAGE-5.md` dan `TESTING.md`.

Belum ada booking khusus anti-abuse limiter, email/SMS, jadwal/hari libur resmi,
priority queue, multi-counter, panggil ulang, no-show, auto-expiry, profil/password
edit, CRUD akun/penugasan, deployment atau integrasi medis. Auth limiter saja tidak
cukup untuk kesiapan traffic production; perlu review hardening/retensi/backup
sebelum akses publik. Semua data fasilitas seed tetap DEMO tanpa koordinat/telepon/
jam buka/jarak buatan dan tidak menambah data pribadi medis.
