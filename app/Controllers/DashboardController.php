<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthGuard;
use App\Core\View;
use App\Core\FormException;
use App\Helpers\CatalogValidator;
use App\Services\AuthService;
use App\Services\DashboardService;

final class DashboardController
{
    public function __construct(private readonly AuthGuard $guard, private readonly DashboardService $dashboards)
    {
    }

    public function index(): void
    {
        if ($user = $this->guard->requireUser()) {
            redirect_to(AuthService::dashboardPath($user['role']));
        }
    }

    public function patient(): void
    {
        $user = $this->guard->requireUser('pasien');
        if ($user === null) { return; }
        try {
            $filters = CatalogValidator::filters($_GET);
            View::render('dashboard/patient', ['title' => 'Beranda pasien', 'viewer' => $user,
                'filters' => $filters] + $this->dashboards->patient((int) $user['id'])
                + $this->dashboards->patientDirectory($filters), 'dashboard');
        } catch (FormException $error) {
            http_response_code($error->status);
            View::render('errors/message', ['title' => 'Pencarian tidak valid',
                'message' => implode(' ', $error->errors), 'viewer' => $user], 'dashboard');
        }
    }
    public function staff(): void { $this->show('petugas'); }
    public function admin(): void { $this->show('admin'); }

    public function reports(): void
    {
        $user = $this->guard->requireUser('admin');
        if ($user === null) { return; }
        View::render('dashboard/reports', ['title' => 'Laporan penggunaan', 'viewer' => $user,
            'reportScreen' => true] + $this->dashboards->report(), 'dashboard');
    }

    private function show(string $role): void
    {
        // Query data baru dijalankan sesudah guard, tidak menerima id user/fasilitas dari request.
        $user = $this->guard->requireUser($role);
        if ($user === null) { return; }
        $data = match ($role) {
            'pasien' => $this->dashboards->patient((int) $user['id']),
            'petugas' => $this->dashboards->staff((int) $user['id']),
            'admin' => $this->dashboards->admin(),
        };
        View::render('dashboard/overview', ['title' => 'Dashboard ' . ucfirst($role), 'viewer' => $user] + $data, 'dashboard');
    }
}
