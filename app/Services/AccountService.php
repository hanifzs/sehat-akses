<?php
declare(strict_types=1);
namespace App\Services;

use App\Core\Database;
use App\Core\FormException;
use App\Helpers\AccountRules;
use App\Helpers\CatalogValidator;

final class AccountService
{
    public function __construct(private readonly Database $database, private readonly AuthRateLimiter $limiter) {}

    public function manage(int $actor, string $action, int $id, array $input): int
    {
        $this->limiter->consume('account-admin:' . $actor, 30, 900);
        return $this->transaction(function () use ($actor, $action, $id, $input): int {
            $pdo = $this->database->connection();
            // Satu urutan lock termasuk SEMUA admin: menjaga admin terakhir saat dua admin saling mengubah.
            $q = $pdo->prepare("SELECT * FROM users WHERE role='admin' OR id IN (?,?) ORDER BY id FOR UPDATE");
            $q->execute([$actor,$id]); $users = [];
            foreach ($q->fetchAll() as $row) { $users[(int) $row['id']] = $row; }
            $admin = $users[$actor] ?? null;
            if (!$admin || $admin['role'] !== 'admin' || !$admin['is_active']) { $this->fail('Akses admin tidak lagi tersedia.', 403); }
            $this->reauth($admin, $input);
            if (($input['confirm'] ?? null) !== '1') { $this->fail('Centang konfirmasi perubahan akun.'); }
            $before = null; $after = null;
            if ($action === 'create') {
                $data = AccountRules::identity($input) + AccountRules::access($input);
                $hash = password_hash(AccountRules::password($input), PASSWORD_DEFAULT);
                $q = $pdo->prepare('INSERT INTO users(name,email,password,role,is_active) VALUES(?,?,?,?,?)');
                $q->execute([$data['name'],$data['email'],$hash,$data['role'],$data['is_active']]);
                $id = (int) $pdo->lastInsertId(); $after = ['id' => $id] + $data;
            } else {
                $before = $users[$id] ?? null;
                if (!$before) { $this->fail('Akun tidak ditemukan.', 404); }
                if ($id === $actor) { $this->fail('Kelola akun sendiri melalui Profil. Admin tidak dapat menghapus atau mengubah akses sendiri.', 409); }
                if ((int) $before['row_version'] !== CatalogValidator::id($input['row_version'] ?? null)) {
                    $this->fail('Akun berubah sejak formulir dibuka. Muat ulang dahulu.', 409);
                }
                if ($action === 'update') {
                    $data = AccountRules::identity($input, $before) + AccountRules::access($input);
                    $this->lastAdmin($users, $before, $data);
                    if ($data['role'] !== $before['role']) {
                        foreach (['queues','facility_staff'] as $table) {
                            $q = $pdo->prepare("SELECT 1 FROM $table WHERE user_id=? LIMIT 1"); $q->execute([$id]);
                            if ($q->fetchColumn()) { $this->fail('Peran tidak dapat diubah saat akun mempunyai antrean atau penugasan. Cabut penugasan dahulu; riwayat antrean tetap dilindungi.', 409); }
                        }
                    }
                    $q = $pdo->prepare('UPDATE users SET name=?,email=?,role=?,is_active=?,row_version=row_version+1,session_version=session_version+1 WHERE id=?');
                    $q->execute([$data['name'],$data['email'],$data['role'],$data['is_active'],$id]); $after = ['id' => $id] + $data;
                } elseif ($action === 'delete') {
                    $this->lastAdmin($users, $before, ['role' => $before['role'], 'is_active' => 0]);
                    // FK RESTRICT melindungi antrean/audit/penugasan; tidak cascade riwayat.
                    $q = $pdo->prepare('DELETE FROM users WHERE id=?'); $q->execute([$id]);
                } elseif ($action === 'assign' || $action === 'unassign') {
                    if ($before['role'] !== 'petugas') { $this->fail('Penugasan hanya untuk akun petugas.', 409); }
                    $facility = CatalogValidator::id($input['facility_id'] ?? null);
                    $q = $pdo->prepare('SELECT id,is_active FROM facilities WHERE id=? FOR UPDATE'); $q->execute([$facility]); $f = $q->fetch();
                    if (!$f) { $this->fail('Fasilitas tidak ditemukan.', 404); }
                    if ($action === 'assign') {
                        if (!$f['is_active'] || !$before['is_active']) { $this->fail('Aktifkan petugas dan fasilitas sebelum menambah penugasan.', 409); }
                        $q = $pdo->prepare('INSERT INTO facility_staff(user_id,facility_id) VALUES(?,?)'); $q->execute([$id,$facility]);
                    } else {
                        $q = $pdo->prepare('DELETE FROM facility_staff WHERE user_id=? AND facility_id=?'); $q->execute([$id,$facility]);
                        if ($q->rowCount() !== 1) { $this->fail('Penugasan sudah dicabut. Muat ulang.', 409); }
                    }
                    $q = $pdo->prepare('UPDATE users SET row_version=row_version+1 WHERE id=?'); $q->execute([$id]);
                    $before = ['id' => $id, 'facility_id' => $facility, 'assigned' => $action === 'unassign'];
                    $after = ['id' => $id, 'facility_id' => $facility, 'assigned' => $action === 'assign'];
                } else { $this->fail('Operasi akun tidak dikenal.', 400); }
            }
            $this->audit($actor, 'account.' . $action, $id, $before, $after);
            return $id;
        });
    }

    public function profile(int $actor, bool $passwordOnly, array $input): void
    {
        $this->limiter->consume('account-profile:' . $actor, 10, 900);
        $this->transaction(function () use ($actor, $passwordOnly, $input): void {
            $pdo = $this->database->connection();
            $q = $pdo->prepare('SELECT * FROM users WHERE id=? FOR UPDATE'); $q->execute([$actor]); $before = $q->fetch();
            if (!$before || !$before['is_active']) { $this->fail('Akun tidak lagi aktif.', 403); }
            $this->reauth($before, $input);
            if (($input['confirm'] ?? null) !== '1') { $this->fail('Centang konfirmasi perubahan profil.'); }
            if (CatalogValidator::id($input['row_version'] ?? null) !== (int) $before['row_version']) {
                $this->fail('Profil berubah. Muat ulang sebelum menyimpan.', 409);
            }
            if ($passwordOnly) {
                $password = AccountRules::password($input);
                if (password_verify($password, $before['password'])) { $this->fail('Gunakan password baru yang berbeda.'); }
                $q = $pdo->prepare('UPDATE users SET password=?,row_version=row_version+1,session_version=session_version+1 WHERE id=?');
                $q->execute([password_hash($password, PASSWORD_DEFAULT),$actor]);
                $after = ['id' => $actor, 'password_changed' => true];
            } else {
                $data = AccountRules::identity($input, $before);
                $q = $pdo->prepare('UPDATE users SET name=?,email=?,row_version=row_version+1,session_version=session_version+1 WHERE id=?');
                $q->execute([$data['name'],$data['email'],$actor]); $after = ['id' => $actor] + $data;
            }
            $this->audit($actor, $passwordOnly ? 'profile.password' : 'profile.update', $actor, $passwordOnly ? null : $before, $after);
        });
    }
    private function reauth(array $user, array $input): void
    {
        $password = $input['current_password'] ?? null;
        if (!is_string($password) || strlen($password) > 72 || str_contains($password, "\0") || !password_verify($password, $user['password'])) {
            throw new FormException(['current_password' => 'Password akun Anda tidak sesuai.'], 422);
        }
    }
    private function lastAdmin(array $users, array $before, array $after): void
    {
        if ($before['role'] !== 'admin' || !$before['is_active'] || ($after['role'] === 'admin' && $after['is_active'])) { return; }
        $count = count(array_filter($users, static fn ($u) => $u['role'] === 'admin' && $u['is_active']));
        if ($count <= 1) { $this->fail('Minimal satu admin aktif harus dipertahankan.', 409); }
    }
    private function audit(int $actor, string $action, int $id, ?array $before, ?array $after): void
    {
        // Metadata minimum: tidak menyimpan nama/email/password/hash atau data medis di audit.
        $safe = static fn (?array $data) => $data === null ? null : array_intersect_key($data, array_flip(['id','role','is_active','facility_id','assigned','password_changed']));
        $q = $this->database->connection()->prepare('INSERT INTO activity_logs(user_id,activity,description,entity_type,entity_id,before_data,after_data,is_undoable) VALUES(?,?,?,?,?,?,?,0)');
        $q->execute([$actor,$action,'Perubahan akun/penugasan simulasi.', 'user',$id,
            $before === null ? null : json_encode($safe($before), JSON_THROW_ON_ERROR),
            $after === null ? null : json_encode($safe($after), JSON_THROW_ON_ERROR)]);
    }
    private function transaction(callable $callback): mixed
    {
        $pdo = $this->database->connection(); $pdo->beginTransaction();
        try { $result = $callback(); $pdo->commit(); return $result; }
        catch (\Throwable $error) {
            if ($pdo->inTransaction()) { $pdo->rollBack(); }
            if ($error instanceof \PDOException) {
                $code = (int) ($error->errorInfo[1] ?? 0);
                if (in_array($code, [1062,1451,1452,1205,1213], true)) { $this->fail('Data bertabrakan, masih mempunyai riwayat/penugasan, atau sedang diubah. Muat ulang; gunakan nonaktifkan untuk akun bersejarah.', 409); }
            }
            throw $error;
        }
    }
    private function fail(string $message, int $status = 422): never { throw new FormException(['_form' => $message], $status); }
}
