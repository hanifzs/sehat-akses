-- Sehat Akses / Tahap 6. MySQL >= 8.0.16 atau MariaDB >= 10.4.
-- Jalankan pada DATABASE KOSONG. Tidak ada DROP/TRUNCATE atau akun bawaan.
-- Pilih database sehat_akses terlebih dahulu di phpMyAdmin.
-- Nama database tidak di-hardcode agar dapat memakai prefix user di shared hosting.
SET NAMES utf8mb4;
SET time_zone = '+07:00';

CREATE TABLE users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL,
    password VARCHAR(255) NOT NULL COMMENT 'Hanya hasil password_hash(), tidak pernah plaintext',
    role ENUM('pasien', 'petugas', 'admin') NOT NULL DEFAULT 'pasien',
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    row_version INT UNSIGNED NOT NULL DEFAULT 1,
    session_version INT UNSIGNED NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_users_email (email),
    KEY idx_users_role_active (role, is_active),
    CONSTRAINT chk_users_active CHECK (is_active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE facilities (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(180) NOT NULL,
    type ENUM('puskesmas', 'klinik', 'rumah_sakit') NOT NULL,
    address TEXT NOT NULL,
    district VARCHAR(80) NOT NULL,
    phone VARCHAR(30) NULL,
    operating_hours TEXT NULL COMMENT 'Hanya diisi jika terverifikasi atau jelas DEMO',
    latitude DECIMAL(10,7) NULL,
    longitude DECIMAL(10,7) NULL,
    description TEXT NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    is_demo TINYINT(1) NOT NULL DEFAULT 1,
    source_url VARCHAR(2048) NULL,
    verified_at DATETIME NULL,
    coordinate_source_url VARCHAR(2048) NULL,
    coordinates_verified_at DATETIME NULL,
    row_version INT UNSIGNED NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_facilities_name_district (name, district),
    KEY idx_facilities_filter (is_active, type, district),
    KEY idx_facilities_district (district),
    CONSTRAINT chk_facilities_active CHECK (is_active IN (0, 1)),
    CONSTRAINT chk_facilities_demo CHECK (is_demo IN (0, 1)),
    CONSTRAINT chk_facilities_latitude CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_facilities_longitude CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
    CONSTRAINT chk_facilities_coordinate_pair CHECK (
        (latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL)
    ),
    CONSTRAINT chk_facilities_verified CHECK (is_demo = 1 OR (source_url IS NOT NULL AND verified_at IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE categories (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    parent_id BIGINT UNSIGNED NULL,
    name VARCHAR(120) NOT NULL,
    description TEXT NULL,
    is_demo TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    -- NULL parent dinormalisasi menjadi 0 untuk mencegah nama root ganda.
    parent_scope BIGINT UNSIGNED GENERATED ALWAYS AS (COALESCE(parent_id, 0)) STORED,
    row_version INT UNSIGNED NOT NULL DEFAULT 1,
    UNIQUE KEY uq_categories_siblings (parent_scope, name),
    KEY idx_categories_parent (parent_id),
    CONSTRAINT fk_categories_parent FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_categories_demo CHECK (is_demo IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE services (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    facility_id BIGINT UNSIGNED NOT NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT NULL,
    daily_capacity SMALLINT UNSIGNED NOT NULL DEFAULT 30 COMMENT 'Kapasitas simulasi per tanggal',
    source_url VARCHAR(2048) NULL,
    verified_at DATETIME NULL,
    row_version INT UNSIGNED NOT NULL DEFAULT 1,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    is_demo TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_services_facility_name (facility_id, name),
    UNIQUE KEY uq_services_id_facility (id, facility_id),
    KEY idx_services_category (category_id),
    KEY idx_services_available (facility_id, is_active),
    CONSTRAINT fk_services_facility FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_services_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_services_capacity CHECK (daily_capacity > 0),
    CONSTRAINT chk_services_active CHECK (is_active IN (0, 1)),
    CONSTRAINT chk_services_demo CHECK (is_demo IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE queue_counters (
    -- Tidak dikurangi saat pembatalan; alokasi oleh QueueService dalam transaksi.
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    facility_id BIGINT UNSIGNED NOT NULL,
    service_id BIGINT UNSIGNED NOT NULL,
    counter_date DATE NOT NULL,
    last_number INT UNSIGNED NOT NULL DEFAULT 0,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_queue_counters_scope (facility_id, service_id, counter_date),
    KEY idx_counters_service_facility (service_id, facility_id),
    CONSTRAINT fk_counters_service_facility FOREIGN KEY (service_id, facility_id) REFERENCES services(id, facility_id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE queues (
    -- Status melalui QueueService: menunggu -> dipanggil -> selesai,
    -- atau menunggu -> dibatalkan. Bukan integrasi fasilitas resmi.
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    facility_id BIGINT UNSIGNED NOT NULL,
    service_id BIGINT UNSIGNED NOT NULL,
    queue_date DATE NOT NULL,
    queue_number INT UNSIGNED NOT NULL,
    status ENUM('menunggu', 'dipanggil', 'selesai', 'dibatalkan') NOT NULL DEFAULT 'menunggu',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    -- NULL tidak berbenturan: riwayat selesai/batal tetap boleh disimpan.
    active_user_id BIGINT UNSIGNED GENERATED ALWAYS AS (
        CASE WHEN status IN ('menunggu', 'dipanggil') THEN user_id ELSE NULL END
    ) STORED,
    UNIQUE KEY uq_queues_number (facility_id, service_id, queue_date, queue_number),
    UNIQUE KEY uq_queues_active_booking (active_user_id, service_id, queue_date),
    KEY idx_queues_patient (user_id, queue_date, status),
    KEY idx_queues_fifo (facility_id, service_id, queue_date, status, queue_number),
    KEY idx_queues_service_facility (service_id, facility_id),
    CONSTRAINT fk_queues_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_queues_service_facility FOREIGN KEY (service_id, facility_id) REFERENCES services(id, facility_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_queues_number CHECK (queue_number > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE activity_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    activity VARCHAR(80) NOT NULL,
    description TEXT NOT NULL,
    entity_type VARCHAR(60) NULL,
    entity_id BIGINT UNSIGNED NULL,
    before_data JSON NULL,
    after_data JSON NULL,
    is_undoable TINYINT(1) NOT NULL DEFAULT 0,
    undone_at DATETIME NULL,
    undo_expected_version INT UNSIGNED NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_activity_user_stack (user_id, is_undoable, undone_at, id),
    CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_activity_undo CHECK (is_undoable IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE facility_connections (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    source_id BIGINT UNSIGNED NOT NULL,
    destination_id BIGINT UNSIGNED NOT NULL,
    distance_km DECIMAL(8,3) NULL COMMENT 'NULL = bobot tidak tersedia, bukan nol km',
    is_demo TINYINT(1) NOT NULL DEFAULT 1,
    source_url VARCHAR(2048) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_connections_direction (source_id, destination_id),
    KEY idx_connections_destination (destination_id),
    CONSTRAINT fk_connections_source FOREIGN KEY (source_id) REFERENCES facilities(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_connections_destination FOREIGN KEY (destination_id) REFERENCES facilities(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_connections_self CHECK (source_id <> destination_id),
    CONSTRAINT chk_connections_distance CHECK (distance_km IS NULL OR distance_km > 0),
    CONSTRAINT chk_connections_demo CHECK (is_demo IN (0, 1)),
    CONSTRAINT chk_connections_source CHECK (distance_km IS NULL OR source_url IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE facility_staff (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    facility_id BIGINT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_staff_assignment (user_id, facility_id),
    KEY idx_staff_facility (facility_id),
    CONSTRAINT fk_staff_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_staff_facility FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE auth_rate_limits (
    key_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    attempts INT UNSIGNED NOT NULL DEFAULT 0,
    expires_at DATETIME NOT NULL,
    KEY idx_auth_rate_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

START TRANSACTION;
INSERT INTO facilities (id, name, type, address, district, description, is_demo) VALUES
(1, 'DEMO — Puskesmas Contoh', 'puskesmas', 'Alamat tidak disediakan — fasilitas demonstrasi', 'Tarik', 'Fasilitas fiktif untuk pengujian akademik. Bukan Puskesmas nyata dan tidak menerima pendaftaran layanan.', 1),
(2, 'DEMO — Klinik Contoh', 'klinik', 'Alamat tidak disediakan — fasilitas demonstrasi', 'Krian', 'Fasilitas fiktif untuk pengujian akademik. Bukan klinik nyata. Layanan hanya untuk simulasi.', 1),
(3, 'DEMO — Rumah Sakit Contoh', 'rumah_sakit', 'Alamat tidak disediakan — fasilitas demonstrasi', 'Sidoarjo', 'Fasilitas fiktif untuk pengujian akademik. Bukan rumah sakit nyata. Tidak terhubung dengan sistem resmi.', 1);

INSERT INTO categories (id, parent_id, name, description) VALUES
(1, NULL, 'Pelayanan Umum', 'DEMO — kategori awal simulasi'),
(2, 1, 'Pemeriksaan Umum', 'DEMO — subkategori simulasi'),
(3, 1, 'Konsultasi', 'DEMO — subkategori simulasi'),
(4, NULL, 'Kesehatan Ibu dan Anak', 'DEMO — kategori awal simulasi'),
(5, 4, 'Pemeriksaan Ibu Hamil', 'DEMO — subkategori simulasi'),
(6, 4, 'Imunisasi', 'DEMO — subkategori simulasi'),
(7, NULL, 'Kesehatan Gigi', 'DEMO — kategori awal simulasi'),
(8, 7, 'Pemeriksaan Gigi', 'DEMO — subkategori simulasi'),
(9, NULL, 'Laboratorium', 'DEMO — kategori awal simulasi'),
(10, 9, 'Pemeriksaan Laboratorium', 'DEMO — subkategori simulasi');

INSERT INTO services (id, facility_id, category_id, name, description, daily_capacity) VALUES
(1, 1, 2, 'DEMO — Pemeriksaan Umum', 'Simulasi akademik, bukan layanan fasilitas nyata.', 30),
(2, 1, 6, 'DEMO — Imunisasi', 'Simulasi akademik, bukan layanan fasilitas nyata.', 15),
(3, 2, 3, 'DEMO — Konsultasi', 'Simulasi akademik, bukan layanan fasilitas nyata.', 20),
(4, 3, 8, 'DEMO — Pemeriksaan Gigi', 'Simulasi akademik, bukan layanan fasilitas nyata.', 20),
(5, 3, 10, 'DEMO — Pemeriksaan Laboratorium', 'Simulasi akademik, bukan layanan fasilitas nyata.', 25);

-- Hubungan berarah DEMO. Bukan rute jalan, rujukan resmi, atau rute tercepat.
INSERT INTO facility_connections (source_id, destination_id, distance_km, is_demo) VALUES
(1, 2, NULL, 1), (2, 3, NULL, 1), (1, 3, NULL, 1);
COMMIT;
