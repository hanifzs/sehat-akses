<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\FormException;
use App\Core\Security;
use App\Core\View;
use App\Services\AuthService;

final class AuthController
{
    public function __construct(private readonly AuthService $auth)
    {
    }

    public function loginForm(): void
    {
        if ($this->redirectAuthenticated()) { return; }
        $success = $_SESSION['flash_success'] ?? null;
        unset($_SESSION['flash_success']);
        $this->form('login', [], [], is_string($success) ? $success : null);
    }

    public function registerForm(): void
    {
        if ($this->redirectAuthenticated()) { return; }
        $this->form('register');
    }

    public function register(): void
    {
        if (!$this->verifyCsrf() || $this->redirectAuthenticated()) { return; }
        try {
            $this->auth->register(form_value('name'), form_value('email'), form_value('password'),
                form_value('password_confirmation'), form_value('acknowledge'), $this->ip());
            $_SESSION['flash_success'] = 'Akun pasien berhasil dibuat. Silakan masuk menggunakan email dan password Anda.';
            redirect_to('masuk');
        } catch (FormException $error) {
            http_response_code($error->status);
            if ($error->status === 429) { header('Retry-After: 3600'); }
            $this->form('register', $error->errors, [
                'name' => form_value('name'), 'email' => form_value('email'), 'acknowledge' => form_value('acknowledge'),
            ]);
        } catch (\PDOException $error) {
            $this->unavailable($error);
        }
    }

    public function login(): void
    {
        if (!$this->verifyCsrf() || $this->redirectAuthenticated()) { return; }
        try {
            $user = $this->auth->login(form_value('email'), form_value('password'), $this->ip());
            redirect_to(AuthService::dashboardPath($user['role']));
        } catch (FormException $error) {
            http_response_code($error->status);
            if ($error->status === 429) { header('Retry-After: 900'); }
            $this->form('login', $error->errors, ['email' => form_value('email')]);
        } catch (\PDOException $error) {
            $this->unavailable($error);
        }
    }

    public function logout(): void
    {
        if (!$this->verifyCsrf()) { return; }
        $this->auth->logout();
        redirect_to('masuk');
    }

    private function form(string $mode, array $errors = [], array $old = [], ?string $success = null): void
    {
        View::render('auth/form', [
            'title' => $mode === 'register' ? 'Daftar akun pasien' : 'Masuk ke akun',
            'mode' => $mode, 'errors' => $errors, 'old' => $old, 'success' => $success,
        ]);
    }

    private function verifyCsrf(): bool
    {
        if (Security::verifyCsrf($_POST['_token'] ?? null)) { return true; }
        http_response_code(403);
        View::render('errors/message', ['title' => 'Formulir sudah tidak valid', 'message' => 'Token keamanan tidak sesuai atau session telah berganti. Muat ulang halaman formulir dan coba kembali.']);
        return false;
    }

    private function redirectAuthenticated(): bool
    {
        if ($user = $this->auth->user()) {
            redirect_to(AuthService::dashboardPath($user['role']));
            return true;
        }
        return false;
    }

    private function unavailable(\PDOException $error): void
    {
        error_log('Authentication database error: ' . $error->getMessage());
        http_response_code(503);
        View::render('errors/message', ['title' => 'Akun sementara tidak dapat diakses', 'message' => 'Layanan akun belum siap. Pengelola perlu memeriksa koneksi database dan migrasi autentikasi. Silakan coba lagi nanti.']);
    }

    private function ip(): string
    {
        // Tidak mempercayai header proxy yang dapat dibuat oleh pengguna.
        $ip = $_SERVER['REMOTE_ADDR'] ?? '';
        return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : 'unknown';
    }
}
