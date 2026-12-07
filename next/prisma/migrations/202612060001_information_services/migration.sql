-- Unknown capacity is not an invented quota. Existing capacities/history stay intact.
-- NULL identifies catalogue information without in-app booking availability.
ALTER TABLE services ALTER COLUMN daily_capacity DROP NOT NULL;
ALTER TABLE services ALTER COLUMN daily_capacity DROP DEFAULT;
-- Existing positive/range CHECK continues to apply to every non-NULL value.
