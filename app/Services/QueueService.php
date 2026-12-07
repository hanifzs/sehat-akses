<?php
declare(strict_types=1);
namespace App\Services;

use App\Core\Database;
use App\Core\FormException;
use App\DataStructures\Queue;
use App\Helpers\QueueRules;
use App\Models\CatalogRepository;
use App\Models\QueueRepository;

final class QueueService
{
    public function __construct(private readonly Database $database, private readonly QueueRepository $queues,
        private readonly CatalogRepository $catalog) {}

    public static function fifo(array $rows): Queue
    {
        $queue = new Queue();
        foreach ($rows as $row) { $queue->enqueue($row); }
        return $queue;
    }
    public function bookingInfo(int $serviceId, string $date): array
    {
        QueueRules::date($date, true);
        $service = $this->queues->service($serviceId);
        if (!$service) { $this->missing(); }
        $this->available($service, $service['facility_active']);
        $used = $this->queues->usage((int) $service['facility_id'], $serviceId, $date);
        return ['service' => $service, 'used' => $used, 'remaining' => max(0, (int) $service['daily_capacity'] - $used)];
    }
    public function book(int $actor, int $serviceId, string $date): int
    {
        return $this->transaction(function () use ($actor, $serviceId, $date): int {
            QueueRules::date($date, true); $this->actor($actor, 'pasien');
            $service = $this->lockedService($serviceId, true);
            $facility = (int) $service['facility_id']; $pdo = $this->database->connection();
            // Service lock serializes capacity across dates AND catalogue/undo edits.
            $pdo->prepare('INSERT INTO queue_counters(facility_id,service_id,counter_date) VALUES(?,?,?) ON DUPLICATE KEY UPDATE last_number=last_number')->execute([$facility, $serviceId, $date]);
            $q = $pdo->prepare('SELECT id,last_number FROM queue_counters WHERE facility_id=? AND service_id=? AND counter_date=? FOR UPDATE');
            $q->execute([$facility, $serviceId, $date]); $counter = $q->fetch();
            $q = $pdo->prepare("SELECT id FROM queues WHERE user_id=? AND service_id=? AND queue_date=? AND status IN ('menunggu','dipanggil') FOR UPDATE");
            $q->execute([$actor, $serviceId, $date]);
            if ($q->fetch()) { $this->conflict('Anda sudah memiliki antrean aktif pada layanan dan tanggal ini. Lihat Antrean saya.'); }
            if ($this->queues->usage($facility, $serviceId, $date) >= (int) $service['daily_capacity']) { $this->conflict('Kuota simulasi tanggal ini sudah penuh. Pilih tanggal atau layanan lain.'); }
            // Reconcile imported legacy rows ONLY while service + counter are locked.
            // Never use an unlocked MAX+1; canceled historical numbers are included.
            $q = $pdo->prepare('SELECT queue_number FROM queues WHERE facility_id=? AND service_id=? AND queue_date=? ORDER BY queue_number DESC LIMIT 1 FOR UPDATE');
            $q->execute([$facility, $serviceId, $date]);
            $last = max((int) $counter['last_number'], (int) ($q->fetchColumn() ?: 0));
            if ($last >= 4294967295) { $this->conflict('Batas nomor simulasi tercapai. Hubungi pengelola.'); }
            $number = $last + 1;
            $pdo->prepare('UPDATE queue_counters SET last_number=? WHERE id=?')->execute([$number, $counter['id']]);
            $pdo->prepare('INSERT INTO queues(user_id,facility_id,service_id,queue_date,queue_number) VALUES(?,?,?,?,?)')->execute([$actor, $facility, $serviceId, $date, $number]);
            $id = (int) $pdo->lastInsertId();
            $this->audit($actor, 'book', null, $this->queues->raw($id));
            return $id;
        });
    }
    public function cancelOwn(int $actor, int $id): void
    {
        $this->transaction(function () use ($actor, $id): int {
            $this->actor($actor, 'pasien');
            $hint = $this->queues->raw($id);
            if (!$hint || (int) $hint['user_id'] !== $actor) { $this->missing(); }
            $service = $this->lockedService((int) $hint['service_id'], false);
            $row = $this->queues->raw($id, true);
            if (!$row || (int) $row['user_id'] !== $actor) { $this->missing(); }
            $this->sameScope($row, $service);
            if ($row['queue_date'] < QueueRules::today()) { $this->conflict('Antrean tanggal lampau tidak dapat dibatalkan.'); }
            $this->change($actor, $row, 'dibatalkan'); return $id;
        });
    }
    public function callNext(int $actor, int $serviceId, string $date, int $expectedId): int
    {
        return $this->transaction(function () use ($actor, $serviceId, $date, $expectedId): int {
            $this->actor($actor, 'petugas'); $this->todayOnly($date);
            $service = $this->lockedService($serviceId, true);
            $facility = (int) $service['facility_id']; $this->assignment($actor, $facility, true);
            if ($this->queues->scope($facility, $serviceId, $date, 'dipanggil', true)) { $this->conflict('Masih ada antrean dipanggil. Selesaikan terlebih dahulu sebelum memanggil berikutnya.'); }
            $fifo = self::fifo($this->queues->scope($facility, $serviceId, $date, 'menunggu', true));
            if ($fifo->isEmpty() || (int) $fifo->front()['id'] !== $expectedId) { $this->conflict('Antrean terdepan sudah berubah atau tidak ada yang menunggu. Muat ulang daftar.'); }
            $next = $fifo->dequeue();
            $this->change($actor, $next, 'dipanggil'); return (int) $next['id'];
        });
    }
    public function staffStatus(int $actor, int $id, string $to): void
    {
        if (!in_array($to, ['selesai', 'dibatalkan'], true)) { throw new FormException(['_form' => 'Aksi status tidak dikenal.']); }
        $this->transaction(function () use ($actor, $id, $to): int {
            $this->actor($actor, 'petugas');
            $hint = $this->queues->raw($id);
            if (!$hint) { $this->missing(); }
            $service = $this->lockedService((int) $hint['service_id'], false);
            $this->assignment($actor, (int) $service['facility_id'], true);
            $row = $this->queues->raw($id, true);
            if (!$row) { $this->missing(); }
            $this->sameScope($row, $service);
            $this->todayOnly($row['queue_date']);
            $this->change($actor, $row, $to); return $id;
        });
    }
    public function operations(int $actor, ?int $serviceId, string $date, int $page): array
    {
        $this->actor($actor, 'petugas', false);
        QueueRules::date($date);
        $choices = $this->queues->assignedServices($actor);
        $serviceId ??= $choices ? (int) $choices[0]['id'] : null;
        if ($serviceId === null) { return ['choices' => [], 'service' => null, 'queues' => [], 'front' => null, 'called' => [], 'total' => 0, 'page' => $page, 'pages' => 1]; }
        $service = $this->queues->service($serviceId);
        if (!$service) { $this->missing(); }
        $this->assignment($actor, (int) $service['facility_id']);
        // All private reads include assignment in SQL, not just a URL facility_id.
        $data = $this->queues->operational($actor, (int) $service['facility_id'], $serviceId, $date, $page);
        // Front must come from WHOLE scope, not the current paginated rows.
        $q = $this->database->connection()->prepare("SELECT q.id,q.queue_number FROM queues q JOIN facility_staff fs ON fs.facility_id=q.facility_id AND fs.user_id=? WHERE q.facility_id=? AND q.service_id=? AND q.queue_date=? AND q.status='menunggu' ORDER BY q.queue_number,q.id LIMIT 1");
        $q->execute([$actor, $service['facility_id'], $serviceId, $date]); $front = $q->fetch() ?: null;
        $q = $this->database->connection()->prepare("SELECT q.id,q.queue_number FROM queues q JOIN facility_staff fs ON fs.facility_id=q.facility_id AND fs.user_id=? WHERE q.facility_id=? AND q.service_id=? AND q.queue_date=? AND q.status='dipanggil' ORDER BY q.queue_number");
        $q->execute([$actor, $service['facility_id'], $serviceId, $date]);
        return $data + ['choices' => $choices, 'service' => $service, 'front' => $front, 'called' => $q->fetchAll()];
    }
    private function lockedService(int $id, bool $active): array
    {
        $service = $this->catalog->find('services', $id, true);
        if (!$service) { $this->missing(); }
        $facility = $this->catalog->find('facilities', (int) $service['facility_id'], true);
        if (!$facility) { $this->missing(); }
        if ($active) {
            $this->available($service, $facility['is_active']);
            $this->catalog->find('categories', (int) $service['category_id'], true);
        }
        return $service;
    }
    private function available(array $service, mixed $facilityActive): void
    {
        $sourceDate = $service['verified_at'] ? substr($service['verified_at'], 0, 10) : '';
        $validSourceDate = false;
        try { $validSourceDate = QueueRules::date($sourceDate) <= QueueRules::today(); } catch (FormException) { /* Missing/invalid evidence is not invented. */ }
        if (!$service['is_active'] || !$facilityActive || (!$service['is_demo'] && (safe_source_url($service['source_url']) === null || !$validSourceDate))) {
            $this->conflict('Fasilitas/layanan tidak aktif atau data sumber layanan belum memenuhi syarat booking.');
        }
    }
    private function actor(int $id, string $role, bool $lock = true): void
    {
        $q = $this->database->connection()->prepare('SELECT role,is_active FROM users WHERE id=?' . ($lock ? ' FOR UPDATE' : '')); $q->execute([$id]); $row = $q->fetch();
        if (!$row || !$row['is_active'] || $row['role'] !== $role) { throw new FormException(['_form' => 'Akun tidak memiliki izin untuk aksi antrean ini.'], 403); }
    }
    private function assignment(int $user, int $facility, bool $lock = false): void
    {
        if (!$this->queues->assigned($user, $facility, $lock)) { throw new FormException(['_form' => 'Layanan tidak tersedia dalam lingkup penugasan Anda.'], 403); }
    }
    private function todayOnly(string $date): void
    {
        QueueRules::date($date);
        if ($date !== QueueRules::today()) { $this->conflict('Operasi petugas hanya untuk antrean hari ini (Asia/Jakarta).'); }
    }
    private function change(int $actor, array $before, string $to): void
    {
        QueueRules::transition($before['status'], $to);
        $this->queues->saveStatus((int) $before['id'], $before['status'], $to);
        $this->audit($actor, $to, $before, $this->queues->raw((int) $before['id']));
    }
    private function sameScope(array $row, array $service): void
    {
        if ((int) $row['service_id'] !== (int) $service['id'] || (int) $row['facility_id'] !== (int) $service['facility_id']) {
            $this->conflict('Lingkup antrean berubah sejak permintaan dibaca. Muat ulang sebelum melanjutkan.');
        }
    }
    private function audit(int $actor, string $action, ?array $before, array $after): void
    {
        $fields = array_flip(['id','user_id','facility_id','service_id','queue_date','queue_number','status']);
        $q = $this->database->connection()->prepare('INSERT INTO activity_logs(user_id,activity,description,entity_type,entity_id,before_data,after_data,is_undoable) VALUES(?,?,?,?,?,?,?,0)');
        $q->execute([$actor, 'queue.' . $action, 'Simulasi antrean: ' . $action, 'queues', $after['id'],
            $before === null ? null : json_encode(array_intersect_key($before, $fields), JSON_THROW_ON_ERROR), json_encode(array_intersect_key($after, $fields), JSON_THROW_ON_ERROR)]);
    }
    private function transaction(callable $action): int
    {
        $pdo = $this->database->connection();
        for ($attempt = 0; $attempt < 3; $attempt++) {
            $pdo->beginTransaction();
            try { $result = $action(); $pdo->commit(); return $result; }
            catch (\Throwable $error) {
                if ($pdo->inTransaction()) { $pdo->rollBack(); }
                $code = $error instanceof \PDOException ? (int) ($error->errorInfo[1] ?? 0) : 0;
                if (in_array($code, [1205,1213], true) && $attempt < 2) { usleep(random_int(20000,50000)); continue; }
                if (in_array($code, [1062,1451,1452,1205,1213], true)) { $this->conflict('Aksi berbenturan dengan data atau permintaan bersamaan. Tidak ada perubahan parsial; muat ulang antrean.'); }
                throw $error;
            }
        }
        throw new \LogicException('Unreachable queue transaction.');
    }
    private function conflict(string $message): never { throw new FormException(['_form' => $message], 409); }
    private function missing(): never { throw new FormException(['_form' => 'Antrean atau layanan tidak ditemukan dalam lingkup akses Anda.'], 404); }
}
