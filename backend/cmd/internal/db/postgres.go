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
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
			CONSTRAINT bookings_status_check CHECK (status IN ('pending','held','active','checked_out','completed','cancelled','disputed')),
			CONSTRAINT bookings_dates_check CHECK (date_to > date_from)
		)`,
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
		`CREATE TABLE IF NOT EXISTS reviews (
			id TEXT PRIMARY KEY, booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
			author_id UUID NOT NULL REFERENCES users(id), target_id UUID NOT NULL REFERENCES users(id),
			rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5), text TEXT NOT NULL DEFAULT '',
			is_published BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
			UNIQUE (booking_id, author_id)
		)`,
		`CREATE INDEX IF NOT EXISTS idx_bookings_listing_dates ON bookings(listing_id, date_from, date_to)`,
		`CREATE INDEX IF NOT EXISTS idx_booking_events_booking ON booking_events(booking_id, created_at)`,
		`CREATE INDEX IF NOT EXISTS idx_inspections_booking ON inspections(booking_id, type)`,
	}
	for _, statement := range statements {
		if _, err := db.Exec(statement); err != nil {
			return err
		}
	}
	return nil
}