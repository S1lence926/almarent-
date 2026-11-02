package main

import (
	"log"

	"almarent/internal/config"
	mydb "almarent/internal/db"
	myredis "almarent/internal/redis"
	"almarent/internal/router"
)

func main() {
	cfg := config.Load()

	database, err := mydb.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatal("DB error:", err)
	}
	defer database.Close()

	// Redis опционален: без него сервер работает (кэширование не подключено)
	rdb, err := myredis.Connect(cfg.RedisURL)
	if err != nil {
		log.Printf("WARNING: redis unavailable, continuing without cache: %v", err)
		rdb = nil
	}

	r := router.Setup(database, rdb, cfg)
	log.Printf("Server on :%s", cfg.Port)
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatal("server error:", err)
	}
}