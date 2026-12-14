package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	"almarent/internal/booking"
	"almarent/internal/models"

	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"github.com/lib/pq"
)

var InspectionRooms = []string{"Прихожая", "Комната", "Кухня", "Санузел", "Балкон"}

const systemActorID = "00000000-0000-0000-0000-000000000000"

const bookingSelect = `
	SELECT b.id, b.listing_id, b.guest_id, b.host_id, b.date_from, b.date_to,
	       b.total, b.deposit, b.status, b.cancelled_at, b.created_at,
	       l.title AS listing_title, l.city AS listing_city,
	       l.address AS listing_address, l.price AS price_per_month
	FROM bookings b
	JOIN listings l ON l.id = b.listing_id`

type BookingRepo struct{ db *sqlx.DB }

func NewBookingRepo(db *sqlx.DB) *BookingRepo { return &BookingRepo{db: db} }

type CreateBookingInput struct {
	ListingID string
	GuestID   string
	DateFrom  string
	DateTo    string
}

type InspectionPhotoInput struct {
	Room     string
	Note     string
	FilePath string
}

// Create создаёт бронь в транзакции.
//  1. advisory-lock по объявлению сериализует конкурентные брони;
//  2. цена и депозит считаются на сервере (клиент не может их подделать);
//  3. пересечение дат проверяется и в коде, и exclusion-constraint в БД.
func (r *BookingRepo) Create(ctx context.Context, in CreateBookingInput) (*models.Booking, error) {
	if _, err := uuid.Parse(in.ListingID); err != nil {
		return nil, booking.ValidationError{Message: "некорректный идентификатор объявления"}
	}
	if _, err := uuid.Parse(in.GuestID); err != nil {
		return nil, booking.ErrForbidden
	}

	from, err := booking.ParseDate(in.DateFrom)
	if err != nil {
		return nil, err
	}
	to, err := booking.ParseDate(in.DateTo)
	if err != nil {
		return nil, err
	}
	nights, err := booking.ValidateRange(from, to, time.Now())
	if err != nil {
		return nil, err
	}

	tx, err := r.db.BeginTxx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	if _, err := tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(hashtext($1))`, in.ListingID); err != nil {
		return nil, err
	}

	var listing struct {
		OwnerID string  `db:"owner_id"`
		Price   float64 `db:"price"`
		Status  string  `db:"status"`
		Title   string  `db:"title"`
		City    string  `db:"city"`
		Address string  `db:"address"`
	}
	err = tx.GetContext(ctx, &listing,
		`SELECT COALESCE(owner_id::text, '') AS owner_id, price, status, title, city, address
		 FROM listings WHERE id = $1 AND status <> 'deleted' FOR SHARE`, in.ListingID)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, booking.ErrListingNotFound
	}
	if err != nil {
		return nil, err
	}
	if listing.Status != "active" {
		return nil, booking.ErrListingInactive
	}
	if listing.OwnerID == in.GuestID {
		return nil, booking.ErrSelfBooking
	}

	var overlaps bool
	if err := tx.GetContext(ctx, &overlaps, `
		SELECT EXISTS (
			SELECT 1 FROM bookings
			WHERE listing_id = $1
			  AND status <> 'cancelled'
			  AND daterange(date_from, date_to, '[)') && daterange($2::date, $3::date, '[)')
		)`, in.ListingID, in.DateFrom, in.DateTo); err != nil {
		return nil, err
	}
	if overlaps {
		return nil, booking.ErrDatesOverlap
	}

	total, deposit := booking.Quote(listing.Price, nights)
	id := uuid.NewString()
	var b models.Booking
	err = tx.GetContext(ctx, &b, `
		INSERT INTO bookings (id, listing_id, guest_id, host_id, date_from, date_to, total, deposit, status)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending')
		RETURNING id, listing_id, guest_id, host_id, date_from, date_to, total, deposit, status, cancelled_at, created_at`,
		id, in.ListingID, in.GuestID, listing.OwnerID, in.DateFrom, in.DateTo, total, deposit)
	if err != nil {
		var pqErr *pq.Error
		if errors.As(err, &pqErr) && pqErr.Code == "23P01" {
			return nil, booking.ErrDatesOverlap
		}
		return nil, err
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO booking_events (id, booking_id, from_status, to_status, actor_id, comment)
		VALUES ($1, $2, 'new', 'pending', $3, 'Бронирование создано')`,
		uuid.NewString(), id, in.GuestID); err != nil {
		return nil, err
	}

	if err := tx.Commit(); err != nil {
		return nil, err
	}

	b.ListingTitle = listing.Title
	b.ListingCity = listing.City
	b.ListingAddress = listing.Address
	b.PricePerMonth = listing.Price
	b.Nights = nights
	return &b, nil
}

func (r *BookingRepo) Get(ctx context.Context, id, viewerID, viewerRole string) (*models.Booking, error) {
	b, err := r.getRaw(ctx, id)
	if err != nil {
		return nil, err
	}
	if _, err := actingRole(b, viewerID, viewerRole); err != nil {
		return nil, err
	}
	b.Nights = nightsBetween(b.DateFrom, b.DateTo)
	return b, nil
}

func (r *BookingRepo) getRaw(ctx context.Context, id string) (*models.Booking, error) {
	var b models.Booking
	err := r.db.GetContext(ctx, &b, bookingSelect+" WHERE b.id = $1", id)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, booking.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &b, nil
}

// Access проверяет, что пользователь участник брони или модератор.
func (r *BookingRepo) Access(ctx context.Context, id, viewerID, viewerRole string) error {
	b, err := r.getRaw(ctx, id)
	if err != nil {
		return err
	}
	_, err = actingRole(b, viewerID, viewerRole)
	return err
}

func (r *BookingRepo) Events(ctx context.Context, bookingID, viewerID, viewerRole string) ([]models.BookingEvent, error) {
	if err := r.Access(ctx, bookingID, viewerID, viewerRole); err != nil {
		return nil, err
	}
	events := make([]models.BookingEvent, 0)
	err := r.db.SelectContext(ctx, &events,
		`SELECT * FROM booking_events WHERE booking_id=$1 ORDER BY created_at`, bookingID)
	return events, err
}

func (r *BookingRepo) BusyDates(ctx context.Context, listingID string) ([]models.BusyRange, error) {
	if _, err := uuid.Parse(listingID); err != nil {
		return nil, booking.ValidationError{Message: "некорректный идентификатор объявления"}
	}
	rows := make([]models.BusyRange, 0)
	err := r.db.SelectContext(ctx, &rows, `
		SELECT TO_CHAR(date_from, 'YYYY-MM-DD') AS from_date,
		       TO_CHAR(date_to, 'YYYY-MM-DD') AS to_date
		FROM bookings
		WHERE listing_id = $1
		  AND status IN ('pending', 'held', 'active')
		  AND date_to >= CURRENT_DATE
		ORDER BY date_from`, listingID)
	return rows, err
}

func (r *BookingRepo) ApplyAction(ctx context.Context, bookingID, action, actorID, role, comment string) (string, error) {
	if _, ok := booking.Transitions[action]; !ok {
		return "", booking.ValidationError{Message: "неизвестное действие"}
	}
	tx, err := r.db.BeginTxx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer tx.Rollback()

	b, err := lockBooking(ctx, tx, bookingID)
	if err != nil {
		return "", err
	}
	acting, err := actingRole(b, actorID, role)
	if err != nil {
		return "", err
	}

	hasInspection := true
	if required := booking.Transitions[action].Requires; required != "" {
		var count int
		if err := tx.GetContext(ctx, &count, `
			SELECT COUNT(*) FROM inspection_photos p
			JOIN inspections i ON i.id = p.inspection_id
			WHERE i.booking_id = $1 AND i.type = $2`, bookingID, required); err != nil {
			return "", err
		}
		hasInspection = count >= 3
	}

	to, err := booking.ApplyTransition(b.Status, action, acting, hasInspection)
	if err != nil {
		return "", fmt.Errorf("%w: %v", booking.ErrActionNotAllowed, err)
	}
	if err := updateStatus(ctx, tx, bookingID, b.Status, to); err != nil {
		return "", err
	}
	if err := addEvent(ctx, tx, bookingID, b.Status, to, actorID, comment); err != nil {
		return "", err
	}
	if err := tx.Commit(); err != nil {
		return "", err
	}
	return to, nil
}

func (r *BookingRepo) AddInspection(ctx context.Context, bookingID, authorID, role, kind string, photos []InspectionPhotoInput) error {
	if kind != "checkin" && kind != "checkout" {
		return booking.ValidationError{Message: "тип акта должен быть checkin или checkout"}
	}
	tx, err := r.db.BeginTxx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	b, err := lockBooking(ctx, tx, bookingID)
	if err != nil {
		return err
	}
	if _, err := actingRole(b, authorID, role); err != nil {
		return err
	}
	if b.Status == "cancelled" || b.Status == "completed" {
		return booking.ErrActionNotAllowed
	}

	inspectionID := uuid.NewString()
	if _, err := tx.ExecContext(ctx,
		`INSERT INTO inspections (id, booking_id, type, author_id) VALUES ($1, $2, $3, $4)`,
		inspectionID, bookingID, kind, authorID); err != nil {
		return err
	}
	for _, p := range photos {
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO inspection_photos (id, inspection_id, room, file_path, note, taken_at)
			 VALUES ($1, $2, $3, $4, $5, NOW())`,
			uuid.NewString(), inspectionID, p.Room, p.FilePath, p.Note); err != nil {
			return err
		}
	}
	return tx.Commit()
}

func (r *BookingRepo) Compare(ctx context.Context, bookingID, viewerID, viewerRole string) (map[string]any, error) {
	if err := r.Access(ctx, bookingID, viewerID, viewerRole); err != nil {
		return nil, err
	}
	type photo struct {
		Room     string `db:"room"`
		FilePath string `db:"file_path"`
		Type     string `db:"type"`
	}
	rows := make([]photo, 0)
	err := r.db.SelectContext(ctx, &rows, `
		SELECT i.type, p.room, p.file_path
		FROM inspection_photos p
		JOIN inspections i ON i.id = p.inspection_id
		WHERE i.booking_id = $1
		ORDER BY p.taken_at`, bookingID)
	if err != nil {
		return nil, err
	}
	checkin := map[string]string{}
	checkout := map[string]string{}
	for _, p := range rows {
		if p.Type == "checkin" {
			checkin[p.Room] = p.FilePath
		} else {
			checkout[p.Room] = p.FilePath
		}
	}
	return map[string]any{"checkin": checkin, "checkout": checkout, "rooms": InspectionRooms}, nil
}

func (r *BookingRepo) OpenDispute(ctx context.Context, bookingID, openedBy, role, reason string, amount float64, photoIDs []string) (string, error) {
	if strings.TrimSpace(reason) == "" {
		return "", booking.ValidationError{Message: "укажите причину спора"}
	}
	if amount < 0 {
		return "", booking.ValidationError{Message: "сумма спора не может быть отрицательной"}
	}
	if photoIDs == nil {
		photoIDs = []string{}
	}
	tx, err := r.db.BeginTxx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer tx.Rollback()

	b, err := lockBooking(ctx, tx, bookingID)
	if err != nil {
		return "", err
	}
	acting, err := actingRole(b, openedBy, role)
	if err != nil {
		return "", err
	}
	if acting != "landlord" {
		return "", booking.ValidationError{Message: "спор по залогу открывает арендодатель"}
	}
	if b.Status != "checked_out" {
		return "", fmt.Errorf("%w: спор можно открыть только после выезда", booking.ErrActionNotAllowed)
	}
	to, err := booking.ApplyTransition(b.Status, "open_dispute", acting, true)
	if err != nil {
		return "", fmt.Errorf("%w: %v", booking.ErrActionNotAllowed, err)
	}
	if err := updateStatus(ctx, tx, bookingID, b.Status, to); err != nil {
		return "", err
	}
	disputeID := uuid.NewString()
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO disputes (id, booking_id, opened_by, reason, amount_claimed, status, photo_ids)
		VALUES ($1, $2, $3, $4, $5, 'open', $6)`,
		disputeID, bookingID, openedBy, reason, amount, pq.Array(photoIDs)); err != nil {
		return "", err
	}
	if err := addEvent(ctx, tx, bookingID, b.Status, to, openedBy, reason); err != nil {
		return "", err
	}
	if err := tx.Commit(); err != nil {
		return "", err
	}
	return disputeID, nil
}

// ResolveDispute принимает и ID спора, и ID брони: старый фронтенд
// вызывал /disputes/:bookingId/resolve, ломая кабинет модератора.
func (r *BookingRepo) ResolveDispute(ctx context.Context, disputeOrBookingID, moderatorID, role, resolution string) error {
	if role != "moderator" {
		return booking.ErrActionNotAllowed
	}
	if strings.TrimSpace(resolution) == "" {
		return booking.ValidationError{Message: "укажите решение по спору"}
	}
	tx, err := r.db.BeginTxx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var disputeID, bookingID string
	row := tx.QueryRowxContext(ctx,
		`SELECT id, booking_id FROM disputes WHERE id = $1 OR booking_id = $1 ORDER BY created_at DESC LIMIT 1`,
		disputeOrBookingID)
	if err := row.Scan(&disputeID, &bookingID); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return booking.ErrNotFound
		}
		return err
	}

	b, err := lockBooking(ctx, tx, bookingID)
	if err != nil {
		return err
	}
	to, err := booking.ApplyTransition(b.Status, "resolve", "moderator", true)
	if err != nil {
		return fmt.Errorf("%w: %v", booking.ErrActionNotAllowed, err)
	}
	if err := updateStatus(ctx, tx, bookingID, b.Status, to); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx,
		`UPDATE disputes SET status='resolved', resolution=$1, resolved_by=$2 WHERE id=$3`,
		resolution, moderatorID, disputeID); err != nil {
		return err
	}
	if err := addEvent(ctx, tx, bookingID, b.Status, to, moderatorID, resolution); err != nil {
		return err
	}
	return tx.Commit()
}

func (r *BookingRepo) AddReview(ctx context.Context, bookingID, authorID, role, targetID string, rating int, text string) error {
	if rating < 1 || rating > 5 {
		return booking.ValidationError{Message: "оценка должна быть от 1 до 5"}
	}
	tx, err := r.db.BeginTxx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	b, err := lockBooking(ctx, tx, bookingID)
	if err != nil {
		return err
	}
	acting, err := actingRole(b, authorID, role)
	if err != nil {
		return err
	}
	if b.Status != "checked_out" && b.Status != "completed" {
		return fmt.Errorf("%w: отзыв доступен после выезда", booking.ErrActionNotAllowed)
	}

	counterpart := b.HostID
	if acting == "landlord" {
		counterpart = b.GuestID
	}
	if targetID != "" && targetID != counterpart {
		return booking.ValidationError{Message: "отзыв можно оставить только второй стороне брони"}
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO reviews (id, booking_id, author_id, target_id, rating, text, is_published)
		VALUES ($1, $2, $3, $4, $5, $6, FALSE)
		ON CONFLICT (booking_id, author_id)
		DO UPDATE SET rating = EXCLUDED.rating, text = EXCLUDED.text, created_at = NOW()`,
		uuid.NewString(), bookingID, authorID, counterpart, rating, text); err != nil {
		return err
	}

	var count int
	if err := tx.GetContext(ctx, &count,
		`SELECT COUNT(*) FROM reviews WHERE booking_id = $1`, bookingID); err != nil {
		return err
	}
	var checkedOut sql.NullTime
	if err := tx.GetContext(ctx, &checkedOut, `
		SELECT created_at FROM booking_events
		WHERE booking_id = $1 AND to_status = 'checked_out'
		ORDER BY created_at DESC LIMIT 1`, bookingID); err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	publish := count >= 2
	if checkedOut.Valid && time.Since(checkedOut.Time) >= 14*24*time.Hour {
		publish = true
	}
	if publish {
		if _, err := tx.ExecContext(ctx,
			`UPDATE reviews SET is_published = TRUE WHERE booking_id = $1`, bookingID); err != nil {
			return err
		}
	}
	return tx.Commit()
}

func (r *BookingRepo) ReleaseEligible(ctx context.Context, threshold time.Duration) (int, error) {
	rows, err := r.db.QueryxContext(ctx, `
		SELECT b.id FROM bookings b
		WHERE b.status = 'checked_out'
		  AND NOT EXISTS (SELECT 1 FROM disputes d WHERE d.booking_id = b.id)
		  AND COALESCE((
		    SELECT created_at FROM booking_events e
		    WHERE e.booking_id = b.id AND e.to_status = 'checked_out'
		    ORDER BY created_at DESC LIMIT 1
		  ), b.created_at) <= NOW() - ($1::int * INTERVAL '1 minute')`,
		int(threshold.Minutes()))
	if err != nil {
		return 0, err
	}
	defer rows.Close()

	ids := make([]string, 0)
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return 0, err
		}
		ids = append(ids, id)
	}
	if err := rows.Err(); err != nil {
		return 0, err
	}
	rows.Close()

	count := 0
	for _, id := range ids {
		if _, err := r.ApplyAction(ctx, id, "release_deposit", systemActorID, "system", "Автовозврат залога"); err == nil {
			count++
		}
	}
	return count, nil
}

func lockBooking(ctx context.Context, tx *sqlx.Tx, bookingID string) (*models.Booking, error) {
	var b models.Booking
	err := tx.GetContext(ctx, &b, bookingSelect+" WHERE b.id = $1 FOR UPDATE OF b", bookingID)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, booking.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &b, nil
}

// actingRole определяет роль пользователя именно в этой брони.
// Глобальная роль landlord не даёт прав на чужую бронь.
func actingRole(b *models.Booking, actorID, role string) (string, error) {
	if role == "system" || actorID == systemActorID {
		return "system", nil
	}
	if role == "moderator" {
		return "moderator", nil
	}
	if actorID != "" && actorID == b.GuestID {
		return "tenant", nil
	}
	if actorID != "" && actorID == b.HostID {
		return "landlord", nil
	}
	return "", booking.ErrForbidden
}

func updateStatus(ctx context.Context, tx *sqlx.Tx, bookingID, from, to string) error {
	res, err := tx.ExecContext(ctx, `
		UPDATE bookings
		SET status = $1,
		    cancelled_at = CASE WHEN $4::text = 'cancelled' THEN NOW() ELSE cancelled_at END
		WHERE id = $2 AND status = $3`, to, bookingID, from, to)
	if err != nil {
		return err
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if affected == 0 {
		return fmt.Errorf("%w: статус брони уже изменился", booking.ErrActionNotAllowed)
	}
	return nil
}

func addEvent(ctx context.Context, tx *sqlx.Tx, bookingID, from, to, actorID, comment string) error {
	_, err := tx.ExecContext(ctx, `
		INSERT INTO booking_events (id, booking_id, from_status, to_status, actor_id, comment)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		uuid.NewString(), bookingID, from, to, actorID, comment)
	return err
}

func nightsBetween(from, to time.Time) int {
	return int(to.Sub(from).Hours() / 24)
}
