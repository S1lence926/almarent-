-- Откат 001_init.sql.
-- Удаляет таблицы только если они пустые, чтобы случайно не потерять данные.
DO $$
BEGIN
    IF to_regclass('public.messages') IS NOT NULL AND EXISTS (SELECT 1 FROM messages) THEN
        RAISE EXCEPTION 'messages содержит данные — откат 001 остановлен';
    END IF;
    IF to_regclass('public.chats') IS NOT NULL AND EXISTS (SELECT 1 FROM chats) THEN
        RAISE EXCEPTION 'chats содержит данные — откат 001 остановлен';
    END IF;
    IF to_regclass('public.favorites') IS NOT NULL AND EXISTS (SELECT 1 FROM favorites) THEN
        RAISE EXCEPTION 'favorites содержит данные — откат 001 остановлен';
    END IF;
    IF to_regclass('public.listing_photos') IS NOT NULL AND EXISTS (SELECT 1 FROM listing_photos) THEN
        RAISE EXCEPTION 'listing_photos содержит данные — откат 001 остановлен';
    END IF;
    IF to_regclass('public.listings') IS NOT NULL AND EXISTS (SELECT 1 FROM listings) THEN
        RAISE EXCEPTION 'listings содержит данные — откат 001 остановлен';
    END IF;
    IF to_regclass('public.users') IS NOT NULL AND EXISTS (SELECT 1 FROM users) THEN
        RAISE EXCEPTION 'users содержит данные — откат 001 остановлен';
    END IF;
END $$;

DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS chats;
DROP TABLE IF EXISTS favorites;
DROP TABLE IF EXISTS listing_photos;
DROP TABLE IF EXISTS listings;
DROP TABLE IF EXISTS users;
DROP TYPE IF EXISTS user_role;
