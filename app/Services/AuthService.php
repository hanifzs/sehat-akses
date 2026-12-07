<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use App\Core\FormException;
use App\Core\Security;
use App\Helpers\AuthValidator;
use App\Models\User;

final class AuthService
{
    public const IDLE_SECONDS = 1800;
    public const ABSOLUTE_SECONDS = 28800;
    private bool $resolved = false;
    private ?array $viewer = null;

    public function __construct(private readonly Database $database, private readonly User $users, private readonly AuthRateLimiter $limiter)
    {
    }

    public static function dashboardPath(string $role): string
    {
        return match ($role) {
            'pasien' => 'dashboard/pasien',
            'petugas' => 'dashboard/petugas',
            'admin' => 'dashboard/admin',
            default => throw new \InvalidArgumentException('Role tidak dikenal.'),
        };
    }

    public function user(): ?array
    {
        if ($this->resolved) {
            return $this->viewer;
        }
        $this->resolved = true;
        $auth = $_SESSION['auth'] ?? null;
        if (!is_array($auth)) {
            return null;
        }
        $now = time();
        if (!isset($auth['id'], $auth['started_at'], $auth['last_seen'])
            || $now - (int) $auth['last_seen'] >= self::IDLE_SECONDS
            || $now - (int) $auth['started_at'] >= self::ABSOLUTE_SECONDS) {
            Security::resetSession();
            return null;
        }
        // Role/status selalu dibaca ulang tiap request: pencabutan akses langsung berlaku.
        $user = $this->users->findSessionUser((int) $auth['id']);
        if (!$user || !$user['is_active'] || !in_array($user['role'], ['pasien', 'petugas', 'admin'], true)
            || (int) ($auth['version'] ?? 1) !== (int) $user['session_version']) {
            Security::resetSession();
            return null;
        }
        $_SESSION['auth']['last_seen'] = $now;
        return $this->viewer = $user;
    }

    public function register(string $name, string $email, string $password, string $confirmation, string $acknowledge, string $ip): void
    {
        $name = trim($name);
        $email = AuthValidator::email($email);
        $errors = AuthValidator::registration($name, $email, $password, $confirmation, $acknowledge);
        if ($errors !== []) {
            throw new FormException($errors);
        }
        $this->limiter->consume('register:' . $ip, 10, 3600);
        $pdo = $this->database->connection();
        $pdo->beginTransaction();
        try {
            $id = $this->users->createPatient($name, $email, password_hash($password, PASSWORD_DEFAULT));
            $this->audit($id, 'auth.register', 'Akun pasien dibuat melalui registrasi publik.');
            $pdo->commit();
        } catch (\PDOException $error) {
            $pdo->rollBack();
            if ((int) ($error->errorInfo[1] ?? 0) === 1062) {
                throw new FormException(['email' => 'Alamat email tidak dapat digunakan. Jika sudah punya akun, silakan masuk.']);
            }
            throw $error;
        } catch (\Throwable $error) {
            $pdo->rollBack();
            throw $error;
        }
    }

    public function login(string $email, string $password, string $ip): array
    {
        $email = AuthValidator::email($email);
        $this->limiter->consume('login-ip:' . $ip, 40, 900);
        $this->limiter->consume('login-account:' . $ip . ':' . $email, 8, 900);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190 || $password === ''
            || strlen($password) > 72 || str_contains($password, "\0")) {
            throw new FormException(['_form' => 'Email atau password tidak sesuai.'], 401);
        }
        $user = $this->users->findForLogin($email);
        // Dummy hash bcrypt agar akun tidak ditemukan tetap menjalani verifikasi hash.
        $dummy = '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.';
        $verified = password_verify($password, $user['password'] ?? $dummy);
        if (!$user || !$verified || !$user['is_active']) {
            throw new FormException(['_form' => 'Email atau password tidak sesuai.'], 401);
        }
        if (password_needs_rehash($user['password'], PASSWORD_DEFAULT)) {
            $this->users->rehash((int) $user['id'], $user['password'], password_hash($password, PASSWORD_DEFAULT));
        }
        $this->audit((int) $user['id'], 'auth.login', 'Login berhasil.');
        Security::resetSession();
        $_SESSION['auth'] = ['id' => (int) $user['id'], 'version' => (int) $user['session_version'], 'started_at' => time(), 'last_seen' => time()];
        Security::csrfToken();
        unset($user['password']);
        $this->resolved = true;
        return $this->viewer = $user;
    }

    public function logout(): void
    {
        try {
            if ($user = $this->user()) {
                $this->audit((int) $user['id'], 'auth.logout', 'Logout pengguna.');
            }
        } catch (\PDOException $error) {
            // Logout tetap menghapus session walau pencatatan audit/database gagal.
            error_log('Logout audit error: ' . $error->getMessage());
        } finally {
            Security::destroySession();
            $this->viewer = null;
            $this->resolved = true;
        }
    }

    private function audit(int $userId, string $activity, string $description): void
    {
        $query = $this->database->connection()->prepare('INSERT INTO activity_logs (user_id, activity, description) VALUES (:user, :activity, :description)');
        $query->execute(['user' => $userId, 'activity' => $activity, 'description' => $description]);
    }
}
