<form action="<?= e(url($filterAction)) ?>" method="get" class="filter-bar" aria-label="Filter fasilitas kesehatan">
    <div class="form-field"><label for="q">Nama fasilitas</label><input type="search" id="q" name="q" maxlength="120" value="<?= e($filters['q']) ?>" placeholder="Cari Puskesmas, klinik, rumah sakit…"></div>
    <div class="form-field"><label for="type">Jenis fasilitas</label><select id="type" name="type"><option value="">Semua jenis</option><?php foreach (App\Helpers\CatalogValidator::TYPES as $type): ?><option value="<?= e($type) ?>" <?= $filters['type'] === $type ? 'selected' : '' ?>><?= e(facility_type_label($type)) ?></option><?php endforeach; ?></select></div>
    <div class="form-field"><label for="district">Kecamatan</label><select id="district" name="district"><option value="">Semua kecamatan</option><?php foreach (App\Helpers\CatalogValidator::DISTRICTS as $district): ?><option <?= $filters['district'] === $district ? 'selected' : '' ?>><?= e($district) ?></option><?php endforeach; ?></select></div>
    <?php if ($filters['facility_id'] !== ''): ?><input type="hidden" name="facility_id" value="<?= e($filters['facility_id']) ?>"><?php endif; ?>
    <button class="button primary" type="submit">Terapkan →</button><a class="filter-reset" href="<?= e(url($filterAction)) ?>">Reset filter</a>
</form>
