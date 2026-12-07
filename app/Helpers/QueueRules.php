<?php
declare(strict_types=1);
namespace App\Helpers;

use App\Core\FormException;

final class QueueRules
{
    public const BOOKING_DAYS = 7;
    public static function today(): string { return (new \DateTimeImmutable('now', new \DateTimeZone('Asia/Jakarta')))->format('Y-m-d'); }
    public static function lastDate(): string { return (new \DateTimeImmutable(self::today()))->modify('+' . self::BOOKING_DAYS . ' days')->format('Y-m-d'); }
    public static function date(mixed $value, bool $booking = false): string
    {
        if (!is_string($value) || !preg_match('/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/D', $value)) { throw new FormException(['queue_date' => 'Tanggal wajib berformat YYYY-MM-DD.']); }
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $value);
        if (!$date || $date->format('Y-m-d') !== $value || $value < '2000-01-01' || $value > '2100-12-31') { throw new FormException(['queue_date' => 'Tanggal tidak valid.']); }
        if ($booking && ($value < self::today() || $value > self::lastDate())) { throw new FormException(['queue_date' => 'Booking hanya hari ini sampai 7 hari ke depan (Asia/Jakarta).']); }
        return $value;
    }
    public static function status(mixed $value): string
    {
        if (!is_string($value) || !in_array($value, ['', 'menunggu', 'dipanggil', 'selesai', 'dibatalkan'], true)) { throw new FormException(['status' => 'Filter status tidak dikenal.']); }
        return $value;
    }
    public static function transition(string $from, string $to): void
    {
        if (!(($from === 'menunggu' && in_array($to, ['dipanggil', 'dibatalkan'], true)) || ($from === 'dipanggil' && $to === 'selesai'))) {
            throw new FormException(['_form' => 'Status sudah berubah atau transisi tidak diizinkan. Muat ulang antrean.'], 409);
        }
    }
}
