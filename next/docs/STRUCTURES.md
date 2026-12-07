# Enam struktur data — port TypeScript

Panduan penilaian dan pemetaan nama fitur UI ke kode/pengujian:
[ASSESSMENT.md](ASSESSMENT.md). Istilah teknis sengaja hanya ada di dokumentasi
dan source; antarmuka produk memakai nama fitur natural. Algoritma tetap utuh.

Sumber kontrak: `../../app/DataStructures/`, integrasi PHP di audit migrasi.
Tidak memakai package visualisasi untuk menggantikan algoritma. Semua state
node request-local; PostgreSQL tetap sumber kebenaran.

| Struktur | File | Operasi/kompleksitas | Pemakaian aplikasi |
|---|---|---|---|
| Stack | `src/domain/structures/stack.ts` | Linked nodes/top; push/pop/peek O(1) | `pendingStack` pada read aktivitas admin; DFS Graph; `selectUndo` domain |
| Queue | `queue.ts` | Linked nodes/head/tail; enqueue/dequeue/front O(1) | BFS Graph; `nextWaiting` domain pemilihan FIFO |
| Linked List | `linked-list.ts` | append/prepend O(1), searchAll/delete O(n) | `readDirectory` → `directory` → search nama fasilitas/layanan + paginasi |
| Tree | `tree.ts` | build/validasi O(C), find O(C) worst case | `readServices` outline kategori; read bukti admin; aturan reparent kategori |
| Recursion | `recursion.ts` | self-call preorder/postorder/search, O(C), call stack O(H) | Outline/path, validasi topology, bukti kategori; batas depth 64 |
| Graph | `graph.ts` | Adjacency Map O(V+E), BFS/DFS O(V+E) | `readAdminGraph` membaca fasilitas/edge PostgreSQL → `exploreRelationships` → BFS/DFS |

Materialisasi query/sorting/path/audit tidak otomatis O(1). DFS frontier dapat
memuat vertex duplikat sebelum pop, worst-case memori tambahan O(V+E); BFS menandai
saat enqueue. Bobot null tetap tidak diketahui, bukan nol km. Vertex terisolasi
tetap ada, edge berarah, self/duplicate/nonfinite/nonpositive weight ditolak.

`Tree.fromRows` menerima parent-after-child, menolak ID invalid/duplicate, orphan,
self-cycle, disconnected cycle dan depth overflow. `insert` memvalidasi usulan
sebelum mutasi. `Recursion` benar-benar memanggil `walk/find` dirinya sendiri.
Node internal tidak diekspor lewat API/props browser.

## Batas implementasi fitur

Write fitur menggunakan `nextWaiting`, `selectUndo`, dan `assertCategoryParent`
di dalam transaksi Prisma dengan authorization/lock/audit. `services/queues.ts`
menolak intent FIFO yang bukan front; `services/catalog.ts` memeriksa versi dan
snapshot/predecessor saat undo, serta subtree kategori ketika reparent. Struktur
tidak diganti pemilihan tiket arbitrer atau parent lookup satu level di UI.

Read Graph dan bukti admin memanggil guard server di service dan page, bukan
parameter `role`. Guard membaca opaque session hash + current role/version dari
PostgreSQL. Login/session issuance tersedia; browser authenticated diuji memakai
form login sebenarnya, bukan endpoint bypass atau client-selected role.

Unit dan SQL suite memakai fixture PostgreSQL murni untuk membuktikan hasil
LinkedList, Tree/Recursion dan Graph/Queue/Stack dari row hasil query, serta kasus
FIFO/undo dari kontrak domain. Itu bukan pengganti uji endpoint write/race.
