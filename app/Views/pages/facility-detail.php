<section class="container section">
    <a class="text-link" href="<?= e(url('fasilitas')) ?>">← Direktori fasilitas</a>
    <div class="detail-title"><span class="eyebrow"><?= e(strtoupper(facility_type_label($facility['type']))) ?> / <?= e(strtoupper($facility['district'])) ?></span>
        <h1 class="page-title"><?= e($facility['name']) ?></h1>
        <?php if ($facility['is_demo']): ?><span class="demo-badge">DEMO — BUKAN FASILITAS NYATA</span><?php else: ?><span class="phase-badge">Sumber diperiksa pengelola</span><?php endif; ?>
    </div>
    <p class="lead narrow text-preserve"><?= e($facility['description']) ?></p>
    <?php if ($facility['is_demo']): ?><div class="dashboard-note"><strong>Data demonstrasi akademik.</strong><p>Informasi fasilitas dan layanan ini tidak boleh digunakan sebagai informasi layanan kesehatan nyata.</p></div><?php endif; ?>
    <div class="detail-grid">
        <article class="info-card"><h2>Informasi fasilitas</h2><dl class="detail-data"><dt>Alamat</dt><dd class="text-preserve"><?= e($facility['address']) ?></dd><dt>Kecamatan</dt><dd><?= e($facility['district']) ?></dd><dt>Telepon</dt><dd><?= e($facility['phone'] ?? 'Belum tersedia / belum diverifikasi') ?></dd><dt>Jam operasional</dt><dd class="text-preserve"><?= e($facility['operating_hours'] ?? 'Belum tersedia / belum diverifikasi') ?></dd></dl>
            <?php if (safe_source_url($facility['source_url'])): ?><p class="small-note">Sumber informasi: <a href="<?= e($facility['source_url']) ?>" rel="noopener noreferrer" target="_blank">Buka sumber ↗</a><br>Tanggal pemeriksaan: <?= e(substr($facility['verified_at'] ?? '', 0, 10) ?: 'belum dicatat') ?></p><?php endif; ?>
        </article>
        <article class="info-card"><h2>Lokasi di peta</h2>
            <?php if (App\Services\MapService::eligible($facility)): ?><p>Koordinat memiliki sumber dan tanggal pemeriksaan yang dicatat pengelola. Label DEMO tetap berlaku bila fasilitas demonstrasi.</p><p class="small-note">Diperiksa: <?= e(substr($facility['coordinates_verified_at'], 0, 10)) ?><br><a href="<?= e($facility['coordinate_source_url']) ?>" rel="noopener noreferrer" target="_blank">Sumber lokasi ↗</a></p><a class="button primary" href="<?= e(url('peta', ['facility_id' => $facility['id']])) ?>">Buka lokasi di peta ↗</a>
            <?php else: ?><p>Koordinat belum tersedia atau belum memiliki bukti pemeriksaan. Tidak ada marker yang dibuat-buat untuk fasilitas ini.</p><a class="button secondary" href="<?= e(url('peta')) ?>">Buka peta wilayah ↗</a><?php endif; ?>
        </article>
    </div>
    <section class="detail-services" id="layanan"><div class="section-heading"><div><span class="eyebrow">LAYANAN FASILITAS</span><h2>Layanan yang tercatat</h2></div><a href="<?= e(url('layanan', ['facility_id' => $facility['id']])) ?>">Semua layanan fasilitas →</a></div>
        <?php if (!$services): ?><div class="empty-state">Belum ada layanan aktif yang dapat ditampilkan.</div><?php else: ?>
            <div class="card-grid"><?php foreach ($services as $service): ?><article class="info-card"><div class="card-top"><span class="category-label"><?= e($service['category_name']) ?></span><?php if ($service['effective_demo']): ?><span class="demo-badge">DEMO</span><?php endif; ?></div><h3><?= e($service['name']) ?></h3><p class="text-preserve"><?= e($service['description']) ?></p><p class="small-note">Kapasitas simulasi: <?= e($service['daily_capacity']) ?> per hari. Bukan kapasitas fasilitas nyata.</p><?php require PROJECT_ROOT . '/app/Views/partials/booking-link.php'; ?></article><?php endforeach; ?></div>
        <?php endif; ?>
        <p class="small-note">Booking hanya simulasi, bukan pendaftaran resmi. Tanggal hari ini hingga 7 hari ke depan, tanpa jaminan jam layanan.</p>
    </section>
</section>
