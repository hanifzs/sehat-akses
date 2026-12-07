<?php
declare(strict_types=1);

define('PROJECT_ROOT', dirname(__DIR__));

spl_autoload_register(static function (string $class): void {
    $prefix = 'App\\';
    if (str_starts_with($class, $prefix)) {
        $file = PROJECT_ROOT . '/app/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
        if (is_file($file)) {
            require $file;
        }
    }
});

require PROJECT_ROOT . '/app/Helpers/functions.php';

// Error detail selalu masuk log, tidak bocor ke browser bahkan pada APP_DEBUG=true.
ini_set('display_errors', '0');
ini_set('log_errors', '1');
ini_set('error_log', PROJECT_ROOT . '/storage/logs/app.log');
error_reporting(E_ALL);

App\Core\Environment::load(PROJECT_ROOT . '/.env');
$GLOBALS['config'] = [
    'app' => require PROJECT_ROOT . '/config/app.php',
    'database' => require PROJECT_ROOT . '/config/database.php',
];
date_default_timezone_set(config('app', 'timezone'));

return new App\Core\Database(config('database'));
