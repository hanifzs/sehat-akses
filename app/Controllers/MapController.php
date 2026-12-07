<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\FormException;
use App\Core\View;
use App\Helpers\CatalogValidator;
use App\Services\MapService;
use App\Services\DirectoryService;
use App\Services\AuthService;

final class MapController
{
    public function __construct(private readonly MapService $map, private readonly DirectoryService $directory,
        private readonly AuthService $auth) {}

    public function page(): void
    {
        try {
            $filters = CatalogValidator::filters($_GET);
            $data = $this->directory->overview($filters);
            if (!$data['databaseReady']) { http_response_code(503); }
            $viewer = $this->auth->user();
            View::render('pages/map', ['title' => 'Peta fasilitas', 'filters' => $filters, 'filterAction' => 'peta',
                'mapAssets' => true, 'mapScreen' => true, 'viewer' => $viewer] + $data, $viewer ? 'dashboard' : 'public');
        } catch (FormException $error) {
            http_response_code($error->status);
            View::render('errors/message', ['title' => 'Filter tidak valid', 'message' => implode(' ', $error->errors)]);
        }
    }

    public function data(): void
    {
        header('Content-Type: application/json; charset=utf-8');
        try {
            $result = $this->map->markers(CatalogValidator::filters($_GET));
        } catch (FormException $error) {
            http_response_code($error->status);
            $result = ['error' => 'Filter peta tidak valid.'];
        } catch (\PDOException $error) {
            error_log('Map data database error: ' . $error->getMessage());
            http_response_code(503);
            $result = ['error' => 'Data peta sementara tidak dapat diakses.'];
        }
        echo json_encode($result, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP);
    }
}
