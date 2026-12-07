# Tahap 5 — Booking transaksional dan FIFO simulasi

## Yang tersedia

- Pasien mengambil nomor layanan aktif untuk hari ini..+7 (Asia/Jakarta), dengan
  konfirmasi bahwa ini simulasi. Nomor diberikan hanya setelah commit.
- Counter, row antrean dan audit atomik; lock service/counter, kapasitas dari
  seluruh row nonbatal, unique nomor dan satu booking aktif per pasien/layanan/tanggal.
- Pembatalan menunggu milik sendiri membebaskan slot, bukan nomor. Riwayat dan
  receipt pribadi dilengkapi status, filter/paginasi, konfirmasi serta refresh.
- Petugas hanya membaca layanan/fasilitas penugasannya; call FIFO menggunakan
  class Queue nyata, bukan sekadar label pada query. Satu dipanggil per scope,
  lalu selesai; petugas juga bisa membatalkan menunggu hari ini.
- Guard role/aktif, ownership dan assignment dibaca ulang; POST+CSRF+konfirmasi.
  Intent front menolak replay/stale, tanpa melompati antrean. Status monotonic;
  semua queue log tidak undoable. Scope row diperiksa kembali setelah lock.
- Retry transaksi terbatas kode 1205/1213, dua retry/maksimum tiga percobaan;
  audit failure me-rollback counter/row/status seluruhnya.
- Kartu layanan, dashboard dan sidebar terhubung ke fitur yang berjalan. Data
  awal tetap 3 fasilitas DEMO tanpa fakta lokasi/kontak/jam/jarak buatan.
- Tidak ada migrasi/schema baru: tabel tahap 4 sudah cukup, **10 tabel/91 kolom**.

## File baru

```text
app/Controllers/QueueController.php
app/Helpers/QueueRules.php
app/Models/QueueRepository.php
app/Services/QueueService.php
app/Views/queues/{booking,history,detail,operations,error}.php
app/Views/partials/booking-link.php
public/assets/css/queues.css
tests/{queue_support,queue_fixture,queue_unit,queue_database}.php
tests/{queue_http,queue_browser}.py
docs/{QUEUES,STAGE-5}.md
```

## File diperbarui

```text
app/DataStructures/README.md
app/Services/DashboardService.php
app/Views/auth/form.php
app/Views/dashboard/overview.php
app/Views/layouts/dashboard.php
app/Views/pages/{home,about,structures,services,facility-detail}.php
public/index.php
database/sehat_akses.sql  # komentar tahap/kontrak saja, bukan perubahan definisi schema
tests/{diagnose,catalog_unavailable}.php
README.md
DEPLOYMENT.md
docs/{ARCHITECTURE,AUTHENTICATION,DATABASE,CATALOG,DATA_STRUCTURES,DATA_POLICY,TESTING}.md
```

Hasil screenshot/log/session tetap di storage privat, bukan aset publik atau
kredensial yang di-commit. Tidak membuat repo Git/commit/push/deployment baru.
Tidak menyalin proyek ke htdocs atau mengubah database XAMPP pengguna secara otomatis.

## Aturan penting

Kuota = menunggu + dipanggil + selesai; batal membebaskan kuota tetapi nomor
tidak diulang. Setelah selesai, pasien boleh book lagi jika masih ada kuota
(maksimum satu **aktif**, bukan satu sepanjang hari). Nomor berlaku hanya pada
fasilitas/layanan/tanggal, bukan global. Antrean lampau tidak otomatis expired.

State hanya menunggu→dipanggil→selesai atau menunggu→dibatalkan. Pasien bisa cancel
menunggu hari ini/mendatang; petugas hanya mengubah hari ini. Tanggal lain
read-only. Admin tidak menjadi operator/pasien. Deaktivasi menutup booking/call
baru, tetapi cleanup/completion tetap tersedia sesuai state/tanggal/otorisasi.
Tidak ada estimasi waktu tunggu, jadwal buka atau panggilan ke fasilitas nyata.

Semua rincian locking, API, error, audit, retry, kompleksitas dan batas idempotensi
di `QUEUES.md`. Biaya dequeue O(1) tidak menjadikan query + pembangunan Queue
O(W), lock, transaksi atau keseluruhan fitur O(1). Semua tanggal service yang
sama diserialisasi untuk dataset akademik kecil; bukan klaim throughput production.

## Hasil pengujian aktual

| Pemeriksaan | Hasil |
| --- | --- |
| Lint seluruh PHP / parse Python suite | 96/96 + 8/8 file |
| Unit tanggal/status/Queue FIFO | 23/23 |
| Database queue, rollback dan retry | 30/30 pada preview dan 30/30 fresh tahap 5 |
| HTTP antrean nyata | 80/80 subfolder + 80/80 public root |
| Browser native form antrean | 64/64 per pola instalasi |
| Responsive/form checks antrean dalam browser suite | 6 tampilan/state × 4 viewport × 2 assertions, termasuk label dan tombol 44px |
| Responsive regresi umum | 104/104 |
| Schema full tahap 5 vs migrated tahap 4 | 91 definisi kolom sama, tanpa migrasi |
| Constraint DB regresi | 19/19 pada preview dan fresh tahap 5 |

HTTP memakai session/koneksi terpisah, bukan satu session file lock:

- 8 permintaan, kapasitas 3: tepat 3 commit + 5 konflik, nomor 1..3 unik/counter 3.
- 8 permintaan, kapasitas 8: semuanya commit, nomor 1..8 unik/counter 8.
- Akun pasien sama di dua session: tepat satu booking aktif dan satu nomor.
- Dua petugas call/finish: tepat satu commit dan satu 409.
- Cancel-vs-call: satu transisi menang, tidak menimpa state yang sudah berubah.
- Edit kapasitas admin bersamaan: urutan audit/service lock konsisten, tidak ada
  booking setelah penurunan jika slot sudah habis; history tidak dihapus.
- Front dibatalkan/replay intent, skip FIFO, owner lain, role lain, assignment
  direvoke dan tanggal operasi lain ditolak. CSRF/confirm/ID/array input turut diuji.

Fault PDO memakai trigger unik test-only, membuktikan booking (termasuk counter),
call, cancel dan finish rollback jika audit gagal. Kode deadlock 1213 disuntikkan
untuk menguji retry dua kali lalu sukses tanpa gap, dan kegagalan menetap berhenti
di tiga percobaan. Ini bukan reproduksi semua pola deadlock aktual.

Browser memakai native form tanpa intercept: login → booking #1 → cancel →
booking #2 → petugas call/finish → receipt pasien terbarui; nilai status/counter
dibaca balik dari DB. Screenshot booking/history/receipt/staff/error pada 375 dan
1440px disimpan privat; overflow/label/tombol diuji juga di 768×1024 dan 812×375.
Error server memfokuskan ringkasan. Tidak ditemukan JS exception/CSP violation
pada flow yang diperiksa.

Regresi lulus: fondasi 23/23, katalog unit 20/20, struktur data 36/36, transaksi
katalog 12/12, undo 23/23, seeder/limiter 9/9, HTTP katalog 122/122, struktur/undo
50/50, auth 38/38 dan publik 15/15 **per pola instalasi**. Fault katalog/struktur/
antrean 22/22, auth 3/3, direktori 1/1; interaksi katalog/peta/undo 26/26. Live OSM
18/18 ubin setelah consent, nol marker seed. Tidak ada klaim audit Lighthouse
halaman antrean atau benchmark performance/load pada tahap ini.

SQL penuh diimpor terpisah ke `sehat_akses_stage5_auth_test`; definisi kolom sama
dengan DB preview `sehat_akses_auth_test` yang sudah melalui migrasi tahap 4.
Schema parity mengabaikan urutan fisik/counter auto-increment. Semua fixture baru
dan trigger dibersihkan; preview tidak menyediakan akun manual berpassword bawaan.
Catatan uji/harness dan perintah ada di `TESTING.md`.
Pemeriksaan penutup pada kedua DB: 3 fasilitas, 10 kategori, 5 layanan, 3 edge;
0 user, antrean, counter, activity log, koordinat fasilitas dan trigger test tersisa.

## Melihat fitur / instalasi

- Fresh: SQL lengkap ke DB kosong, tanpa migrasi tambahan.
- DB tahap 4 → tahap 5: update source/aset saja, **tidak ada migrasi 005**.
- DB tahap 3: backup, impor `004_undo.sql` sekali, update source/aset. Tahap 1/2
  mengikuti urutan README. Jangan reimport SQL penuh ke database berisi data.
- Pasien: masuk → `/layanan` → Ambil antrean simulasi; sidebar **Antrean saya**.
- Petugas: masuk → sidebar **Operasional antrean**, hanya layanan penugasan.
- Akun admin/petugas manual melalui seeder CLI dengan DEMO_PASSWORD pilihan sendiri;
  tidak ada akun test yang sengaja ditinggalkan. Seeder tidak mereset password lama.
- Preview lokal `http://127.0.0.1:8086/sehat-akses/layanan`, bukan deployment publik.
  Proses preview perlu tetap berjalan; instalasi XAMPP htdocs tetap manual.

## Yang belum selesai

Tahap 6: CRUD akun/penugasan, ubah profil/password dan penyempurnaan dashboard.
Tahap akhir: hardening/retensi/backup dan hosting yang benar-benar diuji. Belum ada
email/reset/MFA, notifikasi, realtime, jadwal/hari libur, estimasi tunggu, priority/
multi-counter, recall/no-show/auto-expiry, limiter booking khusus atau idempotency-key
transport umum. Antrean tidak mendukung undo; undo katalog tetap dibatasi tahap 4.
Semua tetap simulasi akademik tanpa dataset fasilitas nyata atau deployment publik.
