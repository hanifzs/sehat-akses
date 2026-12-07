<section class="dashboard-welcome"><span class="eyebrow">AKUN / PROFIL & KEAMANAN</span><h1>Atur akun Anda.</h1><p>Perubahan memerlukan password saat ini. Sesudah berhasil, semua sesi lama dicabut dan Anda diminta masuk kembali. Email belum diverifikasi melalui email; periksa penulisannya.</p></section>
<?php require __DIR__ . '/feedback.php'; ?>
<section class="dashboard-panel"><h2>Profil pribadi</h2><p>Peran: <strong><?= e($viewer['role']) ?></strong>. Peran, status dan penugasan tidak dapat diubah melalui profil.</p>
<form class="catalog-form" method="post" action="<?= e(url('profil')) ?>">
<?= csrf_field() ?><input type="hidden" name="row_version" value="<?= e($record['row_version']) ?>">
<?php require __DIR__ . '/identity.php'; $prefix = ''; require __DIR__ . '/reauth.php'; ?>
<div class="form-actions field-full"><button type="submit" class="button primary">Simpan profil & masuk ulang →</button></div></form></section>
<section class="dashboard-panel"><h2>Ganti password</h2><p>Masukkan password saat ini dan password baru yang berbeda. Tidak ada reset password melalui email.</p>
<form class="catalog-form" method="post" action="<?= e(url('profil/password')) ?>">
<?= csrf_field() ?><input type="hidden" name="row_version" value="<?= e($record['row_version']) ?>">
<?php require __DIR__ . '/password.php'; $prefix = 'security-'; require __DIR__ . '/reauth.php'; ?>
<div class="form-actions field-full"><button type="submit" class="button primary">Ganti password & masuk ulang →</button></div></form></section>
