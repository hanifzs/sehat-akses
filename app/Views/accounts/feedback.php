<?php if ($success ?? null): ?><div class="success-message" role="status"><?= e($success) ?></div><?php endif; ?>
<?php if (!empty($errors)): ?>
<div class="form-errors" id="form-errors" tabindex="-1" role="alert" aria-labelledby="error-heading"><h2 id="error-heading">Periksa kembali perubahan Anda</h2><ul>
<?php foreach ($errors as $key => $message): ?><li><?php if ($key !== '_form'): ?><a href="#<?= e($key === 'current_password' ? ($errorPasswordId ?? $key) : $key) ?>"><?= e($message) ?></a><?php else: ?><?= e($message) ?><?php endif; ?></li><?php endforeach; ?>
</ul><p>Muat ulang untuk menggunakan versi data terbaru. Password tidak diisi kembali.</p></div>
<?php endif; ?>
