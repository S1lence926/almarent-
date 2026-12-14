-- Откат 002_fix_listing_status.sql.
DROP INDEX IF EXISTS idx_users_email;
DROP INDEX IF EXISTS idx_messages_chat;
DROP INDEX IF EXISTS idx_chats_listing;
DROP INDEX IF EXISTS idx_chats_landlord;
DROP INDEX IF EXISTS idx_chats_tenant;
DROP INDEX IF EXISTS idx_favorites_user;
DROP INDEX IF EXISTS idx_photos_listing;
DROP INDEX IF EXISTS idx_listings_price;
DROP INDEX IF EXISTS idx_listings_district;
DROP INDEX IF EXISTS idx_listings_owner;
DROP INDEX IF EXISTS idx_listings_status;

ALTER TABLE listings DROP CONSTRAINT IF EXISTS listings_price_check;
ALTER TABLE listings DROP CONSTRAINT IF EXISTS listings_status_check;
ALTER TABLE listings DROP COLUMN IF EXISTS longitude;
ALTER TABLE listings DROP COLUMN IF EXISTS latitude;
ALTER TABLE listings DROP COLUMN IF EXISTS status;
ALTER TABLE users DROP COLUMN IF EXISTS is_premium;
