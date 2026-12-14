package repository

import (
	"context"

	"almarent/internal/models"

	"github.com/jmoiron/sqlx"
)

type ChatRepo struct {
	db *sqlx.DB
}

func NewChatRepo(db *sqlx.DB) *ChatRepo {
	return &ChatRepo{db: db}
}

func (r *ChatRepo) GetOrCreate(ctx context.Context, tenantID, landlordID, listingID string) (*models.Chat, error) {
	chat := &models.Chat{}
	err := r.db.GetContext(ctx, chat,
		"SELECT * FROM chats WHERE tenant_id=$1 AND landlord_id=$2 AND listing_id=$3",
		tenantID, landlordID, listingID)
	if err == nil {
		return chat, nil
	}
	// INSERT только если чата не существует
	if !isNoRows(err) {
		return nil, err
	}

	err = r.db.QueryRowxContext(ctx,
		`INSERT INTO chats (tenant_id, landlord_id, listing_id) VALUES ($1,$2,$3) RETURNING *`,
		tenantID, landlordID, listingID,
	).StructScan(chat)
	return chat, err
}

// IsParticipant — защита от IDOR: только участник чата может читать/писать
func (r *ChatRepo) IsParticipant(ctx context.Context, chatID, userID string) (bool, error) {
	var count int
	err := r.db.GetContext(ctx, &count,
		"SELECT COUNT(*) FROM chats WHERE id=$1 AND (tenant_id=$2 OR landlord_id=$2)",
		chatID, userID,
	)
	return count > 0, err
}

// ChatWithListing — чат + данные объявления одним запросом (вместо N+1)
type ChatWithListing struct {
	models.Chat
	ListingTitle   string `db:"listing_title" json:"listing_title"`
	ListingAddress string `db:"listing_address" json:"listing_address"`
}

func (r *ChatRepo) GetByUserWithListing(ctx context.Context, userID string) ([]ChatWithListing, error) {
	var chats []ChatWithListing
	err := r.db.SelectContext(ctx, &chats,
		`SELECT c.*, l.title AS listing_title, l.address AS listing_address
		 FROM chats c
		 LEFT JOIN listings l ON l.id = c.listing_id
		 WHERE c.tenant_id=$1 OR c.landlord_id=$1
		 ORDER BY c.created_at DESC`, userID)
	return chats, err
}

func (r *ChatRepo) GetByID(ctx context.Context, id string) (*models.Chat, error) {
	chat := &models.Chat{}
	err := r.db.GetContext(ctx, chat, "SELECT * FROM chats WHERE id=$1", id)
	return chat, err
}

func (r *ChatRepo) AddMessage(ctx context.Context, chatID, senderID, content string) (*models.Message, error) {
	msg := &models.Message{}
	err := r.db.QueryRowxContext(ctx,
		`INSERT INTO messages (chat_id, sender_id, content) VALUES ($1,$2,$3) RETURNING *`,
		chatID, senderID, content,
	).StructScan(msg)
	return msg, err
}

// GetMessages с пагинацией (лимит по умолчанию 50)
func (r *ChatRepo) GetMessages(ctx context.Context, chatID string, limit, offset int) ([]models.Message, error) {
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	if offset < 0 {
		offset = 0
	}
	var messages []models.Message
	err := r.db.SelectContext(ctx, &messages,
		"SELECT * FROM messages WHERE chat_id=$1 ORDER BY created_at ASC LIMIT $2 OFFSET $3",
		chatID, limit, offset)
	return messages, err
}
