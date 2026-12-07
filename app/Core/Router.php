<?php
declare(strict_types=1);

namespace App\Core;

final class Router
{
    private array $routes = [];

    public function get(string $path, callable $handler): void
    {
        $this->routes['GET'][$path] = $handler;
    }

    public function post(string $path, callable $handler): void
    {
        $this->routes['POST'][$path] = $handler;
    }

    public function dispatch(string $method, string $path): void
    {
        if ($method === 'HEAD') {
            $method = 'GET';
        }
        if (isset($this->routes[$method][$path])) {
            ($this->routes[$method][$path])();
            return;
        }
        $allowed = [];
        foreach ($this->routes as $routeMethod => $paths) {
            if (isset($paths[$path])) {
                $allowed[] = $routeMethod;
                if ($routeMethod === 'GET') {
                    $allowed[] = 'HEAD';
                }
            }
        }
        if ($allowed !== []) {
            header('Allow: ' . implode(', ', $allowed));
            http_response_code(405);
            View::render('errors/message', ['title' => 'Metode tidak diizinkan', 'message' => 'Metode permintaan tidak didukung untuk alamat ini.']);
            return;
        }
        http_response_code(404);
        View::render('errors/message', ['title' => 'Halaman tidak ditemukan', 'message' => 'Alamat yang Anda buka tidak tersedia. Silakan kembali ke beranda.']);
    }
}
