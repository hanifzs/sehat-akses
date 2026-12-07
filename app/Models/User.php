<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Database;

final class User
{
    public function __construct(private readonly Database $database)
    {
    }

    public function findForLogin(string $email): ?array
    {
        $query = $this->database->connection()->prepare('SELECT id, name, email, password, role, is_active, session_version FROM users WHERE email = :email LIMIT 1');
        $query->execute(['email' => $email]);
        return $query->fetch() ?: null;
    }

    public function findSessionUser(int $id): ?array
    {
        // Hash password tidak pernah dimasukkan ke session atau template.
        $query = $this->database->connection()->prepare('SELECT id, name, email, role, is_active, row_version, session_version, created_at FROM users WHERE id = :id');
        $query->execute(['id' => $id]);
        return $query->fetch() ?: null;
    }

    public function createPatient(string $name, string $email, string $hash): int
    {
        // Role bukan parameter: registrasi publik tidak dapat menaikkan hak akses.
        $query = $this->database->connection()->prepare("INSERT INTO users (name, email, password, role) VALUES (:name, :email, :password, 'pasien')");
        $query->execute(['name' => $name, 'email' => $email, 'password' => $hash]);
        return (int) $this->database->connection()->lastInsertId();
    }

    public function rehash(int $id, string $previousHash, string $hash): void
    {
        $query = $this->database->connection()->prepare('UPDATE users SET password = :hash WHERE id = :id AND password = :previous');
        $query->execute(['hash' => $hash, 'id' => $id, 'previous' => $previousHash]);
    }
}
