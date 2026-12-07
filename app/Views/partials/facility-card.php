<article class="info-card facility-card">
    <div class="card-top"><span class="category-label"><?= e(facility_type_label($facility['type'])) ?></span><?php if ($facility['is_demo']): ?><span class="demo-badge">DEMO</span><?php endif; ?></div>
    <h2><a href="<?= e(url('fasilitas/detail', ['id' => $facility['id']])) ?>"><?= e($facility['name']) ?></a></h2>
    <p><?= e(mb_strimwidth($facility['description'], 0, 160, '…', 'UTF-8')) ?></p>
    <dl><dt>Kecamatan</dt><dd><?= e($facility['district']) ?></dd><dt>Alamat</dt><dd><?= e($facility['address']) ?></dd></dl>
    <a class="text-link" href="<?= e(url('fasilitas/detail', ['id' => $facility['id']])) ?>">Detail & layanan →</a>
</article>
