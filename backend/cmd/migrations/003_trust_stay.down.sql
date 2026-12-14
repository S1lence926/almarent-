-- Откат 003_trust_stay.sql. Удаляет только пустые таблицы Trust & Stay.
DO $$
BEGIN
    IF to_regclass('public.reviews') IS NOT NULL AND EXISTS (SELECT 1 FROM reviews) THEN
        RAISE EXCEPTION 'reviews содержит данные — откат 003 остановлен';
    END IF;
    IF to_regclass('public.disputes') IS NOT NULL AND EXISTS (SELECT 1 FROM disputes) THEN
        RAISE EXCEPTION 'disputes содержит данные — откат 003 остановлен';
    END IF;
    IF to_regclass('public.bookings') IS NOT NULL AND EXISTS (SELECT 1 FROM bookings) THEN
        RAISE EXCEPTION 'bookings содержит данные — откат 003 остановлен';
    END IF;
END $$;

DROP TABLE IF EXISTS inspection_photos;
DROP TABLE IF EXISTS inspections;
DROP TABLE IF EXISTS booking_events;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS disputes;
DROP TABLE IF EXISTS bookings;
