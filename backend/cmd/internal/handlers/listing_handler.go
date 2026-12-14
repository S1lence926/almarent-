package handlers

import (
	"log"
	"net/http"
	"strconv"

	"almarent/internal/geo"
	"almarent/internal/geocoding"
	"almarent/internal/models"
	"almarent/internal/repository"

	"github.com/gin-gonic/gin"
)

type ListingHandler struct {
	repo     *repository.ListingRepo
	geocoder *geocoding.Client
}

func NewListingHandler(repo *repository.ListingRepo, geocoder *geocoding.Client) *ListingHandler {
	return &ListingHandler{repo: repo, geocoder: geocoder}
}

// listingInput — валидация на бэке.
type listingInput struct {
	Title        string   `json:"title" binding:"required,min=5,max=255"`
	Description  string   `json:"description" binding:"required,min=30"`
	Price        float64  `json:"price" binding:"required,gt=0"`
	City         string   `json:"city" binding:"omitempty,max=100"`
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
		Query:    c.Query("q"),
		SortBy:   c.Query("sort"),
	}
	if rawCity := c.Query("city"); rawCity != "" {
		city, ok := geo.Normalize(rawCity)
		if !ok {
			c.JSON(http.StatusBadRequest, gin.H{"error": "этот город пока не поддерживается"})
			return
		}
		filter.City = city
	}
	if v, err := strconv.ParseFloat(c.Query("price_min"), 64); err == nil && v >= 0 {
		filter.PriceMin = v
	}
	if v, err := strconv.ParseFloat(c.Query("price_max"), 64); err == nil && v >= 0 {
		filter.PriceMax = v
	}
	if v, err := strconv.Atoi(c.Query("rooms")); err == nil && v > 0 && v <= 20 {
		filter.Rooms = v
	}
	if v, err := strconv.Atoi(c.Query("limit")); err == nil {
		filter.Limit = v
	}

	listings, err := h.repo.GetAll(c.Request.Context(), filter)
	if err != nil {
		log.Printf("listings: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "не удалось загрузить объявления"})
		return
	}
	c.JSON(http.StatusOK, listings)
}

func (h *ListingHandler) GetByID(c *gin.Context) {
	listing, err := h.repo.GetByID(c.Request.Context(), c.Param("id"))
	if err != nil {
		if err == repository.ErrNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "объявление не найдено"})
			return
		}
		log.Printf("listing %s: %v", c.Param("id"), err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "не удалось загрузить объявление"})
		return
	}
	c.JSON(http.StatusOK, listing)
}

func (h *ListingHandler) Create(c *gin.Context) {
	var input listingInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Проверьте поля формы: " + err.Error()})
		return
	}
	city, ok := resolveCity(input.City)
	if !ok {
		c.JSON(http.StatusBadRequest, gin.H{"error": "выберите город из списка"})
		return
	}

	lat, lng := input.Latitude, input.Longitude
	if lat == nil || lng == nil {
		lat, lng = h.tryGeocode(c, city, input.Address)
	}

	listing, err := h.repo.Create(c.Request.Context(), &models.Listing{
		OwnerID:      c.GetString("user_id"),
		Title:        input.Title,
		Description:  input.Description,
		Price:        input.Price,
		City:         city,
		District:     input.District,
		Address:      input.Address,
		Rooms:        input.Rooms,
		Floor:        input.Floor,
		HasFurniture: input.HasFurniture,
		HasWifi:      input.HasWifi,
		HasWasher:    input.HasWasher,
		Latitude:     lat,
		Longitude:    lng,
	})
	if err != nil {
		log.Printf("create listing: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "не удалось создать объявление"})
		return
	}
	c.JSON(http.StatusCreated, listing)
}

func (h *ListingHandler) Update(c *gin.Context) {
	var input listingInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Проверьте поля формы: " + err.Error()})
		return
	}
	city, ok := resolveCity(input.City)
	if !ok {
		c.JSON(http.StatusBadRequest, gin.H{"error": "выберите город из списка"})
		return
	}

	lat, lng := input.Latitude, input.Longitude
	if lat == nil || lng == nil {
		lat, lng = h.tryGeocode(c, city, input.Address)
	}

	err := h.repo.Update(c.Request.Context(), &models.Listing{
		ID:           c.Param("id"),
		OwnerID:      c.GetString("user_id"),
		Title:        input.Title,
		Description:  input.Description,
		Price:        input.Price,
		City:         city,
		District:     input.District,
		Address:      input.Address,
		Rooms:        input.Rooms,
		Floor:        input.Floor,
		HasFurniture: input.HasFurniture,
		HasWifi:      input.HasWifi,
		HasWasher:    input.HasWasher,
		Latitude:     lat,
		Longitude:    lng,
	})
	if err != nil {
		if err == repository.ErrNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "объявление не найдено или вы не владелец"})
			return
		}
		log.Printf("update listing: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "не удалось сохранить объявление"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "объявление обновлено"})
}

func (h *ListingHandler) Delete(c *gin.Context) {
	h.changeStatus(c, func(id, owner string) error {
		return h.repo.Delete(c.Request.Context(), id, owner)
	}, "объявление удалено")
}

func (h *ListingHandler) GetMyListings(c *gin.Context) {
	listings, err := h.repo.GetByOwner(c.Request.Context(), c.GetString("user_id"))
	if err != nil {
		log.Printf("my listings: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "не удалось загрузить объявления"})
		return
	}
	c.JSON(http.StatusOK, listings)
}

func (h *ListingHandler) Archive(c *gin.Context) {
	h.changeStatus(c, func(id, owner string) error {
		return h.repo.Archive(c.Request.Context(), id, owner)
	}, "объявление в архиве")
}

func (h *ListingHandler) Restore(c *gin.Context) {
	h.changeStatus(c, func(id, owner string) error {
		return h.repo.Restore(c.Request.Context(), id, owner)
	}, "объявление восстановлено")
}

func (h *ListingHandler) HardDelete(c *gin.Context) {
	h.changeStatus(c, func(id, owner string) error {
		return h.repo.HardDelete(c.Request.Context(), id, owner)
	}, "объявление удалено навсегда")
}

func (h *ListingHandler) changeStatus(c *gin.Context, action func(id, owner string) error, success string) {
	err := action(c.Param("id"), c.GetString("user_id"))
	if err != nil {
		if err == repository.ErrNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "объявление не найдено"})
			return
		}
		log.Printf("listing status: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "не удалось изменить объявление"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": success})
}

func (h *ListingHandler) GetForMap(c *gin.Context) {
	city := ""
	if rawCity := c.Query("city"); rawCity != "" {
		normalized, ok := geo.Normalize(rawCity)
		if !ok {
			c.JSON(http.StatusBadRequest, gin.H{"error": "этот город пока не поддерживается"})
			return
		}
		city = normalized
	}
	listings, err := h.repo.GetForMap(c.Request.Context(), city)
	if err != nil {
		log.Printf("map listings: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "не удалось загрузить карту"})
		return
	}
	c.JSON(http.StatusOK, listings)
}

func resolveCity(raw string) (string, bool) {
	if raw == "" {
		return geo.Default(), true
	}
	return geo.Normalize(raw)
}

func (h *ListingHandler) tryGeocode(c *gin.Context, city, address string) (*float64, *float64) {
	if h.geocoder == nil {
		return nil, nil
	}
	coords, err := h.geocoder.Geocode(c.Request.Context(), city, address)
	if err != nil {
		log.Printf("geocode %s, %s: %v", city, address, err)
		return nil, nil
	}
	if coords == nil {
		return nil, nil
	}
	return &coords.Latitude, &coords.Longitude
}
