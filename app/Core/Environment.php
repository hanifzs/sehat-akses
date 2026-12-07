<?php
declare(strict_types=1);

namespace App\Core;

final class Environment
{
    private static array $values = [];

    public static function load(string $path): void
    {
        if (!is_file($path)) {
            return;
        }
        foreach (file($path, FILE_IGNORE_NEW_LINES) ?: [] as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }
            if (!preg_match('/^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/', $line, $match)) {
                throw new \RuntimeException('Format konfigurasi environment tidak valid.');
            }
            $value = trim($match[2]);
            if (strlen($value) >= 2 && in_array($value[0], ['"', "'"], true) && $value[-1] === $value[0]) {
                $value = substr($value, 1, -1);
            }
            // Parser sederhana: tidak melakukan interpolasi atau menjalankan kode.
            self::$values[$match[1]] = $value;
        }
    }

    public static function get(string $key, string $default = ''): string
    {
        $external = getenv($key);
        return $external !== false ? $external : (self::$values[$key] ?? $default);
    }
}
