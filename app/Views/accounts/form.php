<section class="dashboard-welcome"><span class="eyebrow">ADMIN / AKUN SIMULASI</span><h1><?= e($title) ?></h1><p>Gunakan data seperlunya, tanpa NIK atau informasi medis. Setiap perubahan membutuhkan password admin Anda dan dicatat tanpa password/hash/email pada audit.</p></section>
<a class="text-link" href="<?= e(url('kelola/akun')) ?>">← Kembali ke daftar akun</a>
<?php require __DIR__ . '/feedback.php'; ?>
<section class="dashboard-panel"><h2><?= $deleting ? 'Konfirmasi hapus permanen' : 'Identitas & akses' ?></h2>
<?php if ($deleting): ?><p>Hapus <strong><?= e($record['name']) ?></strong> (<?= e($record['email']) ?>)? Hanya akun tanpa antrean, audit, dan penugasan dapat dihapus. Riwayat tidak ikut dihapus; nonaktifkan akun bila penghapusan ditolak.</p><?php else: ?><p>Update admin mencabut seluruh sesi target. Akun sendiri harus diubah melalui Profil. Peran dengan antrean/penugasan tidak dapat diganti sebelum referensinya ditangani; antrean tidak boleh dihapus untuk memaksa perubahan.</p><?php endif; ?>
<form class="catalog-form" method="post" action="<?= e(url('kelola/akun/' . ($deleting ? 'hapus' : ($recordId ? 'ubah' : 'buat')), $recordId ? ['id' => $recordId] : [])) ?>">
<?= csrf_field() ?><input type="hidden" name="row_version" value="<?= e($record['row_version']) ?>">
<?php if (!$deleting): ?>
<?php require __DIR__ . '/identity.php'; ?>
<div class="form-field"><label for="role">Peran *</label><select id="role" name="role" required><?php foreach (['pasien','petugas','admin'] as $role): ?><option value="<?= e($role) ?>" <?= $record['role'] === $role ? 'selected' : '' ?>><?= e(ucfirst($role)) ?></option><?php endforeach; ?></select></div>
<div class="form-field"><label for="is_active">Status *</label><select id="is_active" name="is_active" required><option value="1" <?= (string) $record['is_active'] === '1' ? 'selected' : '' ?>>Aktif</option><option value="0" <?= (string) $record['is_active'] === '0' ? 'selected' : '' ?>>Nonaktif</option></select></div>
<?php if (!$recordId): require __DIR__ . '/password.php'; endif; ?>
<?php endif; ?>
<?php $prefix = ''; require __DIR__ . '/reauth.php'; ?>
<div class="form-actions field-full"><button class="button primary" type="submit"><?= $deleting ? 'Hapus akun permanen' : 'Simpan akun' ?> →</button><a class="button secondary" href="<?= e(url('kelola/akun')) ?>">Batal</a></div></form></section>
<?php if ($recordId && !$deleting && $record['role'] === 'petugas'): ?>
<section class="dashboard-panel" id="penugasan"><h2>Penugasan fasilitas</h2><p>Pencabutan langsung membatasi akses pada request berikutnya. Hanya petugas/fasilitas aktif bisa menerima penugasan baru; penugasan lama tetap dapat dicabut saat nonaktif.</p>
<?php foreach ($assignments as $assignment): $prefix = 'revoke-' . $assignment['id'] . '-'; ?>
<details class="account-assignment"><summary><?= e($assignment['name']) ?> — <?= $assignment['is_active'] ? 'Aktif' : 'Nonaktif' ?></summary>
<form class="catalog-form" method="post" action="<?= e(url('kelola/akun/cabut', ['id' => $recordId])) ?>"><?= csrf_field() ?><input type="hidden" name="row_version" value="<?= e($record['row_version']) ?>"><input type="hidden" name="facility_id" value="<?= e($assignment['id']) ?>"><?php require __DIR__ . '/reauth.php'; ?><div class="form-actions field-full"><button class="button secondary" type="submit">Cabut penugasan ini</button></div></form></details>
<?php endforeach; ?>
<?php if (!$assignments): ?><p>Belum ada fasilitas penugasan.</p><?php endif; ?>
<h3>Tambah penugasan</h3><form class="catalog-form" method="post" action="<?= e(url('kelola/akun/tugas', ['id' => $recordId])) ?>"><?= csrf_field() ?><input type="hidden" name="row_version" value="<?= e($record['row_version']) ?>">
<div class="form-field"><label for="facility_id">Fasilitas aktif *</label><select id="facility_id" name="facility_id" required><option value="">Pilih fasilitas</option><?php foreach ($facilities as $facility): if (!$facility['is_active']) { continue; } ?><option value="<?= e($facility['id']) ?>"><?= e($facility['name']) ?></option><?php endforeach; ?></select></div>
<?php $prefix = 'assign-'; require __DIR__ . '/reauth.php'; ?><div class="form-actions field-full"><button class="button secondary" type="submit">Tambah penugasan →</button></div></form></section>
<?php endif; ?>
