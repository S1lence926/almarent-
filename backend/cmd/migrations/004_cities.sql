-- 004_cities.sql — поддержка городов Казахстана.
-- Существующие объявления переводятся в Алматы.
-- Откат: 004_cities.down.sql

ALTER TABLE listings ADD COLUMN IF NOT EXISTS city VARCHAR(100);

UPDATE listings
SET city = 'Алматы'
WHERE city IS NULL OR BTRIM(city) = '';

ALTER TABLE listings ALTER COLUMN city SET DEFAULT 'Алматы';
ALTER TABLE listings ALTER COLUMN city SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'listings_city_not_empty' AND conrelid = 'listings'::regclass
    ) THEN
        ALTER TABLE listings
            ADD CONSTRAINT listings_city_not_empty CHECK (BTRIM(city) <> '');
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_listings_city        ON listings(city);
CREATE INDEX IF NOT EXISTS idx_listings_city_price  ON listings(city, price);
CREATE INDEX IF NOT EXISTS idx_listings_city_status ON listings(city, status);
