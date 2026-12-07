<?php foreach (['password' => 'Password baru', 'password_confirmation' => 'Ulangi password baru'] as $key => $label): ?>
<div class="form-field"><label for="<?= e($key) ?>"><?= e($label) ?> *</label><input type="password" id="<?= e($key) ?>" name="<?= e($key) ?>" autocomplete="new-password" minlength="12" maxlength="72" required <?= isset($errors[$key]) ? 'aria-invalid="true"' : '' ?> aria-describedby="<?= e($key) ?>-error"><span class="field-error" id="<?= e($key) ?>-error"><?= e($errors[$key] ?? '') ?></span></div>
<?php endforeach; ?>
<p class="field-full small-note">Minimal 12 karakter, maksimal 72 byte. Password manager dan tempel diperbolehkan. Jangan gunakan password akun nyata.</p>
