<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use App\Helpers\AuthValidator;

final class DemoAccountSeeder
{
    public function __construct(private readonly Database $database)
    {
    }

    public function seed(string $password): array
    {
        if (!in_array(config('app', 'environment'), ['local', 'testing'], true)) {
            throw new \RuntimeException('Seeder DEMO hanya boleh digunakan pada APP_ENV=local atau testing.');
        }
        if (!AuthValidator::passwordValid($password)) {
            throw new \RuntimeException('Isi DEMO_PASSWORD: minimal 12 karakter, maksimal 72 byte, tanpa null byte.');
        }
        $specifications = [
            ['name' => 'DEMO Admin', 'email' => 'admin@sehat-akses.example.invalid', 'role' => 'admin'],
            ['name' => 'DEMO Petugas', 'email' => 'petugas@sehat-akses.example.invalid', 'role' => 'petugas'],
            ['name' => 'DEMO Pasien', 'email' => 'pasien@sehat-akses.example.invalid', 'role' => 'pasien'],
        ];
        $pdo = $this->database->connection();
        $pdo->beginTransaction();
        try {
            $facility = $pdo->query('SELECT id FROM facilities WHERE id=1 AND is_demo=1 AND is_active=1')->fetchColumn();
            if (!$facility) {
                throw new \RuntimeException('Fasilitas seed DEMO id 1 aktif tidak ditemukan. Penugasan tidak dibuat ke fasilitas nyata.');
            }
            $results = [];
            foreach ($specifications as $specification) {
                $query = $pdo->prepare('SELECT id,name,role FROM users WHERE email=? FOR UPDATE');
                $query->execute([$specification['email']]);
                $existing = $query->fetch();
                if ($existing && ($existing['role'] !== $specification['role'] || $existing['name'] !== $specification['name'])) {
                    throw new \RuntimeException('Email seed berbenturan dengan akun lain. Tidak ada akun yang ditimpa.');
                }
                if (!$existing) {
                    $query = $pdo->prepare('INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)');
                    $query->execute([$specification['name'], $specification['email'], password_hash($password, PASSWORD_DEFAULT), $specification['role']]);
                    $id = (int) $pdo->lastInsertId();
                } else {
                    $id = (int) $existing['id'];
                }
                if ($specification['role'] === 'petugas') {
                    $query = $pdo->prepare('INSERT INTO facility_staff(user_id,facility_id) VALUES(?,?) ON DUPLICATE KEY UPDATE facility_id=VALUES(facility_id)');
                    $query->execute([$id, $facility]);
                }
                $results[] = ['email' => $specification['email'], 'role' => $specification['role'], 'created' => !$existing];
            }
            $pdo->commit();
            return $results;
        } catch (\Throwable $error) {
            $pdo->rollBack();
            throw $error;
        }
    }
}
