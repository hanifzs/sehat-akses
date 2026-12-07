<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use App\Core\FormException;

final class AuthRateLimiter
{
    public function __construct(private readonly Database $database)
    {
    }

    public function consume(string $key, int $limit, int $seconds): void
    {
        $hash = hash('sha256', $key);
        // Satu increment atomik: pembatasan tidak dapat direset dengan cookie/session baru.
        $query = $this->database->connection()->prepare(
            'INSERT INTO auth_rate_limits (key_hash, attempts, expires_at) VALUES (:hash, 1, TIMESTAMPADD(SECOND, :seconds, CURRENT_TIMESTAMP))
             ON DUPLICATE KEY UPDATE
             attempts = IF(expires_at <= CURRENT_TIMESTAMP, 1, LEAST(attempts + 1, 1000000)),
             expires_at = IF(expires_at <= CURRENT_TIMESTAMP, VALUES(expires_at), expires_at)'
        );
        $query->execute(['hash' => $hash, 'seconds' => $seconds]);
        $query = $this->database->connection()->prepare('SELECT attempts FROM auth_rate_limits WHERE key_hash = :hash');
        $query->execute(['hash' => $hash]);
        if ((int) $query->fetchColumn() > $limit) {
            throw new FormException(['_form' => 'Terlalu banyak percobaan. Tunggu beberapa saat sebelum mencoba kembali.'], 429);
        }
    }
}
