<?php
declare(strict_types=1);

namespace App\Helpers;

final class CatalogForm
{
    public static function fields(string $entity, array $facilities, array $categories, ?int $id): array
    {
        $fields = [
            'name' => ['label' => 'Nama', 'type' => 'text', 'required' => true, 'max' => $entity === 'facilities' ? 180 : ($entity === 'services' ? 150 : 120)],
            'description' => ['label' => 'Deskripsi', 'type' => 'textarea', 'required' => $entity === 'facilities', 'max' => 4000],
            'is_demo' => ['label' => 'Data demonstrasi (DEMO)', 'type' => 'select', 'options' => ['1' => 'Ya — data demonstrasi', '0' => 'Tidak — data terverifikasi'], 'help' => 'Data DEMO selalu diberi label. Jangan mengklaim informasi fiktif sebagai data resmi.'],
        ];
        if ($entity === 'facilities') {
            $fields += [
                'type' => ['label' => 'Jenis fasilitas', 'type' => 'select', 'options' => array_combine(CatalogValidator::TYPES, array_map('facility_type_label', CatalogValidator::TYPES))],
                'district' => ['label' => 'Kecamatan', 'type' => 'select', 'options' => ['' => 'Pilih kecamatan'] + array_combine(CatalogValidator::DISTRICTS, CatalogValidator::DISTRICTS)],
                'address' => ['label' => 'Alamat', 'type' => 'textarea', 'required' => true, 'max' => 1000, 'help' => 'Untuk DEMO tanpa alamat nyata, tulis bahwa alamat tidak disediakan.'],
                'phone' => ['label' => 'Nomor telepon (opsional)', 'type' => 'text', 'max' => 30],
                'operating_hours' => ['label' => 'Jam operasional (opsional)', 'type' => 'textarea', 'max' => 1000, 'help' => 'Kosongkan jika belum diperiksa. Jangan mengarang jam layanan.'],
                'latitude' => ['label' => 'Latitude (opsional)', 'type' => 'number', 'min' => -90, 'max_number' => 90, 'step' => '0.0000001'],
                'longitude' => ['label' => 'Longitude (opsional)', 'type' => 'number', 'min' => -180, 'max_number' => 180, 'step' => '0.0000001'],
                'coordinate_source_url' => ['label' => 'Sumber koordinat (HTTPS)', 'type' => 'url', 'max' => 2048],
                'coordinates_verified_at' => ['label' => 'Tanggal pemeriksaan koordinat', 'type' => 'date'],
                'coordinate_confirmed' => ['label' => 'Saya sudah memeriksa pasangan koordinat pada sumber lokasi; bukan tebakan yang dianggap lokasi fasilitas nyata.', 'type' => 'checkbox'],
            ];
        } elseif ($entity === 'categories') {
            $options = ['' => 'Kategori utama (tanpa parent)'];
            foreach ($categories as $category) { if ((int) $category['id'] !== $id) { $options[$category['id']] = $category['path']; } }
            $fields['parent_id'] = ['label' => 'Parent kategori', 'type' => 'select', 'options' => $options, 'help' => 'Kategori tidak boleh berada di bawah dirinya atau turunannya.'];
        } else {
            $facilityOptions = ['' => 'Pilih fasilitas'];
            foreach ($facilities as $facility) { $facilityOptions[$facility['id']] = $facility['name'] . ($facility['is_active'] ? '' : ' (nonaktif)'); }
            $categoryOptions = ['' => 'Pilih kategori'];
            foreach ($categories as $category) { $categoryOptions[$category['id']] = $category['path']; }
            $fields += [
                'facility_id' => ['label' => 'Fasilitas', 'type' => 'select', 'options' => $facilityOptions],
                'category_id' => ['label' => 'Kategori', 'type' => 'select', 'options' => $categoryOptions],
                'daily_capacity' => ['label' => 'Kapasitas simulasi per hari', 'type' => 'number', 'min' => 1, 'max_number' => 10000, 'step' => '1', 'required' => true],
            ];
        }
        if ($entity !== 'categories') {
            $fields += [
                'is_active' => ['label' => 'Status aktif', 'type' => 'select', 'options' => ['1' => 'Aktif — tampil di direktori', '0' => 'Nonaktif — tidak tampil publik']],
                'source_url' => ['label' => 'Sumber informasi resmi (HTTPS)', 'type' => 'url', 'max' => 2048, 'help' => 'Wajib untuk data non-DEMO. Tautan dicatat, tidak diambil otomatis oleh server.'],
                'verified_at' => ['label' => 'Tanggal pemeriksaan informasi', 'type' => 'date', 'help' => 'Wajib untuk data non-DEMO. Pemeriksaan isi sumber menjadi tanggung jawab admin.'],
            ];
        }
        return $fields;
    }
}
