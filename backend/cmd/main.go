package main

import (
	"context"
	"log"
	"os"
	"strconv"
	"time"

	"almarent/internal/config"
	mydb "almarent/internal/db"
	myredis "almarent/internal/redis"
	"almarent/internal/repository"
	"almarent/internal/router"
	"github.com/jmoiron/sqlx"
)

func main() {
	cfg := config.Load()

	database, err := mydb.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatal("DB error:", err)
	}
	defer database.Close()

	if err := mydb.EnsureSchema(database); err != nil {
		log.Fatal("DB schema error:", err)
	}

	if err := mydb.EnsureTrustStay(database); err != nil {
		log.Fatal("Trust & Stay schema:", err)
	}

	// Redis опционален: без него сервер работает (кэширование не подключено)
	rdb, err := myredis.Connect(cfg.RedisURL)
	if err != nil {
		log.Printf("WARNING: redis unavailable, continuing without cache: %v", err)
		rdb = nil
	}

	r := router.Setup(database, rdb, cfg)
	go releaseDeposits(database)
	log.Printf("Server on :%s", cfg.Port)
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatal("server error:", err)
	}
}

func releaseDeposits(database *sqlx.DB) {
	minutes := 2880
	if value := os.Getenv("RELEASE_DEPOSIT_MINUTES"); value != "" {
		if parsed, err := strconv.Atoi(value); err == nil && parsed >= 0 {
			minutes = parsed
		}
	}
	repo := repository.NewBookingRepo(database)
	go func() {
		ticker := time.NewTicker(time.Minute)
		defer ticker.Stop()
		for {
			if _, err := repo.ReleaseEligible(context.Background(), time.Duration(minutes)*time.Minute); err != nil {
				log.Printf("автовозврат залога: %v", err)
			}
			<-ticker.C
		}
	}()
}
