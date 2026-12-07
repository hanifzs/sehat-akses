<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/app/bootstrap.php';

use App\Core\FormException;
use App\Helpers\CatalogValidator as V;
use App\Services\MapService;

$passed = 0; $failed = 0;
function checkCatalog(string $name, callable $test): void {
    global $passed, $failed;
    try { $test(); $passed++; echo "PASS $name\n"; }
    catch (Throwable $error) { $failed++; echo "FAIL $name: {$error->getMessage()}\n"; }
}
function assertCatalog(bool $condition): void { if (!$condition) { throw new RuntimeException('Assertion failed'); } }
function rejectCatalog(callable $test, string $field): void {
    try { $test(); } catch (FormException $error) { assertCatalog(isset($error->errors[$field])); return; }
    throw new RuntimeException('Expected validation rejection');
}
$facility = ['name' => 'Contoh', 'description' => 'Fiktif untuk pengujian', 'is_demo' => '1', 'is_active' => '1', 'type' => 'klinik', 'district' => 'Krian', 'address' => 'Alamat tidak disediakan — DEMO'];
$service = ['name' => 'Uji', 'description' => '', 'is_demo' => '1', 'is_active' => '1', 'facility_id' => '1', 'category_id' => '1', 'daily_capacity' => '30'];
checkCatalog('Filter default dan trim UTF-8', fn () => assertCatalog(V::filters(['q' => '  ibu  '])['q'] === 'ibu' && V::filters([])['page'] === '1'));
checkCatalog('Filter array ditolak', fn () => rejectCatalog(fn () => V::filters(['q' => ['a']]), 'q'));
checkCatalog('Filter wildcard tetap teks, tidak dianggap SQL', fn () => assertCatalog(V::filters(['q' => "%' OR 1=1 --"])['q'] === "%' OR 1=1 --"));
checkCatalog('Filter nama panjang ditolak', fn () => rejectCatalog(fn () => V::filters(['q' => str_repeat('é', 121)]), 'q'));
checkCatalog('Filter jenis/kecamatan allowlist', function (): void {
    rejectCatalog(fn () => V::filters(['type' => 'poli']), 'type');
    rejectCatalog(fn () => V::filters(['district' => 'Surabaya']), 'district');
});
checkCatalog('Filter halaman nol/negatif/overflow ditolak', function (): void {
    foreach (['0', '-1', '1000000', '1 OR 1=1'] as $value) { rejectCatalog(fn () => V::filters(['page' => $value]), 'page'); }
});
checkCatalog('ID positif tanpa array/truncation', function (): void {
    assertCatalog(V::id('42') === 42);
    foreach ([null, [], '0', '-2', '1.0', '01', '9999999999999999999'] as $id) { rejectCatalog(fn () => V::id($id), '_form'); }
});
checkCatalog('Fasilitas DEMO otomatis berlabel, tidak membuat koordinat/telepon', function () use ($facility): void {
    $row = V::data('facilities', $facility);
    assertCatalog(str_starts_with($row['name'], 'DEMO') && $row['latitude'] === null && $row['phone'] === null);
});
checkCatalog('Non-DEMO wajib sumber dan tanggal', function () use ($facility): void {
    rejectCatalog(fn () => V::data('facilities', array_replace($facility, ['is_demo' => '0'])), 'source_url');
    rejectCatalog(fn () => V::data('facilities', array_replace($facility, ['is_demo' => '0', 'source_url' => 'https://example.test/source'])), 'verified_at');
});
checkCatalog('URL sumber berbahaya/HTTP/kredensial ditolak', function () use ($facility): void {
    foreach (['javascript:alert(1)', 'http://example.test', 'https://user:secret@example.test', 'https://example.test/ bad'] as $url) {
        rejectCatalog(fn () => V::data('facilities', $facility + ['source_url' => $url]), 'source_url');
        assertCatalog(safe_source_url($url) === null);
    }
    assertCatalog(safe_source_url('https://example.test/a?q=b') !== null);
});
checkCatalog('Tanggal invalid dan masa depan ditolak', function () use ($facility): void {
    foreach (['2026-02-30', '1999-12-31', '2099-01-01', 'abc', "2026\0-01-01"] as $date) { rejectCatalog(fn () => V::data('facilities', $facility + ['verified_at' => $date]), 'verified_at'); }
});
checkCatalog('Koordinat parsial/rentang/desimal invalid ditolak', function () use ($facility): void {
    rejectCatalog(fn () => V::data('facilities', $facility + ['latitude' => '-7']), 'latitude');
    foreach (['91', 'NaN', '1e2', '-7.12345678'] as $value) { rejectCatalog(fn () => V::data('facilities', $facility + ['latitude' => $value, 'longitude' => '112']), 'latitude'); }
});
checkCatalog('Koordinat memerlukan sumber, tanggal, dan konfirmasi', function () use ($facility): void {
    $pair = $facility + ['latitude' => '-7.45', 'longitude' => '112.70'];
    rejectCatalog(fn () => V::data('facilities', $pair), 'coordinate_source_url');
    rejectCatalog(fn () => V::data('facilities', $pair + ['coordinate_source_url' => 'https://example.test/location', 'coordinates_verified_at' => date('Y-m-d')]), 'coordinate_confirmed');
});
checkCatalog('Telepon dan karakter kontrol ditolak', function () use ($facility): void {
    rejectCatalog(fn () => V::data('facilities', $facility + ['phone' => '<script>']), 'phone');
    rejectCatalog(fn () => V::data('facilities', array_replace($facility, ['name' => "Nama\0"])), 'name');
});
checkCatalog('Input array opsional maupun flag ditolak', function () use ($facility): void {
    rejectCatalog(fn () => V::data('facilities', $facility + ['phone' => []]), 'phone');
    rejectCatalog(fn () => V::data('facilities', array_replace($facility, ['is_demo' => []])), 'is_demo');
});
checkCatalog('Kategori root dan parent valid', function (): void {
    assertCatalog(V::data('categories', ['name' => 'A', 'description' => '', 'is_demo' => '1'])['parent_id'] === null);
    assertCatalog(V::data('categories', ['name' => 'A', 'description' => '', 'is_demo' => '1', 'parent_id' => '1'])['parent_id'] === 1);
});
checkCatalog('Kapasitas dan referensi layanan harus positif', function () use ($service): void {
    foreach (['0', '-1', '10001', '1.5'] as $capacity) { rejectCatalog(fn () => V::data('services', array_replace($service, ['daily_capacity' => $capacity])), 'daily_capacity'); }
    rejectCatalog(fn () => V::data('services', array_replace($service, ['category_id' => ''])), 'category_id');
});
checkCatalog('Kolom dari POST di luar allowlist tidak diteruskan', function () use ($service): void {
    $data = V::data('services', $service + ['id' => '99', 'role' => 'admin', 'row_version' => '987']);
    assertCatalog(!isset($data['id'], $data['role'], $data['row_version']));
});
checkCatalog('Model menolak nama tabel asing', function (): void {
    try { App\Models\CatalogRepository::entity('users; DROP TABLE users'); } catch (InvalidArgumentException) { return; }
    throw new RuntimeException('Expected allowlist rejection');
});
checkCatalog('Marker menolak seed, koordinat hilang, dan sumber palsu', function (): void {
    assertCatalog(!MapService::eligible(['is_active' => 1, 'is_demo' => 1]));
    $base = ['is_active' => 1, 'latitude' => '-7.45', 'longitude' => '112.70', 'coordinate_source_url' => 'https://example.test/fixture', 'coordinates_verified_at' => date('Y-m-d') . ' 00:00:00'];
    // Angka ini hanya fixture memori, bukan data fasilitas yang dipublikasikan.
    assertCatalog(MapService::eligible($base));
    foreach ([['is_active' => 0], ['latitude' => null], ['longitude' => 181], ['coordinate_source_url' => 'javascript:alert(1)'], ['coordinates_verified_at' => '2099-01-01 00:00:00'], ['coordinates_verified_at' => 'invalid']] as $invalid) {
        assertCatalog(!MapService::eligible(array_replace($base, $invalid)));
    }
});
echo "$passed passed, $failed failed.\n";
exit($failed ? 1 : 0);
