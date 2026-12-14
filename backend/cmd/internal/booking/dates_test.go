package booking

import (
	"testing"
	"time"
)

func TestValidateRange(t *testing.T) {
	now := time.Date(2026, 12, 14, 12, 0, 0, 0, AlmatyZone)
	today := time.Date(2026, 12, 14, 0, 0, 0, 0, AlmatyZone)
	tomorrow := today.AddDate(0, 0, 1)

	t.Run("valid", func(t *testing.T) {
		nights, err := ValidateRange(today, today.AddDate(0, 0, 10), now)
		if err != nil || nights != 10 {
			t.Fatalf("nights=%d err=%v", nights, err)
		}
	})
	t.Run("past", func(t *testing.T) {
		if _, err := ValidateRange(today.AddDate(0, 0, -1), tomorrow, now); err == nil {
			t.Fatal("past date must fail")
		}
	})
	t.Run("same day", func(t *testing.T) {
		if _, err := ValidateRange(today, today, now); err == nil {
			t.Fatal("same day must fail")
		}
	})
	t.Run("too long", func(t *testing.T) {
		if _, err := ValidateRange(today, today.AddDate(0, 0, MaxStayDays+1), now); err == nil {
			t.Fatal("too long must fail")
		}
	})
}

func TestParseDateRejectsMalformed(t *testing.T) {
	for _, value := range []string{"2027-13-01", "01.02.2027", "", "2027-02-30"} {
		if _, err := ParseDate(value); err == nil {
			t.Fatalf("%q must be rejected", value)
		}
	}
	if _, err := ParseDate("2027-02-01"); err != nil {
		t.Fatalf("valid date rejected: %v", err)
	}
}

func TestQuote(t *testing.T) {
	total, deposit := Quote(300000, 30)
	if total != 300000 {
		t.Fatalf("total=%v", total)
	}
	if deposit != 60000 {
		t.Fatalf("deposit=%v", deposit)
	}
	total, _ = Quote(300000, 15)
	if total != 150000 {
		t.Fatalf("pro-rata total=%v", total)
	}
	if total, _ := Quote(300000, 0); total != 0 {
		t.Fatalf("zero nights must be zero")
	}
}
