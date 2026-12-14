package redisdb

import (
	"fmt"

	"github.com/redis/go-redis/v9"
)

// Connect возвращает ошибку вместо паники — Redis опционален и пока не используется.
func Connect(url string) (*redis.Client, error) {
	opts, err := redis.ParseURL(url)
	if err != nil {
		return nil, fmt.Errorf("redis URL parse error: %w", err)
	}
	return redis.NewClient(opts), nil
}
