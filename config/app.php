<?php
declare(strict_types=1);

use App\Core\Environment;

return [
    'name' => 'Sehat Akses',
    'environment' => Environment::get('APP_ENV', 'production'),
    'debug' => Environment::get('APP_DEBUG', 'false') === 'true',
    'url' => rtrim(Environment::get('APP_URL', ''), '/'),
    'timezone' => Environment::get('APP_TIMEZONE', 'Asia/Jakarta'),
];
