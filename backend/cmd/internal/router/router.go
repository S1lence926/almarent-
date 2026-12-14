package router

import (
	"os"
	"strings"
	"time"

	"almarent/internal/config"
	"almarent/internal/geocoding"
	"almarent/internal/handlers"
	"almarent/internal/middleware"
	"almarent/internal/repository"

	"github.com/gin-gonic/gin"
	"github.com/jmoiron/sqlx"
	"github.com/redis/go-redis/v9"
)

func Setup(db *sqlx.DB, rdb *redis.Client, cfg *config.Config) *gin.Engine {
	r := gin.Default()

	r.GET("/api/version", func(c *gin.Context) {
		c.JSON(200, gin.H{"version": "2026.12-cities-bookings"})
	})

	r.Use(corsMiddleware())

	r.Static("/uploads", "./uploads")

	userRepo := repository.NewUserRepo(db)
	listingRepo := repository.NewListingRepo(db)
	photoRepo := repository.NewPhotoRepo(db)
	chatRepo := repository.NewChatRepo(db)
	favoriteRepo := repository.NewFavoriteRepo(db)
	bookingRepo := repository.NewBookingRepo(db)

	authHandler := handlers.NewAuthHandler(userRepo, cfg.JWTSecret)
	listingHandler := handlers.NewListingHandler(listingRepo, geocoding.NewFromEnv())
	photoHandler := handlers.NewPhotoHandler(photoRepo, listingRepo)
	chatHandler := handlers.NewChatHandler(chatRepo, listingRepo)
	favoriteHandler := handlers.NewFavoriteHandler(favoriteRepo, listingRepo)
	bookingHandler := handlers.NewBookingHandler(bookingRepo)

	authMW := middleware.Auth(cfg.JWTSecret)
	// Брутфорс-защита: 10 попыток логина в минуту с одного IP
	loginLimiter := middleware.LoginRateLimit(10, time.Minute)

	api := r.Group("/api")
	{
		api.POST("/auth/register", authHandler.Register)
		api.POST("/auth/login", loginLimiter, authHandler.Login)

		api.GET("/listings", listingHandler.GetAll)
		api.GET("/listings/map", listingHandler.GetForMap)
		api.GET("/listings/:id", listingHandler.GetByID)
		api.GET("/listings/:id/photos", photoHandler.GetByListing)
		api.GET("/listings/:id/availability", bookingHandler.Availability)

		api.GET("/listings/:id/favorite", authMW, favoriteHandler.Check)

		api.POST("/listings", authMW, listingHandler.Create)
		api.PUT("/listings/:id", authMW, listingHandler.Update)
		api.DELETE("/listings/:id", authMW, listingHandler.Delete)
		api.GET("/my-listings", authMW, listingHandler.GetMyListings)
		api.POST("/listings/:id/archive", authMW, listingHandler.Archive)
		api.POST("/listings/:id/restore", authMW, listingHandler.Restore)
		api.DELETE("/listings/:id/hard", authMW, listingHandler.HardDelete)

		api.POST("/listings/:id/photos", authMW, photoHandler.Add)

		api.POST("/listings/:id/favorite", authMW, favoriteHandler.Add)
		api.DELETE("/listings/:id/favorite", authMW, favoriteHandler.Remove)
		api.GET("/favorites", authMW, favoriteHandler.GetMyFavorites)

		api.GET("/me", authMW, authHandler.GetMe)

		api.POST("/chats", authMW, chatHandler.StartChat)
		api.GET("/chats", authMW, chatHandler.GetMyChats)
		api.GET("/chats/:id/messages", authMW, chatHandler.GetMessages)
		api.POST("/chats/:id/messages", authMW, chatHandler.SendMessage)

		api.POST("/bookings", authMW, bookingHandler.Create)
		api.GET("/bookings/:id", authMW, bookingHandler.Get)
		api.POST("/bookings/:id/actions/:action", authMW, bookingHandler.Action)
		api.POST("/bookings/:id/inspections", authMW, bookingHandler.Inspection)
		api.GET("/bookings/:id/compare", authMW, bookingHandler.Compare)
		api.POST("/bookings/:id/disputes", authMW, bookingHandler.Dispute)
		api.POST("/disputes/:id/resolve", authMW, bookingHandler.ResolveDispute)
		api.POST("/bookings/:id/reviews", authMW, bookingHandler.Review)
		api.GET("/bookings/:id/events", authMW, bookingHandler.Events)
	}

	_ = rdb // Redis подключается позже: для бронирований кэш отключён осознанно
	return r
}

func corsMiddleware() gin.HandlerFunc {
	allowed := map[string]bool{
		"http://localhost:5173":       true,
		"http://127.0.0.1:5173":       true,
		"http://localhost:4173":       true,
		"http://127.0.0.1:4173":       true,
		"https://almarent.vercel.app": true,
	}
	if raw := os.Getenv("CORS_ORIGINS"); raw != "" {
		for _, origin := range strings.Split(raw, ",") {
			origin = strings.TrimSpace(origin)
			if origin != "" {
				allowed[origin] = true
			}
		}
	}

	return func(c *gin.Context) {
		origin := c.GetHeader("Origin")
		if origin != "" && (allowed[origin] || strings.HasSuffix(origin, ".vercel.app")) {
			c.Header("Access-Control-Allow-Origin", origin)
			c.Header("Vary", "Origin")
			c.Header("Access-Control-Allow-Credentials", "true")
			c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
			c.Header("Access-Control-Allow-Headers", "Authorization, Content-Type, X-User-Id")
			c.Header("Access-Control-Max-Age", "86400")
		}
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		c.Next()
	}
}
