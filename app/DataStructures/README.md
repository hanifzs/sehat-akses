# Struktur data OOP — tahap 4

`Stack`, `Queue`, `LinkedList`, `Tree`, `Recursion`, dan adjacency-list `Graph`
sudah diimplementasikan dan dipakai oleh service aplikasi. `Node` dan `TreeNode`
menyimpan tautan node nyata; bukan SplStack/SplQueue.

- DirectoryService → LinkedList untuk filter direktori.
- CategoryService / CatalogService → Tree dan traversal/search rekursif.
- FacilityGraphService → Graph; BFS memakai Queue, DFS memakai Stack.
- QueueService → Queue FIFO dari row menunggu, dequeue + status/audit transaksional.
- AdminActivityService / UndoService → Stack kandidat dan pemulihan update katalog.

API, kompleksitas, batas skala, serta transaksi undo: `docs/DATA_STRUCTURES.md`.
Unit: `php tests/structures.php`. Bukti dinamis: `/struktur-data` dan `/hubungan`.
Booking/status/FIFO simulasi pasien tersedia sejak tahap 5; lihat `docs/QUEUES.md`.
