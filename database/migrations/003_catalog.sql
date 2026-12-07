-- Jalankan sekali setelah tahap 2. Tidak menghapus atau mengubah data lama.
ALTER TABLE facilities
    ADD COLUMN coordinate_source_url VARCHAR(2048) NULL AFTER verified_at,
    ADD COLUMN coordinates_verified_at DATETIME NULL AFTER coordinate_source_url,
    ADD COLUMN row_version INT UNSIGNED NOT NULL DEFAULT 1;
ALTER TABLE categories ADD COLUMN row_version INT UNSIGNED NOT NULL DEFAULT 1;
ALTER TABLE services
    ADD COLUMN source_url VARCHAR(2048) NULL,
    ADD COLUMN verified_at DATETIME NULL,
    ADD COLUMN row_version INT UNSIGNED NOT NULL DEFAULT 1;
