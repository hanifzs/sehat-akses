<section class="dashboard-welcome"><span class="eyebrow">ADMIN / FORM KATALOG</span><h1><?= e($title) ?></h1><p>Kolom bertanda * wajib diisi. Informasi yang belum tersedia atau belum diverifikasi sebaiknya dibiarkan kosong.</p></section>
<a class="text-link" href="<?= e(url($catalogPath)) ?>">← Kembali ke daftar</a>
<section class="dashboard-panel">
    <?php if ($errors): ?><div class="form-errors" id="form-errors" tabindex="-1" role="alert" aria-labelledby="error-heading"><h2 id="error-heading">Data belum dapat disimpan</h2><ul><?php foreach ($errors as $key => $message): ?><li><?php if (isset($fields[$key])): ?><a href="#<?= e($key) ?>"><?= e($message) ?></a><?php else: ?><?= e($message) ?><?php endif; ?></li><?php endforeach; ?></ul><?php if (isset($errors['_form'])): ?><p><a href="<?= e(url($catalogPath . ($recordId === null ? '/buat' : '/ubah'), $recordId === null ? [] : ['id' => $recordId])) ?>">Muat ulang formulir dan periksa data terbaru</a></p><?php endif; ?></div><?php endif; ?>
    <form class="catalog-form" action="<?= e(url($catalogPath . ($recordId === null ? '/buat' : '/ubah'), $recordId === null ? [] : ['id' => $recordId])) ?>" method="post">
        <?= csrf_field() ?><input type="hidden" name="row_version" value="<?= e($values['row_version']) ?>">
        <?php foreach ($fields as $key => $field): ?>
            <div class="form-field <?= in_array($field['type'], ['textarea', 'checkbox'], true) ? 'field-full' : '' ?>">
                <?php if ($field['type'] === 'checkbox'): ?><label class="checkbox-label" for="<?= e($key) ?>"><input type="checkbox" id="<?= e($key) ?>" name="<?= e($key) ?>" value="1" <?= $values[$key] === '1' ? 'checked' : '' ?> aria-describedby="<?= e($key) ?>-error"><span><?= e($field['label']) ?></span></label>
                <?php else: ?>
                    <label for="<?= e($key) ?>"><?= e($field['label']) ?><?= !empty($field['required']) || ($field['type'] === 'select' && $key !== 'parent_id') ? ' *' : '' ?></label>
                    <?php if ($field['type'] === 'select'): ?><select id="<?= e($key) ?>" name="<?= e($key) ?>" <?= $key !== 'parent_id' ? 'required' : '' ?> <?= isset($errors[$key]) ? 'aria-invalid="true"' : '' ?> aria-describedby="<?= e($key) ?>-help <?= e($key) ?>-error"><?php foreach ($field['options'] as $value => $label): ?><option value="<?= e($value) ?>" <?= (string) $value === $values[$key] ? 'selected' : '' ?>><?= e($label) ?></option><?php endforeach; ?></select>
                    <?php elseif ($field['type'] === 'textarea'): ?><textarea id="<?= e($key) ?>" name="<?= e($key) ?>" rows="3" maxlength="<?= e($field['max']) ?>" <?= !empty($field['required']) ? 'required' : '' ?> <?= isset($errors[$key]) ? 'aria-invalid="true"' : '' ?> aria-describedby="<?= e($key) ?>-help <?= e($key) ?>-error"><?= e($values[$key]) ?></textarea>
                    <?php else: ?><input type="<?= e($field['type']) ?>" id="<?= e($key) ?>" name="<?= e($key) ?>" value="<?= e($values[$key]) ?>" <?= !empty($field['required']) ? 'required' : '' ?> <?= isset($field['max']) ? 'maxlength="' . e($field['max']) . '"' : '' ?> <?= isset($field['min']) ? 'min="' . e($field['min']) . '"' : '' ?> <?= isset($field['max_number']) ? 'max="' . e($field['max_number']) . '"' : '' ?> <?= isset($field['step']) ? 'step="' . e($field['step']) . '"' : '' ?> <?= $field['type'] === 'date' ? 'min="2000-01-01" max="' . date('Y-m-d') . '"' : '' ?> <?= isset($errors[$key]) ? 'aria-invalid="true"' : '' ?> aria-describedby="<?= e($key) ?>-help <?= e($key) ?>-error">
                    <?php endif; ?>
                <?php endif; ?>
                <span class="field-help" id="<?= e($key) ?>-help"><?= e($field['help'] ?? '') ?></span><span class="field-error" id="<?= e($key) ?>-error"><?= e($errors[$key] ?? '') ?></span>
            </div>
        <?php endforeach; ?>
        <div class="form-actions field-full"><button class="button primary" type="submit">Simpan <?= e(strtolower(App\Models\CatalogRepository::ENTITIES[$entity])) ?> →</button><a class="button secondary" href="<?= e(url($catalogPath)) ?>">Batal</a></div>
    </form>
</section>
