<?php
declare(strict_types=1);

namespace App\Core;

use App\Services\AuthService;

final class AuthGuard
{
    public function __construct(private readonly AuthService $auth)
    {
    }

    public function requireUser(?string $role = null): ?array
    {
        $user = $this->auth->user();
        if ($user === null) {
            redirect_to('masuk', 302);
            return null;
        }
        if ($role !== null && $user['role'] !== $role) {
            http_response_code(403);
            View::render('errors/message', ['title' => 'Akses tidak diizinkan', 'message' => 'Halaman ini tidak tersedia untuk peran akun Anda. Gunakan dashboard sesuai akun yang sedang masuk.']);
            return null;
        }
        return $user;
    }
}
