# Struktur data akademik — implementasi dan integrasi tahap 4

Semua class di `app/DataStructures/` memakai namespace `App\DataStructures`,
autoload lokal dan PHP OOP. Tidak memakai SplStack/SplQueue, framework, atau
array_shift sebagai implementasi Queue. Database tetap sumber data persisten;
node hanya hidup selama request/transaksi. Array masih dipakai secara wajar untuk
hasil PDO, children, adjacency list, indeks, dan output—bukan mengganti tautan node.

## API dan kompleksitas class

Notasi: n jumlah item, C kategori, H tinggi tree, V vertex, E edge. Biaya berikut
menganggap akses hash dan nilai berukuran tetap; tidak mencakup SQL/render/teks.

| Class | Representasi dan operasi | Waktu | Ruang |
| --- | --- | --- | --- |
| Stack | Node `value/next`, pointer top; push/pop/peek/isEmpty/count | O(1) | O(n) node; tambahan O(1) per operasi |
| Stack | getAll (top dahulu) | O(n) | O(n) output |
| Queue | Node, head **dan** tail; enqueue/dequeue/front/isEmpty/count | O(1) | O(n) node |
| Queue | getAll (front dahulu) | O(n) | O(n) output |
| LinkedList | head/tail, append/prepend/isEmpty/count | O(1) | O(n) node |
| LinkedList | search/searchAll/delete/traverse/getIterator | O(n) worst case | search/delete O(1) ekstra; hasil traverse/searchAll O(n) |
| Tree | fromRows: indeks ID, attach children, validasi preorder | O(C) | O(C) nodes/indeks/validasi |
| Tree | find/containsInSubtree/insert | O(C) worst case | O(C) validasi/output; stack panggilan O(H) |
| Recursion | preorder/postorder/search; **pemanggilan diri sendiri nyata** | O(C) worst case | call stack O(H), seen O(C), output traversal O(C) |
| Graph | addVertex/addEdge | O(1) expected | total adjacency O(V+E) |
| Graph | BFS dengan Queue, DFS iteratif dengan Stack | O(V+E) untuk komponen terjangkau | BFS O(V), DFS O(V+E) tambahan worst case |

DFS menandai seen ketika pop; frontier dapat memuat vertex duplikat sebelum
dikunjungi, sehingga batas ruang yang aman O(V+E), bukan hanya O(V). Satu vertex
tetap hanya masuk hasil sekali. BFS menandai saat enqueue sehingga tidak mengganda.
getAll/traverse menghasilkan nilai, bukan node internal. pop/peek/dequeue/front
kosong melempar UnderflowException; null boleh disimpan. LinkedList search null
bisa berarti tidak ditemukan **atau** nilai null; gunakan predicate/searchAll bila
perlu membedakan. delete hanya menghapus kecocokan pertama dan memperbaiki tail.

Tree memakai sentinel ID 0 yang bukan row database dan tidak masuk count kategori.
TreeNode.children menyimpan node children sesungguhnya. fromRows menolak ID
duplikat/nonpositif, orphan, self-parent dan siklus yang terlepas dari root.
Recursion membatasi depth 64 dari sentinel, mendeteksi node ganda/siklus; insert
memvalidasi topology usulan sebelum mengubah tree. TreeNode.attach/root ditujukan
untuk konstruksi/traversal internal, bukan API write katalog/database.

## Bukti penggunaan pada fitur

Sejak penyesuaian SmartBin batch 1, **`/struktur-data` dan `/hubungan` hanya
admin**, dirender dalam layout dashboard setelah AuthGuard. Guest 302 ke login,
pasien/petugas 403, termasuk HEAD; parameter role/user_id tidak mengubah hak akses.
URL lama dipertahankan, bukan duplikasi halaman. Operasi GET tetap read-only;
laboratorium enam tab dengan semua kontrol operasi masih rencana batch berikutnya.
Integrasi internal struktur data pada direktori, kategori, antrean dan undo tetap
berjalan; yang dibatasi adalah halaman pembuktiannya.

| Fitur/rute | Alur aktual |
| --- | --- |
| GET `/fasilitas` | PublicController → DirectoryService → Facility.active(PDO) → LinkedList.append → searchAll(predicate) → pagination |
| GET `/layanan`, form katalog | CatalogService.categoryOutline → CategoryService.tree → Tree.fromRows → Recursion.preorder → path/depth/parent_name |
| POST kategori buat/ubah | Transaksi mengunci kategori → CategoryService.assertParent → find/containsInSubtree → rebuild topology usulan, menolak siklus/depth |
| GET `/struktur-data?category_id=ID` | Hasil preorder/postorder dan Recursion.search pada tree dari DB; kategori hilang 404 |
| GET `/hubungan?facility_id=ID&algorithm=bfs` | FacilityGraphService membaca fasilitas/edge → Graph adjacency list → bfs → Queue.enqueue/dequeue |
| GET `/hubungan?algorithm=dfs` | Graph.dfs → Stack.push/pop, hasil kunjungan unik |
| GET `/kelola/aktivitas` | Guard admin → AdminActivityService.recent/pending → Stack.push/peek/getAll; hanya user_id aktor |
| POST `/kelola/aktivitas/undo` | Guard + CSRF + konfirmasi + ID intent → UndoService → Stack.peek/pop → pemulihan DB transaksional |

Direktori memuat semua fasilitas aktif; O(F) node, query sorting, pencocokan teks
UTF-8 dan array hasil tetap perlu memori/waktu. Literal `%`, `_`, `!` bukan wildcard.
mb_stripos case-insensitive tetapi tidak menjanjikan accent-insensitive collation
SQL. Layanan dan marker peta tetap memakai filter SQL; bukan semua pencarian diubah
menjadi LinkedList. Integrasi ini untuk dataset akademik kecil, bukan optimasi skala besar.

CategoryService melakukan sorting nama O(C log C × L) dengan biaya perbandingan
hingga L karakter; traversal O(C). Pembuatan path memerlukan total panjang output
P (worst case O(C×panjang path maksimum)), bukan biaya O(C) tanpa syarat. Validasi
write melakukan beberapa traversal/rebuild tetapi tetap linear setelah sorting.

Graph berarah, self-edge/edge ganda dan bobot nonpositif/nonfinite ditolak. Vertex
terisolasi tetap ditampilkan; BFS/DFS hanya mengikuti edge keluar dari titik awal.
Urutan kunjungan **bukan** jalur jalan atau rujukan medis. Seed edge DEMO tanpa
jarak; bobot NULL tidak dijadikan nol. Service tidak memakai bobot tanpa URL HTTPS
aman; URL valid bukan pembuktian isi sumber. Tidak ada shortest-path, geocoding,
CRUD edge, atau jarak buatan. Membaca graph terdiri beberapa SELECT, sehingga
snapshot tampilan dapat berbeda ketika admin sedang mengubah katalog; bukan
keputusan operasional/medis atau transaksi write.

## Undo: kontrak dan transaksi

**Didukung:** satu update fasilitas atau layanan milik admin aktif sendiri,
dicatat sesudah upgrade tahap 4, dengan LIFO di antara **aksi yang reversible**.
Auth/create/delete/kategori/akun/penugasan/antrean, log historis, dan log undo sendiri
tidak di-undo. Tidak ada redo, skip-puncak, paksa konflik, atau pemulihan row terhapus.

1. Guard memeriksa admin; POST wajib CSRF, checkbox konfirmasi dan log_id positif.
2. BEGIN; SELECT user FOR UPDATE, periksa role/status aktif lagi. CatalogService
   juga mengunci aktor sebelum write agar session berbeda milik admin yang sama
   diserialisasi di database, bukan hanya bergantung lock session PHP.
3. SELECT maksimum 100 kandidat milik aktor (`is_undoable=1`, `undone_at IS NULL`)
   terbaru, FOR UPDATE. Push dari terlama → Stack top terbaru. peek harus cocok
   dengan log_id intent; pop hanya memilih satu aksi, **belum menghapus row log**.
4. Kunci entity; periksa activity/entity allowlist, ID snapshot, versi expected,
   kolom editable dan created_at terhadap snapshot after. Perubahan eksternal yang
   tidak menaikkan versi pun ditolak jika state berbeda.
5. Ambil hanya kolom editable before, validasi ulang URL/tanggal/DEMO/referensi.
   Snapshot incomplete, tidak canonical, atau tidak memenuhi aturan sekarang
   ditolak, bukan diperbaiki diam-diam. Bukti sumber lama tetap memerlukan
   pemeriksaan pengelola; validator tidak melakukan fetch sumber.
6. UPDATE keadaan before, **row_version naik**, bukan kembali ke versi lama.
   FK/unique tetap berlaku: undo relokasi layanan dengan antrean baru atau nama
   lama yang sudah dipakai akan gagal tanpa perubahan.
7. Tandai undone_at dan insert audit `catalog.undo` berisi keadaan tepat sebelum
   dan sesudah pemulihan; flag undo audit ini 0. Snapshot original tidak ditulis ulang.
8. Untuk predecessor entity yang sama milik aktor, hanya jika expected version
   sama dengan versi before aksi tadi dan state after cocok, advance
   undo_expected_version ke versi hasil restore. Ini mengizinkan undo berurutan
   tanpa menurunkan versi atau melewati update admin lain.
9. COMMIT semuanya; Throwable → ROLLBACK semuanya, termasuk jika audit gagal.
   Konflik/duplicate/FK/deadlock/timeout menjadi 409; tidak ada retry write tersembunyi.

Contoh A: v1→v2, B: v2→v3. Undo B memulihkan state v2 sebagai **v4** dan menautkan
expected A ke v4. Undo A memulihkan state v1 sebagai **v5**. Jika admin lain
menyisipkan perubahan/undo, rantai versi tidak diizinkan melompati pekerjaan itu.

Maksimum 100 kandidat hanya batas materialisasi Stack **tiap request**, bukan
retensi 100 aksi: setelah pop berhasil, request berikutnya memuat kandidat lebih
lama. Riwayat menampilkan 50 log sendiri. Aksi conflicted di puncak tetap di sana;
versi ini tidak menyediakan discard/rebase, sehingga kandidat lama tidak bisa
dilompati. Log tidak dihapus dari fitur ini. Pemindaian SQL tergantung indeks,
jumlah log dan lock; keseluruhan undo **bukan O(1)** hanya karena pop O(1).

## Migrasi dan pengujian

Tahap 3 → impor `database/migrations/004_undo.sql` sekali sesudah backup. Kolom
undo_expected_version nullable baru; log lama tetap tidak reversible. Instalasi
baru gunakan SQL lengkap saja; jangan jalankan migrasi lagi.

- Unit/API/edge cases: `php tests/structures.php`.
- Pemulihan dan rollback PDO nyata: `php tests/undo_database.php`.
- HTTP/session/role/CSRF/races: `python tests/structures_http.py BASE_URL PHP`.
- UI native form dan hasil DB: `tests/catalog_browser.py`; responsive:
  `tests/browser_smoke.py`.

Suite fixture hanya APP_ENV=testing, database `*_auth_test`, server dan CLI sama,
**tidak paralel dengan suite fixture lain**. Test concurrency di dalam satu suite
memakai request/session terpisah dan fixture sendiri. tests/undo_database.php
memerlukan hak CREATE/DROP TRIGGER untuk fault audit test-only yang diberi nama
acak dan dibersihkan; hak itu tidak diperlukan aplikasi runtime. Detail hasil
aktual dan keterbatasan: `TESTING.md` dan `STAGE-4.md`.

Sejak tahap 5, Queue juga dipakai QueueService::callNext: query menunggu berurut
nomor → fifo/enqueue → front ID intent → dequeue → update/audit dalam transaksi.
Membangun W node O(W) waktu/ruang, front/dequeue O(1); biaya SQL/sort/lock/audit dan
retry tidak dianggap O(1). W hanya menunggu pada satu fasilitas/layanan/tanggal,
bukan seluruh riwayat pasien. Hasil race undo/katalog bukan pengganti uji antrean;
pengujian khusus antrean sudah tersedia di `QUEUES.md` dan `TESTING.md`.
