<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="Dashboard akun Sehat Akses untuk simulasi akademik layanan kesehatan.">
    <meta name="robots" content="noindex, nofollow">
    <title><?= e($title) ?> — Sehat Akses</title>
    <link rel="icon" href="<?= e(asset('images/logo.svg')) ?>" type="image/svg+xml">
    <link rel="stylesheet" href="<?= e(asset('vendor/bootstrap/bootstrap.min.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/bootstrap-bridge.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/app.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/account.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/catalog.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/queues.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/accounts.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/mint-theme.css')) ?>">
    <link rel="stylesheet" href="<?= e(asset('css/reference-theme.css')) ?>">
    <?php if ($viewer['role'] === 'pasien'): ?><link rel="stylesheet" href="<?= e(asset('css/patient.css')) ?>"><?php endif; ?>
    <?php if (!empty($mapAssets)): ?>
    <link rel="stylesheet" href="<?= e(asset('vendor/leaflet/leaflet.css')) ?>">
    <script src="<?= e(asset('vendor/leaflet/leaflet.js')) ?>" defer></script>
    <script src="<?= e(asset('js/map.js')) ?>" defer></script>
    <?php endif; ?>
    <script src="<?= e(asset('js/app.js')) ?>" defer></script>
    <script src="<?= e(asset('vendor/bootstrap/bootstrap.bundle.min.js')) ?>" defer></script>
</head>
<body class="dashboard-body role-<?= e($viewer['role']) ?>">
<a class="skip-link" href="#konten">Lewati ke konten utama</a>
<div class="dashboard-shell<?= $viewer['role'] === 'pasien' ? ' patient-shell' : '' ?>">
    <?php if ($viewer['role'] !== 'pasien'): ?>
    <aside class="dashboard-sidebar">
        <div class="sidebar-brand-row"><a class="brand" href="<?= e(url()) ?>"><img src="<?= e(asset('images/logo.svg')) ?>" width="42" height="42" alt=""><span>Sehat<span class="brand-accent">Akses</span><small>RUANG AKUN <?= e(strtoupper($viewer['role'])) ?></small></span></a><button class="dashboard-nav-toggle" type="button" aria-controls="dashboard-navigation" aria-expanded="false">Menu akun</button></div>
        <div class="sidebar-label">RUANG KERJA</div>
        <nav id="dashboard-navigation" class="dashboard-nav" aria-label="Navigasi dashboard">
            <a href="<?= e(url('dashboard/' . $viewer['role'])) ?>" <?= empty($catalogScreen) && empty($queueScreen) && empty($accountScreen) && empty($activityScreen) && empty($structureScreen) && empty($mapScreen) && empty($reportScreen) ? 'aria-current="page"' : '' ?>>Ringkasan</a>
            <a href="<?= e(url('peta')) ?>" <?= !empty($mapScreen) ? 'aria-current="page"' : '' ?>>Peta fasilitas</a>
            <?php if ($viewer['role'] === 'pasien'): ?><a href="<?= e(url('antrean/saya')) ?>" <?= !empty($queueScreen) ? 'aria-current="page"' : '' ?>>Antrean saya</a><a href="<?= e(url('layanan')) ?>">Ambil antrean simulasi ↗</a><?php endif; ?>
            <?php if ($viewer['role'] === 'petugas'): ?><a href="<?= e(url('operasional/antrean')) ?>" <?= !empty($queueScreen) ? 'aria-current="page"' : '' ?>>Operasional antrean</a><?php endif; ?>
            <a href="<?= e(url('dashboard/' . $viewer['role'])) ?>#riwayat">Riwayat terakhir</a>
            <a href="<?= e(url('profil')) ?>" <?= !empty($profileScreen) ? 'aria-current="page"' : '' ?>>Profil & keamanan</a>
            <?php if ($viewer['role'] === 'petugas'): ?><a href="<?= e(url('dashboard/petugas')) ?>#penugasan">Fasilitas penugasan</a><?php endif; ?>
            <?php if ($viewer['role'] === 'admin'): ?>
                <a href="<?= e(url('kelola/akun')) ?>" <?= !empty($accountScreen) && empty($profileScreen) ? 'aria-current="page"' : '' ?>>Kelola akun & penugasan</a>
                <?php foreach (App\Controllers\CatalogController::PATHS as $navEntity => $navPath): ?><a href="<?= e(url($navPath)) ?>" <?= ($entity ?? '') === $navEntity ? 'aria-current="page"' : '' ?>>Kelola <?= e(strtolower(App\Models\CatalogRepository::ENTITIES[$navEntity])) ?></a><?php endforeach; ?>
                <a href="<?= e(url('kelola/aktivitas')) ?>" <?= !empty($activityScreen) ? 'aria-current="page"' : '' ?>>Aktivitas & undo</a>
                <a href="<?= e(url('kelola/laporan')) ?>" <?= !empty($reportScreen) ? 'aria-current="page"' : '' ?>>Laporan penggunaan</a>
                <a href="<?= e(url('struktur-data')) ?>" <?= ($structureScreen ?? '') === 'proof' ? 'aria-current="page"' : '' ?>>Bukti struktur data</a>
                <a href="<?= e(url('hubungan')) ?>" <?= ($structureScreen ?? '') === 'graph' ? 'aria-current="page"' : '' ?>>Graph fasilitas</a>
            <?php endif; ?>
            <a href="<?= e(url('fasilitas')) ?>">Direktori fasilitas ↗</a>
            <a href="<?= e(url('cara-kerja')) ?>">Cara kerja ↗</a>
        </nav>
        <div class="sidebar-bottom"><span class="demo-badge">SIMULASI AKADEMIK</span><p>Tidak terhubung dengan sistem antrean fasilitas kesehatan.</p></div>
    </aside>
    <?php endif; ?>
    <div class="dashboard-main">
        <header class="dashboard-topbar"><div class="patient-brand-row"><?php if ($viewer['role'] === 'pasien'): ?><a class="brand patient-brand" href="<?= e(url('dashboard/pasien')) ?>" aria-label="Sehat Akses, beranda pasien"><img src="<?= e(asset('images/logo.svg')) ?>" width="36" height="36" alt=""><span>SehatAkses</span></a><?php endif; ?><span class="role-chip"><?= e(strtoupper($viewer['role'])) ?></span></div><div class="topbar-account"><?php if ($viewer['role'] === 'pasien'): ?><a class="account-chip patient-account" href="<?= e(url('profil')) ?>" aria-label="Profil dan keamanan, <?= e($viewer['name']) ?>"><?php else: ?><span class="account-chip"><?php endif; ?><span class="account-avatar" aria-hidden="true"><?= e(mb_strtoupper(mb_substr($viewer['name'], 0, 1))) ?></span> <span><?= e($viewer['name']) ?></span><?= $viewer['role'] === 'pasien' ? '</a>' : '</span>' ?><form class="topbar-logout" action="<?= e(url('keluar')) ?>" method="post"><?= csrf_field() ?><button class="button secondary logout-button" type="submit">Keluar</button></form></div></header>
        <main class="dashboard-content" id="konten"><?= $content ?></main>
        <footer class="dashboard-footer"><?php if ($viewer['role'] === 'pasien'): ?><nav class="patient-footer-nav" aria-label="Tautan akun pasien"><a href="<?= e(url('dashboard/pasien')) ?>">Beranda</a><a href="<?= e(url('antrean/saya')) ?>">Antrean & riwayat saya</a><a href="<?= e(url('layanan')) ?>">Semua layanan</a><a href="<?= e(url('profil')) ?>">Profil & keamanan</a></nav><?php endif; ?>Sehat Akses · SDG 3 · Simulasi akademik, bukan layanan resmi</footer>
    </div>
</div>
</body>
</html>
