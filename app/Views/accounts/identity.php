<?php foreach (['name' => ['Nama','text',120], 'email' => ['Email','email',190]] as $key => [$label,$type,$length]): ?>
<div class="form-field"><label for="<?= e($key) ?>"><?= e($label) ?> *</label><input type="<?= e($type) ?>" id="<?= e($key) ?>" name="<?= e($key) ?>" value="<?= e($record[$key]) ?>" maxlength="<?= e($length) ?>" autocomplete="<?= e($key) ?>" required <?= isset($errors[$key]) ? 'aria-invalid="true"' : '' ?> aria-describedby="<?= e($key) ?>-error"><span class="field-error" id="<?= e($key) ?>-error"><?= e($errors[$key] ?? '') ?></span></div>
<?php endforeach; ?>
