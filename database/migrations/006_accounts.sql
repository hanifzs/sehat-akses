-- Tahap 5 -> 6. BACKUP dahulu; jalankan SEKALI, bukan sesudah SQL lengkap.
-- Tidak ada migrasi 005: tahap 5 memakai schema tahap 4.
ALTER TABLE users
    ADD COLUMN row_version INT UNSIGNED NOT NULL DEFAULT 1 AFTER is_active,
    ADD COLUMN session_version INT UNSIGNED NOT NULL DEFAULT 1 AFTER row_version;
