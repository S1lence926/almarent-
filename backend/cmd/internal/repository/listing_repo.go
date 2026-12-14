package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"

	"almarent/internal/models"

	"github.com/jmoiron/sqlx"
	"github.com/lib/pq"
)

type ListingRepo struct {
	db *sqlx.DB
}

func NewListingRepo(db *sqlx.DB) *ListingRepo {
	return &ListingRepo{db: db}
}

type ListingFilter struct {
	City     string
	District string
	Query    string
	PriceMin float64
	PriceMax float64
	Rooms    int
	SortBy   string
	Limit    int
}

// Один запрос вместо N+1: фото собираются array_agg'ом.
const selectWithPhotos = `
	SELECT l.*,
	       COALESCE(array_agg(lp.url ORDER BY lp.is_main DESC, lp.id) FILTER (WHERE lp.url IS NOT NULL), '{}') AS photos
	FROM listings l
	LEFT JOIN listing_photos lp ON lp.listing_id = l.id`

type listingRow struct {
	models.Listing
	Photos pq.StringArray `db:"photos"`
}

func (r *ListingRepo) GetAll(ctx context.Context, f ListingFilter) ([]models.Listing, error) {
	query := selectWithPhotos + " WHERE l.status = 'active'"
	args := []interface{}{}
	i := 1

	if f.City != "" {
		query += fmt.Sprintf(" AND l.city = $%d", i)
		args = append(args, f.City)
		i++
	}
	if f.District != "" {
		query += fmt.Sprintf(" AND l.district = $%d", i)
		args = append(args, f.District)
		i++
	}
	if q := strings.TrimSpace(f.Query); q != "" {
		query += fmt.Sprintf(" AND (l.title ILIKE $%d OR l.address ILIKE $%d)", i, i)
		args = append(args, "%"+q+"%")
		i++
	}
	if f.PriceMin > 0 {
		query += fmt.Sprintf(" AND l.price >= $%d", i)
		args = append(args, f.PriceMin)
		i++
	}
	if f.PriceMax > 0 {
		query += fmt.Sprintf(" AND l.price <= $%d", i)
		args = append(args, f.PriceMax)
		i++
	}
	if f.Rooms > 0 {
		query += fmt.Sprintf(" AND l.rooms = $%d", i)
		args = append(args, f.Rooms)
		i++
	}

	// GROUP BY всегда до ORDER BY / LIMIT
	query += " GROUP BY l.id"

	switch f.SortBy {
	case "price_asc":
		query += " ORDER BY l.price ASC, l.created_at DESC"
	case "price_desc":
		query += " ORDER BY l.price DESC, l.created_at DESC"
	default:
		query += " ORDER BY l.created_at DESC"
	}

	limit := f.Limit
	if limit <= 0 || limit > 200 {
		limit = 60
	}
	query += fmt.Sprintf(" LIMIT %d", limit)

	var rows []listingRow
	if err := r.db.SelectContext(ctx, &rows, query, args...); err != nil {
		return nil, err
	}
	return toListings(rows), nil
}

func (r *ListingRepo) GetByID(ctx context.Context, id string) (*models.Listing, error) {
	var row listingRow
	err := r.db.GetContext(ctx, &row,
		selectWithPhotos+" WHERE l.id = $1 AND l.status <> 'deleted' GROUP BY l.id", id)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	l := row.Listing
	l.Photos = row.Photos
	return &l, nil
}

func (r *ListingRepo) Create(ctx context.Context, l *models.Listing) (*models.Listing, error) {
	query := `INSERT INTO listings
	          (owner_id, title, description, price, city, district, address, rooms, floor,
	           has_furniture, has_wifi, has_washer, latitude, longitude)
	          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
	          RETURNING *`
	result := &models.Listing{}
	err := r.db.QueryRowxContext(ctx, query,
		l.OwnerID, l.Title, l.Description, l.Price,
		l.City, l.District, l.Address, l.Rooms, l.Floor,
		l.HasFurniture, l.HasWifi, l.HasWasher,
		l.Latitude, l.Longitude,
	).StructScan(result)
	if err != nil {
		return nil, err
	}
	result.Photos = []string{}
	return result, nil
}

func (r *ListingRepo) Update(ctx context.Context, l *models.Listing) error {
	res, err := r.db.ExecContext(ctx,
		`UPDATE listings SET title=$1, description=$2, price=$3, city=$4, district=$5,
		 address=$6, rooms=$7, floor=$8, has_furniture=$9, has_wifi=$10,
		 has_washer=$11, latitude=$12, longitude=$13, updated_at=NOW()
		 WHERE id=$14 AND owner_id=$15`,
		l.Title, l.Description, l.Price, l.City, l.District,
		l.Address, l.Rooms, l.Floor,
		l.HasFurniture, l.HasWifi, l.HasWasher,
		l.Latitude, l.Longitude,
		l.ID, l.OwnerID,
	)
	if err != nil {
		return err
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if affected == 0 {
		return ErrNotFound
	}
	return nil
}

// Delete — мягкое удаление через единый статус.
func (r *ListingRepo) Delete(ctx context.Context, id, ownerID string) error {
	return r.setStatus(ctx, id, ownerID, "deleted")
}

func (r *ListingRepo) GetByOwner(ctx context.Context, ownerID string) ([]models.Listing, error) {
	var rows []listingRow
	err := r.db.SelectContext(ctx, &rows,
		selectWithPhotos+" WHERE l.owner_id = $1 AND l.status != 'deleted' GROUP BY l.id ORDER BY l.created_at DESC",
		ownerID,
	)
	if err != nil {
		return nil, err
	}
	return toListings(rows), nil
}

func (r *ListingRepo) Archive(ctx context.Context, id, ownerID string) error {
	return r.setStatus(ctx, id, ownerID, "archived")
}

func (r *ListingRepo) Restore(ctx context.Context, id, ownerID string) error {
	return r.setStatus(ctx, id, ownerID, "active")
}

func (r *ListingRepo) setStatus(ctx context.Context, id, ownerID, status string) error {
	isActive := status == "active"
	res, err := r.db.ExecContext(ctx,
		"UPDATE listings SET status=$1, is_active=$2, updated_at=NOW() WHERE id=$3 AND owner_id=$4 AND status <> 'deleted'",
		status, isActive, id, ownerID,
	)
	if err != nil {
		return err
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if affected == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *ListingRepo) HardDelete(ctx context.Context, id, ownerID string) error {
	// Реальное удаление строки — только если объявление уже со статусом 'deleted'.
	_, err := r.db.ExecContext(ctx,
		"DELETE FROM listings WHERE id=$1 AND owner_id=$2 AND status='deleted'",
		id, ownerID,
	)
	return err
}

func (r *ListingRepo) GetForMap(ctx context.Context, city string) ([]models.Listing, error) {
	query := selectWithPhotos + ` WHERE l.status='active' AND l.latitude IS NOT NULL AND l.longitude IS NOT NULL`
	args := []interface{}{}
	if city != "" {
		query += " AND l.city = $1"
		args = append(args, city)
	}
	query += " GROUP BY l.id ORDER BY l.created_at DESC"

	var rows []listingRow
	if err := r.db.SelectContext(ctx, &rows, query, args...); err != nil {
		return nil, err
	}
	return toListings(rows), nil
}

func toListings(rows []listingRow) []models.Listing {
	listings := make([]models.Listing, 0, len(rows))
	for _, row := range rows {
		l := row.Listing
		l.Photos = row.Photos
		if l.Photos == nil {
			l.Photos = []string{}
		}
		listings = append(listings, l)
	}
	return listings
}

var ErrNotFound = errors.New("not found")

func isNoRows(err error) bool {
	return errors.Is(err, sql.ErrNoRows)
}
