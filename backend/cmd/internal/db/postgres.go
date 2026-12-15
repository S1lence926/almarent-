package database

import (
	"os"

	"github.com/jmoiron/sqlx"
	_ "github.com/lib/pq"
)

func Connect(url string) (*sqlx.DB, error) {
	db, err := sqlx.Connect("postgres", url)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(25)
	db.SetMaxIdleConns(5)
	return db, nil
}

func Migrate(db *sqlx.DB, paths ...string) error {
	for _, path := range paths {
		sql, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		if _, err := db.Exec(string(sql)); err != nil {
			return err
		}
	}
	return nil
}

// EnsureSchema приводит существующую базу к ожидаемой схеме.
// Это страховка для деплоя: миграции остаются отдельными файлами,
// но сервер не падает, если на проде не выполнили 002/004/005.
func EnsureSchema(db *sqlx.DB) error {
	statements := []string{
		`CREATE EXTENSION IF NOT EXISTS pgcrypto`,
		`CREATE EXTENSION IF NOT EXISTS btree_gist`,
		`ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'moderator'`,
		`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_premium BOOLEAN NOT NULL DEFAULT FALSE`,
		`ALTER TABLE listings ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active'`,
		`ALTER TABLE listings ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION`,
		`ALTER TABLE listings ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION`,
		`ALTER TABLE listings ADD COLUMN IF NOT EXISTS city VARCHAR(100)`,
		`UPDATE listings SET status = 'archived' WHERE is_active = FALSE AND status = 'active'`,
		`UPDATE listings SET status = CASE WHEN is_active THEN 'active' ELSE 'archived' END
		 WHERE status IS NULL OR status NOT IN ('active', 'archived', 'deleted')`,
		// Старые тестовые/битые объявления могли иметь price <= 0.
		// Архивируем их и приводим цену к положительной, иначе CHECK (price > 0) уронит деплой.
		`UPDATE listings SET status = 'archived' WHERE status = 'active' AND (price IS NULL OR price <= 0)`,
		`UPDATE listings SET price = 1 WHERE price IS NULL OR price <= 0`,
		`UPDATE listings SET city = 'Алматы' WHERE city IS NULL OR BTRIM(city) = ''`,
		`ALTER TABLE listings ALTER COLUMN city SET DEFAULT 'Алматы'`,
		`ALTER TABLE listings ALTER COLUMN city SET NOT NULL`,
	}
	for _, statement := range statements {
		if _, err := db.Exec(statement); err != nil {
			return err
		}
	}

	constraints := []string{
		`DO $$ BEGIN
			IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'listings_status_check' AND conrelid = 'listings'::regclass) THEN
				ALTER TABLE listings ADD CONSTRAINT listings_status_check CHECK (status IN ('active', 'archived', 'deleted'));
			END IF;
		END $$`,
		`DO $$ BEGIN
			IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'listings_price_check' AND conrelid = 'listings'::regclass) THEN
				ALTER TABLE listings ADD CONSTRAINT listings_price_check CHECK (price > 0);
			END IF;
		END $$`,
		`DO $$ BEGIN
			IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'listings_city_not_empty' AND conrelid = 'listings'::regclass) THEN
				ALTER TABLE listings ADD CONSTRAINT listings_city_not_empty CHECK (BTRIM(city) <> '');
			END IF;
		END $$`,
		`CREATE INDEX IF NOT EXISTS idx_listings_status        ON listings(status)`,
		`CREATE INDEX IF NOT EXISTS idx_listings_city          ON listings(city)`,
		`CREATE INDEX IF NOT EXISTS idx_listings_city_price    ON listings(city, price)`,
		`CREATE INDEX IF NOT EXISTS idx_listings_city_status   ON listings(city, status)`,
		`CREATE INDEX IF NOT EXISTS idx_listings_owner         ON listings(owner_id)`,
		`CREATE INDEX IF NOT EXISTS idx_listings_district      ON listings(district)`,
		`CREATE INDEX IF NOT EXISTS idx_listings_price         ON listings(price)`,
		`CREATE INDEX IF NOT EXISTS idx_photos_listing         ON listing_photos(listing_id)`,
		`CREATE INDEX IF NOT EXISTS idx_favorites_user         ON favorites(user_id)`,
		`CREATE INDEX IF NOT EXISTS idx_chats_tenant           ON chats(tenant_id)`,
		`CREATE INDEX IF NOT EXISTS idx_chats_landlord         ON chats(landlord_id)`,
		`CREATE INDEX IF NOT EXISTS idx_chats_listing          ON chats(listing_id)`,
		`CREATE INDEX IF NOT EXISTS idx_messages_chat          ON messages(chat_id)`,
		`CREATE INDEX IF NOT EXISTS idx_users_email            ON users(email)`,
	}
	for _, statement := range constraints {
		if _, err := db.Exec(statement); err != nil {
			return err
		}
	}
	return nil
}

// EnsureTrustStay создаёт таблицы Trust & Stay и ограничения бронирования.
// Ограничение пересечения дат добавляется best-effort: если в базе уже есть
// конфликтующие брони, сервер продолжит работу, а приложение всё равно
// проверяет пересечения под advisory-lock.
func EnsureTrustStay(db *sqlx.DB) error {
	statements := []string{
		`CREATE TABLE IF NOT EXISTS bookings (
			id TEXT PRIMARY KEY,
			listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
			guest_id UUID NOT NULL REFERENCES users(id),
			host_id UUID NOT NULL REFERENCES users(id),
			date_from DATE NOT NULL,
			date_to DATE NOT NULL,
			total NUMERIC(12,2) NOT NULL,
			deposit NUMERIC(12,2) NOT NULL DEFAULT 0,
			status VARCHAR(20) NOT NULL DEFAULT 'pending',
			cancelled_at TIMESTAMPTZ,
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
			CONSTRAINT bookings_status_check CHECK (status IN ('pending','held','active','checked_out','completed','cancelled','disputed')),
			CONSTRAINT bookings_dates_check CHECK (date_to > date_from)
		)`,
		`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ`,
		`CREATE TABLE IF NOT EXISTS booking_events (
			id TEXT PRIMARY KEY, booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
			from_status VARCHAR(20) NOT NULL, to_status VARCHAR(20) NOT NULL,
			actor_id TEXT, comment TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)`,
		`CREATE TABLE IF NOT EXISTS inspections (
			id TEXT PRIMARY KEY, booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
			type VARCHAR(20) NOT NULL CHECK (type IN ('checkin','checkout')),
			author_id UUID NOT NULL REFERENCES users(id),
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)`,
		`CREATE TABLE IF NOT EXISTS inspection_photos (
			id TEXT PRIMARY KEY, inspection_id TEXT NOT NULL REFERENCES inspections(id) ON DELETE CASCADE,
			room VARCHAR(100) NOT NULL, file_path TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
			taken_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)`,
		`CREATE TABLE IF NOT EXISTS disputes (
			id TEXT PRIMARY KEY, booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
			opened_by UUID NOT NULL REFERENCES users(id), reason TEXT NOT NULL,
			amount_claimed NUMERIC(12,2) NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'open',
			resolution TEXT, resolved_by UUID REFERENCES users(id),
			photo_ids TEXT[] NOT NULL DEFAULT '{}', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)`,
		`ALTER TABLE disputes ADD COLUMN IF NOT EXISTS photo_ids TEXT[] NOT NULL DEFAULT '{}'`,
		`CREATE TABLE IF NOT EXISTS reviews (
			id TEXT PRIMARY KEY, booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
			author_id UUID NOT NULL REFERENCES users(id), target_id UUID NOT NULL REFERENCES users(id),
			rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5), text TEXT NOT NULL DEFAULT '',
			is_published BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
			UNIQUE (booking_id, author_id)
		)`,
		`CREATE INDEX IF NOT EXISTS idx_bookings_listing_dates ON bookings(listing_id, date_from, date_to)`,
		`CREATE INDEX IF NOT EXISTS idx_bookings_guest  ON bookings(guest_id)`,
		`CREATE INDEX IF NOT EXISTS idx_bookings_host   ON bookings(host_id)`,
		`CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status)`,
		`CREATE INDEX IF NOT EXISTS idx_booking_events_booking ON booking_events(booking_id, created_at)`,
		`CREATE INDEX IF NOT EXISTS idx_inspections_booking ON inspections(booking_id, type)`,
		`CREATE INDEX IF NOT EXISTS idx_disputes_booking ON disputes(booking_id, status)`,
		`CREATE INDEX IF NOT EXISTS idx_reviews_booking ON reviews(booking_id)`,
		`DO $$ BEGIN
			IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_guest_is_not_host' AND conrelid = 'bookings'::regclass) THEN
				BEGIN
					ALTER TABLE bookings ADD CONSTRAINT bookings_guest_is_not_host CHECK (guest_id <> host_id);
				EXCEPTION WHEN others THEN
					RAISE WARNING 'bookings_guest_is_not_host не создан: %', SQLERRM;
				END;
			END IF;
		END $$`,
		`DO $$ BEGIN
			IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_no_overlap' AND conrelid = 'bookings'::regclass) THEN
				BEGIN
					ALTER TABLE bookings ADD CONSTRAINT bookings_no_overlap
						EXCLUDE USING gist (listing_id WITH =, daterange(date_from, date_to, '[)') WITH &&)
						WHERE (status <> 'cancelled');
				EXCEPTION WHEN others THEN
					RAISE WARNING 'bookings_no_overlap не создан: %', SQLERRM;
				END;
			END IF;
		END $$`,
	}
	for _, statement := range statements {
		if _, err := db.Exec(statement); err != nil {
			return err
		}
	}
	return nil
}
