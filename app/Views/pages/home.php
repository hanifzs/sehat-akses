<section class="hero">
    <div class="container hero-grid">
        <div class="hero-copy">
            <span class="eyebrow"><span class="status-dot" aria-hidden="true"></span> UNTUK MASYARAKAT SIDOARJO</span>
            <h1>Akses layanan kesehatan,<br>lebih <span>jelas dan teratur.</span></h1>
            <p class="lead">Kenali fasilitas kesehatan di sekitar Anda. Pelajari layanan dan alur antrean dalam satu platform yang mudah dipahami.</p>
            <div class="actions"><a class="button primary" href="<?= e(url('fasilitas')) ?>">Jelajahi fasilitas <span aria-hidden="true">↗</span></a><a class="button secondary" href="<?= e(url('layanan')) ?>">Lihat layanan <span aria-hidden="true">↗</span></a></div>
            <div class="hero-quick-links"><a class="text-link" href="<?= e(url('peta')) ?>">Lihat peta fasilitas →</a><a class="text-link" href="<?= e(url('cara-kerja')) ?>">Cara mengambil antrean →</a></div>
            <p class="small-note">Transparan sejak awal: data awal bertanda DEMO.<br>Booking dan pemanggilan hanya simulasi akademik.</p>
        </div>
        <div class="hero-visual" aria-label="Ilustrasi alur informasi fasilitas, layanan, dan simulasi antrean">
            <div class="visual-label"><span class="status-dot" aria-hidden="true"></span> PUSAT AKSES LAYANAN</div>
            <h2 class="access-panel-title">Temukan fasilitas<br>yang kamu perlukan.</h2>
            <form class="hero-search" action="<?= e(url('fasilitas')) ?>" method="get" aria-label="Cari fasilitas dari beranda"><div class="form-field"><label for="hero-facility-q">Nama fasilitas</label><input id="hero-facility-q" name="q" type="search" maxlength="120" placeholder="Cari Puskesmas, klinik, rumah sakit…"></div><div class="form-field"><label for="hero-district">Wilayah</label><select id="hero-district" name="district"><option value="">Semua kecamatan</option><?php foreach (App\Helpers\CatalogValidator::DISTRICTS as $heroDistrict): ?><option><?= e($heroDistrict) ?></option><?php endforeach; ?></select></div><button class="button primary" type="submit">Cari fasilitas →</button></form>
            <a class="flow-card" href="<?= e(url('fasilitas')) ?>"><span class="step-number">01</span><div><strong>Temukan fasilitas</strong><small>Puskesmas, klinik, dan rumah sakit</small></div><span aria-hidden="true">↗</span></a>
            <div class="flow-connector" aria-hidden="true"></div>
            <a class="flow-card" href="<?= e(url('layanan')) ?>"><span class="step-number">02</span><div><strong>Kenali layanannya</strong><small>Kategori yang tersusun, informasi jelas</small></div><span aria-hidden="true">↗</span></a>
            <div class="flow-connector" aria-hidden="true"></div>
            <a class="flow-card muted-card" href="<?= e(url('cara-kerja')) ?>"><span class="step-number">03</span><div><strong>Simulasikan antrean</strong><small>Nomor tersimpan, dipanggil FIFO</small></div><span class="demo-badge">SIMULASI</span></a>
            <div class="visual-footer"><span aria-hidden="true">＋</span> Informasi publik, bukan diagnosis medis.</div>
        </div>
    </div>
</section>
<section class="container quick-access-section" aria-labelledby="quick-access-title">
    <div class="section-heading compact-heading"><div><span class="eyebrow">ADA YANG BISA KAMI BANTU?</span><h2 id="quick-access-title">Mau mulai dari mana?</h2></div><span class="section-hint">Pilih sesuai kebutuhan Anda.</span></div>
    <?php $quickLinks = [
        ['path' => 'fasilitas', 'icon' => 'building', 'title' => 'Cari fasilitas', 'description' => 'Jelajahi direktori Sidoarjo'],
        ['path' => 'layanan', 'icon' => 'cross', 'title' => 'Kenali layanan', 'description' => 'Lihat kategori & layanan'],
        ['path' => 'peta', 'icon' => 'pin', 'title' => 'Buka peta', 'description' => 'Lokasi yang terverifikasi'],
        ['path' => 'cara-kerja', 'icon' => 'ticket', 'title' => 'Panduan antrean', 'description' => 'Pelajari alur simulasinya'],
    ]; require PROJECT_ROOT . '/app/Views/partials/quick-links.php'; ?>
</section>
<section class="scope-strip"><div class="container scope-grid"><div><strong>3 jenis fasilitas</strong><span>Puskesmas · Klinik · Rumah sakit</span></div><div><strong>Satu wilayah, lebih terarah</strong><span>Kabupaten Sidoarjo, Jawa Timur</span></div><div><strong>SDG 3</strong><span>Kehidupan sehat dan sejahtera</span></div></div></section>
<section class="section container featured-facilities"><div class="section-heading"><div><span class="eyebrow">DARI DIREKTORI</span><h2>Kenali fasilitas yang tercatat.</h2></div><a href="<?= e(url('fasilitas')) ?>">Seluruh fasilitas →</a></div>
    <?php if (!$featuredDatabaseReady): ?><p class="small-note">Data fasilitas sementara tidak dapat diakses. Tidak ada data pengganti yang dibuat otomatis.</p><?php elseif (!$featured): ?><p class="small-note">Belum ada fasilitas aktif.</p><?php else: ?><div class="card-grid facility-grid"><?php foreach ($featured as $facility): ?><?php require PROJECT_ROOT . '/app/Views/partials/facility-card.php'; ?><?php endforeach; ?></div><?php endif; ?>
</section>
