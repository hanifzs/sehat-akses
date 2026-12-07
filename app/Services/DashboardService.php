<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Database;

final class DashboardService
{
    public function __construct(private readonly Database $database)
    {
    }

    public function patient(int $userId): array
    {
        $summary = $this->query("SELECT COUNT(*) AS total,
            COALESCE(SUM(status IN ('menunggu','dipanggil')),0) AS active,
            COALESCE(SUM(status='selesai'),0) AS completed FROM queues WHERE user_id=:user", ['user' => $userId])[0];
        return [
            'metrics' => ['Antrean aktif' => $summary['active'], 'Riwayat pribadi' => $summary['total'], 'Selesai' => $summary['completed']],
            'queues' => $this->query($this->queueSelect() . ' WHERE q.user_id=:user ORDER BY q.queue_date DESC, q.queue_number DESC LIMIT 10', ['user' => $userId]),
            'activeQueue' => $this->query($this->queueSelect() . " WHERE q.user_id=:user
                AND q.queue_date>=:today AND q.status IN ('menunggu','dipanggil')
                ORDER BY q.queue_date,q.queue_number LIMIT 1", ['user' => $userId, 'today' => date('Y-m-d')])[0] ?? null,
            'facilities' => [],
            'scope' => 'Data antrean hanya milik akun Anda. Tidak ada data pasien lain yang ditampilkan.',
        ];
    }

    public function patientDirectory(array $filters): array
    {
        // Public catalogue only: no patient identities or queue rows in search results.
        $available = "s.is_active=1 AND (s.is_demo=1 OR (s.source_url IS NOT NULL AND s.verified_at IS NOT NULL))";
        $conditions = ['f.is_active=1'];
        $params = [];
        if ($filters['q'] !== '') {
            $term = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $filters['q']) . '%';
            $conditions[] = "(f.name LIKE ? ESCAPE '!' OR EXISTS (SELECT 1 FROM services s
                WHERE s.facility_id=f.id AND $available AND s.name LIKE ? ESCAPE '!'))";
            $params = [$term, $term];
        }
        foreach (['district', 'type'] as $key) {
            if ($filters[$key] !== '') { $conditions[] = "f.$key=?"; $params[] = $filters[$key]; }
        }
        if ($filters['facility_id'] !== '') { $conditions[] = 'f.id=?'; $params[] = (int) $filters['facility_id']; }
        $where = ' WHERE ' . implode(' AND ', $conditions);
        $total = (int) $this->query('SELECT COUNT(*) AS total FROM facilities f' . $where, $params)[0]['total'];
        $page = (int) $filters['page'];
        $offset = ($page - 1) * 12;
        return ['matchedFacilities' => $this->query("SELECT f.id,f.name,f.type,f.district,f.address,f.is_demo,
            (SELECT COUNT(*) FROM services s WHERE s.facility_id=f.id AND $available) AS service_count,
            (SELECT GROUP_CONCAT(s.name ORDER BY s.name SEPARATOR ', ') FROM services s
                WHERE s.facility_id=f.id AND $available) AS service_names
            FROM facilities f" . $where . " ORDER BY f.name,f.id LIMIT 12 OFFSET $offset", $params),
            'total' => $total, 'page' => $page, 'pages' => max(1, (int) ceil($total / 12))];
    }

    public function staff(int $userId): array
    {
        $summary = $this->query("SELECT COUNT(*) AS total,
            COALESCE(SUM(q.status='menunggu'),0) AS waiting,
            COALESCE(SUM(q.status='dipanggil'),0) AS called,
            COALESCE(SUM(q.status='selesai'),0) AS completed
            FROM queues q INNER JOIN facility_staff fs ON fs.facility_id=q.facility_id
            WHERE fs.user_id=:user AND q.queue_date=:today", ['user' => $userId, 'today' => date('Y-m-d')])[0];
        return [
            'metrics' => ['Antrean hari ini' => $summary['total'], 'Menunggu hari ini' => $summary['waiting'], 'Dipanggil hari ini' => $summary['called'], 'Selesai hari ini' => $summary['completed']],
            'queues' => $this->query($this->queueSelect() . ' INNER JOIN facility_staff fs ON fs.facility_id=q.facility_id WHERE fs.user_id=:user ORDER BY q.queue_date DESC, q.queue_number DESC LIMIT 10', ['user' => $userId]),
            'facilities' => $this->query('SELECT f.id, f.name, f.district, f.is_demo, f.is_active FROM facilities f INNER JOIN facility_staff fs ON fs.facility_id=f.id WHERE fs.user_id=:user ORDER BY f.name', ['user' => $userId]),
            'capacity' => $this->capacity($userId),
            'scope' => 'Statistik hari ini dan riwayat terbaru hanya dari fasilitas yang ditugaskan kepada Anda.',
        ];
    }

    public function admin(): array
    {
        $summary = $this->query("SELECT
            (SELECT COUNT(*) FROM users) AS users,
            (SELECT COUNT(*) FROM users WHERE role='pasien') AS patients,
            (SELECT COUNT(*) FROM users WHERE role='petugas') AS staff,
            (SELECT COUNT(*) FROM facilities) AS facilities,
            (SELECT COUNT(*) FROM services) AS services,
            (SELECT COUNT(*) FROM queues) AS queues")[0];
        return [
            'metrics' => ['Total pengguna' => $summary['users'], 'Pasien' => $summary['patients'], 'Petugas' => $summary['staff'], 'Fasilitas' => $summary['facilities'], 'Layanan' => $summary['services'], 'Total antrean' => $summary['queues']],
            'queues' => $this->query($this->queueSelect() . ' ORDER BY q.queue_date DESC, q.queue_number DESC LIMIT 10'),
            'facilities' => [],
            'facilitySummary' => $this->query('SELECT f.id,f.name,f.type,f.district,f.is_active,f.is_demo,
                (SELECT COUNT(*) FROM services s WHERE s.facility_id=f.id AND s.is_active=1) AS service_count
                FROM facilities f ORDER BY f.is_active DESC,f.name,f.id LIMIT 6'),
            'capacity' => $this->capacity(),
            'scope' => 'Ringkasan seluruh aplikasi. Kelola katalog, akun, penugasan, aktivitas/undo dan bukti struktur data melalui sidebar.',
        ];
    }

    public function report(): array
    {
        $end = date('Y-m-d');
        $start = (new \DateTimeImmutable($end))->modify('-6 days')->format('Y-m-d');
        $params = ['start' => $start, 'end' => $end];
        // Satu agregasi menghasilkan grafik dan status dari snapshot query yang sama.
        $rows = $this->query('SELECT queue_date,status,COUNT(*) AS total FROM queues
            WHERE queue_date BETWEEN :start AND :end GROUP BY queue_date,status ORDER BY queue_date,status', $params);
        $counts = [];
        $statuses = array_fill_keys(['menunggu','dipanggil','selesai','dibatalkan'], 0);
        foreach ($rows as $row) {
            $counts[$row['queue_date']] = ($counts[$row['queue_date']] ?? 0) + (int) $row['total'];
            if (array_key_exists($row['status'], $statuses)) { $statuses[$row['status']] += (int) $row['total']; }
        }
        $daily = [];
        for ($i = 0; $i < 7; $i++) {
            $date = (new \DateTimeImmutable($start))->modify('+' . $i . ' days')->format('Y-m-d');
            $daily[] = ['date' => $date, 'total' => (int) ($counts[$date] ?? 0)];
        }
        return ['periodStart' => $start, 'periodEnd' => $end, 'daily' => $daily, 'statuses' => $statuses,
            'reportTotal' => array_sum($statuses),
            'recentActivity' => $this->query("SELECT a.created_at,a.activity,u.name FROM activity_logs a
                INNER JOIN users u ON u.id=a.user_id WHERE u.role='admin' ORDER BY a.id DESC LIMIT 10")];
    }

    private function capacity(?int $staffId = null): array
    {
        $scope = $staffId === null ? '' : ' INNER JOIN facility_staff fs ON fs.facility_id=f.id AND fs.user_id=:user';
        $params = ['today' => date('Y-m-d')];
        if ($staffId !== null) { $params['user'] = $staffId; }
        return $this->query("SELECT s.id,s.name,s.daily_capacity,f.name AS facility_name,
            (SELECT COUNT(*) FROM queues q WHERE q.service_id=s.id AND q.facility_id=f.id
                AND q.queue_date=:today AND q.status IN ('menunggu','dipanggil','selesai')) AS used
            FROM services s INNER JOIN facilities f ON f.id=s.facility_id" . $scope . '
            WHERE s.is_active=1 AND f.is_active=1 ORDER BY f.name,s.name,s.id LIMIT 6', $params);
    }

    private function queueSelect(): string
    {
        return 'SELECT q.id,q.queue_number,q.queue_date,q.status,f.name AS facility_name,s.name AS service_name
            FROM queues q INNER JOIN facilities f ON f.id=q.facility_id
            INNER JOIN services s ON s.id=q.service_id';
    }

    private function query(string $sql, array $params = []): array
    {
        $statement = $this->database->connection()->prepare($sql);
        $statement->execute($params);
        return $statement->fetchAll();
    }
}
