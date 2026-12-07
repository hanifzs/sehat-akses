<?php
declare(strict_types=1);

namespace App\Core;

final class View
{
    private static array $shared = [];

    public static function share(array $data): void
    {
        self::$shared = $data;
    }

    public static function render(string $template, array $data = [], string $layout = 'public'): void
    {
        // Nama template hanya ditentukan controller, tidak pernah berasal dari request.
        $file = PROJECT_ROOT . '/app/Views/' . $template . '.php';
        if (!is_file($file)) {
            throw new \RuntimeException('Template tidak ditemukan.');
        }
        $data += self::$shared;
        extract($data, EXTR_SKIP);
        ob_start();
        try {
            require $file;
            $content = ob_get_clean();
        } catch (\Throwable $error) {
            ob_end_clean();
            throw $error;
        }
        require PROJECT_ROOT . '/app/Views/layouts/' . $layout . '.php';
    }
}
