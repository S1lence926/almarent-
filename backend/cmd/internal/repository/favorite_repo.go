package repository

import (
	"context"

	"almarent/internal/models"

	"github.com/jmoiron/sqlx"
)

type FavoriteRepo struct {
	db *sqlx.DB
}

func NewFavoriteRepo(db *sqlx.DB) *FavoriteRepo {
	return &FavoriteRepo{db: db}
}

func (r *FavoriteRepo) Add(ctx context.Context, userID, listingID string) error {
	_, err := r.db.ExecContext(ctx,
		"INSERT INTO favorites (user_id, listing_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
		userID, listingID,
	)
	return err
}

func (r *FavoriteRepo) Remove(ctx context.Context, userID, listingID string) error {
	_, err := r.db.ExecContext(ctx,
		"DELETE FROM favorites WHERE user_id=$1 AND listing_id=$2",
		userID, listingID,
	)
	return err
}

// GetByUser — избранное с фото одним запросом
func (r *FavoriteRepo) GetByUser(ctx context.Context, userID string) ([]models.Listing, error) {
	var rows []listingRow
	err := r.db.SelectContext(ctx, &rows,
		`SELECT l.*,
		        COALESCE(array_agg(lp.url ORDER BY lp.is_main DESC) FILTER (WHERE lp.url IS NOT NULL), '{}') AS photos
		 FROM favorites f
		 INNER JOIN listings l ON l.id = f.listing_id
		 LEFT JOIN listing_photos lp ON lp.listing_id = l.id
		 WHERE f.user_id = $1 AND l.status != 'deleted'
		 GROUP BY l.id`, userID,
	)
	if err != nil {
		return nil, err
	}
	return toListings(rows), nil
}

func (r *FavoriteRepo) IsFavorite(ctx context.Context, userID, listingID string) (bool, error) {
	var count int
	err := r.db.GetContext(ctx, &count,
		"SELECT COUNT(*) FROM favorites WHERE user_id=$1 AND listing_id=$2",
		userID, listingID,
	)
	return count > 0, err
}
