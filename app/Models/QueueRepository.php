<?php
declare(strict_types=1);
namespace App\Models;

use App\Core\Database;

final class QueueRepository
{
    public function __construct(private readonly Database $database) {}
    private function rows(string $sql, array $params = []): array
    {
        $query = $this->database->connection()->prepare($sql); $query->execute($params); return $query->fetchAll();
    }
    public function service(int $id): ?array
    {
        return $this->rows('SELECT s.*,f.name AS facility_name,f.is_active AS facility_active,f.is_demo AS facility_demo,
            c.name AS category_name,(s.is_demo OR f.is_demo OR c.is_demo) AS effective_demo
            FROM services s JOIN facilities f ON f.id=s.facility_id JOIN categories c ON c.id=s.category_id WHERE s.id=?', [$id])[0] ?? null;
    }
    public function raw(int $id, bool $lock = false): ?array
    {
        return $this->rows('SELECT * FROM queues WHERE id=?' . ($lock ? ' FOR UPDATE' : ''), [$id])[0] ?? null;
    }
    private function displaySelect(): string
    {
        return 'SELECT q.id,q.user_id,q.facility_id,q.service_id,q.queue_number,q.queue_date,q.status,q.created_at,q.updated_at,
            f.name AS facility_name,s.name AS service_name,(s.is_demo OR f.is_demo OR c.is_demo) AS effective_demo
            FROM queues q JOIN facilities f ON f.id=q.facility_id JOIN services s ON s.id=q.service_id JOIN categories c ON c.id=s.category_id';
    }
    public function patientDetail(int $id, int $user): ?array
    {
        return $this->rows($this->displaySelect() . ' WHERE q.id=? AND q.user_id=?', [$id, $user])[0] ?? null;
    }
    public function patientHistory(int $user, string $status, int $page): array
    {
        $where = ' WHERE q.user_id=?'; $params = [$user];
        if ($status !== '') { $where .= ' AND q.status=?'; $params[] = $status; }
        $total = (int) $this->rows('SELECT COUNT(*) AS total FROM queues q' . $where, $params)[0]['total'];
        $offset = ($page - 1) * 12;
        return ['queues' => $this->rows($this->displaySelect() . $where . " ORDER BY q.queue_date DESC,q.id DESC LIMIT 12 OFFSET $offset", $params),
            'total' => $total, 'page' => $page, 'pages' => max(1, (int) ceil($total / 12))];
    }
    public function assignedServices(int $user): array
    {
        return $this->rows('SELECT s.id,s.name,s.is_active,s.facility_id,f.name AS facility_name,f.is_active AS facility_active
            FROM services s JOIN facilities f ON f.id=s.facility_id JOIN facility_staff fs ON fs.facility_id=f.id
            WHERE fs.user_id=? ORDER BY f.name,s.name,s.id', [$user]);
    }
    public function assigned(int $user, int $facility, bool $lock = false): bool
    {
        return (bool) $this->rows('SELECT id FROM facility_staff WHERE user_id=? AND facility_id=?' . ($lock ? ' FOR UPDATE' : ''), [$user, $facility]);
    }
    public function scope(int $facility, int $service, string $date, ?string $status = null, bool $lock = false): array
    {
        $sql = 'SELECT * FROM queues WHERE facility_id=? AND service_id=? AND queue_date=?'; $params = [$facility, $service, $date];
        if ($status !== null) { $sql .= ' AND status=?'; $params[] = $status; }
        return $this->rows($sql . ' ORDER BY queue_number,id' . ($lock ? ' FOR UPDATE' : ''), $params);
    }
    public function usage(int $facility, int $service, string $date): int
    {
        return (int) $this->rows("SELECT COUNT(*) AS total FROM queues WHERE facility_id=? AND service_id=? AND queue_date=? AND status<>'dibatalkan'", [$facility, $service, $date])[0]['total'];
    }
    public function operational(int $user, int $facility, int $service, string $date, int $page): array
    {
        $params = [$user, $facility, $service, $date];
        $from = ' FROM queues q JOIN facility_staff fs ON fs.facility_id=q.facility_id AND fs.user_id=?
            WHERE q.facility_id=? AND q.service_id=? AND q.queue_date=?';
        $total = (int) $this->rows('SELECT COUNT(*) AS total' . $from, $params)[0]['total']; $offset = ($page - 1) * 20;
        // No patient email, passwords, profile, or medical data; scope always includes assignment.
        $rows = $this->rows('SELECT q.id,q.queue_number,q.queue_date,q.status,u.name AS patient_name
            FROM queues q JOIN users u ON u.id=q.user_id JOIN facility_staff fs ON fs.facility_id=q.facility_id AND fs.user_id=?
            WHERE q.facility_id=? AND q.service_id=? AND q.queue_date=? ORDER BY q.queue_number,q.id' . " LIMIT 20 OFFSET $offset", $params);
        return ['queues' => $rows, 'total' => $total, 'page' => $page, 'pages' => max(1, (int) ceil($total / 20))];
    }
    public function saveStatus(int $id, string $from, string $to): void
    {
        $query = $this->database->connection()->prepare('UPDATE queues SET status=? WHERE id=? AND status=?'); $query->execute([$to, $id, $from]);
        if ($query->rowCount() !== 1) { throw new \RuntimeException('Queue state lost its transaction lock.'); }
    }
}
