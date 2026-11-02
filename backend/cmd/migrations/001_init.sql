-- 002_fix_listing_status.sql — выполнить на СУЩЕСТВУЮЩЕЙ базе
ALTER TABLE users    ADD COLUMN IF NOT EXISTS is_premium BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE listings ADD COLUMN IF NOT EXISTS status     VARCHAR(20)      NOT NULL DEFAULT 'active';
ALTER TABLE listings ADD COLUMN IF NOT EXISTS latitude   DOUBLE PRECISION;
ALTER TABLE listings ADD COLUMN IF NOT EXISTS longitude  DOUBLE PRECISION;

UPDATE listings SET status='archived' WHERE is_active = false AND status = 'active';

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'listings_status_check') THEN
        ALTER TABLE listings ADD CONSTRAINT listings_status_check
            CHECK (status IN ('active', 'archived', 'deleted'));
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'listings_price_check' AND conrelid = 'listings'::regclass) THEN
        ALTER TABLE listings ADD CONSTRAINT listings_price_check CHECK (price > 0);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_listings_status    ON listings(status);
CREATE INDEX IF NOT EXISTS idx_listings_owner     ON listings(owner_id);
CREATE INDEX IF NOT EXISTS idx_listings_district  ON listings(district);
CREATE INDEX IF NOT EXISTS idx_listings_price     ON listings(price);
CREATE INDEX IF NOT EXISTS idx_photos_listing     ON listing_photos(listing_id);
CREATE INDEX IF NOT EXISTS idx_favorites_user     ON favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_chats_tenant       ON chats(tenant_id);
CREATE INDEX IF NOT EXISTS idx_chats_landlord     ON chats(landlord_id);
CREATE INDEX IF NOT EXISTS idx_chats_listing      ON chats(listing_id);
CREATE INDEX IF NOT EXISTS idx_messages_chat      ON messages(chat_id);
CREATE INDEX IF NOT EXISTS idx_users_email        ON users(email);