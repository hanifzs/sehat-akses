<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\View;
use App\Services\DirectoryService;
use App\Core\FormException;
use App\Helpers\CatalogValidator;
use App\Models\Facility;
use App\Models\HealthService;
use App\Services\CatalogService;
use App\Services\AuthService;
use App\Helpers\QueueRules;

final class PublicController
{
    public function __construct(private readonly DirectoryService $directory, private readonly Facility $facilities,
        private readonly HealthService $services, private readonly CatalogService $catalog, private readonly AuthService $auth)
    {
    }

    public function home(): void
    {
        $result = $this->directory->overview(CatalogValidator::filters([]));
        View::render('pages/home', ['title' => 'Akses sehat, lebih dekat.', 'featured' => array_slice($result['facilities'], 0, 3), 'featuredDatabaseReady' => $result['databaseReady']]);
    }

    public function facilities(): void
    {
        $filters = $this->filters();
        if ($filters === null) { return; }
        $data = $this->directory->overview($filters);
        if (!$data['databaseReady']) {
            http_response_code(503);
        }
        $this->renderDirectory('pages/facilities', ['title' => 'Direktori fasilitas', 'filters' => $filters, 'filterAction' => 'fasilitas'] + $data);
    }

    public function detail(): void
    {
        try { $id = CatalogValidator::id($_GET['id'] ?? null); }
        catch (FormException $error) { $this->badInput($error); return; }
        $facility = $this->facilities->detail($id);
        if (!$facility) {
            http_response_code(404);
            View::render('errors/message', ['title' => 'Fasilitas tidak ditemukan', 'message' => 'Fasilitas tidak tersedia atau sedang tidak aktif.']);
            return;
        }
        $filters = CatalogValidator::filters(['facility_id' => (string) $id]);
        $viewer = $this->auth->user();
        $patient = ($viewer['role'] ?? '') === 'pasien';
        View::render($patient ? 'pages/patient-facility-detail' : 'pages/facility-detail',
            ['title' => $facility['name'], 'facility' => $facility, 'viewer' => $viewer,
                'today' => QueueRules::today(), 'lastDate' => QueueRules::lastDate()]
                + $this->services->search($filters), $patient ? 'dashboard' : 'public');
    }

    public function services(): void
    {
        $filters = $this->filters();
        if ($filters === null) { return; }
        $this->renderDirectory('pages/services', ['title' => 'Kategori & layanan', 'filters' => $filters,
            'categories' => $this->catalog->categoryOutline(), 'facilityOptions' => $this->facilities->active()] + $this->services->search($filters));
    }

    private function filters(): ?array
    {
        try { return CatalogValidator::filters($_GET); }
        catch (FormException $error) { $this->badInput($error); return null; }
    }

    private function renderDirectory(string $template, array $data): void
    {
        $viewer = $this->auth->user();
        View::render($template, $data + ['viewer' => $viewer], ($viewer['role'] ?? '') === 'pasien' ? 'dashboard' : 'public');
    }

    private function badInput(FormException $error): void
    {
        http_response_code($error->status);
        View::render('errors/message', ['title' => 'Permintaan tidak valid', 'message' => implode(' ', $error->errors)]);
    }

    public function about(): void
    {
        View::render('pages/about', ['title' => 'Tentang proyek']);
    }

    public function howItWorks(): void
    {
        View::render('pages/how-it-works', ['title' => 'Cara kerja']);
    }
}
