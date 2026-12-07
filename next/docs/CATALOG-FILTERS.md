# Filter kecamatan — revisi 6 Desember 2026

## Permintaan

Teman kelompok melihat pilihan “Semua kecamatan” berisi 18 kecamatan, padahal
direktori bersumber yang aktif hanya mencakup **Sidoarjo** dan **Taman**. Filter
publik dan akun Pasien harus disederhanakan.

## Perubahan

- `src/domain/catalog.ts`: konstanta baru `searchDistricts = ["Sidoarjo", "Taman"]`.
  Konstanta `districts` (18 kecamatan Kabupaten Sidoarjo) **tidak dihapus**.
- Beranda (`src/app/page.tsx`) dan komponen pencarian bersama
  (`src/components/catalog.tsx`, dipakai di `/fasilitas`, `/layanan`, dan
  `/dashboard/pasien`) kini merender `searchDistricts`. Opsi menjadi tepat:
  **Semua kecamatan, Sidoarjo, Taman**.
- Validasi `filters()`/`facilityInput()` dan editor katalog admin tetap
  memakai daftar lengkap. Ini disengaja: fasilitas retained (termasuk arsip)
  mungkin memiliki kecamatan lain; membatasi validasi/editor dapat mengubah
  data lama saat disimpan ulang. Tidak ada fasilitas, layanan, atau filter yang
  dihapus dari database, dan tidak ada logika backend yang diubah.
- Tautan/login intent dengan `district` lama tetap diterima bila nilainya salah
  satu kecamatan Kabupaten Sidoarjo yang dikenal.

## Verifikasi

- **170/170** unit/integration/SQL. Tiga tes baru: opsi publik persis dua
  kecamatan, validasi lama masih menerima semua kecamatan dan menolak nilai
  asing, serta sumber beranda/form bersama tidak lagi merender daftar penuh.
- Lokal: **190 HTTP + 1375 browser**. Browser memeriksa daftar opsi persis di
  beranda, direktori, layanan, dashboard Pasien (4 viewport), dan memastikan
  editor admin tetap memiliki ≥18 opsi.
- Staging: **104 HTTPS + 1703 browser**, ubin OSM nyata. Deployment READY
  `dpl_BvSQzEV3RxZTtaRc68H2tEDyfcHa`. Screenshot beranda 1440px direview:
  `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-bt6hhlwk`.
- Tidak ada mutasi katalog, antrean, akun, atau kata sandi oleh verifier.
