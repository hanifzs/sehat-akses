<section class="dashboard-welcome"><div>
    <span class="eyebrow">RINGKASAN / <?= e(strtoupper($viewer['role'])) ?></span>
    <h1>Halo, <?= e($viewer['name']) ?>.</h1>
    <p><?= e($scope) ?></p>
</div><img src="<?= e(asset('images/health-kit.svg')) ?>" width="220" height="190" alt=""></section>
<section class="metric-grid" aria-label="Ringkasan data akun">
    <?php foreach ($metrics as $label => $value): ?><article class="metric-card"><h2><?= e($label) ?></h2><strong><?= e($value) ?></strong><span>Berdasarkan data database</span></article><?php endforeach; ?>
</section>
<?php if ($viewer['role'] !== 'pasien'): ?><?php require PROJECT_ROOT . '/app/Views/dashboard/summary-panels.php'; ?><?php else: ?>
<div class="overview-panel-grid patient-entry-grid">
    <section class="dashboard-panel"><div class="panel-heading"><div><span class="eyebrow">MULAI DARI LAYANAN</span><h2>Layanan yang kamu cari ada di sini.</h2></div></div><form action="<?= e(url('layanan')) ?>" method="get" class="patient-service-search"><div class="form-field"><label for="patient-service-q">Nama layanan</label><input id="patient-service-q" type="search" name="q" maxlength="120" placeholder="Cari layanan umum, gigi, atau KIA…"></div><div class="form-field"><label for="patient-district">Wilayah</label><select id="patient-district" name="district"><option value="">Semua kecamatan</option><?php foreach (App\Helpers\CatalogValidator::DISTRICTS as $patientDistrict): ?><option><?= e($patientDistrict) ?></option><?php endforeach; ?></select></div><button class="button primary" type="submit">Cari layanan →</button></form><div class="patient-search-links"><a class="text-link" href="<?= e(url('fasilitas')) ?>">Jelajahi fasilitas →</a><a class="text-link" href="<?= e(url('peta')) ?>">Lihat peta fasilitas →</a></div></section>
    <section class="dashboard-panel active-ticket"><span class="eyebrow">ANTREAN SIMULASI TERDEKAT</span><?php if (!$activeQueue): ?><h2>Belum ada antrean aktif.</h2><p>Pilih layanan untuk mengambil nomor simulasi. Tidak ada nomor yang dibuat otomatis.</p><a class="text-link" href="<?= e(url('cara-kerja')) ?>">Lihat panduan →</a><?php else: ?><div class="active-ticket-top"><strong>#<?= e($activeQueue['queue_number']) ?></strong><span class="queue-status <?= e('status-' . $activeQueue['status']) ?>"><?= e(ucfirst($activeQueue['status'])) ?></span></div><h2><?= e($activeQueue['service_name']) ?></h2><p><?= e($activeQueue['facility_name']) ?><br>Tanggal kunjungan <?= e($activeQueue['queue_date']) ?></p><a class="button secondary" href="<?= e(url('antrean/detail', ['id' => $activeQueue['id']])) ?>">Lihat tiket antrean →</a><?php endif; ?><p class="small-note">Bukan pendaftaran resmi. Tidak tersedia estimasi waktu tunggu; muat ulang untuk status terbaru.</p></section>
</div>
<?php endif; ?>
<section class="dashboard-shortcuts" aria-labelledby="dashboard-shortcuts-title">
    <h2 id="dashboard-shortcuts-title" class="shortcut-heading">Akses cepat</h2>
    <?php
    $quickLinks = match ($viewer['role']) {
        'admin' => [
            ['path' => 'kelola/akun', 'icon' => 'users', 'title' => 'Akun & penugasan', 'description' => 'Atur peran dan akses'],
            ['path' => 'kelola/fasilitas', 'icon' => 'building', 'title' => 'Katalog fasilitas', 'description' => 'Kelola informasi fasilitas'],
            ['path' => 'struktur-data', 'icon' => 'nodes', 'title' => 'Struktur data', 'description' => 'Lihat bukti implementasi'],
            ['path' => 'kelola/aktivitas', 'icon' => 'clock', 'title' => 'Aktivitas & undo', 'description' => 'Tinjau perubahan katalog'],
        ],
        'petugas' => [
            ['path' => 'operasional/antrean', 'icon' => 'ticket', 'title' => 'Operasional antrean', 'description' => 'Kelola antrean hari ini'],
            ['path' => 'dashboard/petugas#penugasan', 'icon' => 'building', 'title' => 'Fasilitas penugasan', 'description' => 'Lihat lingkup tugas Anda'],
            ['path' => 'dashboard/petugas#riwayat', 'icon' => 'clock', 'title' => 'Riwayat antrean', 'description' => 'Data sesuai penugasan'],
            ['path' => 'profil', 'icon' => 'user', 'title' => 'Profil & keamanan', 'description' => 'Kelola akun pribadi'],
        ],
        default => [
            ['path' => 'layanan', 'icon' => 'cross', 'title' => 'Ambil antrean', 'description' => 'Pilih layanan simulasi'],
            ['path' => 'antrean/saya', 'icon' => 'ticket', 'title' => 'Antrean saya', 'description' => 'Lihat nomor dan status'],
            ['path' => 'fasilitas', 'icon' => 'building', 'title' => 'Cari fasilitas', 'description' => 'Kenali fasilitas Sidoarjo'],
            ['path' => 'profil', 'icon' => 'user', 'title' => 'Profil & keamanan', 'description' => 'Kelola akun pribadi'],
        ],
    };
    require PROJECT_ROOT . '/app/Views/partials/quick-links.php';
    ?>
</section>
<div class="dashboard-note"><strong>Simulasi antrean — bukan layanan resmi.</strong><p>Pasien mengambil nomor melalui layanan; petugas memanggil FIFO sesuai penugasan. Admin mengelola katalog, akun dan penugasan. Profil/password dapat diubah dengan verifikasi password saat ini. Semua statistik dibaca dari database, bukan angka contoh.</p><?php if ($viewer['role'] === 'pasien'): ?><a class="text-link" href="<?= e(url('antrean/saya')) ?>">Lihat semua antrean saya →</a><?php elseif ($viewer['role'] === 'petugas'): ?><a class="text-link" href="<?= e(url('operasional/antrean')) ?>">Buka operasional antrean →</a><?php else: ?><a class="text-link" href="<?= e(url('kelola/akun')) ?>">Kelola akun & penugasan →</a><?php endif; ?></div>
<?php if ($viewer['role'] === 'petugas'): ?>
    <section class="dashboard-panel" id="penugasan"><div class="panel-heading"><div><span class="eyebrow">LINGKUP TANGGUNG JAWAB</span><h2>Fasilitas penugasan</h2></div></div>
        <?php if (!$facilities): ?><p class="empty-state">Belum ada fasilitas yang ditugaskan. Hubungi admin; Anda belum memiliki akses data antrean fasilitas mana pun.</p>
        <?php else: ?><ul class="assignment-list"><?php foreach ($facilities as $facility): ?><li><div><strong><?= e($facility['name']) ?></strong><span>Kecamatan <?= e($facility['district']) ?> · <?= $facility['is_active'] ? 'Aktif' : 'Tidak aktif' ?></span></div><?php if ($facility['is_demo']): ?><span class="demo-badge">DEMO</span><?php endif; ?></li><?php endforeach; ?></ul><?php endif; ?>
    </section>
<?php endif; ?>
<section class="dashboard-panel" id="riwayat">
    <div class="panel-heading"><div><span class="eyebrow">DATA TERAKHIR</span><h2>Riwayat antrean</h2></div><span class="planned">Maksimal 10 data terbaru</span></div>
    <?php if (!$queues): ?><div class="empty-state"><strong>Belum ada antrean dalam lingkup akun ini.</strong><p>Antrean tidak dibuat otomatis untuk mengisi tampilan. Pasien dapat memilih layanan untuk mengambil nomor simulasi.</p><a class="text-link" href="<?= e(url('layanan')) ?>">Kenali layanan terlebih dahulu →</a></div>
    <?php else: ?>
        <div class="table-scroll" tabindex="0" role="region" aria-label="Tabel riwayat antrean, dapat digeser horizontal">
            <table class="data-table"><caption class="visually-hidden">Riwayat antrean sesuai akses akun <?= e($viewer['role']) ?></caption><thead><tr><th scope="col">Nomor</th><th scope="col">Tanggal</th><th scope="col">Fasilitas & layanan</th><th scope="col">Status</th></tr></thead><tbody>
            <?php foreach ($queues as $queue): ?><tr><td><?php if ($viewer['role'] === 'pasien'): ?><a href="<?= e(url('antrean/detail', ['id' => $queue['id']])) ?>"><strong>#<?= e($queue['queue_number']) ?></strong></a><?php else: ?><strong>#<?= e($queue['queue_number']) ?></strong><?php endif; ?></td><td><?= e($queue['queue_date']) ?></td><td><strong><?= e($queue['facility_name']) ?></strong><small><?= e($queue['service_name']) ?></small></td><td><span class="queue-status <?= e('status-' . $queue['status']) ?>"><?= e(ucfirst($queue['status'])) ?></span></td></tr><?php endforeach; ?>
            </tbody></table>
        </div>
    <?php endif; ?>
</section>
<section class="dashboard-panel" id="profil"><div class="panel-heading"><div><span class="eyebrow">IDENTITAS AKUN</span><h2>Profil Anda</h2></div><span class="phase-badge"><?= e(strtoupper($viewer['role'])) ?></span></div><dl class="profile-grid"><div><dt>Nama</dt><dd><?= e($viewer['name']) ?></dd></div><div><dt>Email</dt><dd><?= e($viewer['email']) ?></dd></div><div><dt>Akses</dt><dd>Akun aktif · <?= e(ucfirst($viewer['role'])) ?></dd></div><div><dt>Terdaftar sejak</dt><dd><?= e(substr($viewer['created_at'], 0, 10)) ?></dd></div></dl></section>
