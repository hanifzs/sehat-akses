<?php
declare(strict_types=1);

namespace App\Helpers;

use App\Core\FormException;

final class CatalogValidator
{
    public const DISTRICTS = ['Balongbendo', 'Buduran', 'Candi', 'Gedangan', 'Jabon', 'Krembung', 'Krian', 'Porong', 'Prambon', 'Sedati', 'Sidoarjo', 'Sukodono', 'Taman', 'Tanggulangin', 'Tarik', 'Tulangan', 'Waru', 'Wonoayu'];
    public const TYPES = ['puskesmas', 'klinik', 'rumah_sakit'];

    public static function id(mixed $value): int
    {
        if (!is_string($value) || !preg_match('/^[1-9][0-9]{0,9}$/D', $value)) {
            throw new FormException(['_form' => 'ID data harus berupa bilangan positif yang valid.'], 400);
        }
        return (int) $value;
    }

    public static function filters(array $input): array
    {
        $filters = ['q' => '', 'type' => '', 'district' => '', 'facility_id' => '', 'category_id' => '', 'page' => '1'];
        $errors = [];
        foreach ($filters as $key => $default) {
            if (isset($input[$key])) {
                if (!is_string($input[$key])) {
                    $errors[$key] = 'Nilai filter harus berupa teks tunggal.';
                } else { $filters[$key] = trim($input[$key]); }
            }
        }
        if (!mb_check_encoding($filters['q'], 'UTF-8') || mb_strlen($filters['q'], 'UTF-8') > 120 || preg_match('/[\x00-\x1F\x7F]/', $filters['q'])) {
            $errors['q'] = 'Pencarian maksimal 120 karakter UTF-8.';
        }
        if ($filters['type'] !== '' && !in_array($filters['type'], self::TYPES, true)) { $errors['type'] = 'Jenis fasilitas tidak dikenal.'; }
        if ($filters['district'] !== '' && !in_array($filters['district'], self::DISTRICTS, true)) { $errors['district'] = 'Pilih kecamatan di Kabupaten Sidoarjo.'; }
        foreach (['facility_id', 'category_id'] as $key) {
            if ($filters[$key] !== '' && !preg_match('/^[1-9][0-9]{0,9}$/D', $filters[$key])) { $errors[$key] = 'Filter ID tidak valid.'; }
        }
        if (!preg_match('/^[1-9][0-9]{0,5}$/D', $filters['page'])) { $errors['page'] = 'Halaman tidak valid.'; }
        if ($errors) { throw new FormException($errors); }
        return $filters;
    }

    public static function data(string $entity, array $input): array
    {
        $errors = [];
        $read = static function (string $key) use ($input, &$errors): string {
            if (isset($input[$key]) && !is_string($input[$key])) { $errors[$key] = 'Isi satu nilai teks, bukan array.'; }
            if (isset($input[$key]) && is_string($input[$key]) && preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $input[$key])) { $errors[$key] = 'Karakter kontrol tidak diizinkan.'; }
            return isset($input[$key]) && is_string($input[$key]) ? trim($input[$key]) : '';
        };
        $text = static function (string $key, int $max, bool $required = true) use ($read, &$errors): ?string {
            $value = $read($key);
            if (($required && $value === '') || !mb_check_encoding($value, 'UTF-8') || mb_strlen($value, 'UTF-8') > $max || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', $value)) {
                $errors[$key] = 'Isi data yang valid, maksimal ' . $max . ' karakter.';
            }
            return $value === '' ? null : $value;
        };
        $flag = static function (string $key) use ($read, &$errors): int {
            $value = $read($key);
            if (!in_array($value, ['0', '1'], true)) { $errors[$key] = 'Pilih Ya atau Tidak.'; }
            return $value === '1' ? 1 : 0;
        };
        $source = static function (string $key) use ($read, &$errors): ?string {
            $value = $read($key);
            if ($value === '') { return null; }
            if (safe_source_url($value) === null) {
                $errors[$key] = 'Sumber harus berupa URL HTTPS lengkap tanpa username/password.';
            }
            return $value;
        };
        $date = static function (string $key) use ($read, &$errors): ?string {
            $value = $read($key);
            if ($value === '') { return null; }
            $parsed = preg_match('/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/D', $value)
                ? \DateTimeImmutable::createFromFormat('!Y-m-d', $value) : false;
            if (!$parsed || $parsed->format('Y-m-d') !== $value || $value > date('Y-m-d') || $value < '2000-01-01') {
                $errors[$key] = 'Tanggal verifikasi harus valid, antara tahun 2000 dan hari ini.';
            }
            return $value . ' 00:00:00';
        };
        $data = [
            'name' => $text('name', $entity === 'facilities' ? 180 : ($entity === 'services' ? 150 : 120)),
            'description' => $text('description', 4000, $entity === 'facilities'),
            'is_demo' => $flag('is_demo'),
        ];
        if ($entity !== 'categories') {
            $data['is_active'] = $flag('is_active');
            $data['source_url'] = $source('source_url');
            $data['verified_at'] = $date('verified_at');
            if (!$data['is_demo']) {
                if (!$data['source_url']) { $errors['source_url'] = 'Data non-DEMO memerlukan sumber resmi yang dapat diperiksa.'; }
                if (!$data['verified_at']) { $errors['verified_at'] = 'Isi tanggal pemeriksaan sumber untuk data non-DEMO.'; }
            }
            // Label tidak bergantung hanya pada warna badge, nama DEMO juga eksplisit.
            if ($data['is_demo'] && !str_starts_with(strtoupper((string) $data['name']), 'DEMO')) {
                $data['name'] = 'DEMO — ' . $data['name'];
                if (mb_strlen($data['name'], 'UTF-8') > ($entity === 'facilities' ? 180 : 150)) { $errors['name'] = 'Nama terlalu panjang setelah label DEMO ditambahkan.'; }
            }
        }
        if ($entity === 'facilities') {
            $data['type'] = $read('type');
            if (!in_array($data['type'], self::TYPES, true)) { $errors['type'] = 'Pilih jenis fasilitas yang valid.'; }
            $data['district'] = $read('district');
            if (!in_array($data['district'], self::DISTRICTS, true)) { $errors['district'] = 'Pilih kecamatan di Kabupaten Sidoarjo.'; }
            $data['address'] = $text('address', 1000);
            $data['phone'] = $text('phone', 30, false);
            if ($data['phone'] && !preg_match('/^[0-9+() .-]{3,30}$/D', $data['phone'])) { $errors['phone'] = 'Nomor telepon hanya boleh memuat angka dan tanda telepon umum.'; }
            $data['operating_hours'] = $text('operating_hours', 1000, false);
            foreach (['latitude' => [-90, 90], 'longitude' => [-180, 180]] as $key => [$min, $max]) {
                $raw = $read($key);
                $data[$key] = null;
                if ($raw !== '') {
                    if (!preg_match('/^-?[0-9]{1,3}(?:\.[0-9]{1,7})?$/D', $raw) || (float) $raw < $min || (float) $raw > $max) { $errors[$key] = 'Koordinat desimal tidak valid atau di luar jangkauan.'; }
                    else { $data[$key] = $raw; }
                }
            }
            $data['coordinate_source_url'] = $source('coordinate_source_url');
            $data['coordinates_verified_at'] = $date('coordinates_verified_at');
            if (($read('latitude') === '') !== ($read('longitude') === '')) { $errors['latitude'] = 'Latitude dan longitude harus diisi berpasangan atau keduanya kosong.'; }
            if ($read('latitude') !== '' || $read('longitude') !== '') {
                if (!$data['coordinate_source_url']) { $errors['coordinate_source_url'] = 'Koordinat memerlukan tautan sumber lokasi yang Anda periksa.'; }
                if (!$data['coordinates_verified_at']) { $errors['coordinates_verified_at'] = 'Isi tanggal pemeriksaan koordinat.'; }
                if ($read('coordinate_confirmed') !== '1') { $errors['coordinate_confirmed'] = 'Konfirmasikan bahwa koordinat diperiksa, bukan perkiraan yang dianggap lokasi nyata.'; }
            } else {
                $data['coordinate_source_url'] = null;
                $data['coordinates_verified_at'] = null;
            }
        } elseif ($entity === 'categories') {
            $parent = $read('parent_id');
            $data['parent_id'] = $parent === '' ? null : (preg_match('/^[1-9][0-9]{0,9}$/D', $parent) ? (int) $parent : null);
            if ($parent !== '' && $data['parent_id'] === null) { $errors['parent_id'] = 'Parent kategori tidak valid.'; }
        } elseif ($entity === 'services') {
            foreach (['facility_id', 'category_id'] as $key) {
                $raw = $read($key);
                if (!preg_match('/^[1-9][0-9]{0,9}$/D', $raw)) { $errors[$key] = 'Pilih data referensi yang valid.'; }
                $data[$key] = (int) $raw;
            }
            $raw = $read('daily_capacity');
            if (!preg_match('/^[1-9][0-9]{0,4}$/D', $raw) || (int) $raw > 10000) { $errors['daily_capacity'] = 'Kapasitas simulasi harus 1–10000.'; }
            $data['daily_capacity'] = (int) $raw;
        } else { throw new \InvalidArgumentException('Jenis katalog tidak dikenal.'); }
        if ($errors) { throw new FormException($errors); }
        return $data;
    }
}
