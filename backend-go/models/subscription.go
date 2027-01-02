package models

import "time"

// SubscriptionPlan is a configurable plan offered by the platform. Limits are
// explicit (not "unlimited") so quota enforcement is deterministic and testable.
// MaxAdmins counts additional administrators beyond the school owner.
type SubscriptionPlan struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	Code        string    `gorm:"uniqueIndex;size:64;not null" json:"code"`
	Name        string    `gorm:"size:120;not null" json:"name"`
	Description string    `gorm:"type:text" json:"description"`
	PriceMinor  int64     `gorm:"not null;default:0" json:"priceMinor"`
	Currency    string    `gorm:"size:8;not null;default:USD" json:"currency"`
	MaxStudents int       `gorm:"not null;default:0" json:"maxStudents"`
	MaxTeachers int       `gorm:"not null;default:0" json:"maxTeachers"`
	MaxAdmins   int       `gorm:"not null;default:0" json:"maxAdmins"`
	Features    string    `gorm:"type:text;not null;default:''" json:"features"`
	IsActive    bool      `gorm:"not null;default:true;index" json:"isActive"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

// SchoolSubscription is the current entitlement of one school. It is updated
// (never deleted) when a plan changes so the row and its history remain visible.
type SchoolSubscription struct {
	ID        uint              `gorm:"primaryKey" json:"id"`
	SchoolID  uint              `gorm:"uniqueIndex;not null;index" json:"schoolId"`
	School    *School           `gorm:"foreignKey:SchoolID" json:"school,omitempty"`
	PlanID    uint              `gorm:"not null;index" json:"planId"`
	Plan      *SubscriptionPlan `gorm:"foreignKey:PlanID" json:"plan,omitempty"`
	Status    string            `gorm:"size:24;not null;default:active;index" json:"status"`
	StartDate time.Time         `json:"startDate"`
	EndDate   *time.Time        `json:"endDate"`
	CreatedAt time.Time         `json:"createdAt"`
	UpdatedAt time.Time         `json:"updatedAt"`
}

const (
	SubscriptionActive    = "active"
	SubscriptionSuspended = "suspended"
	SubscriptionCanceled  = "canceled"
	SubscriptionExpired   = "expired"
)
