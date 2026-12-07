<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthGuard;
use App\Core\FormException;
use App\Core\Security;
use App\Core\View;
use App\Helpers\CatalogForm;
use App\Helpers\CatalogValidator;
use App\Models\CatalogRepository;
use App\Services\CatalogService;

final class CatalogController
{
    public const PATHS = ['facilities' => 'kelola/fasilitas', 'categories' => 'kelola/kategori', 'services' => 'kelola/layanan'];

    public function __construct(private readonly AuthGuard $guard, private readonly CatalogRepository $repository, private readonly CatalogService $catalog) {}

    public function listing(string $entity): void
    {
        if (!$this->guard->requireUser('admin')) { return; }
        try { $page = (int) CatalogValidator::filters($_GET)['page']; }
        catch (FormException $error) { $this->error($error); return; }
        $success = $_SESSION['catalog_flash'] ?? null;
        unset($_SESSION['catalog_flash']);
        View::render('admin/catalog-list', ['title' => 'Kelola ' . CatalogRepository::ENTITIES[$entity], 'entity' => $entity,
            'catalogScreen' => true, 'success' => $success, 'catalogPath' => self::PATHS[$entity]] + $this->repository->page($entity, $page), 'dashboard');
    }

    public function form(string $entity, bool $editing): void
    {
        if (!$this->guard->requireUser('admin')) { return; }
        try {
            $id = $editing ? CatalogValidator::id($_GET['id'] ?? null) : null;
            $row = $id === null ? null : $this->repository->find($entity, $id);
            if ($id !== null && !$row) { throw new FormException(['_form' => 'Data tidak ditemukan.'], 404); }
            $this->renderForm($entity, $id, $row ?? []);
        } catch (FormException $error) { $this->error($error); }
    }

    public function save(string $entity, bool $editing): void
    {
        $actor = $this->guard->requireUser('admin');
        if (!$actor || !$this->csrf()) { return; }
        $id = null;
        try {
            $id = $editing ? CatalogValidator::id($_GET['id'] ?? null) : null;
            $this->catalog->save($entity, $_POST, $id, (int) $actor['id']);
            $_SESSION['catalog_flash'] = CatalogRepository::ENTITIES[$entity] . ' berhasil ' . ($editing ? 'diperbarui.' : 'ditambahkan.');
            redirect_to(self::PATHS[$entity]);
        } catch (FormException $error) {
            http_response_code($error->status);
            if (in_array($error->status, [400, 404], true)) { $this->error($error); return; }
            $this->renderForm($entity, $id, $_POST, $error->errors);
        }
    }

    public function confirmation(string $entity): void
    {
        if (!$this->guard->requireUser('admin')) { return; }
        try {
            $id = CatalogValidator::id($_GET['id'] ?? null);
            $row = $this->repository->find($entity, $id);
            if (!$row) { throw new FormException(['_form' => 'Data tidak ditemukan.'], 404); }
            View::render('admin/catalog-delete', ['title' => 'Hapus ' . CatalogRepository::ENTITIES[$entity], 'entity' => $entity,
                'record' => $row, 'errors' => [], 'catalogScreen' => true, 'catalogPath' => self::PATHS[$entity]], 'dashboard');
        } catch (FormException $error) { $this->error($error); }
    }

    public function delete(string $entity): void
    {
        $actor = $this->guard->requireUser('admin');
        if (!$actor || !$this->csrf()) { return; }
        try {
            $id = CatalogValidator::id($_GET['id'] ?? null);
            $this->catalog->delete($entity, $id, $_POST['row_version'] ?? null, (int) $actor['id']);
            $_SESSION['catalog_flash'] = CatalogRepository::ENTITIES[$entity] . ' berhasil dihapus.';
            redirect_to(self::PATHS[$entity]);
        } catch (FormException $error) { $this->error($error); }
    }

    private function renderForm(string $entity, ?int $id, array $input, array $errors = []): void
    {
        $fields = CatalogForm::fields($entity, $entity === 'services' ? $this->repository->all('facilities') : [],
            $entity !== 'facilities' ? $this->catalog->categoryOutline() : [], $id);
        $values = [];
        foreach ($fields as $key => $field) {
            $value = isset($input[$key]) && is_scalar($input[$key]) ? (string) $input[$key] : '';
            if (!$input && in_array($key, ['is_demo', 'is_active'], true)) { $value = '1'; }
            if (!$input && $key === 'daily_capacity') { $value = '30'; }
            if ($field['type'] === 'date') { $value = substr($value, 0, 10); }
            if ($key === 'coordinate_confirmed' && !isset($input[$key]) && !empty($input['coordinates_verified_at']) && !$errors) { $value = '1'; }
            $values[$key] = $value;
        }
        $values['row_version'] = isset($input['row_version']) && is_scalar($input['row_version']) ? (string) $input['row_version'] : '';
        View::render('admin/catalog-form', ['title' => ($id === null ? 'Tambah ' : 'Ubah ') . CatalogRepository::ENTITIES[$entity],
            'entity' => $entity, 'recordId' => $id, 'fields' => $fields, 'values' => $values, 'errors' => $errors,
            'catalogPath' => self::PATHS[$entity], 'catalogScreen' => true], 'dashboard');
    }

    private function csrf(): bool
    {
        if (Security::verifyCsrf($_POST['_token'] ?? null)) { return true; }
        $this->error(new FormException(['_form' => 'Token formulir tidak valid. Muat ulang formulir sebelum menyimpan.'], 403));
        return false;
    }

    private function error(FormException $error): void
    {
        http_response_code($error->status);
        View::render('errors/message', ['title' => 'Data tidak dapat diproses', 'message' => implode(' ', $error->errors)]);
    }
}
