# Peningkatan motion & micro-interaction — 6 Desember 2026

## Audit sebelum implementasi

- Next.js **16.5** App Router, React **19.3**, Prisma 7.10, Node 24. Sekitar
  **30 route** dan **13 komponen bersama**, sebagian besar *server components*.
- Belum ada library animasi. Satu-satunya transisi ada pada kartu peran login dan
  opsi `animate` Leaflet yang sudah memeriksa `prefers-reduced-motion`.
- Lapisan CSS historis (`app.css`, `reference-theme.css`, `patient.css`, dll.)
  sudah memuat aturan global `prefers-reduced-motion` yang mematikan transisi dan
  animasi. Semua aset lama tetap diperiksa byte-for-byte oleh tes.
- Harness browser mengemulasikan `prefers-reduced-motion: reduce` pada seluruh
  halaman/empat viewport, lalu memeriksa overflow, landmark, label, `aria-current`,
  bahasa produk, pengecualian JS/CSP, peta dan binding CSRF.

Keputusan: **satu** library Motion for React (`motion@15.0.1`, peer React 18/19)
dipakai secara selektif; sisanya CSS transition. Tidak memasang GSAP/animate.css
atau stack animasi lain yang tumpang tindih. Tidak ada perubahan skema database,
logika backend, endpoint, kredensial, algoritma struktur data, atau halaman
`/struktur-data` dan `/hubungan`.

## Implementasi

- `src/domain/motion.ts`: anggaran gerak terpusat (140/220/380/400 ms,
  translasi maksimal 10 px, stagger maksimal 3×70 ms, easing deceleration tanpa
  bounce) dan teks konfirmasi produk. Uji unit memeriksa batas ini.
- `public/assets/css/motion.css` (dimuat terakhir): fade-up hero, float lambat
  pada ilustrasi dekoratif, transisi header pada scroll, underline navigasi,
  hover/active/focus tombol, angkat kartu + senget ikon + geser panah detail,
  transisi input focus, animasi disclosure, spinner tombol, pulse marker peta,
  popup fade, panel fasilitas aktif, fade route, dan toast.
- `src/components/reveal.tsx`: *scroll reveal* memakai elemen dan class yang
  sama persis dengan markup server, jadi selektor/CSS lama tidak berubah. Hanya
  satu gerak per bagian; stagger dibatasi. Atribut `data-reveal` memberi fallback
  `<noscript>` bila JavaScript tidak tersedia.
- `src/components/page-transition.tsx`: fade antarhalaman berbasis `usePathname`,
  **tanpa** `router.refresh()`/`fetch` tambahan. Layout, seed CSRF dan sesi tidak
  dibuat ulang; filter query pada halaman yang sama tidak memicu animasi.
- `src/components/header-scroll.tsx`: menandai header saat scroll > 8 px.
- `src/components/toast.tsx`: notifikasi dengan `AnimatePresence`. Pesan sukses
  disimpan sekali di `sessionStorage` sebelum redirect penuh, lalu ditampilkan
  di halaman tujuan—redirect tetap langsung, tidak ditunda demi animasi.
  `role="status"` + `aria-live="polite"`; pesan error tetap juga memakai
  `role="alert"` pada formulir.
- `src/components/mutation-form.tsx`: spinner saat pending, toast sukses/gagal.
- `src/components/facility-map.tsx`: dua pulse tipis pada tiap marker,
  transisi popup, dan penanda panel kartu yang dipilih. Klik pin, filter, popup,
  atribusi OSM dan tombol "Lihat semua lokasi" tidak diubah.
- `usePrefersReducedMotion()` membaca media query secara langsung (bukan nilai
  yang dibekukan saat bundle dimuat) agar perubahan emulasi/preferensi pengguna
  segera diterapkan. CSS tetap menjadi guard sebelum hidrasi.

## Aksesibilitas & performa

- `@media (prefers-reduced-motion: reduce)` dan aturan global lama membuat semua
  animasi berhenti; elemen reveal langsung berada dalam keadaan akhir yang
  sepenuhnya terbaca.
- Aksi hover hanya pada `@media (hover: hover)`; perangkat sentuh memakai
  `:active` dan tidak bergantung pada hover. Target ≥44 px dan fokus keyboard
  tidak diubah.
- Tidak ada pergeseran layout: efek memakai `transform`/`opacity`/`box-shadow`,
  tidak mengubah box model. Tidak ada autoplay video, parallax, scroll-jacking,
  kedip cepat atau gerakan berulang yang mengganggu. Pulse 3 s dan float 6 s
  hanya pada elemen dekoratif.
- Tidak menambah font, paket UI, atau permintaan jaringan baru. Toast/route
  transition tidak melakukan RSC fetch tambahan.

## Verifikasi

- Build/typecheck, **167/167** unit/integration/SQL. Enam tes motion baru:
  anggaran durasi/jarak, batas stagger, bahasa notifikasi, keyframes terdefinisi,
  guard reduced-motion, dan hover yang dibatasi perangkat hover-capable.
- Lokal terisolasi: **190 HTTP + 1364 browser**, 3 role/4 viewport. Harness
  memeriksa kondisi akhir saat reduced motion, lalu secara eksplisit mematikan
  emulasi untuk memastikan hero benar-benar beranimasi, kartu punya transisi,
  underline nav bergerak, reveal tampil saat di-scroll, header bereaksi, dan
  route fade aktif; emulasi dikembalikan sebelum alur login.
- Staging: **104 HTTPS + 1692 browser**, empat viewport, ubin OSM nyata.
  Screenshot beranda/peta/desktop & mobile direview:
  `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-shr_kd73`; lokal:
  `%LOCALAPPDATA%/Temp/opencode/sehat-next-auth-9blz1r_z`.
- Deployment READY `dpl_7MRc9enDZPigHofeYpday3De6dYy` pada alias staging.
  Tidak ada mutasi antrean/katalog/password oleh verifier. Smoke ini bukan audit
  screen-reader/keyboard/WCAG menyeluruh dan bukan klaim integrasi fasilitas resmi.

Angka dan deployment terbaru setelah revisi filter kecamatan ada di [STATUS.md](STATUS.md).
