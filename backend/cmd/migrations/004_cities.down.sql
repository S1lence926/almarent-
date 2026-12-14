-- Откат 004_cities.sql.
DROP INDEX IF EXISTS idx_listings_city_status;
DROP INDEX IF EXISTS idx_listings_city_price;
DROP INDEX IF EXISTS idx_listings_city;

ALTER TABLE listings DROP CONSTRAINT IF EXISTS listings_city_not_empty;
ALTER TABLE listings DROP COLUMN IF EXISTS city;
