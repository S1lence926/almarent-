package handlers

import (
	"net/http"
	"strconv"

	"almarent/internal/models"
	"almarent/internal/repository"

	"github.com/gin-gonic/gin"
)

type ChatHandler struct {
	repo        *repository.ChatRepo
	listingRepo *repository.ListingRepo
}

func NewChatHandler(repo *repository.ChatRepo, listingRepo *repository.ListingRepo) *ChatHandler {
	return &ChatHandler{repo: repo, listingRepo: listingRepo}
}

func (h *ChatHandler) StartChat(c *gin.Context) {
	var input struct {
		ListingID string `json:"listing_id" binding:"required"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID := c.GetString("user_id")

	listing, err := h.listingRepo.GetByID(c.Request.Context(), input.ListingID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "объявление не найдено"})
		return
	}

	if listing.OwnerID == userID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "нельзя написать самому себе"})
		return
	}

	chat, err := h.repo.GetOrCreate(c.Request.Context(), userID, listing.OwnerID, listing.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, chat)
}

// requireParticipant — IDOR-защита: 403, если пользователь не участник чата
func (h *ChatHandler) requireParticipant(c *gin.Context, chatID string) bool {
	userID := c.GetString("user_id")
	ok, err := h.repo.IsParticipant(c.Request.Context(), chatID, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return false
	}
	if !ok {
		c.JSON(http.StatusForbidden, gin.H{"error": "доступ запрещён"})
		return false
	}
	return true
}

func (h *ChatHandler) GetMyChats(c *gin.Context) {
	userID := c.GetString("user_id")
	chats, err := h.repo.GetByUserWithListing(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if chats == nil {
		chats = []repository.ChatWithListing{}
	}
	c.JSON(http.StatusOK, chats)
}

func (h *ChatHandler) GetMessages(c *gin.Context) {
	chatID := c.Param("id")
	if !h.requireParticipant(c, chatID) {
		return
	}

	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))

	messages, err := h.repo.GetMessages(c.Request.Context(), chatID, limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if messages == nil {
		messages = []models.Message{}
	}
	c.JSON(http.StatusOK, messages)
}

func (h *ChatHandler) SendMessage(c *gin.Context) {
	chatID := c.Param("id")
	if !h.requireParticipant(c, chatID) {
		return
	}

	userID := c.GetString("user_id")

	var input struct {
		Content string `json:"content" binding:"required,max=4000"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	msg, err := h.repo.AddMessage(c.Request.Context(), chatID, userID, input.Content)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, msg)
}
