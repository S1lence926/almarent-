package booking

import "testing"

func TestSuccessfulTransitions(t *testing.T) {
	tests := []struct {
		action, role, from, want string
		hasInspection            bool
	}{
		{"hold", "tenant", "pending", "held", false},
		{"cancel", "tenant", "pending", "cancelled", false},
		{"checkin", "tenant", "held", "active", true},
		{"checkout", "tenant", "active", "checked_out", true},
		{"release_deposit", "landlord", "checked_out", "completed", false},
		{"open_dispute", "landlord", "checked_out", "disputed", false},
		{"resolve", "moderator", "disputed", "completed", false},
	}
	for _, tt := range tests {
		got, err := ApplyTransition(tt.from, tt.action, tt.role, tt.hasInspection)
		if err != nil || got != tt.want {
			t.Errorf("%s: got %q, %v", tt.action, got, err)
		}
	}
}

func TestForbiddenTransitions(t *testing.T) {
	tests := []struct {
		action, role, from string
		inspection         bool
	}{
		{"hold", "tenant", "held", false},
		{"checkin", "landlord", "held", true},
		{"checkin", "tenant", "held", false},
		{"checkout", "tenant", "active", false},
	}
	for _, tt := range tests {
		if _, err := ApplyTransition(tt.from, tt.action, tt.role, tt.inspection); err == nil {
			t.Errorf("%s should be forbidden", tt.action)
		}
	}
}
