# Tahap 4 — Enam struktur data dan undo terbatas

Catatan historis: sejak [penyesuaian SmartBin batch 1](SMARTBIN-BATCH-1.md),
halaman bukti dan Graph yang disebut publik pada hasil tahap ini sudah menjadi
**khusus admin**, dengan URL sama. Class dan integrasi fiturnya dipertahankan.

## Hasil

- Implementasi PHP OOP Stack, Queue, LinkedList, Tree, Recursion dan adjacency-list
  Graph; Node/TreeNode menyimpan tautan nyata, bukan pembungkus Spl container.
- LinkedList benar-benar menjalankan filter direktori; Tree/rekursi membangun
  outline, mencari kategori, dan memvalidasi parent/topology write.
- Graph membaca fasilitas dan edge DB, menampilkan adjacency serta BFS/DFS;
  Queue dipakai BFS, Stack dipakai DFS. Edge seed tetap DEMO, jarak NULL.
- Halaman publik `/struktur-data` dan `/hubungan` memperlihatkan output dari DB.
- Admin `/kelola/aktivitas`: 50 log akun sendiri, Stack kandidat, snapshot dan
  checkbox konfirmasi. POST undo memulihkan update fasilitas/layanan milik sendiri
  secara atomik dengan audit, bukan sekadar membuang log.
- ID intent + kunci aktor/row + expected version + snapshot menolak replay,
  skip-puncak, data stale dan perubahan admin lain. Versi row selalu naik;
  expected predecessor mendukung undo berurutan tanpa mengganti snapshot asli.
- Migrasi aditif 004 menambah undo_expected_version; SQL lengkap diperbarui,
  log historis tidak diaktifkan sebagai undo. Jumlah tabel tetap sepuluh.
- Dokumentasi API, kompleksitas termasuk SQL/output/ruang, batas skala, integrasi
  dan kontrak undo lengkap di `DATA_STRUCTURES.md`.

**Queue tahap ini untuk BFS, belum booking/panggil antrean pasien.** Undo hanya
update fasilitas/layanan: tidak untuk hapus, tambah, kategori, auth, akun atau antrean.

## File baru

```text
app/DataStructures/{Node,Stack,Queue,LinkedList,TreeNode,Tree,Recursion,Graph}.php
app/Services/{CategoryService,AdminActivityService,UndoService,FacilityGraphService}.php
app/Controllers/{ActivityController,StructureController}.php
app/Views/admin/activity.php
app/Views/pages/{structures,graph}.php
database/migrations/004_undo.sql
tests/{structures,undo_database,structure_fixture}.php
tests/structures_http.py
docs/{DATA_STRUCTURES,STAGE-4}.md
```

## File diperbarui

```text
app/DataStructures/README.md
app/Services/{CatalogService,DirectoryService,DashboardService}.php
app/Models/{CatalogRepository,Facility}.php
app/Views/layouts/{public,dashboard}.php
app/Views/pages/{home,about,facilities,facility-detail}.php
app/Views/admin/{catalog-list,catalog-delete}.php
public/index.php
public/assets/css/catalog.css
database/sehat_akses.sql
tests/{catalog_fixture,catalog_unavailable,diagnose}.php
tests/{catalog_browser,browser_smoke}.py
README.md
DEPLOYMENT.md
docs/{ARCHITECTURE,AUTHENTICATION,DATABASE,CATALOG,DATA_POLICY,TESTING}.md
```

Session/log/screenshot hasil uji berada di storage privat dan bukan aset publik.
Tidak membuat Git repository, commit, push, akun demo permanen, atau deployment.

## Hasil uji nyata

| Uji | Hasil akhir |
| --- | --- |
| Lint PHP / parse Python | 82/82 + 6/6 file |
| Unit enam struktur + CategoryService | 36/36 |
| Undo PDO / rollback audit | 23/23 |
| HTTP struktur/undo | 50/50 subfolder + 50/50 public root |
| Responsive 26 halaman × 4 viewport | 104/104 |
| Browser native update/undo + regresi peta/form | 26/26 tiap pola instalasi |
| Lighthouse struktur / graph | Masing-masing 100 accessibility / 100 best practices / 100 SEO |
| Schema fresh, synthetic tahap3+004, migrated preview | 91 definisi kolom sama, 10 tabel; 19/19 constraint tiap DB |
| Migrasi log historis | Data tetap utuh, undo tidak diaktifkan |

Regresi: fondasi 23/23, katalog unit 20/20, transaksi katalog 12/12, seeder/limiter
9/9, HTTP katalog 122/122 tiap pola, auth 38/38 tiap pola, publik 15/15 tiap pola,
fault katalog/struktur/undo 13/13, auth 3/3 dan direktori 1/1. Live OSM setelah
consent: 18/18 ubin termuat, seed tanpa marker.

Race memakai session admin berbeda: duplicate undo hanya satu commit; stale
update-vs-undo satu commit dan satu 409. Uji trigger membuktikan restore, versi,
undone_at dan audit rollback jika audit insert gagal. Pengujian ini tidak membuktikan
nomor antrean pasien transaksional—service tersebut belum dibuat.

Lingkungan, cara menjalankan, perbaikan harness selama test, serta batas klaim
tercantum di `TESTING.md`. Hasil lokal bukan bukti hosting publik atau pengujian
load production. Seed tetap 3 fasilitas, 10 kategori, 5 layanan DEMO tanpa
alamat nyata, koordinat, telepon, jam buka atau jarak rekaan.
Pemeriksaan penutup preview: 3 fasilitas, 10 kategori, 5 layanan, 3 edge;
0 user, antrean, activity log, fasilitas berkoordinat, dan trigger fault tersisa.

## Instalasi dan melihat hasil

- Instalasi baru: impor `database/sehat_akses.sql` pada DB kosong; tanpa migrasi.
- DB tahap 3: backup lalu impor **hanya** `database/migrations/004_undo.sql` sekali.
  Tahap 1/2 harus menerapkan migrasi sebelumnya berurutan sesuai README.
- Preview lokal: `http://127.0.0.1:8086/sehat-akses/struktur-data` dan `/hubungan`.
  Ini bukan URL publik dan proses preview mungkin perlu dijalankan ulang.
- Aktivitas: login admin → sidebar **Aktivitas & undo**. Tidak ada password default;
  akun manual perlu seeder CLI dengan DEMO_PASSWORD pilihan pengguna (README).

## Belum selesai / tahap berikutnya

Tahap 5: booking pasien, kapasitas dan counter/nomor unik transaksional,
pemanggilan FIFO, transisi status, riwayat dan pembatasan petugas saat write.
CRUD akun/penugasan, ubah profil/password, verifikasi/reset email, MFA, data nyata
dan deployment tetap belum tersedia. Graph belum punya CRUD edge/shortest-path.
Undo tidak menyediakan redo, force-undo, skip/discard/rebase puncak yang konflik;
puncak konflik dapat menghalangi kandidat lama. Dataset akademik kecil, semua
fasilitas aktif dibaca ke memori untuk LinkedList. Tidak ada klaim optimasi skala besar.
