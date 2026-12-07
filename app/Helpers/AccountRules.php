<?php
declare(strict_types=1);
namespace App\Helpers;

use App\Core\FormException;

final class AccountRules
{
    public static function identity(array $input, ?array $previous = null): array
    {
        $name = is_string($input['name'] ?? null) ? trim($input['name']) : '';
        $email = is_string($input['email'] ?? null) ? AuthValidator::email($input['email']) : '';
        $errors = AuthValidator::registration($name, $email, str_repeat('x', 12), str_repeat('x', 12), '1');
        // Alamat seed internal boleh dipertahankan, tidak bisa dibuat lewat UI.
        if ($previous && $email === $previous['email']) { unset($errors['email']); }
        if ($errors) { throw new FormException($errors); }
        return ['name' => $name, 'email' => $email];
    }
    public static function password(array $input): string
    {
        $password = is_string($input['password'] ?? null) ? $input['password'] : '';
        if (!AuthValidator::passwordValid($password)) {
            throw new FormException(['password' => 'Password minimal 12 karakter dan maksimal 72 byte.']);
        }
        if (!is_string($input['password_confirmation'] ?? null) || $input['password_confirmation'] !== $password) {
            throw new FormException(['password_confirmation' => 'Konfirmasi password tidak sama.']);
        }
        return $password;
    }
    public static function access(array $input): array
    {
        if (!is_string($input['role'] ?? null) || !in_array($input['role'], ['pasien','petugas','admin'], true)
            || !is_string($input['is_active'] ?? null) || !in_array($input['is_active'], ['0','1'], true)) {
            throw new FormException(['_form' => 'Peran atau status akun tidak valid.']);
        }
        return ['role' => $input['role'], 'is_active' => (int) $input['is_active']];
    }
}
