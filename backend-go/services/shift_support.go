package services

import (
	"errors"

	"quranic-academy/models"
)

// ErrShiftRequired is returned when a class-related submission targets a class
// that has no valid shift. Historical rows are never modified by this helper.
var ErrShiftRequired = errors.New("class shift is required")

// lqValidShift reports whether v is one of the three supported class shifts.
func lqValidShift(v string) bool {
	switch v {
	case "gelin-hore", "gelin-dambe", "habeen":
		return true
	}
	return false
}

// lqClassShift loads a class in the tenant and returns the shift stored on it.
// The class must be active; the returned shift is the class's current shift and
// is copied into the record as a snapshot.
func (s *LegacyNodeService) lqClassShift(schoolID, classID uint) (string, error) {
	var c models.Class
	if err := s.DB.Where("school_id = ? AND id = ? AND is_active = ?", schoolID, classID, true).First(&c).Error; err != nil {
		return "", ErrNotFound
	}
	if !lqValidShift(c.Shift) {
		return "", ErrShiftRequired
	}
	return c.Shift, nil
}
