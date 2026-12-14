-- 005_booking_integrity.sql — целостность бронирований на уровне БД.
--  * запрет пересечения дат для одного объявления (кроме отменённых);
--  * запрет бронирования собственного объявления;
--  * фиксация времени отмены.
-- Требуется расширение btree_gist (доступно на Neon и PostgreSQL 14+).
-- Откат: 005_booking_integrity.down.sql

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'bookings_guest_is_not_host' AND conrelid = 'bookings'::regclass
    ) THEN
        ALTER TABLE bookings
            ADD CONSTRAINT bookings_guest_is_not_host CHECK (guest_id <> host_id);
    END IF;
END $$;

DO $$
DECLARE
    conflicts INTEGER;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'bookings_no_overlap' AND conrelid = 'bookings'::regclass
    ) THEN
        SELECT COUNT(*) INTO conflicts
        FROM bookings a
        JOIN bookings b
          ON a.listing_id = b.listing_id
         AND a.id < b.id
         AND a.status <> 'cancelled'
         AND b.status <> 'cancelled'
         AND daterange(a.date_from, a.date_to, '[)') && daterange(b.date_from, b.date_to, '[)');

        IF conflicts > 0 THEN
            RAISE EXCEPTION
                'Найдено % пересекающихся броней. Разрешите их вручную перед применением 005_booking_integrity.sql',
                conflicts;
        END IF;

        ALTER TABLE bookings
            ADD CONSTRAINT bookings_no_overlap
            EXCLUDE USING gist (
                listing_id WITH =,
                daterange(date_from, date_to, '[)') WITH &&
            ) WHERE (status <> 'cancelled');
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_bookings_guest  ON bookings(guest_id);
CREATE INDEX IF NOT EXISTS idx_bookings_host   ON bookings(host_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_dates  ON bookings(listing_id, date_from, date_to)
    WHERE status <> 'cancelled';
CREATE INDEX IF NOT EXISTS idx_disputes_booking ON disputes(booking_id, status);
CREATE INDEX IF NOT EXISTS idx_reviews_booking  ON reviews(booking_id);
