<?php
declare(strict_types=1);
namespace App\Controllers;

use App\Core\{AuthGuard, FormException, Security, View};
use App\Helpers\{CatalogValidator, QueueRules};
use App\Models\QueueRepository;
use App\Services\QueueService;

final class QueueController
{
    public function __construct(private readonly AuthGuard $guard, private readonly QueueRepository $repository, private readonly QueueService $queues) {}
    public function booking(bool $post = false): void
    {
        $user = $this->guard->requireUser('pasien'); if (!$user) { return; }
        $serviceId = null; $info = null;
        $input = $post ? $_POST : $_GET;
        $date = $input['queue_date'] ?? QueueRules::today();
        try {
            if ($post) { $this->csrf(); $this->confirm(); }
            $serviceId = CatalogValidator::id($input['service_id'] ?? null);
            $validDate = QueueRules::date($date, true);
            if ($post) {
                $id = $this->queues->book((int) $user['id'], $serviceId, $validDate);
                $_SESSION['queue_flash'] = 'Nomor simulasi berhasil disimpan. Ini bukan pendaftaran resmi fasilitas kesehatan.';
                redirect_to('antrean/detail?id=' . $id); return;
            }
            $info = $this->queues->bookingInfo($serviceId, $validDate);
            $this->renderBooking($info, $validDate);
        } catch (FormException $error) {
            http_response_code($error->status);
            // Only re-render a known available service; invalid input never bypasses validation.
            if ($serviceId !== null && in_array($error->status, [422,409], true)) {
                try { $info = $this->queues->bookingInfo($serviceId, QueueRules::today()); } catch (FormException) { $info = null; }
            }
            if ($info !== null) { $this->renderBooking($info, is_string($date) ? $date : '', $error->errors); }
            else { $this->error($error, 'layanan'); }
        }
    }
    private function renderBooking(array $info, string $date, array $errors = []): void
    {
        View::render('queues/booking', ['title' => 'Ambil antrean simulasi', 'queueScreen' => true, 'queueDate' => $date,
            'errors' => $errors, 'today' => QueueRules::today(), 'lastDate' => QueueRules::lastDate()] + $info, 'dashboard');
    }
    public function history(): void
    {
        $user = $this->guard->requireUser('pasien'); if (!$user) { return; }
        try {
            $status = QueueRules::status($_GET['status'] ?? ''); $page = (int) CatalogValidator::filters($_GET)['page'];
            View::render('queues/history', ['title' => 'Antrean saya', 'queueScreen' => true, 'status' => $status,
                'success' => $this->flash(), 'filters' => ['status' => $status], 'paginationPath' => 'antrean/saya']
                + $this->repository->patientHistory((int) $user['id'], $status, $page), 'dashboard');
        } catch (FormException $error) { $this->error($error, 'antrean/saya'); }
    }
    public function detail(): void
    {
        $user = $this->guard->requireUser('pasien'); if (!$user) { return; }
        try {
            $id = CatalogValidator::id($_GET['id'] ?? null);
            $queue = $this->repository->patientDetail($id, (int) $user['id']);
            if (!$queue) { throw new FormException(['_form' => 'Antrean tidak ditemukan dalam akun Anda.'], 404); }
            View::render('queues/detail', ['title' => 'Bukti antrean simulasi', 'queueScreen' => true, 'queue' => $queue,
                'today' => QueueRules::today(), 'success' => $this->flash()], 'dashboard');
        } catch (FormException $error) { $this->error($error, 'antrean/saya'); }
    }
    public function cancel(): void
    {
        $user = $this->guard->requireUser('pasien'); if (!$user) { return; }
        try {
            $this->csrf(); $this->confirm(); $id = CatalogValidator::id($_POST['queue_id'] ?? null);
            $this->queues->cancelOwn((int) $user['id'], $id);
            $_SESSION['queue_flash'] = 'Antrean simulasi dibatalkan. Nomor tidak digunakan ulang.';
            redirect_to('antrean/detail?id=' . $id);
        } catch (FormException $error) { $this->error($error, 'antrean/saya'); }
    }
    public function operations(): void
    {
        $user = $this->guard->requireUser('petugas'); if (!$user) { return; }
        try {
            $service = isset($_GET['service_id']) && $_GET['service_id'] !== '' ? CatalogValidator::id($_GET['service_id']) : null;
            $date = QueueRules::date($_GET['queue_date'] ?? QueueRules::today()); $page = (int) CatalogValidator::filters($_GET)['page'];
            View::render('queues/operations', ['title' => 'Operasional antrean', 'queueScreen' => true, 'queueDate' => $date,
                'today' => QueueRules::today(), 'success' => $this->flash(), 'filters' => ['service_id' => $service, 'queue_date' => $date],
                'paginationPath' => 'operasional/antrean'] + $this->queues->operations((int) $user['id'], $service, $date, $page), 'dashboard');
        } catch (FormException $error) { $this->error($error, 'operasional/antrean'); }
    }
    public function operate(string $action): void
    {
        $user = $this->guard->requireUser('petugas'); if (!$user) { return; }
        try {
            $this->csrf(); $this->confirm(); $id = CatalogValidator::id($_POST['queue_id'] ?? null);
            if ($action === 'panggil') {
                $service = CatalogValidator::id($_POST['service_id'] ?? null); $date = QueueRules::date($_POST['queue_date'] ?? null);
                $this->queues->callNext((int) $user['id'], $service, $date, $id);
            } else {
                $this->queues->staffStatus((int) $user['id'], $id, $action === 'selesai' ? 'selesai' : 'dibatalkan');
                // This lookup happens only after successful scoped mutation, not to authorize it.
                $row = $this->repository->raw($id); $service = (int) $row['service_id']; $date = $row['queue_date'];
            }
            $_SESSION['queue_flash'] = ['panggil' => 'Nomor berikutnya berhasil dipanggil (simulasi).', 'selesai' => 'Antrean ditandai selesai.', 'batal' => 'Antrean menunggu dibatalkan. Nomor tidak digunakan ulang.'][$action];
            redirect_to('operasional/antrean?' . http_build_query(['service_id' => $service, 'queue_date' => $date]));
        } catch (FormException $error) { $this->error($error, 'operasional/antrean'); }
    }
    private function csrf(): void
    {
        if (!Security::verifyCsrf($_POST['_token'] ?? null)) { throw new FormException(['_form' => 'Token formulir tidak valid. Muat ulang halaman.'], 403); }
    }
    private function confirm(): void
    {
        if (form_value('confirm') !== '1') { throw new FormException(['confirm' => 'Centang konfirmasi sebelum melanjutkan aksi simulasi.']); }
    }
    private function flash(): ?string
    {
        $message = $_SESSION['queue_flash'] ?? null; unset($_SESSION['queue_flash']); return $message;
    }
    private function error(FormException $error, string $back): void
    {
        http_response_code($error->status);
        View::render('queues/error', ['title' => 'Aksi antrean belum dapat dilakukan', 'queueScreen' => true, 'errors' => $error->errors, 'back' => $back], 'dashboard');
    }
}
