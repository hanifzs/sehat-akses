<?php
declare(strict_types=1);
namespace App\Controllers;

use App\Core\AuthGuard;
use App\Core\FormException;
use App\Core\Security;
use App\Core\View;
use App\Helpers\CatalogValidator;
use App\Services\AdminActivityService;
use App\Services\UndoService;

final class ActivityController
{
    public function __construct(private readonly AuthGuard $guard, private readonly AdminActivityService $activities,
        private readonly UndoService $undo) {}
    public function index(): void
    {
        $actor = $this->guard->requireUser('admin');
        if ($actor) { $this->render((int) $actor['id']); }
    }
    public function undo(): void
    {
        $actor = $this->guard->requireUser('admin');
        if (!$actor) { return; }
        if (!Security::verifyCsrf($_POST['_token'] ?? null)) {
            http_response_code(403); $this->render((int) $actor['id'], ['_form' => 'Token formulir tidak valid. Muat ulang halaman.']); return;
        }
        try {
            if (form_value('confirm') !== '1') { throw new FormException(['_form' => 'Centang konfirmasi sebelum membatalkan update.']); }
            $this->undo->undo((int) $actor['id'], CatalogValidator::id($_POST['log_id'] ?? null));
            $_SESSION['activity_flash'] = 'Update terakhir dipulihkan ke data sebelumnya. Riwayat asli tetap disimpan.';
            redirect_to('kelola/aktivitas');
        } catch (FormException $error) { http_response_code($error->status); $this->render((int) $actor['id'], $error->errors); }
    }
    private function render(int $actor, array $errors = []): void
    {
        $stack = $this->activities->pending($actor);
        $top = $stack->isEmpty() ? null : $stack->peek();
        $success = $_SESSION['activity_flash'] ?? null; unset($_SESSION['activity_flash']);
        View::render('admin/activity', ['title' => 'Aktivitas & undo', 'catalogScreen' => true, 'activityScreen' => true,
            'logs' => $this->activities->recent($actor), 'undoTop' => $top, 'pendingCount' => count($stack),
            'errors' => $errors, 'success' => $success], 'dashboard');
    }
}
