package booking

import (
	"errors"
	"fmt"
)

// ValidationError — ошибка входных данных. Хендлер отдаёт её как 400.
type ValidationError struct{ Message string }

func (e ValidationError) Error() string { return e.Message }

func invalid(format string, args ...any) error {
	return ValidationError{Message: fmt.Sprintf(format, args...)}
}

var (
	ErrNotFound         = errors.New("бронирование не найдено")
	ErrForbidden        = errors.New("нет доступа к этому бронированию")
	ErrDatesOverlap     = errors.New("выбранные даты уже заняты. Выберите другой период")
	ErrListingNotFound  = errors.New("объявление не найдено")
	ErrListingInactive  = errors.New("объявление недоступно для бронирования")
	ErrSelfBooking      = errors.New("нельзя забронировать собственное объявление")
	ErrActionNotAllowed = errors.New("это действие недоступно для текущего статуса или роли")
)
