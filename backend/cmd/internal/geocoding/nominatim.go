// Package geocoding — геокодинг адресов через OpenStreetMap Nominatim.
// Nominatim вызывается только с сервера: так соблюдается User-Agent,
// не зависят CORS-правила браузера и адрес всегда ищется в нужном городе.
package geocoding

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
)

type Coordinates struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

type Client struct {
	baseURL   string
	userAgent string
	http      *http.Client
}

func NewFromEnv() *Client {
	baseURL := strings.TrimRight(os.Getenv("NOMINATIM_URL"), "/")
	if baseURL == "" {
		baseURL = "https://nominatim.openstreetmap.org"
	}
	userAgent := os.Getenv("NOMINATIM_USER_AGENT")
	if userAgent == "" {
		userAgent = "AlmaRent/1.0 (student project; contact: almarent@example.kz)"
	}
	return &Client{
		baseURL:   baseURL,
		userAgent: userAgent,
		http:      &http.Client{Timeout: 7 * time.Second},
	}
}

// Geocode ищет координаты адреса внутри указанного города.
// Если адрес не найден — возвращает (nil, nil), а не ошибку.
// Ошибка возвращается только при сетевом сбое или ответе 5xx.
func (c *Client) Geocode(ctx context.Context, city, address string) (*Coordinates, error) {
	address = strings.TrimSpace(address)
	if address == "" {
		return nil, nil
	}

	parts := make([]string, 0, 3)
	if strings.TrimSpace(city) != "" {
		parts = append(parts, strings.TrimSpace(city))
	}
	parts = append(parts, address, "Казахстан")

	query := url.Values{}
	query.Set("q", strings.Join(parts, ", "))
	query.Set("format", "jsonv2")
	query.Set("limit", "1")
	query.Set("countrycodes", "kz")
	query.Set("accept-language", "ru")

	endpoint := c.baseURL + "/search?" + query.Encode()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", c.userAgent)
	req.Header.Set("Accept", "application/json")

	res, err := c.http.Do(req)
	if err != nil {
		return nil, fmt.Errorf("nominatim: %w", err)
	}
	defer res.Body.Close()

	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return nil, fmt.Errorf("nominatim: статус %d", res.StatusCode)
	}

	var payload []struct {
		Lat string `json:"lat"`
		Lon string `json:"lon"`
	}
	if err := json.NewDecoder(res.Body).Decode(&payload); err != nil {
		return nil, fmt.Errorf("nominatim: разбор ответа: %w", err)
	}
	if len(payload) == 0 {
		return nil, nil
	}

	var lat, lng float64
	if _, err := fmt.Sscanf(payload[0].Lat, "%f", &lat); err != nil {
		return nil, fmt.Errorf("nominatim: некорректная широта: %w", err)
	}
	if _, err := fmt.Sscanf(payload[0].Lon, "%f", &lng); err != nil {
		return nil, fmt.Errorf("nominatim: некорректная долгота: %w", err)
	}
	if lat < -90 || lat > 90 || lng < -180 || lng > 180 {
		return nil, nil
	}
	return &Coordinates{Latitude: lat, Longitude: lng}, nil
}
