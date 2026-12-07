<?php
declare(strict_types=1);

namespace App\Helpers;

final class AuthValidator
{
    public static function email(string $email): string
    {
        return strtolower(trim($email));
    }

    public static function passwordValid(string $password): bool
    {
        // PASSWORD_DEFAULT memakai bcrypt pada PHP 8.2: jangan diam-diam memotong >72 byte.
        return mb_check_encoding($password, 'UTF-8') && mb_strlen($password, 'UTF-8') >= 12
            && strlen($password) <= 72 && !str_contains($password, "\0");
    }

    public static function registration(string $name, string $email, string $password, string $confirmation, string $acknowledge): array
    {
        $errors = [];
        if (!mb_check_encoding($name, 'UTF-8') || mb_strlen($name, 'UTF-8') < 2
            || mb_strlen($name, 'UTF-8') > 120 || preg_match('/[\x00-\x1F\x7F<>]/u', $name)) {
            $errors['name'] = 'Nama harus 2–120 karakter, tanpa tag atau karakter kontrol.';
        }
        if (strlen($email) > 190 || !filter_var($email, FILTER_VALIDATE_EMAIL)
            || str_ends_with($email, '@sehat-akses.example.invalid')) {
            $errors['email'] = 'Gunakan alamat email yang valid, bukan alamat akun seed internal.';
        }
        if (!self::passwordValid($password)) {
            $errors['password'] = 'Password minimal 12 karakter dan maksimal 72 byte. Spasi dan password manager diperbolehkan.';
        }
        if ($password !== $confirmation) {
            $errors['password_confirmation'] = 'Konfirmasi password tidak sama.';
        }
        if ($acknowledge !== '1') {
            $errors['acknowledge'] = 'Konfirmasikan bahwa Anda memahami batasan simulasi akademik ini.';
        }
        return $errors;
    }
}
