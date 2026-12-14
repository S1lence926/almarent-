-- Откат 006_seed_demo.sql. Удаляет только демо-объявления и аккаунты.
DELETE FROM listings WHERE id::text LIKE '11111111-1111-4111-8111-1111111111%';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM bookings b
        JOIN users u ON u.id IN (b.guest_id, b.host_id)
        WHERE u.email LIKE '%@demo.almarent.kz'
    ) THEN
        DELETE FROM users WHERE email LIKE '%@demo.almarent.kz';
    END IF;
END $$;
