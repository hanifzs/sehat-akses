<?php
declare(strict_types=1);
namespace App\Services;

use App\Core\Database;
use App\DataStructures\Stack;

final class AdminActivityService
{
    public function __construct(private readonly Database $database) {}

    public static function stackFromNewest(array $rows): Stack
    {
        $stack = new Stack();
        foreach (array_reverse($rows) as $row) { $stack->push($row); }
        return $stack;
    }
    public function recent(int $actorId): array
    {
        $query = $this->database->connection()->prepare('SELECT * FROM activity_logs WHERE user_id=? ORDER BY id DESC LIMIT 50');
        $query->execute([$actorId]);
        return self::stackFromNewest($query->fetchAll())->getAll();
    }
    public function pending(int $actorId, bool $lock = false): Stack
    {
        $query = $this->database->connection()->prepare('SELECT * FROM activity_logs WHERE user_id=? AND is_undoable=1 AND undone_at IS NULL ORDER BY id DESC LIMIT 100' . ($lock ? ' FOR UPDATE' : ''));
        $query->execute([$actorId]);
        return self::stackFromNewest($query->fetchAll());
    }
}
