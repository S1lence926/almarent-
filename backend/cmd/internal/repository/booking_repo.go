package repository

import (
	"context"
	"database/sql"
	"fmt"
	"time"

	"almarent/internal/booking"
	"almarent/internal/models"

	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
)

var InspectionRooms = []string{"Прихожая", "Комната", "Кухня", "Санузел", "Балкон"}

type BookingRepo struct{ db *sqlx.DB }

func NewBookingRepo(db *sqlx.DB) *BookingRepo { return &BookingRepo{db: db} }

func (r *BookingRepo) Create(ctx context.Context, listingID, guestID, dateFrom, dateTo string, total, deposit float64) (*models.Booking, error) {
	var overlap int
	err := r.db.GetContext(ctx, &overlap, `
		SELECT COUNT(*) FROM bookings
		WHERE listing_id=$1 AND status!='cancelled'
		  AND date_from<$2 AND date_to>$3`, listingID, dateTo, dateFrom)
	if err != nil { return nil, err }
	if overlap > 0 { return nil, fmt.Errorf("даты пересекаются с существующей бронью") }

	var hostID string
	if err := r.db.GetContext(ctx, &hostID, `SELECT owner_id FROM listings WHERE id=$1`, listingID); err != nil {
		return nil, fmt.Errorf("объявление не найдено")
	}

	id := uuid.NewString()
	var b models.Booking
	err = r.db.GetContext(ctx, &b, `
		INSERT INTO bookings (id,listing_id,guest_id,host_id,date_from,date_to,total,deposit,status)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending') RETURNING *`,
		id, listingID, guestID, hostID, dateFrom, dateTo, total, deposit)
	return &b, err
}

func (r *BookingRepo) Get(ctx context.Context, id string) (*models.Booking, error) {
	var b models.Booking
	err := r.db.GetContext(ctx, &b, `SELECT * FROM bookings WHERE id=$1`, id)
	return &b, err
}

func (r *BookingRepo) HasInspection(ctx context.Context, bookingID, kind string) (bool, error) {
	var count int
	err := r.db.GetContext(ctx, &count, `
		SELECT COUNT(*) FROM inspection_photos p
		JOIN inspections i ON i.id=p.inspection_id
		WHERE i.booking_id=$1 AND i.type=$2`, bookingID, kind)
	return count >= 3, err
}

func (r *BookingRepo) ApplyAction(ctx context.Context, bookingID, action, actorID, role, comment string) (string, error) {
	tx, err := r.db.BeginTxx(ctx, nil)
	if err != nil { return "", err }
	defer tx.Rollback()

	var b models.Booking
	if err := tx.GetContext(ctx, &b, `SELECT * FROM bookings WHERE id=$1 FOR UPDATE`, bookingID); err != nil {
		if err == sql.ErrNoRows { return "", fmt.Errorf("бронирование не найдено") }
		return "", err
	}
	required := ""
	if t, ok := booking.Transitions[action]; ok { required = t.Requires }
	hasInspection := true
	if required != "" {
		var count int
		if err := tx.GetContext(ctx, &count, `SELECT COUNT(*) FROM inspection_photos p JOIN inspections i ON i.id=p.inspection_id WHERE i.booking_id=$1 AND i.type=$2`, bookingID, required); err != nil { return "", err }
		hasInspection = count >= 3
	}
	to, err := booking.ApplyTransition(b.Status, action, role, hasInspection)
	if err != nil { return "", err }

	if _, err := tx.ExecContext(ctx, `UPDATE bookings SET status=$1 WHERE id=$2`, to, bookingID); err != nil { return "", err }
	if _, err := tx.ExecContext(ctx, `INSERT INTO booking_events (id,booking_id,from_status,to_status,actor_id,comment) VALUES ($1,$2,$3,$4,$5,$6)`,
		uuid.NewString(), bookingID, b.Status, to, actorID, comment); err != nil { return "", err }
	if err := tx.Commit(); err != nil { return "", err }
	return to, nil
}

func (r *BookingRepo) Events(ctx context.Context, bookingID string) ([]models.BookingEvent, error) {
	var events []models.BookingEvent
	err := r.db.SelectContext(ctx, &events, `SELECT * FROM booking_events WHERE booking_id=$1 ORDER BY created_at`, bookingID)
	return events, err
}

func (r *BookingRepo) AddInspection(ctx context.Context, bookingID, authorID, kind string, photos []struct{ Room, Note, FilePath string }) error {
	tx, err := r.db.BeginTxx(ctx, nil)
	if err != nil { return err }
	defer tx.Rollback()
	inspectionID := uuid.NewString()
	if _, err := tx.ExecContext(ctx, `INSERT INTO inspections (id,booking_id,type,author_id) VALUES ($1,$2,$3,$4)`, inspectionID, bookingID, kind, authorID); err != nil { return err }
	for _, p := range photos {
		if _, err := tx.ExecContext(ctx, `INSERT INTO inspection_photos (id,inspection_id,room,file_path,note,taken_at) VALUES ($1,$2,$3,$4,$5,NOW())`,
			uuid.NewString(), inspectionID, p.Room, p.FilePath, p.Note); err != nil { return err }
	}
	return tx.Commit()
}

func (r *BookingRepo) Compare(ctx context.Context, bookingID string) (map[string]any, error) {
	type photo struct { Room string `db:"room"`; FilePath string `db:"file_path"`; Type string `db:"type"` }
	var rows []photo
	err := r.db.SelectContext(ctx, &rows, `SELECT i.type,p.room,p.file_path FROM inspection_photos p JOIN inspections i ON i.id=p.inspection_id WHERE i.booking_id=$1`, bookingID)
	if err != nil { return nil, err }
	checkin := map[string]string{}
	checkout := map[string]string{}
	for _, p := range rows {
		if p.Type == "checkin" { checkin[p.Room] = p.FilePath } else { checkout[p.Room] = p.FilePath }
	}
	return map[string]any{"checkin": checkin, "checkout": checkout, "rooms": InspectionRooms}, nil
}

func (r *BookingRepo) OpenDispute(ctx context.Context, bookingID, openedBy, reason string, amount float64, photoIDs []string) error {
	if _, err := r.ApplyAction(ctx, bookingID, "open_dispute", openedBy, "landlord", reason); err != nil {
		return err
	}
	_, err := r.db.ExecContext(ctx, `INSERT INTO disputes (id,booking_id,opened_by,reason,amount_claimed,status,photo_ids) VALUES ($1,$2,$3,$4,$5,'open',$6)`,
		uuid.NewString(), bookingID, openedBy, reason, amount, photoIDs)
	return err
}

func (r *BookingRepo) ResolveDispute(ctx context.Context, disputeID, moderatorID, resolution string) error {
	var bookingID string
	if err := r.db.GetContext(ctx, &bookingID, `SELECT booking_id FROM disputes WHERE id=$1 FOR UPDATE`, disputeID); err != nil { return err }
	if _, err := r.ApplyAction(ctx, bookingID, "resolve", moderatorID, "moderator", resolution); err != nil { return err }
	_, err := r.db.ExecContext(ctx, `UPDATE disputes SET status='resolved',resolution=$1,resolved_by=$2 WHERE id=$3`, resolution, moderatorID, disputeID)
	return err
}

func (r *BookingRepo) AddReview(ctx context.Context, bookingID, authorID, targetID string, rating int, text string) error {
	_, err := r.db.ExecContext(ctx, `INSERT INTO reviews (id,booking_id,author_id,target_id,rating,text,is_published) VALUES ($1,$2,$3,$4,$5,$6,false)
		ON CONFLICT (booking_id,author_id) DO UPDATE SET rating=EXCLUDED.rating,text=EXCLUDED.text`,
		uuid.NewString(), bookingID, authorID, targetID, rating, text)
	if err != nil { return err }
	var count int
	if err := r.db.GetContext(ctx, &count, `SELECT COUNT(*) FROM reviews WHERE booking_id=$1`, bookingID); err != nil { return err }
	var checkedOut time.Time
	err = r.db.GetContext(ctx, &checkedOut, `
		SELECT COALESCE((SELECT created_at FROM booking_events WHERE booking_id=$1 AND to_status='checked_out' ORDER BY created_at DESC LIMIT 1), NOW()-INTERVAL '15 days')
	`, bookingID)
	if err != nil { return err }
	if count >= 2 || time.Since(checkedOut) >= 14*24*time.Hour {
		_, err = r.db.ExecContext(ctx, `UPDATE reviews SET is_published=true WHERE booking_id=$1`, bookingID)
	}
	return err
}

func (r *BookingRepo) ReleaseEligible(ctx context.Context, threshold time.Duration) (int, error) {
	rows, err := r.db.QueryxContext(ctx, `
		SELECT b.id FROM bookings b
		WHERE b.status='checked_out'
		  AND NOT EXISTS (SELECT 1 FROM disputes d WHERE d.booking_id=b.id)
		  AND COALESCE((
		    SELECT created_at FROM booking_events e
		    WHERE e.booking_id=b.id AND e.to_status='checked_out'
		    ORDER BY created_at DESC LIMIT 1
		  ), b.created_at) <= NOW()-make_interval(mins => $1::double precision)`, threshold.Minutes())
	if err != nil { return 0, err }
	defer rows.Close()
	count := 0
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil { return count, err }
		if _, err := r.ApplyAction(ctx, id, "release_deposit", "00000000-0000-0000-0000-000000000000", "system", "Автовозврат залога"); err == nil {
			count++
		}
	}
	return count, rows.Err()
}
