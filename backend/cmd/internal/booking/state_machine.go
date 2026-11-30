package booking

import (
	"errors"
	"fmt"
)

type Transition struct {
	From     []string
	To       string
	Roles    []string
	Requires string
}

var Transitions = map[string]Transition{
	"hold":            {From: []string{"pending"}, To: "held", Roles: []string{"tenant"}},
	"cancel":          {From: []string{"pending", "held"}, To: "cancelled", Roles: []string{"tenant", "landlord"}},
	"checkin":         {From: []string{"held"}, To: "active", Roles: []string{"tenant"}, Requires: "checkin"},
	"checkout":        {From: []string{"active"}, To: "checked_out", Roles: []string{"tenant"}, Requires: "checkout"},
	"release_deposit": {From: []string{"checked_out"}, To: "completed", Roles: []string{"landlord", "system"}},
	"open_dispute":    {From: []string{"checked_out"}, To: "disputed", Roles: []string{"landlord"}},
	"resolve":         {From: []string{"disputed"}, To: "completed", Roles: []string{"moderator"}},
}

func ApplyTransition(current, action, role string, hasRequiredInspection bool) (string, error) {
	t, ok := Transitions[action]
	if !ok {
		return "", fmt.Errorf("неизвестное действие: %s", action)
	}
	if !contains(t.From, current) {
		return "", fmt.Errorf("нельзя выполнить %s из статуса %s", action, current)
	}
	if !contains(t.Roles, role) {
		return "", errors.New("недостаточно прав")
	}
	if t.Requires != "" && !hasRequiredInspection {
		return "", errors.New("сначала заполните фото-акт")
	}
	return t.To, nil
}

func contains(values []string, value string) bool {
	for _, v := range values {
		if v == value {
			return true
		}
	}
	return false
}
