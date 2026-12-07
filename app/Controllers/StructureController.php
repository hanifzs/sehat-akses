<?php
declare(strict_types=1);
namespace App\Controllers;

use App\Core\AuthGuard;
use App\Core\FormException;
use App\Core\View;
use App\DataStructures\Recursion;
use App\Helpers\CatalogValidator;
use App\Models\CatalogRepository;
use App\Services\CategoryService;
use App\Services\DirectoryService;
use App\Services\FacilityGraphService;

final class StructureController
{
    public function __construct(private readonly AuthGuard $guard, private readonly CatalogRepository $repository, private readonly DirectoryService $directory,
        private readonly FacilityGraphService $graph) {}
    public function index(): void
    {
        $user = $this->guard->requireUser('admin');
        if ($user === null) { return; }
        try {
            $categoryId = isset($_GET['category_id']) && $_GET['category_id'] !== '' ? CatalogValidator::id($_GET['category_id']) : null;
            $categories = new CategoryService(); $rows = $this->repository->all('categories');
            $tree = $categories->tree($rows);
            $found = $categoryId === null ? null : Recursion::search($tree->root(), $categoryId);
            if ($categoryId !== null && !$found) { throw new FormException(['category_id' => 'Kategori tidak ditemukan.'], 404); }
            $directory = $this->directory->overview(CatalogValidator::filters([]));
            if (!$directory['databaseReady']) { throw new FormException(['_form' => 'Data direktori sementara tidak tersedia.'], 503); }
            View::render('pages/structures', ['title' => 'Bukti struktur data', 'categoryCount' => count($tree),
                'categoryOutline' => $categories->outline($rows), 'categoryId' => $categoryId, 'foundCategory' => $found?->data,
                'preorder' => array_filter(Recursion::preorder($tree->root()), static fn ($node): bool => $node->id !== 0),
                'postorder' => array_filter(Recursion::postorder($tree->root()), static fn ($node): bool => $node->id !== 0),
                'directoryTotal' => $directory['total'], 'viewer' => $user, 'structureScreen' => 'proof'] + $this->graph->explore(null, 'bfs'), 'dashboard');
        } catch (FormException $error) { $this->error($error); }
    }
    public function graph(): void
    {
        $user = $this->guard->requireUser('admin');
        if ($user === null) { return; }
        try {
            $start = isset($_GET['facility_id']) && $_GET['facility_id'] !== '' ? CatalogValidator::id($_GET['facility_id']) : null;
            $algorithm = $_GET['algorithm'] ?? 'bfs';
            if (!is_string($algorithm)) { throw new FormException(['algorithm' => 'Pilih satu algoritma BFS/DFS.']); }
            View::render('pages/graph', ['title' => 'Hubungan fasilitas', 'viewer' => $user, 'structureScreen' => 'graph'] + $this->graph->explore($start, $algorithm), 'dashboard');
        } catch (FormException $error) { $this->error($error); }
    }
    private function error(FormException $error): void
    {
        http_response_code($error->status);
        View::render('errors/message', ['title' => 'Data tidak dapat ditampilkan', 'message' => implode(' ', $error->errors),
            'structureScreen' => request_path($_SERVER['REQUEST_URI'] ?? '/') === '/hubungan' ? 'graph' : 'proof'], 'dashboard');
    }
}
