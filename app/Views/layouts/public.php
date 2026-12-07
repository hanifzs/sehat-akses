<?php $currentPath = request_path($_SERVER['REQUEST_URI'] ?? '/'); ?>
<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="Proyek akademik informasi fasilitas kesehatan dan simulasi antrean di Kabupaten Sidoarjo. Bukan layanan resmi fasilitas kesehatan.">
    <title><?= e($title) ?> — Sehat Akses</title>
    <link rel="icon" href="<?= e(asset('images/logo.svg')) ?>" type="image/svg+xml">
    <link rel="stylesheet" href="<?= e(asset('vendor/bootstrap/bootstrap.min.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/bootstrap-bridge.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/app.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/account.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/catalog.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/journey.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/mint-theme.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/reference-theme.css')) ?>">
    <?php if (!empty($mapAssets)): ?>
    <link rel="stylesheet" href="<?= e(asset('vendor/leaflet/leaflet.css')) ?>">
    <script src="<?= e(asset('vendor/leaflet/leaflet.js')) ?>" defer></script>
    <script src="<?= e(asset('js/map.js')) ?>" defer></script>
    <?php endif; ?>
    <script src="<?= e(asset('js/app.js')) ?>" defer></script>
    <script src="<?= e(asset('vendor/bootstrap/bootstrap.bundle.min.js')) ?>" defer></script>
</head>
<body>
<a class="skip-link" href="#konten">Lewati ke konten utama</a>
<div class="notice-bar"><div class="container">Proyek akademik · Kabupaten Sidoarjo <span>Bukan layanan resmi fasilitas kesehatan</span></div></div>
<header class="site-header">
    <div class="container header-inner">
        <a class="brand" href="<?= e(url()) ?>"><img src="<?= e(asset('images/logo.svg')) ?>" width="42" height="42" alt=""><span>Sehat<span class="brand-accent">Akses</span><small>INFORMASI & SIMULASI ANTREAN</small></span></a>
        <button class="nav-toggle" type="button" aria-controls="main-navigation" aria-expanded="false">Menu</button>
        <nav id="main-navigation" class="navigation" aria-label="Navigasi utama">
            <?php foreach (['/' => 'Beranda', '/fasilitas' => 'Fasilitas kesehatan', '/layanan' => 'Layanan', '/peta' => 'Peta', '/cara-kerja' => 'Cara kerja'] as $path => $label): ?>
                <a href="<?= e(url($path)) ?>" <?= $currentPath === $path || ($path === '/fasilitas' && $currentPath === '/fasilitas/detail') ? 'aria-current="page"' : '' ?>><?= e($label) ?></a>
            <?php endforeach; ?>
            <?php if (!empty($viewer)): ?>
                <a class="nav-account" href="<?= e(url('dashboard')) ?>">Dashboard <?= e(ucfirst($viewer['role'])) ?> ↗</a>
            <?php else: ?>
                <a class="nav-account" href="<?= e(url('masuk')) ?>">Masuk / Daftar →</a>
            <?php endif; ?>
        </nav>
    </div>
</header>
<main id="konten"><?= $content ?></main>
<footer class="site-footer">
    <div class="container footer-grid">
        <div><strong>Sehat Akses</strong><p>Informasi lebih mudah. Akses lebih dekat.</p><small>Proyek mata kuliah Struktur Data · SDG 3</small></div>
        <div><strong>Ruang lingkup</strong><p>Simulasi akademik, bukan rekam medis atau sistem antrean resmi. Jangan gunakan data medis pribadi.</p></div>
        <div><nav class="footer-project-links" aria-label="Panduan proyek"><a href="<?= e(url('cara-kerja')) ?>">Panduan menggunakan Sehat Akses →</a><a href="<?= e(url('tentang')) ?>">Batasan & status pengembangan →</a></nav><p>© <?= date('Y') ?> Sehat Akses</p></div>
    </div>
</footer>
</body>
</html>
