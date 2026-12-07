<section class="container section">
    <span class="eyebrow">DIREKTORI / KABUPATEN SIDOARJO</span>
    <h1 class="page-title">Kenali fasilitas kesehatan.</h1>
    <p class="lead narrow">Temukan informasi fasilitas berdasarkan nama, jenis, dan kecamatan. Data <strong>DEMO</strong> adalah contoh akademik, bukan fasilitas nyata.</p>
    <?php require PROJECT_ROOT . '/app/Views/partials/facility-filters.php'; ?>
    <p class="small-note">Gunakan pencarian, jenis fasilitas, dan kecamatan untuk mempersempit hasil.</p>
    <?php if (!$databaseReady): ?>
        <div class="alert" role="alert"><h2>Database belum siap digunakan</h2><p>Pengelola perlu membuat konfigurasi <code>.env</code> dan mengimpor <code>database/sehat_akses.sql</code>. Detail teknis dicatat di log server, bukan ditampilkan di sini.</p></div>
    <?php else: ?>
        <div class="results-heading"><p><strong><?= e($total) ?></strong> fasilitas aktif sesuai filter</p><a href="<?= e(url('peta', $filters)) ?>">Lihat di peta ↗</a></div>
        <?php if (!$facilities): ?><div class="empty-state"><h2>Tidak ada fasilitas pada halaman ini</h2><p>Coba nama atau filter berbeda. Data nonaktif tidak ditampilkan publik.</p><a href="<?= e(url('fasilitas')) ?>">Kembali ke semua fasilitas</a></div>
        <?php else: ?><div class="card-grid facility-grid"><?php foreach ($facilities as $facility): ?><?php require PROJECT_ROOT . '/app/Views/partials/facility-card.php'; ?><?php endforeach; ?></div><?php endif; ?>
        <?php $paginationPath = 'fasilitas'; require PROJECT_ROOT . '/app/Views/partials/pagination.php'; ?>
    <?php endif; ?>
</section>
