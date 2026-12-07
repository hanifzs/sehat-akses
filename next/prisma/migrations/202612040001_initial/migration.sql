-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('pasien', 'petugas', 'admin');

-- CreateEnum
CREATE TYPE "FacilityType" AS ENUM ('puskesmas', 'klinik', 'rumah_sakit');

-- CreateEnum
CREATE TYPE "QueueStatus" AS ENUM ('menunggu', 'dipanggil', 'selesai', 'dibatalkan');

-- CreateTable
CREATE TABLE "users" (
    "id" BIGSERIAL NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(190) NOT NULL,
    "password" VARCHAR(255) NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'pasien',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "session_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "facilities" (
    "id" BIGSERIAL NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "type" "FacilityType" NOT NULL,
    "address" TEXT NOT NULL,
    "district" VARCHAR(80) NOT NULL,
    "phone" VARCHAR(30),
    "operating_hours" TEXT,
    "latitude" DECIMAL(10,7),
    "longitude" DECIMAL(10,7),
    "description" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_demo" BOOLEAN NOT NULL DEFAULT true,
    "source_url" VARCHAR(2048),
    "verified_at" TIMESTAMPTZ(3),
    "coordinate_source_url" VARCHAR(2048),
    "coordinates_verified_at" TIMESTAMPTZ(3),
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "facilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" BIGSERIAL NOT NULL,
    "parent_id" BIGINT,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "is_demo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "row_version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "services" (
    "id" BIGSERIAL NOT NULL,
    "facility_id" BIGINT NOT NULL,
    "category_id" BIGINT NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "daily_capacity" INTEGER NOT NULL DEFAULT 30,
    "source_url" VARCHAR(2048),
    "verified_at" TIMESTAMPTZ(3),
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_demo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "queue_counters" (
    "id" BIGSERIAL NOT NULL,
    "facility_id" BIGINT NOT NULL,
    "service_id" BIGINT NOT NULL,
    "counter_date" DATE NOT NULL,
    "last_number" BIGINT NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "queue_counters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "queues" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "facility_id" BIGINT NOT NULL,
    "service_id" BIGINT NOT NULL,
    "queue_date" DATE NOT NULL,
    "queue_number" BIGINT NOT NULL,
    "status" "QueueStatus" NOT NULL DEFAULT 'menunggu',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "queues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_logs" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "activity" VARCHAR(80) NOT NULL,
    "description" TEXT NOT NULL,
    "entity_type" VARCHAR(60),
    "entity_id" BIGINT,
    "before_data" JSONB,
    "after_data" JSONB,
    "is_undoable" BOOLEAN NOT NULL DEFAULT false,
    "undone_at" TIMESTAMPTZ(3),
    "undo_expected_version" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "facility_connections" (
    "id" BIGSERIAL NOT NULL,
    "source_id" BIGINT NOT NULL,
    "destination_id" BIGINT NOT NULL,
    "distance_km" DECIMAL(8,3),
    "is_demo" BOOLEAN NOT NULL DEFAULT true,
    "source_url" VARCHAR(2048),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "facility_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "facility_staff" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "facility_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "facility_staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_rate_limits" (
    "key_hash" CHAR(64) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "auth_rate_limits_pkey" PRIMARY KEY ("key_hash")
);

-- CreateTable
CREATE TABLE "sessions" (
    "token_hash" CHAR(64) NOT NULL,
    "user_id" BIGINT NOT NULL,
    "session_version" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("token_hash")
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_users_email" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_role_active" ON "users"("role", "is_active");

-- CreateIndex
CREATE INDEX "idx_facilities_filter" ON "facilities"("is_active", "type", "district");

-- CreateIndex
CREATE INDEX "idx_facilities_district" ON "facilities"("district");

-- CreateIndex
CREATE UNIQUE INDEX "uq_facilities_name_district" ON "facilities"("name", "district");

-- CreateIndex
CREATE INDEX "idx_categories_parent" ON "categories"("parent_id");

-- CreateIndex
CREATE INDEX "idx_services_category" ON "services"("category_id");

-- CreateIndex
CREATE INDEX "idx_services_available" ON "services"("facility_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "uq_services_facility_name" ON "services"("facility_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "uq_services_id_facility" ON "services"("id", "facility_id");

-- CreateIndex
CREATE INDEX "idx_counters_service_facility" ON "queue_counters"("service_id", "facility_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_queue_counters_scope" ON "queue_counters"("facility_id", "service_id", "counter_date");

-- CreateIndex
CREATE INDEX "idx_queues_patient" ON "queues"("user_id", "queue_date", "status");

-- CreateIndex
CREATE INDEX "idx_queues_fifo" ON "queues"("facility_id", "service_id", "queue_date", "status", "queue_number");

-- CreateIndex
CREATE INDEX "idx_queues_service_facility" ON "queues"("service_id", "facility_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_queues_number" ON "queues"("facility_id", "service_id", "queue_date", "queue_number");

-- CreateIndex
CREATE INDEX "idx_activity_user_stack" ON "activity_logs"("user_id", "is_undoable", "undone_at", "id");

-- CreateIndex
CREATE INDEX "idx_connections_destination" ON "facility_connections"("destination_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_connections_direction" ON "facility_connections"("source_id", "destination_id");

-- CreateIndex
CREATE INDEX "idx_staff_facility" ON "facility_staff"("facility_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_staff_assignment" ON "facility_staff"("user_id", "facility_id");

-- CreateIndex
CREATE INDEX "idx_auth_rate_expiry" ON "auth_rate_limits"("expires_at");

-- CreateIndex
CREATE INDEX "idx_sessions_user" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "idx_sessions_expiry" ON "sessions"("expires_at");

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "services" ADD CONSTRAINT "services_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "services" ADD CONSTRAINT "services_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "queue_counters" ADD CONSTRAINT "queue_counters_service_id_facility_id_fkey" FOREIGN KEY ("service_id", "facility_id") REFERENCES "services"("id", "facility_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "queues" ADD CONSTRAINT "queues_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "queues" ADD CONSTRAINT "queues_service_id_facility_id_fkey" FOREIGN KEY ("service_id", "facility_id") REFERENCES "services"("id", "facility_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "facility_connections" ADD CONSTRAINT "facility_connections_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "facilities"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "facility_connections" ADD CONSTRAINT "facility_connections_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "facilities"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "facility_staff" ADD CONSTRAINT "facility_staff_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "facility_staff" ADD CONSTRAINT "facility_staff_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE RESTRICT;
