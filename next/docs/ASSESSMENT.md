# Bukti implementasi Struktur Data untuk penilaian

Dokumen teknis terpisah dari antarmuka produk. Nama fitur di aplikasi menggunakan
bahasa pengguna; implementasi enam materi di bawah tetap dijalankan oleh fitur,
bukan diganti tampilan statis. Lihat juga [STRUCTURES.md](STRUCTURES.md) untuk
kontrak operasi, kompleksitas, dan batas implementasi.

## Pemetaan fitur → implementasi → pengujian

Semua path kode berikut relatif terhadap folder `next/`.

| Materi | Nama fitur di UI | Implementasi yang dapat diperiksa | Bukti pengujian |
|---|---|---|---|
| Stack | Aktivitas & Undo | `src/domain/structures/stack.ts`; `pendingStack` / `selectUndo` di `src/domain/undo.ts`; `undoCatalog` di `src/services/catalog.ts` | `tests/structures.test.ts`: LIFO, underflow, 1000 operasi; `tests/integration.test.ts`: undo berantai, pemilik, versi, perubahan admin lain |
| Queue | Antrean Pasien | `src/domain/structures/queue.ts`; `nextWaiting` di `src/domain/queue.ts`; `callNext` di `src/services/queues.ts` | `tests/structures.test.ts`: FIFO/head/tail; `tests/domain.test.ts`: pemilihan seluruh antrean; `tests/integration.test.ts`: penugasan, pemanggilan, kuota dan concurrency |
| Linked List | Pencarian Fasilitas & Layanan | `src/domain/structures/linked-list.ts`; `directory` di `src/domain/catalog.ts`; `readDirectory` di `src/server/catalog-read.ts` | `tests/structures.test.ts`: operasi node; `tests/domain.test.ts`: pencarian nama fasilitas ATAU layanan, filter, paginasi; `tests/postgres.test.ts`: pencarian dari row SQL |
| Tree | Kategori Layanan | `src/domain/structures/tree.ts`; `categoryTree` / `assertCategoryParent` di `src/domain/catalog.ts`; penyimpanan kategori di `src/services/catalog.ts` | `tests/structures.test.ts`: child-before-parent, orphan, siklus, kedalaman; `tests/integration.test.ts`: pemindahan kategori ke keturunan ditolak |
| Recursion | Susunan Kategori Layanan | `src/domain/structures/recursion.ts`; pemanggilan diri pada traversal/search; `categoryOutline` di `src/domain/catalog.ts` | `tests/structures.test.ts`: preorder/postorder/search, penjagaan siklus, batas kedalaman 64; `tests/postgres.test.ts`: outline dari row SQL |
| Graph | Hubungan Fasilitas | `src/domain/structures/graph.ts`; `exploreRelationships` di `src/domain/relationships.ts`; `readAdminGraph` di `src/server/structure-read.ts` | `tests/structures.test.ts`: BFS/DFS, arah, siklus, vertex terisolasi, bobot; `tests/postgres.test.ts`: traversal dari hubungan SQL |

## Jalur eksekusi yang tetap aktif

1. **Undo:** halaman `/aktivitas` memanggil `pendingStack` untuk memilih perubahan
   milik admin dari yang terbaru. POST `undo` tetap masuk ke `undoCatalog` dan
   `selectUndo`, dengan pemeriksaan versi/snapshot dalam transaksi. Mengganti
   judul/tombol tidak mengubah urutan LIFO atau memperluas hak pemulihan.
2. **Antrean:** tombol **Panggil pasien berikutnya** tetap POST ke aksi `panggil`.
   `callNext` mengambil antrean terurut lalu `nextWaiting` membangun Queue,
   memeriksa `front`, dan melakukan `dequeue`. Pasien tidak dipilih sewenang-wenang.
3. **Pencarian:** query → `readDirectory` → `directory` → append node ke LinkedList
   → `searchAll` berdasarkan nama fasilitas/layanan dan filter → paginasi hasil.
4. **Kategori:** `Tree.fromRows` membangun hubungan parent/child dari database.
   `categoryOutline` memanggil `Recursion.preorder` untuk path kategori; proses
   simpan tetap menolak parent yang membentuk siklus atau melampaui batas kedalaman.
5. **Hubungan:** pilihan **Hubungan langsung dulu** tetap mengirim nilai
   `bfs`; **Telusuri per rangkaian** tetap mengirim `dfs`. `Graph.bfs`
   menggunakan Queue; `Graph.dfs` menggunakan Stack. Hasil bukan klaim rute jalan,
   fasilitas terdekat, atau hubungan rujukan resmi.
6. **Ringkasan:** URL lama `/struktur-data` tetap admin-only dan tetap memanggil
   `readAdminStructures`. Judulnya kini **Ringkasan pengelolaan**; hasil kategori
   dan jumlah perubahan tampil secara natural. Perhitungan preorder/postorder
   tetap ada di read service, tetapi rincian teknisnya tidak ditampilkan di UI.

## Contoh yang dapat dijelaskan kepada dosen

- Stack: dorong A, B, C → pemulihan pertama C, lalu B, lalu A. Domain juga
  membatasi aktor, jenis perubahan, dan versi; bukan sekadar membalik array UI.
- Queue: masukkan tiket 001, 002, 003 → pemanggilan 001 dahulu. Intent untuk
  memanggil 002 saat 001 masih terdepan ditolak.
- Linked List: tiga node fasilitas; kata kunci yang hanya ada di layanan node
  kedua tetap menemukan node kedua melalui `searchAll`.
- Tree + Recursion: kategori Umum → Pemeriksaan → Konsultasi menghasilkan path
  bertingkat. Memindahkan Umum ke Konsultasi ditolak sebagai siklus.
- Graph: A→B, A→C, B→D dengan urutan edge tersebut. BFS menghasilkan A,B,C,D;
  DFS menghasilkan A,B,D,C. Lihat pengujian untuk urutan deterministik dan siklus.

Contoh tersebut ilustrasi algoritma, **bukan data fasilitas nyata**. Jalankan
fixture lokal terisolasi; jangan membuat hubungan/layanan palsu pada staging
untuk keperluan presentasi. Katalog staging dapat memiliki fasilitas tanpa edge
atau tanpa layanan terverifikasi, sehingga pengujian fixture diperlukan.

## Cara membuktikan dan mengulang

```powershell
# Jalankan dari sehat-akses/next (dependency sudah terpasang)
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
```

- `npm test`: unit struktur/domain, PostgreSQL fixture, transaksi Prisma,
  race/rollback, serta label presentasi. Nama teknis tetap dipakai di kode/test.
- `test:e2e`: server production lokal + PostgreSQL terisolasi; login normal,
  booking/pemanggilan/selesai, update dan undo, guard tiga role. Browser memeriksa
  label natural, kedua pilihan penelusuran, sidebar, overflow, dan aksesibilitas
  dasar pada empat viewport. Hasil terbaru: [TESTING.md](TESTING.md).
- Tidak ada migrasi, perubahan skema, penulisan data katalog staging, atau
  perubahan algoritma backend untuk penyempurnaan istilah UI ini.
- Folder `docs/`, `tests/`, dan `scripts/` tidak dipublikasikan oleh `.vercelignore`.
  Bagikan source dan dokumen ini secara terpisah kepada dosen, tanpa file `private/`
  atau credential. Halaman penilaian tidak perlu ditambahkan ke navigasi pengguna.
