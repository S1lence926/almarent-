package handlers

import (
	"net/http"
	"strconv"

	"almarent/internal/models"
	"almarent/internal/repository"

	"github.com/gin-gonic/gin"
)

type ListingHandler struct {
	repo *repository.ListingRepo
}

func NewListingHandler(repo *repository.ListingRepo) *ListingHandler {
	return &ListingHandler{repo: repo}
}

// listingInput — валидация на бэке
type listingInput struct {
	Title        string   `json:"title" binding:"required,min=5,max=255"`
	Description  string   `json:"description" binding:"required,min=30"`
	Price        float64  `json:"price" binding:"required,gt=0"`
	District     string   `json:"district" binding:"required,max=100"`
	Address      string   `json:"address" binding:"required,min=5,max=500"`
	Rooms        int      `json:"rooms" binding:"required,min=1,max=20"`
	Floor        *int     `json:"floor" binding:"omitempty,min=0,max=200"`
	HasFurniture bool     `json:"has_furniture"`
	HasWifi      bool     `json:"has_wifi"`
	HasWasher    bool     `json:"has_washer"`
	Latitude     *float64 `json:"latitude" binding:"omitempty,min=-90,max=90"`
	Longitude    *float64 `json:"longitude" binding:"omitempty,min=-180,max=180"`
}

func (h *ListingHandler) GetAll(c *gin.Context) {
	filter := repository.ListingFilter{
		District: c.Query("district"),
		SortBy:   c.Query("sort"),
	}
	if v, err := strconv.ParseFloat(c.Query("price_min"), 64); err == nil {
		filter.PriceMin = v
	}
	if v, err := strconv.ParseFloat(c.Query("price_max"), 64); err == nil {
		filter.PriceMax = v
	}
	if v, err := strconv.Atoi(c.Query("rooms")); err == nil {
		filter.Rooms = v
	}

	listings, err := h.repo.GetAll(c.Request.Context(), filter)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, listings)
}

func (h *ListingHandler) GetByID(c *gin.Context) {
	listing, err := h.repo.GetByID(c.Request.Context(), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "not found"})
		return
	}
	c.JSON(http.StatusOK, listing)
}

func (h *ListingHandler) Create(c *gin.Context) {
	var input listingInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	listing, err := h.repo.Create(c.Request.Context(), &models.Listing{
		OwnerID:      c.GetString("user_id"),
		Title:        input.Title,
		Description:  input.Description,
		Price:        input.Price,
		District:     input.District,
		Address:      input.Address,
		Rooms:        input.Rooms,
		Floor:        input.Floor,
		HasFurniture: input.HasFurniture,
		HasWifi:      input.HasWifi,
		HasWasher:    input.HasWasher,
		Latitude:     input.Latitude,
		Longitude:    input.Longitude,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, listing)
}

func (h *ListingHandler) Update(c *gin.Context) {
	var input listingInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	err := h.repo.Update(c.Request.Context(), &models.Listing{
		ID:           c.Param("id"),
		OwnerID:      c.GetString("user_id"),
		Title:        input.Title,
		Description:  input.Description,
		Price:        input.Price,
		District:     input.District,
		Address:      input.Address,
		Rooms:        input.Rooms,
		Floor:        input.Floor,
		HasFurniture: input.HasFurniture,
		HasWifi:      input.HasWifi,
		HasWasher:    input.HasWasher,
		Latitude:     input.Latitude,
		Longitude:    input.Longitude,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "updated"})
}

func (h *ListingHandler) Delete(c *gin.Context) {
	if err := h.repo.Delete(c.Request.Context(), c.Param("id"), c.GetString("user_id")); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "deleted"})
}

func (h *ListingHandler) GetMyListings(c *gin.Context) {
	ownerID := c.GetString("user_id")
	listings, err := h.repo.GetByOwner(c.Request.Context(), ownerID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if listings == nil {
		listings = []models.Listing{}
	}
	c.JSON(http.StatusOK, listings)
}

func (h *ListingHandler) Archive(c *gin.Context) {
	ownerID := c.GetString("user_id")
	if err := h.repo.Archive(c.Request.Context(), c.Param("id"), ownerID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "archived"})
}

func (h *ListingHandler) Restore(c *gin.Context) {
	ownerID := c.GetString("user_id")
	if err := h.repo.Restore(c.Request.Context(), c.Param("id"), ownerID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "restored"})
}

func (h *ListingHandler) HardDelete(c *gin.Context) {
	ownerID := c.GetString("user_id")
	if err := h.repo.HardDelete(c.Request.Context(), c.Param("id"), ownerID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "deleted"})
}

func (h *ListingHandler) GetForMap(c *gin.Context) {
	listings, err := h.repo.GetForMap(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if listings == nil {
		listings = []models.Listing{}
	}
	c.JSON(http.StatusOK, listings)
}