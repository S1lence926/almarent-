package handlers

import (
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"

	"almarent/internal/booking"
	"almarent/internal/repository"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type BookingHandler struct{ repo *repository.BookingRepo }

func NewBookingHandler(repo *repository.BookingRepo) *BookingHandler {
	return &BookingHandler{repo: repo}
}

func (h *BookingHandler) Get(c *gin.Context) {
	b, err := h.repo.Get(c.Request.Context(), c.Param("id"), c.GetString("user_id"), c.GetString("role"))
	if err != nil {
		respondBookingError(c, err, "не удалось загрузить бронирование")
		return
	}
	c.JSON(http.StatusOK, b)
}

func (h *BookingHandler) Create(c *gin.Context) {
	var input struct {
		ListingID string `json:"listing_id" binding:"required"`
		DateFrom  string `json:"date_from" binding:"required"`
		DateTo    string `json:"date_to" binding:"required"`
		// total/deposit принимаются для обратной совместимости, но не используются:
		// стоимость всегда считается на сервере по цене объявления.
		Total   float64 `json:"total"`
		Deposit float64 `json:"deposit"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Укажите объявление и даты заезда/выезда"})
		return
	}

	b, err := h.repo.Create(c.Request.Context(), repository.CreateBookingInput{
		ListingID: input.ListingID,
		GuestID:   c.GetString("user_id"),
		DateFrom:  input.DateFrom,
		DateTo:    input.DateTo,
	})
	if err != nil {
		respondBookingError(c, err, "не удалось создать бронирование")
		return
	}
	c.JSON(http.StatusCreated, b)
}

func (h *BookingHandler) Action(c *gin.Context) {
	comment := ""
	if c.Request.ContentLength > 0 {
		var input struct {
			Comment string `json:"comment"`
		}
		if err := c.ShouldBindJSON(&input); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "некорректное тело запроса"})
			return
		}
		comment = input.Comment
	}

	to, err := h.repo.ApplyAction(
		c.Request.Context(),
		c.Param("id"),
		c.Param("action"),
		c.GetString("user_id"),
		c.GetString("role"),
		comment,
	)
	if err != nil {
		respondBookingError(c, err, "не удалось выполнить действие")
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": to})
}

func (h *BookingHandler) Inspection(c *gin.Context) {
	kind := c.PostForm("type")
	if kind != "checkin" && kind != "checkout" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "тип акта должен быть checkin или checkout"})
		return
	}

	var rooms, notes []string
	if raw := c.PostForm("rooms"); raw != "" {
		if err := json.Unmarshal([]byte(raw), &rooms); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "некорректный список комнат"})
			return
		}
	}
	if raw := c.PostForm("notes"); raw != "" {
		if err := json.Unmarshal([]byte(raw), &notes); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "некорректные комментарии к фото"})
			return
		}
	}

	form, err := c.MultipartForm()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "не удалось прочитать фото"})
		return
	}
	files := form.File["photos"]
	if len(files) < 3 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "для фото-акта нужно минимум 3 фото"})
		return
	}
	if len(rooms) != len(files) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "для каждого фото укажите комнату"})
		return
	}
	if len(notes) > 0 && len(notes) != len(files) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "количество комментариев не совпадает с фото"})
		return
	}

	// Проверяем доступ до сохранения файлов, чтобы не оставлять мусор на диске.
	if err := h.repo.Access(c.Request.Context(), c.Param("id"), c.GetString("user_id"), c.GetString("role")); err != nil {
		respondBookingError(c, err, "нет доступа к бронированию")
		return
	}

	if err := os.MkdirAll("uploads", os.ModePerm); err != nil {
		log.Printf("inspection uploads dir: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "не удалось подготовить хранилище фото"})
		return
	}

	photos := make([]repository.InspectionPhotoInput, 0, len(files))
	for i, file := range files {
		ext := filepath.Ext(file.Filename)
		if ext != ".jpg" && ext != ".jpeg" && ext != ".png" && ext != ".webp" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "поддерживаются только JPG, PNG и WebP"})
			return
		}
		if file.Size > 10*1024*1024 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "размер одного фото не должен превышать 10 МБ"})
			return
		}
		name := fmt.Sprintf("%s_%d%s", uuid.NewString(), time.Now().UnixNano(), ext)
		path := filepath.Join("uploads", name)
		if err := c.SaveUploadedFile(file, path); err != nil {
			log.Printf("save inspection photo: %v", err)
			c.JSON(http.StatusInternalServerError, gin.H{"error": "не удалось сохранить фото"})
			return
		}
		note := ""
		if i < len(notes) {
			note = notes[i]
		}
		photos = append(photos, repository.InspectionPhotoInput{
			Room:     rooms[i],
			Note:     note,
			FilePath: "/uploads/" + name,
		})
	}

	if err := h.repo.AddInspection(c.Request.Context(), c.Param("id"), c.GetString("user_id"), c.GetString("role"), kind, photos); err != nil {
		respondBookingError(c, err, "не удалось сохранить акт")
		return
	}
	c.JSON(http.StatusCreated, gin.H{"message": "фото-акт сохранён"})
}

func (h *BookingHandler) Compare(c *gin.Context) {
	data, err := h.repo.Compare(c.Request.Context(), c.Param("id"), c.GetString("user_id"), c.GetString("role"))
	if err != nil {
		respondBookingError(c, err, "не удалось сравнить акты")
		return
	}
	c.JSON(http.StatusOK, data)
}

func (h *BookingHandler) Dispute(c *gin.Context) {
	var input struct {
		Reason   string   `json:"reason" binding:"required,max=2000"`
		Amount   float64  `json:"amount_claimed" binding:"gte=0"`
		PhotoIDs []string `json:"photo_ids"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Укажите причину спора и корректную сумму"})
		return
	}
	id, err := h.repo.OpenDispute(
		c.Request.Context(), c.Param("id"), c.GetString("user_id"), c.GetString("role"),
		input.Reason, input.Amount, input.PhotoIDs,
	)
	if err != nil {
		respondBookingError(c, err, "не удалось открыть спор")
		return
	}
	c.JSON(http.StatusCreated, gin.H{"message": "спор открыт", "dispute_id": id})
}

func (h *BookingHandler) ResolveDispute(c *gin.Context) {
	var input struct {
		Resolution string `json:"resolution" binding:"required,max=2000"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Укажите решение по спору"})
		return
	}
	if err := h.repo.ResolveDispute(
		c.Request.Context(), c.Param("id"), c.GetString("user_id"), c.GetString("role"), input.Resolution,
	); err != nil {
		respondBookingError(c, err, "не удалось решить спор")
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "спор решён"})
}

func (h *BookingHandler) Review(c *gin.Context) {
	var input struct {
		TargetID string `json:"target_id"`
		Rating   int    `json:"rating" binding:"required,min=1,max=5"`
		Text     string `json:"text" binding:"max=4000"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Поставьте оценку от 1 до 5"})
		return
	}
	if err := h.repo.AddReview(
		c.Request.Context(), c.Param("id"), c.GetString("user_id"), c.GetString("role"),
		input.TargetID, input.Rating, input.Text,
	); err != nil {
		respondBookingError(c, err, "не удалось сохранить отзыв")
		return
	}
	c.JSON(http.StatusCreated, gin.H{"message": "отзыв сохранён"})
}

func (h *BookingHandler) Events(c *gin.Context) {
	events, err := h.repo.Events(c.Request.Context(), c.Param("id"), c.GetString("user_id"), c.GetString("role"))
	if err != nil {
		respondBookingError(c, err, "не удалось загрузить историю")
		return
	}
	c.JSON(http.StatusOK, events)
}

func (h *BookingHandler) Availability(c *gin.Context) {
	ranges, err := h.repo.BusyDates(c.Request.Context(), c.Param("id"))
	if err != nil {
		respondBookingError(c, err, "не удалось загрузить занятые даты")
		return
	}
	c.JSON(http.StatusOK, gin.H{"busy": ranges})
}

func respondBookingError(c *gin.Context, err error, fallback string) {
	var validation booking.ValidationError
	switch {
	case errors.As(err, &validation):
		c.JSON(http.StatusBadRequest, gin.H{"error": validation.Message})
	case errors.Is(err, booking.ErrNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": booking.ErrNotFound.Error()})
	case errors.Is(err, booking.ErrListingNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": booking.ErrListingNotFound.Error()})
	case errors.Is(err, booking.ErrForbidden):
		c.JSON(http.StatusForbidden, gin.H{"error": booking.ErrForbidden.Error()})
	case errors.Is(err, booking.ErrSelfBooking):
		c.JSON(http.StatusBadRequest, gin.H{"error": booking.ErrSelfBooking.Error()})
	case errors.Is(err, booking.ErrDatesOverlap):
		c.JSON(http.StatusConflict, gin.H{"error": booking.ErrDatesOverlap.Error()})
	case errors.Is(err, booking.ErrListingInactive):
		c.JSON(http.StatusConflict, gin.H{"error": booking.ErrListingInactive.Error()})
	case errors.Is(err, booking.ErrActionNotAllowed):
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
	default:
		log.Printf("booking error: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": fallback})
	}
}
