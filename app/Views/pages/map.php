<?php
$demoFacilities = array_values(array_filter($facilities, static fn (array $row): bool => (bool) $row['is_demo']));
$verifiedOnPage = count(array_filter($facilities, [App\Services\MapService::class, 'eligible']));
$symbols = ['puskesmas' => 'P', 'klinik' => 'K', 'rumah_sakit' => 'R'];
?>
<section class="container section map-page">
    <div class="map-page-heading"><div><span class="eyebrow">FASILITAS / KABUPATEN SIDOARJO</span><h1 class="page-title">Sebaran fasilitas kesehatan</h1><p class="lead">Pilih fasilitas untuk melihat informasi dan layanannya. Skema DEMO dapat digunakan tanpa koneksi peta.</p></div><span class="phase-badge">DIREKTORI & SIMULASI</span></div>
    <?php require PROJECT_ROOT . '/app/Views/partials/facility-filters.php'; ?>
    <?php if (!$databaseReady): ?><div class="form-errors" role="alert"><strong>Data fasilitas sementara tidak dapat diakses.</strong><p>Tidak ada fasilitas pengganti yang dibuat otomatis.</p><a href="<?= e(url('peta', $filters)) ?>">Coba muat ulang halaman →</a></div><?php endif; ?>
    <div class="map-workspace">
        <div class="map-canvas-column">
            <div class="schematic-shell" id="map-schematic"><div class="map-canvas-label">SKEMA DEMO · BUKAN LOKASI GEOGRAFIS</div>
                <div class="schematic-grid">
                    <?php foreach ($demoFacilities as $index => $demoFacility): ?><a class="schematic-node <?= e('node-' . $demoFacility['type']) ?>" href="#map-facility-<?= e($demoFacility['id']) ?>" data-select-facility="<?= e($demoFacility['id']) ?>"><span class="schematic-symbol" aria-hidden="true"><?= e($symbols[$demoFacility['type']]) ?></span><strong><?= e($demoFacility['name']) ?></strong><small>DEMO · titik ilustrasi <?= e($index + 1) ?></small></a><?php endforeach; ?>
                    <?php if (!$demoFacilities): ?><div class="schematic-empty"><strong><?= $databaseReady ? 'Tidak ada fasilitas DEMO sesuai filter.' : 'Skema belum tersedia.' ?></strong><p>Gunakan daftar fasilitas atau muat peta geografis untuk koordinat yang telah diperiksa.</p></div><?php endif; ?>
                </div><p class="schematic-disclaimer">Posisi kartu hanya ilustrasi tata letak, bukan koordinat, jarak, jalur rujukan, atau batas kecamatan.</p>
            </div>
            <div id="facility-map" class="facility-map" data-endpoint="<?= e(url('peta/data', $filters)) ?>" role="region" aria-label="Peta fasilitas kesehatan, navigasi zoom tersedia setelah dimuat" tabindex="0" hidden></div>
            <div class="map-legend" aria-label="Legenda jenis fasilitas"><span><i class="legend-puskesmas" aria-hidden="true"></i> P · Puskesmas</span><span><i class="legend-klinik" aria-hidden="true"></i> K · Klinik</span><span><i class="legend-rumah_sakit" aria-hidden="true"></i> R · Rumah sakit</span></div>
            <div class="map-consent"><div><strong>Ingin melihat peta geografis?</strong><p>OpenStreetMap memerlukan internet. Dengan menekan tombol, browser meminta ubin ke penyedia peta. Hanya koordinat bersumber dan telah diperiksa yang menjadi marker; titik tengah wilayah bukan fasilitas.</p></div><div class="map-load-actions"><button class="button primary" id="load-map" type="button">Muat peta OpenStreetMap</button><button class="button secondary" id="show-schematic" type="button" hidden>Kembali ke skema DEMO</button></div></div>
            <p id="map-status" role="status" aria-live="polite">Skema DEMO tersedia tanpa internet. Peta belum dimuat; belum ada permintaan ubin OpenStreetMap.</p>
        </div>
        <aside class="map-detail-sidebar" aria-label="Ringkasan dan detail fasilitas">
            <section class="map-summary-card"><h2>Ringkasan direktori</h2><div class="map-summary-metrics"><div><span>Sesuai filter</span><strong><?= $databaseReady ? e($total) : '—' ?></strong></div><div><span>Koordinat siap*</span><strong><?= $databaseReady ? e($verifiedOnPage) : '—' ?></strong></div></div><p class="small-note">*Dari <?= e(count($facilities)) ?> fasilitas pada halaman ini. Aktif di direktori tidak berarti sedang buka.</p></section>
            <section class="map-selected-card"><span class="eyebrow">FASILITAS TERPILIH</span><div id="selected-facility" aria-live="polite" aria-atomic="true"><h2>Kenali fasilitasnya.</h2><p>Pilih kartu di skema, daftar, atau marker peta. Detail akan tampil di sini.</p><div class="selected-placeholder-icon" aria-hidden="true"><svg width="40" height="40" viewBox="0 0 24 24"><use href="<?= e(asset('images/ui-icons.svg')) ?>#building"></use></svg></div></div></section>
            <a class="map-guide-link" href="<?= e(url('cara-kerja')) ?>">Butuh bantuan? Lihat panduan antrean →</a>
        </aside>
    </div>
    <section class="map-directory" aria-labelledby="map-directory-heading"><div class="panel-heading"><div><span class="eyebrow">TETAP TERSEDIA TANPA MEMUAT PETA</span><h2 id="map-directory-heading">Fasilitas sesuai filter</h2></div><a class="text-link" href="<?= e(url('fasilitas', $filters)) ?>">Buka direktori →</a></div>
        <?php if ($databaseReady && !$facilities): ?><p class="empty-state">Tidak ada fasilitas yang sesuai. Coba kata kunci atau filter lain.</p><?php endif; ?>
        <div class="map-directory-grid"><?php foreach ($facilities as $mapFacility): ?>
            <article class="map-facility-card" id="map-facility-<?= e($mapFacility['id']) ?>" data-facility-id="<?= e($mapFacility['id']) ?>"><div class="card-top"><span class="category-label"><?= e(facility_type_label($mapFacility['type'])) ?></span><?php if ($mapFacility['is_demo']): ?><span class="demo-badge">DEMO</span><?php endif; ?></div><h3><?= e($mapFacility['name']) ?></h3><p>Kecamatan <?= e($mapFacility['district']) ?></p><small><?= App\Services\MapService::eligible($mapFacility) ? 'Koordinat memiliki sumber pemeriksaan.' : 'Belum tersedia marker koordinat terverifikasi.' ?></small><div class="map-card-actions"><button type="button" data-select-facility="<?= e($mapFacility['id']) ?>" aria-pressed="false" hidden>Lihat ringkasan</button><a href="<?= e(url('fasilitas/detail', ['id' => $mapFacility['id']])) ?>">Detail & layanan →</a></div>
                <template id="facility-preview-<?= e($mapFacility['id']) ?>"><h2><?= e($mapFacility['name']) ?></h2><p><?= e(facility_type_label($mapFacility['type'])) ?> · Kecamatan <?= e($mapFacility['district']) ?></p><?php if ($mapFacility['is_demo']): ?><span class="demo-badge">DEMO · BUKAN FASILITAS NYATA</span><?php endif; ?><dl class="map-selected-data"><div><dt>Alamat</dt><dd><?= e($mapFacility['address']) ?></dd></div><div><dt>Kontak</dt><dd><?= e($mapFacility['phone'] ?: 'Belum tersedia') ?></dd></div><div><dt>Jam layanan</dt><dd><?= e($mapFacility['operating_hours'] ?: 'Belum tersedia; konfirmasi langsung pada fasilitas nyata.') ?></dd></div><div><dt>Lokasi</dt><dd><?= App\Services\MapService::eligible($mapFacility) ? 'Sumber koordinat telah diperiksa.' : 'Belum tersedia marker koordinat terverifikasi.' ?></dd></div></dl><a class="button primary" href="<?= e(url('fasilitas/detail', ['id' => $mapFacility['id']])) ?>">Lihat detail & layanan →</a></template>
            </article>
        <?php endforeach; ?></div>
        <?php if ($databaseReady): ?><?php $paginationPath = 'peta'; require PROJECT_ROOT . '/app/Views/partials/pagination.php'; ?><?php endif; ?>
    </section>
    <section class="map-accessible-list" aria-labelledby="mapped-heading"><h2 id="mapped-heading">Marker peta geografis</h2><ul id="mapped-facilities"><li>Daftar marker tersedia setelah peta dimuat. Daftar fasilitas di atas tidak memerlukan peta.</li></ul><noscript><p>JavaScript diperlukan untuk peta dan panel pilihan. Semua tautan detail fasilitas tetap dapat digunakan.</p></noscript></section>
    <p class="small-note">Peta bukan layanan darurat, rekomendasi medis, atau rute tercepat. Verifikasi informasi langsung pada fasilitas nyata yang bersangkutan.</p>
</section>
