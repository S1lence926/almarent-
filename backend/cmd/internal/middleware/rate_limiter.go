package middleware

import (
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

type bucket struct {
	count int
	reset time.Time
}

// LoginRateLimit: max попыток логина за window с одного IP.
func LoginRateLimit(max int, window time.Duration) gin.HandlerFunc {
	var mu sync.Mutex
	attempts := map[string]*bucket{}

	return func(c *gin.Context) {
		ip := c.ClientIP()

		mu.Lock()
		b, ok := attempts[ip]
		now := time.Now()
		if !ok || now.After(b.reset) {
			b = &bucket{count: 0, reset: now.Add(window)}
			attempts[ip] = b
		}
		b.count++
		remaining := max - b.count
		mu.Unlock()

		if remaining < 0 {
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"error": "слишком много попыток, попробуйте позже",
			})
			return
		}
		c.Next()
	}
}
