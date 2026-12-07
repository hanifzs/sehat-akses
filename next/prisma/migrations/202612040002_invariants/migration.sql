-- Reviewed PostgreSQL replacements for MySQL unsigned/CHECK/generated columns.
-- Prisma migrate deploy applies this together with the generated base migration.
-- Do not replace with prisma db push: expression/partial indexes would be lost.

ALTER TABLE users
  ADD CONSTRAINT chk_users_positive CHECK (id > 0 AND row_version > 0 AND session_version > 0);
CREATE UNIQUE INDEX uq_users_email_folded ON users (lower(email));

ALTER TABLE facilities
  ADD CONSTRAINT chk_facilities_positive CHECK (id > 0 AND row_version > 0),
  ADD CONSTRAINT chk_facilities_latitude CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  ADD CONSTRAINT chk_facilities_longitude CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  ADD CONSTRAINT chk_facilities_coordinate_pair CHECK ((latitude IS NULL) = (longitude IS NULL)),
  ADD CONSTRAINT chk_facilities_verified CHECK (is_demo OR (source_url IS NOT NULL AND verified_at IS NOT NULL)),
  ADD CONSTRAINT chk_facilities_coordinate_evidence CHECK (latitude IS NULL OR
    (coordinate_source_url IS NOT NULL AND coordinates_verified_at IS NOT NULL));
CREATE UNIQUE INDEX uq_facilities_name_district_folded ON facilities (lower(name), lower(district));

ALTER TABLE categories
  ADD CONSTRAINT chk_categories_positive CHECK (id > 0 AND row_version > 0 AND (parent_id IS NULL OR parent_id > 0)),
  ADD CONSTRAINT chk_categories_self_parent CHECK (parent_id IS NULL OR parent_id <> id);
-- Generated parent_scope is intentionally replaced, not imported.
CREATE UNIQUE INDEX uq_categories_siblings ON categories (COALESCE(parent_id, 0), lower(name));

ALTER TABLE services
  ADD CONSTRAINT chk_services_positive CHECK (id > 0 AND row_version > 0),
  ADD CONSTRAINT chk_services_capacity CHECK (daily_capacity BETWEEN 1 AND 10000),
  ADD CONSTRAINT chk_services_verified CHECK (is_demo OR (source_url IS NOT NULL AND verified_at IS NOT NULL));
CREATE UNIQUE INDEX uq_services_facility_name_folded ON services (facility_id, lower(name));

ALTER TABLE queue_counters
  ADD CONSTRAINT chk_counters_positive CHECK (id > 0 AND last_number BETWEEN 0 AND 4294967295);
ALTER TABLE queues
  ADD CONSTRAINT chk_queues_positive CHECK (id > 0 AND queue_number BETWEEN 1 AND 4294967295);
-- Replacement of active_user_id stored generated column, preserving histories.
CREATE UNIQUE INDEX uq_queues_active_booking ON queues (user_id, service_id, queue_date)
  WHERE status IN ('menunggu', 'dipanggil');
-- Defense in depth beyond the application scope lock.
CREATE UNIQUE INDEX uq_queues_single_called ON queues (facility_id, service_id, queue_date)
  WHERE status = 'dipanggil';

ALTER TABLE activity_logs
  ADD CONSTRAINT chk_activity_positive CHECK (id > 0 AND (entity_id IS NULL OR entity_id > 0)),
  ADD CONSTRAINT chk_activity_expected_version CHECK (undo_expected_version IS NULL OR undo_expected_version > 0),
  ADD CONSTRAINT chk_activity_undo_scope CHECK (NOT is_undoable OR
    (activity = 'catalog.update' AND entity_type IN ('facilities', 'services') AND entity_type IS NOT NULL
     AND entity_id IS NOT NULL AND before_data IS NOT NULL AND after_data IS NOT NULL AND undo_expected_version IS NOT NULL));

ALTER TABLE facility_connections
  ADD CONSTRAINT chk_connections_positive CHECK (id > 0),
  ADD CONSTRAINT chk_connections_self CHECK (source_id <> destination_id),
  ADD CONSTRAINT chk_connections_distance CHECK (distance_km IS NULL OR distance_km > 0),
  ADD CONSTRAINT chk_connections_source CHECK (distance_km IS NULL OR source_url IS NOT NULL);
ALTER TABLE facility_staff ADD CONSTRAINT chk_staff_positive CHECK (id > 0);
ALTER TABLE auth_rate_limits ADD CONSTRAINT chk_auth_attempts CHECK (attempts >= 0);
ALTER TABLE sessions
  ADD CONSTRAINT chk_session_version CHECK (session_version > 0),
  ADD CONSTRAINT chk_session_dates CHECK (expires_at > created_at AND last_seen_at >= created_at),
  ADD CONSTRAINT chk_session_hash CHECK (token_hash ~ '^[a-f0-9]{64}$');
