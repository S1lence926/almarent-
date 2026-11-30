package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"time"

	"almarent/internal/repository"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type BookingHandler struct{ repo *repository.BookingRepo }

func NewBookingHandler(repo *repository.BookingRepo) *BookingHandler {
	return &BookingHandler{repo: repo}
}

func (h *BookingHandler) Get(c *gin.Context) {
	b, err := h.repo.Get(c.Request.Context(), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "бронирование не найдено"})
		return
	}
	c.JSON(http.StatusOK, b)
}

func (h *BookingHandler) Create(c *gin.Context) {
	var input struct {
		ListingID string  `json:"listing_id" binding:"required"`
		DateFrom  string  `json:"date_from" binding:"required"`
		DateTo    string  `json:"date_to" binding:"required"`
		Total     float64 `json:"total" binding:"required,gt=0"`
		Deposit   float64 `json:"deposit"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	b, err := h.repo.Create(c.Request.Context(), input.ListingID, c.GetString("user_id"), input.DateFrom, input.DateTo, input.Total, input.Deposit)
	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, b)
}

func (h *BookingHandler) Action(c *gin.Context) {
	var input struct { Comment string `json:"comment"` }
	_ = c.ShouldBindJSON(&input)
	to, err := h.repo.ApplyAction(c.Request.Context(), c.Param("id"), c.Param("action"), c.GetString("user_id"), c.GetString("role"), input.Comment)
	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": to})
}

func (h *BookingHandler) Inspection(c *gin.Context) {
	kind := c.PostForm("type")
	if kind != "checkin" && kind != "checkout" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "type должен быть checkin или checkout"})
		return
	}
	var rooms, notes []string
	_ = json.Unmarshal([]byte(c.PostForm("rooms")), &rooms)
	_ = json.Unmarshal([]byte(c.PostForm("notes")), &notes)
	form, err := c.MultipartForm()
	if err != nil { c.JSON(http.StatusBadRequest, gin.H{"error": "не удалось прочитать фото"}); return }
	files := form.File["photos"]
	if len(files) < 3 { c.JSON(http.StatusBadRequest, gin.H{"error": "для фото-акта нужно минимум 3 фото"}); return }
	if len(rooms) != len(files) { c.JSON(http.StatusBadRequest, gin.H{"error": "для каждого фото нужна комната"}); return }
	_ = os.MkdirAll("uploads", os.ModePerm)
	photos := make([]struct{ Room, Note, FilePath string }, 0, len(files))
	for i, file := range files {
		ext := filepath.Ext(file.Filename)
		if ext != ".jpg" && ext != ".jpeg" && ext != ".png" && ext != ".webp" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "неподдерживаемый формат фото"})
			return
		}
		name := fmt.Sprintf("%s_%d%s", uuid.NewString(), time.Now().Unix(), ext)
		path := filepath.Join("uploads", name)
		if err := c.SaveUploadedFile(file, path); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "не удалось сохранить фото"})
			return
		}
		note := ""
		if i < len(notes) { note = notes[i] }
		photos = append(photos, struct{ Room, Note, FilePath string }{Room: rooms[i], Note: note, FilePath: "/uploads/" + name})
	}
	if err := h.repo.AddInspection(c.Request.Context(), c.Param("id"), c.GetString("user_id"), kind, photos); err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()}); return
	}
	c.JSON(http.StatusCreated, gin.H{"message": "акт сохранён"})
}

func (h *BookingHandler) Compare(c *gin.Context) {
	data, err := h.repo.Compare(c.Request.Context(), c.Param("id"))
	if err != nil { c.JSON(http.StatusNotFound, gin.H{"error": "бронь не найдена"}); return }
	c.JSON(http.StatusOK, data)
}

func (h *BookingHandler) Dispute(c *gin.Context) {
	var input struct {
		Reason string `json:"reason" binding:"required"`
		Amount float64 `json:"amount_claimed" binding:"required,gte=0"`
		PhotoIDs []string `json:"photo_ids"`
	}
	if err := c.ShouldBindJSON(&input); err != nil { c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()}); return }
	if err := h.repo.OpenDispute(c.Request.Context(), c.Param("id"), c.GetString("user_id"), input.Reason, input.Amount, input.PhotoIDs); err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()}); return
	}
	c.JSON(http.StatusCreated, gin.H{"message": "спор открыт"})
}

func (h *BookingHandler) ResolveDispute(c *gin.Context) {
	var input struct { Resolution string `json:"resolution" binding:"required"` }
	if err := c.ShouldBindJSON(&input); err != nil { c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()}); return }
	if err := h.repo.ResolveDispute(c.Request.Context(), c.Param("id"), c.GetString("user_id"), input.Resolution); err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()}); return
	}
	c.JSON(http.StatusOK, gin.H{"message": "спор решён"})
}

func (h *BookingHandler) Review(c *gin.Context) {
	var input struct { TargetID string `json:"target_id" binding:"required"`; Rating int `json:"rating" binding:"required,min=1,max=5"`; Text string `json:"text"` }
	if err := c.ShouldBindJSON(&input); err != nil { c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()}); return }
	if input.TargetID == c.GetString("user_id") { c.JSON(http.StatusBadRequest, gin.H{"error": "нельзя оставить отзыв самому себе"}); return }
	if err := h.repo.AddReview(c.Request.Context(), c.Param("id"), c.GetString("user_id"), input.TargetID, input.Rating, input.Text); err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()}); return
	}
	c.JSON(http.StatusCreated, gin.H{"message": "отзыв сохранён"})
}

func (h *BookingHandler) Events(c *gin.Context) {
	events, err := h.repo.Events(c.Request.Context(), c.Param("id"))
	if err != nil { c.JSON(http.StatusNotFound, gin.H{"error": "история не найдена"}); return }
	c.JSON(http.StatusOK, events)
}
