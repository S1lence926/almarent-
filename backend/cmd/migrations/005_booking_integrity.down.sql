-- Откат 005_booking_integrity.sql.
DROP INDEX IF EXISTS idx_reviews_booking;
DROP INDEX IF EXISTS idx_disputes_booking;
DROP INDEX IF EXISTS idx_bookings_dates;
DROP INDEX IF EXISTS idx_bookings_status;
DROP INDEX IF EXISTS idx_bookings_host;
DROP INDEX IF EXISTS idx_bookings_guest;

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_no_overlap;
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_guest_is_not_host;
ALTER TABLE bookings DROP COLUMN IF EXISTS cancelled_at;
