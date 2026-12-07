<?php
declare(strict_types=1);

function e(mixed $value): string
{
    return htmlspecialchars((string) ($value ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function config(string $section, ?string $key = null): mixed
{
    $values = $GLOBALS['config'][$section] ?? [];
    return $key === null ? $values : ($values[$key] ?? null);
}

function base_path(): string
{
    return rtrim((string) (parse_url((string) config('app', 'url'), PHP_URL_PATH) ?: ''), '/');
}

function url(string $path = '', array $query = []): string
{
    // Relative same-origin URL; tidak mempercayai HTTP Host dari pengguna.
    $url = base_path() . '/' . ltrim($path, '/');
    return $url . ($query ? '?' . http_build_query($query) : '');
}

function asset(string $path): string
{
    return url('assets/' . ltrim($path, '/'));
}

function request_path(string $uri): string
{
    $path = parse_url($uri, PHP_URL_PATH);
    if (!is_string($path)) {
        return '/__invalid_request__';
    }
    $base = base_path();
    if ($base !== '' && $path !== $base && !str_starts_with($path, $base . '/')) {
        return '/__invalid_request__';
    }
    $path = $base !== '' ? substr($path, strlen($base)) : $path;
    if (in_array($path, ['/index.php', '/public/index.php'], true)) {
        return '/';
    }
    return '/' . trim($path, '/');
}

function form_value(string $key): string
{
    return isset($_POST[$key]) && is_string($_POST[$key]) ? $_POST[$key] : '';
}

function redirect_to(string $path, int $status = 303): void
{
    header('Location: ' . url($path), true, $status);
}

function csrf_field(): string
{
    return '<input type="hidden" name="_token" value="' . e(App\Core\Security::csrfToken()) . '">';
}

function query_value(string $key): string
{
    return isset($_GET[$key]) && is_string($_GET[$key]) ? $_GET[$key] : '';
}

function facility_type_label(string $type): string
{
    return ['puskesmas' => 'Puskesmas', 'klinik' => 'Klinik', 'rumah_sakit' => 'Rumah sakit'][$type] ?? $type;
}

function safe_source_url(mixed $value): ?string
{
    if (!is_string($value) || strlen($value) > 2048 || !filter_var($value, FILTER_VALIDATE_URL) || preg_match('/[\s\x00-\x1F\x7F]/', $value)) { return null; }
    $parts = parse_url($value);
    return $parts && ($parts['scheme'] ?? '') === 'https' && !empty($parts['host']) && !isset($parts['user']) && !isset($parts['pass']) ? $value : null;
}
