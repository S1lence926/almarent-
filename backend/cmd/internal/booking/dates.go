package booking

import (
	"math"
	"time"
)

const DateLayout = "2006-01-02"

// MaxStayDays — максимальный срок одной брони.
const MaxStayDays = 365

// AlmatyZone — Казахстан с 2024 года живёт в UTC+5 без перехода на летнее время.
// Фиксированная зона избавляет от зависимости от tzdata на сервере.
var AlmatyZone = time.FixedZone("Asia/Almaty", 5*60*60)

// ParseDate строго разбирает дату формата YYYY-MM-DD.
func ParseDate(value string) (time.Time, error) {
	parsed, err := time.ParseInLocation(DateLayout, value, AlmatyZone)
	if err != nil {
		return time.Time{}, invalid("некорректная дата %q. Ожидается формат ГГГГ-ММ-ДД", value)
	}
	return parsed, nil
}

// Today возвращает сегодняшнюю дату в часовом поясе Алматы (без времени).
func Today(now time.Time) time.Time {
	local := now.In(AlmatyZone)
	return time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, AlmatyZone)
}

// ValidateRange проверяет даты заезда и выезда.
// date_to трактуется как день выезда и не входит в проживание ([date_from, date_to)).
func ValidateRange(from, to time.Time, now time.Time) (int, error) {
	today := Today(now)
	if from.Before(today) {
		return 0, invalid("дата заезда не может быть в прошлом")
	}
	if !to.After(from) {
		return 0, invalid("дата выезда должна быть позже даты заезда")
	}
	nights := int(to.Sub(from).Hours() / 24)
	if nights < 1 {
		return 0, invalid("минимальный срок бронирования — 1 сутки")
	}
	if nights > MaxStayDays {
		return 0, invalid("максимальный срок бронирования — %d дней", MaxStayDays)
	}
	return nights, nil
}

// Quote рассчитывает стоимость проживания на сервере.
// Цена объявления указана за 30 дней; сутки считаются как price/30.
func Quote(pricePerMonth float64, nights int) (total, deposit float64) {
	if nights <= 0 || pricePerMonth <= 0 {
		return 0, 0
	}
	daily := pricePerMonth / 30
	total = roundMoney(daily * float64(nights))
	deposit = roundMoney(total * 0.2)
	return total, deposit
}

func roundMoney(value float64) float64 {
	return math.Round(value*100) / 100
}
