<?php
$register = $mode === 'register';
$oldValue = static fn (string $key): string => e(mb_substr((string) ($old[$key] ?? ''), 0, $key === 'email' ? 190 : 120));
$invalid = static fn (string $key): string => isset($errors[$key]) ? ' aria-invalid="true"' : '';
?>
<section class="container auth-section">
    <aside class="auth-intro">
        <span class="eyebrow">SEHAT AKSES / AKUN PENGGUNA</span>
        <img class="auth-art" src="<?= e(asset('images/health-kit.svg')) ?>" width="220" height="190" alt="">
        <h1><?= $register ? 'Langkah kecil,<br>akses lebih dekat.' : 'Selamat datang<br>kembali.' ?></h1>
        <p class="lead"><?= $register ? 'Buat akun pasien untuk mengikuti pengembangan simulasi layanan kesehatan di Sidoarjo.' : 'Satu pintu masuk untuk pasien, petugas, dan admin. Dashboard menyesuaikan peran akun Anda.' ?></p>
        <div class="auth-assurance"><span class="step-number" aria-hidden="true">+</span><div><strong>Akademik, bukan layanan resmi.</strong><p>Jangan memasukkan NIK atau informasi medis. Booking dan pemanggilan antrean hanya simulasi, bukan pendaftaran ke fasilitas kesehatan.</p></div></div>
        <a class="text-link" href="<?= e(url('tentang')) ?>">Pahami batasan aplikasi →</a>
    </aside>
    <div class="auth-card">
        <span class="phase-badge"><?= $register ? 'KHUSUS AKUN PASIEN' : 'AKSES SESUAI PERAN' ?></span>
        <h2><?= e($title) ?></h2>
        <p class="form-intro"><?= $register ? 'Akun petugas dan admin tidak dapat dibuat melalui halaman ini.' : 'Gunakan email dan password akun Anda.' ?></p>
        <?php if (!$register): ?><ul class="auth-role-list" aria-label="Tiga peran akun"><li><strong>Pasien</strong><span>Daftar antrean</span></li><li><strong>Petugas</strong><span>Kelola antrean</span></li><li><strong>Admin</strong><span>Kelola aplikasi</span></li></ul><p class="small-note">Peran dikenali otomatis dari akun, bukan dipilih saat masuk.</p><?php endif; ?>
        <?php if ($success): ?><div class="success-message" role="status"><?= e($success) ?></div><?php endif; ?>
        <?php if ($errors): ?>
            <div class="form-errors" id="form-errors" role="alert" tabindex="-1" aria-labelledby="error-heading">
                <h3 id="error-heading">Periksa kembali formulir Anda</h3>
                <ul><?php foreach ($errors as $key => $error): ?><li><?php if ($key !== '_form'): ?><a href="#<?= e($key) ?>"><?= e($error) ?></a><?php else: ?><?= e($error) ?><?php endif; ?></li><?php endforeach; ?></ul>
            </div>
        <?php endif; ?>
        <form action="<?= e(url($register ? 'daftar' : 'masuk')) ?>" method="post" class="auth-form">
            <?= csrf_field() ?>
            <?php if ($register): ?>
                <div class="form-field">
                    <label for="name">Nama lengkap</label>
                    <input id="name" name="name" autocomplete="name" required minlength="2" maxlength="120" value="<?= $oldValue('name') ?>"<?= $invalid('name') ?> aria-describedby="name-error">
                    <span class="field-error" id="name-error"><?= e($errors['name'] ?? '') ?></span>
                </div>
            <?php endif; ?>
            <div class="form-field">
                <label for="email">Alamat email</label>
                <input type="email" id="email" name="email" autocomplete="username" inputmode="email" required maxlength="190" value="<?= $oldValue('email') ?>"<?= $invalid('email') ?> aria-describedby="email-error">
                <span class="field-error" id="email-error"><?= e($errors['email'] ?? '') ?></span>
            </div>
            <div class="form-field">
                <label for="password">Password</label>
                <div class="password-control">
                    <input type="password" id="password" name="password" autocomplete="<?= $register ? 'new-password' : 'current-password' ?>" required <?= $register ? 'minlength="12"' : '' ?><?= $invalid('password') ?> aria-describedby="password-help password-error">
                    <button class="password-toggle" type="button" aria-controls="password" aria-pressed="false" hidden>Tampilkan</button>
                </div>
                <span class="field-help" id="password-help"><?= $register ? 'Minimal 12 karakter, maksimal 72 byte. Anda dapat menggunakan password manager.' : 'Password tidak dibatasi untuk salin/tempel atau password manager.' ?></span>
                <span class="field-error" id="password-error"><?= e($errors['password'] ?? '') ?></span>
            </div>
            <?php if ($register): ?>
                <div class="form-field">
                    <label for="password_confirmation">Konfirmasi password</label>
                    <input type="password" id="password_confirmation" name="password_confirmation" autocomplete="new-password" required minlength="12"<?= $invalid('password_confirmation') ?> aria-describedby="password_confirmation-error">
                    <span class="field-error" id="password_confirmation-error"><?= e($errors['password_confirmation'] ?? '') ?></span>
                </div>
                <div class="form-field">
                    <label class="checkbox-label" for="acknowledge"><input type="checkbox" id="acknowledge" name="acknowledge" value="1" required <?= ($old['acknowledge'] ?? '') === '1' ? 'checked' : '' ?><?= $invalid('acknowledge') ?> aria-describedby="acknowledge-error"><span>Saya memahami aplikasi ini merupakan simulasi akademik, bukan sistem resmi fasilitas kesehatan.</span></label>
                    <span class="field-error" id="acknowledge-error"><?= e($errors['acknowledge'] ?? '') ?></span>
                </div>
            <?php endif; ?>
            <button class="button primary auth-submit" type="submit"><?= $register ? 'Buat akun pasien' : 'Masuk ke akun' ?> <span aria-hidden="true">→</span></button>
        </form>
        <p class="form-switch"><?= $register ? 'Sudah memiliki akun?' : 'Belum punya akun pasien?' ?> <a href="<?= e(url($register ? 'masuk' : 'daftar')) ?>"><?= $register ? 'Masuk di sini' : 'Daftar sekarang' ?></a></p>
    </div>
</section>
