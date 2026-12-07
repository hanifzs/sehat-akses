-- Jalankan sekali setelah 003; tidak mengaktifkan undo untuk log historis.
ALTER TABLE activity_logs ADD COLUMN undo_expected_version INT UNSIGNED NULL AFTER undone_at;
