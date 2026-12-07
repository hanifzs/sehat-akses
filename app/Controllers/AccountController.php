<?php
declare(strict_types=1);
namespace App\Controllers;

use App\Core\AuthGuard;
use App\Core\FormException;
use App\Core\Security;
use App\Core\View;
use App\Helpers\CatalogValidator;
use App\Models\AccountRepository;
use App\Services\AccountService;

final class AccountController
{
    public function __construct(private readonly AuthGuard $guard, private readonly AccountRepository $accounts,
        private readonly AccountService $service) {}
    public function listing(): void
    {
        if (!$this->guard->requireUser('admin')) { return; }
        try {
            $page = isset($_GET['page']) ? CatalogValidator::id($_GET['page']) : 1;
            if ($page > 100000 || (isset($_GET['q']) && !is_string($_GET['q'])) || mb_strlen(query_value('q')) > 190) {
                throw new FormException(['_form' => 'Filter atau halaman tidak valid.'], 400);
            }
            $this->render('accounts/list', ['title' => 'Kelola akun', 'search' => query_value('q'), 'page' => $page,
                'listing' => $this->accounts->listing(query_value('q'), $page)]);
        } catch (FormException $error) { $this->error($error); }
    }
    public function form(string $action, bool $post = false): void
    {
        $actor = $this->guard->requireUser('admin'); if (!$actor) { return; }
        try {
            $id = $action === 'create' ? 0 : CatalogValidator::id($_GET['id'] ?? null);
            $errors = [];
            if ($post) {
                if (!Security::verifyCsrf($_POST['_token'] ?? null)) { throw new FormException(['_form' => 'Token formulir tidak valid. Muat ulang halaman.'], 403); }
                try {
                    $saved = $this->service->manage((int) $actor['id'], $action, $id, $_POST);
                    $_SESSION['account_flash'] = 'Perubahan akun/penugasan berhasil disimpan.';
                    redirect_to($action === 'delete' ? 'kelola/akun' : 'kelola/akun/ubah?id=' . $saved); return;
                } catch (FormException $error) { http_response_code($error->status); $errors = $error->errors; }
            }
            $record = $id ? $this->accounts->find($id) : ['name' => '', 'email' => '', 'role' => 'pasien', 'is_active' => 1, 'row_version' => 1];
            if (!$record) { throw new FormException(['_form' => 'Akun tidak ditemukan.'], 404); }
            if ($post && in_array($action, ['update','create'], true)) {
                foreach (['name','email','role','is_active','row_version'] as $key) {
                    if (isset($_POST[$key]) && is_string($_POST[$key])) { $record[$key] = mb_substr($_POST[$key], 0, 190); }
                }
            }
            $this->render('accounts/form', ['title' => $action === 'delete' ? 'Hapus akun' : ($id ? 'Ubah akun & penugasan' : 'Buat akun'),
                'record' => $record, 'recordId' => $id, 'deleting' => $action === 'delete', 'errors' => $errors,
                'errorPasswordId' => $action === 'assign' ? 'assign-current_password' : ($action === 'unassign' ? 'revoke-' . form_value('facility_id') . '-current_password' : 'current_password'),
                'assignments' => $id ? $this->accounts->assignments($id) : [], 'facilities' => $this->accounts->facilities()]);
        } catch (FormException $error) { $this->error($error); }
    }
    public function profile(bool $post = false, bool $passwordOnly = false): void
    {
        $actor = $this->guard->requireUser(); if (!$actor) { return; }
        $errors = []; $record = $this->accounts->find((int) $actor['id']);
        if (!$record) { $this->error(new FormException(['_form' => 'Akun tidak ditemukan.'], 404)); return; }
        if ($post) {
            try {
                if (!Security::verifyCsrf($_POST['_token'] ?? null)) { throw new FormException(['_form' => 'Token formulir tidak valid. Muat ulang halaman.'], 403); }
                $this->service->profile((int) $actor['id'], $passwordOnly, $_POST);
                Security::resetSession();
                $_SESSION['flash_success'] = 'Perubahan disimpan. Semua sesi lama dicabut. Silakan masuk kembali.';
                redirect_to('masuk'); return;
            } catch (FormException $error) { http_response_code($error->status); $errors = $error->errors; }
            if (!$passwordOnly) {
                foreach (['name','email'] as $key) { if (is_string($_POST[$key] ?? null)) { $record[$key] = mb_substr($_POST[$key], 0, 190); } }
            }
            if (is_string($_POST['row_version'] ?? null)) { $record['row_version'] = mb_substr($_POST['row_version'], 0, 20); }
        }
        $this->render('accounts/profile', ['title' => 'Profil & keamanan', 'record' => $record, 'errors' => $errors,
            'errorPasswordId' => $passwordOnly ? 'security-current_password' : 'current_password', 'passwordOnly' => $passwordOnly], true);
    }
    private function render(string $view, array $data, bool $profile = false): void
    {
        $success = $_SESSION['account_flash'] ?? null; unset($_SESSION['account_flash']);
        View::render($view, $data + ['accountScreen' => true, 'profileScreen' => $profile, 'success' => $success], 'dashboard');
    }
    private function error(FormException $error): void
    {
        http_response_code($error->status);
        View::render('errors/message', ['title' => 'Permintaan belum dapat diproses', 'message' => implode(' ', $error->errors)]);
    }
}
