# Penanda halaman aktif — 6 Desember 2026

Permintaan pemilik: menu Admin dan Pasien memiliki penanda posisi seperti menu
Antrean Pasien pada referensi petugas. Implementasi mempertahankan struktur role:

- Admin/Petugas: item sidebar aktif diberi latar mint, teks tebal dan garis teal.
  Highlight petugas yang sebelumnya permanen pada `/operasional` dihapus; kini
  Beranda/Antrean/Profil berpindah mengikuti halaman yang benar-benar dibuka.
- Pasien tetap **tanpa sidebar**. Menu mendatar di bawah header menyediakan
  Beranda, Fasilitas kesehatan, Layanan, Antrean saya, Profil & keamanan.
  Menu aktif memiliki latar/border serta garis bawah, tidak hanya beda warna.
  Permintaan pemilik berikutnya: tautan **Peta dihapus dari header/menu/footer
  Pasien**, tetapi tetap tersedia di beranda publik (header, footer, dan band
  ilustrasi "Buka peta fasilitas") serta role Admin/Petugas. Halaman `/peta`
  tidak dihapus dan masih dapat diakses melalui tautan publik tersebut.
- Link navigasi header/footer juga menandai halaman yang cocok. Tombol aksi
  simpan/panggil/selesai/batal/logout tidak diperlakukan sebagai navigasi aktif.
- `NavigationLink` memakai `usePathname()` untuk menambahkan `aria-current="page"`.
  Path induk cocok pada batas `/`: detail/konfirmasi tiket tetap **Antrean saya**,
  detail fasilitas tetap **Fasilitas kesehatan**. `/` bukan prefix semua halaman;
  filter/query string tidak mengubah bagian yang aktif. Tidak memakai state klik
  tersimpan sehingga penanda tidak tertinggal setelah perpindahan client-side.
- CSS terpisah `public/assets/css/navigation.css`, tanpa font/package baru.
  Menu membungkus di HP, fokus keyboard terlihat; aset historis tetap identik.
  Tidak mengubah role/assignment, endpoint/CSRF, skema, data tiket atau password.

Verifikasi: build/typecheck, **161/161** unit/integration/SQL, **190 HTTP + 1354
browser** lokal terisolasi, **104 HTTPS + 1682 browser** staging lulus. Lima tes
unit baru memeriksa batas route, nested page, role menu dan tidak ada highlight
halaman lama. Browser menilai tiap nav maksimum satu item aktif sesuai URL,
menu Pasien tanpa sidebar dan tanpa tautan Peta di header/footer, Enam tautan
peta publik tetap ada, serta perpindahan Dashboard → Profil → Dashboard via
Link tanpa reload dokumen. Semua berjalan pada tiga role/empat viewport,
termasuk reduced motion. Screenshot Admin/Pasien 375/1440px dan beranda
desktop ditinjau; staging:
`%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-gdzw5d6y`, lokal:
`%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-4mxbf_ww`.

Deployment READY: `dpl_CqDywnmYYS2bQxJJhTuKWcMXz8eq` pada alias staging yang sama.
Pengujian staging tidak membuat/memanggil/membatalkan tiket, mengubah katalog,
menambah penugasan atau mengganti password. Ini bukan audit WCAG menyeluruh.
