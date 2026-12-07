# Panduan target deployment Neon + Vercel

**Status terkini dan bukti verifikasi: [STATUS.md](STATUS.md).** Fitur utama telah
diimplementasikan. Jangan menyamakan build/unit lokal dengan deployment online.
Tidak ada credential yang perlu dikirim ke chat. Proyek aplikasi lain tidak boleh
diubah untuk menyediakan database atau hosting Sehat Akses.

## 1. Gerbang sebelum staging/production

Implementasi dan uji staging aktual tercatat pada [STATUS.md](STATUS.md).
Checklist ini tetap template untuk **setiap** cutover production baru; jangan
menandai backup/restore/akun pengelola/approval data selesai hanya karena staging
akademik telah online. Staging yang sudah diuji: https://sehat-akses-staging.vercel.app/.

- [ ] Login/registrasi pasien, logout POST, CSRF/Origin, limit abuse persisten.
- [ ] Session opaque random di cookie HttpOnly/Secure/SameSite=Lax; DB hanya hash.
  Rotasi/login/logout, idle 30 menit, absolut 8 jam; role/status/version aktual.
- [ ] Tiga dashboard dan semua fitur utama parity dengan audit PHP.
- [ ] Admin-only CRUD/akun/penugasan/laporan/struktur/Graph/undo di server.
- [ ] Patient ownership, petugas assignment, reauth dan admin terakhir terlindungi.
- [ ] Booking/kuota/nomor monotonic/FIFO/one-called/cancel dan audit atomik,
  retry serialization yang bounded serta uji race multi-koneksi.
- [ ] Kuota internal tidak diklaim sebagai kapasitas/nomor resmi fasilitas;
  nama pasien hanya ke pemilik/admin/petugas sesuai assignment. Kondisi staging
  terkini: [15 pendaftaran internal/layanan/hari](INTERNAL-QUEUES.md).
- [ ] Undo hanya update sendiri, snapshot/intent/version dan predecessor chain.
- [ ] CSRF/IDOR/role spoof/XSS/secret leakage/DB fault/404/405/mobile/keyboard lolos.
- [ ] Rencana data disetujui, dry-run import dan rekonsiliasi hasil selesai.
- [ ] Akun/password DEMO lama tidak bisa dipakai publik; admin diprovisi privat.
- [ ] CSP Next + Leaflet diverifikasi; ubin otomatis hanya pada `/peta`, atribusi
  dan pemberitahuan koneksi pihak ketiga tetap tersedia (keputusan 6 Desember).

## 2. Siapkan Neon

1. Login sendiri ke `https://console.neon.tech/`, buat project PostgreSQL pada
   plan gratis yang tersedia; periksa kuota terkini. Jangan aktifkan upgrade atau
   menerima biaya di luar persetujuan. Pilih region dekat function Vercel.
2. Buat branch **staging khusus Sehat Akses**. Jangan gunakan database aplikasi lain.
3. Dialog **Connect**, pilih role/database. Salin connection string privat:
   - **Pooled** (hostname biasanya mengandung `-pooler`) → `DATABASE_URL` runtime.
   - **Direct**, pooling dimatikan → `DIRECT_URL` migrasi.
4. Sertakan TLS `sslmode=require` (atau verify-full). Adapter runtime tetap
   memverifikasi sertifikat; tidak memakai `rejectUnauthorized:false`.
5. Role migrasi perlu CREATE/ALTER pada skema sendiri. Role runtime idealnya hanya
   SELECT/INSERT/UPDATE/DELETE dan USAGE sequence, tanpa DDL. Periksa dukungan
   role sesuai plan; jangan memakai credential aplikasi lain atau root.

## 3. Environment

| Variable | Lokal | Staging/production |
|---|---|---|
| `APP_URL` | `http://localhost:3000` | URL HTTPS deployment/domain yang benar |
| `DATABASE_URL` | PostgreSQL development/Neon branch | Neon pooled, TLS, runtime role |
| `DIRECT_URL` | Direct URL branch sama | Direct URL untuk proses migrasi terkontrol |
| `AUTH_SECRET` | Random privat ≥32 byte | Random berbeda per environment; tanda tangan formulir |
| `APP_ENV` | `local` | `production`; jangan izinkan localhost DB di Vercel |
| `APP_TIMEZONE` | `Asia/Jakarta` | `Asia/Jakarta` |

Tidak ada variable database/token yang memakai prefix `NEXT_PUBLIC_`. Leaflet/OSM
tidak membutuhkan API key. Next runtime dan Prisma CLI membaca `.env.local`
di folder `next/`, bukan file PHP. Isi melalui editor privat atau Vercel Settings,
bukan parameter CLI yang muncul di history/chat. Jangan paste isi connection URL.

Preview Vercel **tidak** boleh memakai DB production: gunakan branch Neon terpisah.
Sesuaikan `APP_URL` persis origin yang digunakan untuk validasi mutation/auth;
deployment preview dengan origin berbeda perlu env masing-masing, bukan wildcard.

## 4. Migrasi skema (database kosong)

Di `sehat-akses/next` setelah private env siap:

```powershell
npm.cmd ci
npm.cmd run db:validate
npm.cmd run db:status
npm.cmd run db:deploy
npm.cmd run db:generate
```

`prisma migrate deploy` memakai `DIRECT_URL`. Jalankan dari proses migrasi
terkontrol sebelum traffic, **bukan** otomatis di setiap request atau build preview.
Perintah migrate yang menghubungi database ditolak bila `DIRECT_URL` belum diisi.
`npm run build` tidak melakukan migrate/seed atau membuka koneksi DB.
Build tidak perlu credential DB; aplikasi melaporkan unavailable jika belum ada.

SQL initial + invariants membuat 11 tabel/97 kolom, 10 domain lama dan session.
`db push` tidak menjaga manual indexes/CHECK; jangan dipakai sebagai pengganti.
Backup dahulu sebelum migrasi susulan. Jangan mengulang initial dengan SQL editor
setelah Prisma mencatat migration; jangan `reset`, DROP, TRUNCATE atau overwrite.

## 5. Cutover katalog MySQL

SQL MySQL `../database/sehat_akses.sql` hanya seed tiga fasilitas DEMO, **bukan**
backup data lokal enam fasilitas. Jangan mengimpor seed seolah seluruh data telah
dipindahkan. Tooling katalog sudah ada; akun/riwayat tetap di sumber, tidak dibawa
otomatis ke hosting publik. Ini menghindari publikasi identitas/password DEMO.

### Transfer katalog saja (jalur yang diimplementasikan)

```powershell
# Sumber lokal dipilih eksplisit. Tidak membaca .env PHP/InfinityFree.
# SOURCE_MYSQL_HOST=127.0.0.1, SOURCE_MYSQL_PORT=3307,
# SOURCE_MYSQL_USER / SOURCE_MYSQL_PASSWORD melalui environment privat.
npm.cmd run data:export -- sehat_akses_auth_test private/catalog-retained-20261204.json

# Dry-run: validasi saja, tidak membuka koneksi tujuan.
npm.cmd run data:import -- private/catalog-retained-20261204.json

# HANYA setelah migrasi ke branch baru dan semua 11 tabel kosong.
# DIRECT_URL privat menunjuk branch tujuan, bukan database aplikasi lain.
npm.cmd run data:import -- private/catalog-retained-20261204.json --apply-empty-database
```

Export menggunakan transaksi read-only dengan consistent snapshot, field katalog
allowlist; file dibuat eksklusif (tidak menimpa backup). Import memeriksa ID,
referensi, siklus/depth kategori, DEMO/evidence, case-fold, koordinat dan waktu.
Import atomik menolak tujuan berisi data apa pun; tidak reset/overwrite. Sequence
diselaraskan setelah ID eksplisit. Sumber MySQL tidak dimutasi. Export privat
diabaikan Git/Vercel; jangan taruh di public atau kirim ke chat.

Snapshot lokal terakhir: 6 fasilitas, 10 kategori, 5 layanan, 3 hubungan. Tidak
menambah draft 425 yang telah dihapus, maupun layanan/jam/koordinat fiktif pada
fasilitas nyata. Periksa ulang sumber sebelum final cutover.

### Provisioning admin pertama

Isi `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` privat melalui process environment
atau file env lokal terabaikan. Password harus unik dan bukan credential lama.

```powershell
npm.cmd run admin:create -- --create-first-admin
```

Command menolak bila sudah ada admin. Tidak ada HTTP setup endpoint, akun/password
bawaan, provisioning otomatis saat build, atau credential dalam output. Buat
Petugas/penugasan melalui akun Admin yang telah diverifikasi. Jangan menyimpan
`ADMIN_PASSWORD` sebagai environment runtime Vercel; hapus dari proses provisioning
setelah dipakai. Uji akun staging tidak dipromosikan sebagai akun production.

### Bila kelak perlu akun/riwayat (belum ada importer massal)

Perlu keputusan dan prosedur tambahan yang diterapkan serta diuji:

1. Pilih dengan pengelola: katalog saja, atau akun/penugasan/riwayat/audit juga.
   Jangan memindahkan identitas pasien/akun tanpa kebutuhan yang jelas.
2. Backup privat di luar repo/public. Export MySQL **read-only**, snapshot konsisten,
   dengan DB yang dipilih eksplisit. `sehat_akses_auth_test` bukan disposable.
3. Dry-run validator: field allowlist, ID positif dalam signed bigint PostgreSQL,
   boolean/enum, referensi, unique case-folded, sumber/koordinat, kategori ≤64,
   duplicate booking aktif dan single-called; jangan memperbaiki fakta otomatis.
4. DATETIME MySQL disimpan sebagai **Asia/Jakarta**. Konversi `+07:00` → TIMESTAMPTZ
   sekali saja. `queue_date`/`counter_date` adalah DATE, tidak digeser zona waktu.
5. Jangan import `parent_scope`/`active_user_id`: diganti expression/partial indexes.
   Jangan import session PHP. Bersihkan/abaikan limiter lama pada DB **tujuan baru**,
   tanpa menghapus limiter/data pada database sumber.
6. Akun: hash bcrypt PHP `$2y$` memerlukan verifier port yang diuji (atau reset
   password terkontrol). Jangan buat akun default dengan password publik.
   Snapshot undo format PHP tidak langsung kompatibel model camelCase/timestamps;
   preserve audit historis, nonaktifkan flag reversible historis sampai converter
   teruji. Jangan menghapus log/menyatakan undo histori bisa dipakai begitu saja.
7. Import ke branch **kosong**, transaksi data sesuai dependency: users/facilities,
   kategori parent-before-child, services, counters/queues, logs/connections/staff.
   Data real tanpa sumber/layanan/koordinat tetap kosong, tidak ditambahi DEMO.
8. ID eksplisit **tidak menaikkan sequence** PostgreSQL. Untuk tiap tabel ID:

   ```sql
   SELECT setval(pg_get_serial_sequence('facilities','id'),
                 COALESCE((SELECT MAX(id) FROM facilities),1),
                 EXISTS(SELECT 1 FROM facilities));
   ```

   Jalankan padanan untuk seluruh tabel ber-ID, bukan hanya facilities.
   Rekonsiliasi counter dengan nomor tertinggi termasuk canceled, bukan MAX+1
   tanpa lock. Jangan mengurangi counter historis.
9. Rekonsiliasi row counts/ID/FK/flags sumber/uniqueness/sequence, test login dan
   semua flow tiga role. Freeze write sumber saat final cutover agar tidak kehilangan
   perubahan. Sumber tetap disimpan; rollback menggunakan snapshot/branch, bukan reset.

PostgreSQL `lower()` tidak identik accent-insensitive collation MySQL `unicode_ci`;
collision/normalisasi nama/email harus direview pada dry-run, tidak diam-diam diubah.

## 6. Konfigurasi proyek Vercel (sesudah gerbang terpenuhi)

1. Gunakan repository privat yang tidak berisi `.env`, dump, session/log, atau
   credential hosting lama. Jangan mengunggah keseluruhan folder kerja lain.
2. Import repository → **Framework: Next.js**.
3. **Root Directory:** `sehat-akses/next` jika repo berisi folder `sehat-akses`, atau
   `next` jika root repo adalah folder Sehat Akses. Pastikan `package.json` yang dipakai benar.
4. Node.js **24.x** atau versi kompatibel teruji; install `npm ci`; build
   `npm run build`; output biarkan default Next (bukan static export).
5. Isi env Preview dengan Neon staging. Isi env Production hanya setelah cutover.
   Jangan menaruh URL DB/token dalam `vercel.json`, build log atau client props.
6. Jalankan migrasi direct terkontrol; baru deploy **staging**. Tanpa account demo
   publik, jalankan HTTP/browser smoke, auth/CSRF/scopes dan test multi-koneksi.
7. Verifikasi HTTPS, cookie Secure, redirects/403/404/405, storage privat tidak
   terunduh, OSM otomatis/attribution dan tampilan 375/768/1440px.
8. Promosikan production hanya jika hasil aktual tercatat dan semua checkbox selesai.

Tidak perlu Docker, container PHP, XAMPP aktif, Apache `.htaccess`, atau Redis
untuk arsitektur Next ini. PostgreSQL menyimpan session dan limiter; tidak ada
ketergantungan ke file session PHP di filesystem ephemeral Vercel.

## 7. Operasional

- Tinjau limit Neon/Vercel gratis, cold-start/connection cap, retensi limiter/session
  dan audit sebelum trafik publik. Demo bukan jaminan hosting production medis.
- Error respon generik. Log hanya kode/request ID aman, bukan SQL/DSN/password/hash.
- Backup database dan uji restore di branch uji. Credential pernah terekspos harus
  dirotasi; mengganti URL aplikasi tidak mencabut password lama.
- Kriteria berhasil: fitur diuji di URL hasil deployment sebenarnya, bukan hanya
  `next build` lulus, panel akun dibuat, atau nama domain sudah terdaftar.
