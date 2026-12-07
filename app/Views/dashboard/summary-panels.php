<div class="overview-panel-grid">
    <section class="dashboard-panel">
        <div class="panel-heading"><div><span class="eyebrow"><?= $viewer['role'] === 'admin' ? 'KATALOG APLIKASI' : 'MEJA ANTREAN' ?></span><h2><?= $viewer['role'] === 'admin' ? 'Fasilitas kesehatan' : 'Antrean hari ini' ?></h2></div><a class="text-link" href="<?= e(url($viewer['role'] === 'admin' ? 'kelola/fasilitas' : 'operasional/antrean')) ?>"><?= $viewer['role'] === 'admin' ? 'Kelola →' : 'Buka operasional →' ?></a></div>
        <?php if ($viewer['role'] === 'admin'): ?>
            <?php if (!$facilitySummary): ?><p class="empty-state">Belum ada fasilitas yang tercatat.</p><?php else: ?>
            <div class="table-scroll" tabindex="0" role="region" aria-label="Ringkasan fasilitas, dapat digeser horizontal"><table class="data-table"><caption class="visually-hidden">Maksimal enam fasilitas dari katalog aplikasi</caption><thead><tr><th scope="col">Fasilitas</th><th scope="col">Wilayah</th><th scope="col">Layanan aktif</th><th scope="col">Aksi</th></tr></thead><tbody>
            <?php foreach ($facilitySummary as $summaryFacility): ?><tr><td><strong><?= e($summaryFacility['name']) ?></strong><small><?= e(facility_type_label($summaryFacility['type'])) ?> · <?= $summaryFacility['is_active'] ? 'Aktif di direktori' : 'Nonaktif' ?></small></td><td><?= e($summaryFacility['district']) ?></td><td><?= e($summaryFacility['service_count']) ?></td><td><a href="<?= e(url('kelola/fasilitas/ubah', ['id' => $summaryFacility['id']])) ?>">Kelola</a></td></tr><?php endforeach; ?>
            </tbody></table></div><?php endif; ?>
        <?php else: ?>
            <?php $todayQueues = array_values(array_filter($queues, static fn (array $row): bool => $row['queue_date'] === date('Y-m-d') && in_array($row['status'], ['menunggu', 'dipanggil'], true))); ?>
            <?php if (!$todayQueues): ?><div class="empty-state"><strong>Belum ada antrean aktif pada ringkasan hari ini.</strong><p>Buka meja operasional untuk melihat seluruh antrean sesuai fasilitas penugasan.</p></div><?php else: ?>
            <ul class="today-queue-list"><?php foreach (array_slice($todayQueues, 0, 4) as $todayQueue): ?><li><span class="queue-number-small">#<?= e($todayQueue['queue_number']) ?></span><div><strong><?= e($todayQueue['service_name']) ?></strong><small><?= e($todayQueue['facility_name']) ?></small></div><span class="queue-status <?= e('status-' . $todayQueue['status']) ?>"><?= e(ucfirst($todayQueue['status'])) ?></span></li><?php endforeach; ?></ul>
            <?php endif; ?>
            <p class="small-note">Pemanggilan dilakukan FIFO melalui meja operasional, bukan dari urutan ringkasan ini.</p>
        <?php endif; ?>
    </section>
    <section class="dashboard-panel capacity-panel"><div class="panel-heading"><div><span class="eyebrow">SIMULASI / <?= e(date('d.m.Y')) ?></span><h2>Kapasitas antrean</h2></div></div>
        <p class="small-note">Nomor terpakai dibanding kuota harian. Menunggu, dipanggil, dan selesai memakai kuota; pembatalan tidak.</p>
        <?php if (!$capacity): ?><p class="empty-state">Belum ada layanan aktif dalam lingkup akun ini.</p><?php else: ?><ul class="capacity-list"><?php foreach ($capacity as $capacityRow): ?><li><div><strong><?= e($capacityRow['name']) ?></strong><span><?= e($capacityRow['used']) ?>/<?= e($capacityRow['daily_capacity']) ?></span></div><small><?= e($capacityRow['facility_name']) ?></small><meter min="0" max="<?= e(max(1, (int) $capacityRow['daily_capacity'])) ?>" value="<?= e(min((int) $capacityRow['used'], (int) $capacityRow['daily_capacity'])) ?>" aria-label="Kuota terpakai <?= e($capacityRow['name']) ?>"><?= e($capacityRow['used']) ?> dari <?= e($capacityRow['daily_capacity']) ?></meter></li><?php endforeach; ?></ul><?php endif; ?>
        <p class="small-note">Maksimal enam layanan aktif. Bukan estimasi waktu tunggu atau status buka fasilitas.</p>
    </section>
</div>
