package models

import "time"

type Booking struct {
	ID          string     `json:"id" db:"id"`
	ListingID   string     `json:"listing_id" db:"listing_id"`
	GuestID     string     `json:"guest_id" db:"guest_id"`
	HostID      string     `json:"host_id" db:"host_id"`
	DateFrom    time.Time  `json:"date_from" db:"date_from"`
	DateTo      time.Time  `json:"date_to" db:"date_to"`
	Total       float64    `json:"total" db:"total"`
	Deposit     float64    `json:"deposit" db:"deposit"`
	Status      string     `json:"status" db:"status"`
	CancelledAt *time.Time `json:"cancelled_at,omitempty" db:"cancelled_at"`
	CreatedAt   time.Time  `json:"created_at" db:"created_at"`

	// Данные объявления — заполняются join'ом, в таблице bookings их нет.
	ListingTitle   string  `json:"listing_title" db:"listing_title"`
	ListingCity    string  `json:"listing_city" db:"listing_city"`
	ListingAddress string  `json:"listing_address" db:"listing_address"`
	PricePerMonth  float64 `json:"price_per_month" db:"price_per_month"`
	Nights         int     `json:"nights" db:"-"`
}

type BookingEvent struct {
	ID         string    `json:"id" db:"id"`
	BookingID  string    `json:"booking_id" db:"booking_id"`
	FromStatus string    `json:"from_status" db:"from_status"`
	ToStatus   string    `json:"to_status" db:"to_status"`
	ActorID    string    `json:"actor_id" db:"actor_id"`
	Comment    string    `json:"comment" db:"comment"`
	CreatedAt  time.Time `json:"created_at" db:"created_at"`
}

type InspectionPhoto struct {
	ID           string    `json:"id" db:"id"`
	InspectionID string    `json:"inspection_id" db:"inspection_id"`
	Room         string    `json:"room" db:"room"`
	FilePath     string    `json:"file_path" db:"file_path"`
	Note         string    `json:"note" db:"note"`
	TakenAt      time.Time `json:"taken_at" db:"taken_at"`
}

type BusyRange struct {
	From string `json:"from" db:"from_date"`
	To   string `json:"to" db:"to_date"`
}
