package handlers

import (
	"net/http"
	"strings"

	"almarent/internal/repository"

	"github.com/gin-gonic/gin"
)

type PhotoHandler struct {
	repo        *repository.PhotoRepo
	listingRepo *repository.ListingRepo
}

func NewPhotoHandler(repo *repository.PhotoRepo, listingRepo *repository.ListingRepo) *PhotoHandler {
	return &PhotoHandler{repo: repo, listingRepo: listingRepo}
}

func (h *PhotoHandler) Add(c *gin.Context) {
	var input struct {
		URL    string `json:"url" binding:"required,max=2000"`
		IsMain bool   `json:"is_main"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Укажите ссылку на фото"})
		return
	}
	if !strings.HasPrefix(input.URL, "https://") && !strings.HasPrefix(input.URL, "http://") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ссылка на фото должна начинаться с http:// или https://"})
		return
	}

	listingID := c.Param("id")
	listing, err := h.listingRepo.GetByID(c.Request.Context(), listingID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "объявление не найдено"})
		return
	}
	if listing.OwnerID != c.GetString("user_id") {
		c.JSON(http.StatusForbidden, gin.H{"error": "фото может добавлять только владелец объявления"})
		return
	}

	if err := h.repo.Add(c.Request.Context(), listingID, input.URL, input.IsMain); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "не удалось сохранить фото"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"message": "фото добавлено"})
}

func (h *PhotoHandler) GetByListing(c *gin.Context) {
	urls, err := h.repo.GetByListingID(c.Request.Context(), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "не удалось загрузить фото"})
		return
	}
	if urls == nil {
		urls = []string{}
	}
	c.JSON(http.StatusOK, urls)
}
