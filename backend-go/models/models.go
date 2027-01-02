package models

import (
	"bytes"
	"encoding/json"
	"time"
)

// ---- Roles & permissions -------------------------------------------------

type Role struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	Name        string    `gorm:"uniqueIndex;size:64;not null" json:"name"`
	Scope       string    `gorm:"size:16;not null;index" json:"scope"` // platform | school
	Description string    `gorm:"size:255" json:"description"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

type Permission struct {
	ID          uint   `gorm:"primaryKey" json:"id"`
	Name        string `gorm:"uniqueIndex;size:96;not null" json:"name"`
	Description string `gorm:"size:255" json:"description"`
}

type RolePermission struct {
	RoleID       uint `gorm:"primaryKey" json:"roleId"`
	PermissionID uint `gorm:"primaryKey" json:"permissionId"`
}

// Role names.
//
// The platform has three primary roles:
//  1. platform_super_admin â€” SaaS/platform owner (platform scope only)
//  2. school_owner         â€” school administrator (the "School Admin" dashboard)
//  3. teacher              â€” school teacher
//
// school_administrator is a school-scoped role for an additional school
// administrator (beyond the owner). It is created only through the school's
// user-management flow and is subject to the plan's additional-admin limit.
//
// RoleSchoolAdmin ("school_admin") is NOT a fourth primary role. It is a
// school-scoped compatibility alias kept for legacy Node compatibility:
// the old Node backend had an "admin" role for school-level administrators,
// and existing accounts/data may still carry it. It behaves as a restricted
// school administrator (school scope, tenant-checked, no platform access,
// excluded from owner-only Finance/Salary endpoints). New school accounts
// are created as school_owner; school_admin only exists so legacy "admin"
// users keep working during and after migration.
const (
	RolePlatformSuperAdmin  = "platform_super_admin"
	RoleSchoolOwner         = "school_owner"
	RoleSchoolAdministrator = "school_administrator"
	RoleSchoolAdmin         = "school_admin" // legacy compatibility alias â€” see note above
	RoleTeacher             = "teacher"
)

// Account statuses
const (
	AccountPending   = "pending"
	AccountActive    = "active"
	AccountRejected  = "rejected"
	AccountSuspended = "suspended"
)

// Application / school statuses
const (
	AppPending      = "pending"
	AppUnderReview  = "under_review"
	AppApproved     = "approved"
	AppRejected     = "rejected"
	AppSuspended    = "suspended"
	SchoolActive    = "active"
	SchoolSuspended = "suspended"
)

// ---- Users ---------------------------------------------------------------

type User struct {
	ID            uint    `gorm:"primaryKey" json:"id"`
	FullName      string  `gorm:"size:160;not null" json:"fullName"`
	Username      string  `gorm:"uniqueIndex;size:64;not null" json:"username"`
	Email         string  `gorm:"uniqueIndex;size:190;not null" json:"email"`
	PhoneNumber   string  `gorm:"size:32" json:"phoneNumber"`
	PasswordHash  string  `gorm:"size:255;not null" json:"-"`
	SchoolID      *uint   `gorm:"index" json:"schoolId"`
	School        *School `gorm:"foreignKey:SchoolID" json:"school,omitempty"`
	RoleID        uint    `gorm:"not null;index" json:"roleId"`
	Role          Role    `gorm:"foreignKey:RoleID" json:"role"`
	AccountStatus string  `gorm:"size:24;not null;default:pending;index" json:"accountStatus"`
	// Legacy-compat fields (Node User model): profile picture URL/path and
	// password-reset state. Reset token is stored only as its SHA-256 hash.
	ProfilePicture         string     `gorm:"type:text" json:"profilePicture"`
	Gender                 string     `gorm:"size:16" json:"gender"`
	PreferredLanguage      string     `gorm:"size:8;default:so" json:"preferredLanguage"`
	ResetPasswordTokenHash string     `gorm:"size:64;index" json:"-"`
	ResetPasswordExpiresAt *time.Time `json:"-"`
	// LUQMAAN login gating (additive, mirrors Node User fields).
	LoginEnabled   bool      `gorm:"not null;default:true" json:"loginEnabled"`
	SessionVersion int       `gorm:"not null;default:0" json:"sessionVersion"`
	LegacyID       string    `gorm:"size:64" json:"legacyId,omitempty"`
	BranchID       *uint     `gorm:"index" json:"branchId"`
	CreatedAt      time.Time `json:"createdAt"`
	UpdatedAt      time.Time `json:"updatedAt"`
}

// PublicUser is the safe API representation (no password hash).
func (u *User) PublicUser() map[string]interface{} {
	out := map[string]interface{}{
		"id": u.ID, "fullName": u.FullName, "username": u.Username, "email": u.Email,
		"phoneNumber": u.PhoneNumber, "schoolId": u.SchoolID, "roleId": u.RoleID,
		"role": u.Role.Name, "accountStatus": u.AccountStatus,
		"createdAt": u.CreatedAt, "updatedAt": u.UpdatedAt,
	}
	if u.School != nil {
		out["school"] = map[string]interface{}{
			"id": u.School.ID, "schoolName": u.School.SchoolName, "schoolSlug": u.School.SchoolSlug, "status": u.School.Status,
		}
	}
	return out
}

// ---- Schools (tenants) ----------------------------------------------------

type School struct {
	ID                 uint      `gorm:"primaryKey" json:"id"`
	SchoolName         string    `gorm:"size:200;not null" json:"schoolName"`
	SchoolSlug         string    `gorm:"uniqueIndex;size:120;not null" json:"schoolSlug"`
	SchoolAddress      string    `gorm:"size:300;not null" json:"schoolAddress"`
	Country            string    `gorm:"size:80;not null;index" json:"country"`
	AdministrativeArea string    `gorm:"size:120;index" json:"administrativeArea"`
	City               string    `gorm:"size:120;not null;index" json:"city"`
	SchoolPhoneNumber  string    `gorm:"size:32" json:"schoolPhoneNumber"`
	SchoolEmail        string    `gorm:"size:190" json:"schoolEmail"`
	OwnerUserID        uint      `gorm:"uniqueIndex;not null" json:"ownerUserId"`
	Status             string    `gorm:"size:24;not null;default:active;index" json:"status"`
	CreatedAt          time.Time `json:"createdAt"`
	UpdatedAt          time.Time `json:"updatedAt"`
}

type SchoolSetting struct {
	SchoolID uint   `gorm:"primaryKey" json:"schoolId"`
	Language string `gorm:"size:8;default:so" json:"language"`
	Timezone string `gorm:"size:64;default:Africa/Mogadishu" json:"timezone"`
	Currency string `gorm:"size:8;default:USD" json:"currency"`
}

// ---- Branches (multi-branch management) --------------------------------------

// Branch is a location of a school. Every branch belongs to exactly one school
// (tenant). Classes, teachers and academic records are scoped to a branch so a
// school can never see another school's branches and records never leak across
// branches of the same school except through explicit, validated reassignment.
type WhatsAppMessage struct {
	ID             uint      `gorm:"primaryKey" json:"id"`
	SchoolID       *uint     `json:"school_id"`
	RecipientPhone string    `gorm:"size:32;not null" json:"recipient_phone"`
	NotificationType string  `gorm:"size:64;not null" json:"notification_type"`
	RelatedID      string    `gorm:"size:64" json:"related_id"`
	Content        string    `gorm:"type:text" json:"content"`
	MessageID      string    `gorm:"size:128" json:"message_id"`
	Status         string    `gorm:"size:32;default:pending" json:"status"`
	Error          string    `gorm:"type:text" json:"error"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

type Branch struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	SchoolID    uint      `gorm:"not null;index:idx_branch_school_code,priority:1" json:"schoolId"`
	School      *School   `gorm:"foreignKey:SchoolID" json:"school,omitempty"`
	Name        string    `gorm:"size:160;not null" json:"name"`
	Code        string    `gorm:"size:64;not null;uniqueIndex:idx_branch_school_code,priority:2" json:"code"`
	Address     string    `gorm:"size:300" json:"address"`
	Phone       string    `gorm:"size:32" json:"phone"`
	Description string    `gorm:"size:500" json:"description"`
	IsActive    bool      `gorm:"not null;default:true;index" json:"isActive"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

// ---- Applications ---------------------------------------------------------

type SchoolApplication struct {
	ID                  uint       `gorm:"primaryKey" json:"id"`
	Reference           string     `gorm:"uniqueIndex;size:32;not null;index" json:"reference"`
	ApplicantUserID     uint       `gorm:"not null;index" json:"applicantUserId"`
	Applicant           *User      `gorm:"foreignKey:ApplicantUserID" json:"applicant,omitempty"`
	SchoolName          string     `gorm:"size:200;not null" json:"schoolName"`
	SchoolAddress       string     `gorm:"size:300;not null" json:"schoolAddress"`
	Country             string     `gorm:"size:80;not null;index" json:"country"`
	AdministrativeArea  string     `gorm:"size:120;index" json:"administrativeArea"`
	City                string     `gorm:"size:120;not null;index" json:"city"`
	SchoolPhoneNumber   string     `gorm:"size:32" json:"schoolPhoneNumber"`
	SchoolEmail         string     `gorm:"size:190" json:"schoolEmail"`
	Status              string     `gorm:"size:24;not null;default:pending;index" json:"status"`
	ReviewedBy          *uint      `gorm:"index" json:"reviewedBy"`
	ReviewedAt          *time.Time `json:"reviewedAt"`
	RejectionReason     string     `gorm:"size:1000" json:"rejectionReason"`
	ProvisionedSchoolID *uint      `gorm:"index" json:"provisionedSchoolId"`
	CreatedAt           time.Time  `json:"createdAt"`
	UpdatedAt           time.Time  `json:"updatedAt"`
}

// ---- Tenant-owned academic records (always carry school_id) ---------------

type Teacher struct {
	ID       uint   `gorm:"primaryKey" json:"id"`
	SchoolID uint   `gorm:"not null;index:idx_teacher_school_user,priority:1" json:"schoolId"`
	UserID   *uint  `gorm:"index:idx_teacher_school_user,priority:2" json:"userId"`
	Name     string `gorm:"size:160;not null" json:"name"`
	Phone    string `gorm:"size:32" json:"phone"`
	Email    string `gorm:"size:190" json:"email"`
	Subject  string `gorm:"size:120" json:"subject"`
	// Legacy Node Teachers model stored these two file references.
	ProfilePicture string    `gorm:"type:text" json:"profilePicture"`
	Certificate    string    `gorm:"type:text" json:"certificate"`
	LegacyID       string    `gorm:"size:64" json:"legacyId,omitempty"`
	BranchID       *uint     `gorm:"index" json:"branchId"`
	CreatedAt      time.Time `json:"createdAt"`
	UpdatedAt      time.Time `json:"updatedAt"`
}

type Class struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	SchoolID  uint      `gorm:"not null;index" json:"schoolId"`
	BranchID  *uint     `gorm:"index" json:"branchId"`
	Branch    *Branch   `gorm:"foreignKey:BranchID" json:"branch,omitempty"`
	Name      string    `gorm:"size:120;not null" json:"name"`
	Level     string    `gorm:"size:80" json:"level"`
	TeacherID *uint     `gorm:"index" json:"teacherId"`
	Teacher   *Teacher  `gorm:"foreignKey:TeacherID" json:"teacher,omitempty"`
	IsActive  bool      `gorm:"default:true" json:"isActive"`
	Shift     string    `gorm:"size:32;index" json:"shift"` // gelin-hore|gelin-dambe|habeen|""=unassigned
	LegacyID  string    `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type Student struct {
	ID           uint   `gorm:"primaryKey" json:"id"`
	SchoolID     uint   `gorm:"not null;index" json:"schoolId"`
	FullName     string `gorm:"size:200;not null" json:"fullName"`
	Age          *int   `json:"age"`
	Gender       string `gorm:"size:16" json:"gender"`
	ClassID      *uint  `gorm:"index" json:"classId"`
	Class        *Class `gorm:"foreignKey:ClassID" json:"class,omitempty"`
	MotherNumber string `gorm:"size:32" json:"motherNumber"`
	FatherNumber string `gorm:"size:32" json:"fatherNumber"`
	Status       string `gorm:"size:24;default:active" json:"status"`
	// Legacy Node Student carried an embedded fee {total, paid} object.
	// Money fields use NUMERIC(14,2) columns (see RoundMoney in utils).
	// The Go type stays float64 for JSON compatibility with the legacy
	// frontend; services round at every write boundary so stored values
	// are exact to the cent and cannot accumulate float drift.
	FeeTotal float64 `gorm:"type:numeric(14,2);not null;default:0" json:"feeTotal"`
	FeePaid  float64 `gorm:"type:numeric(14,2);not null;default:0" json:"feePaid"`
	// LUQMAAN student fields (additive).
	StudentCode             string     `gorm:"size:64;index" json:"studentCode"`
	EducationCategory       string     `gorm:"size:16;default:QURAN;index" json:"educationCategory"`
	RegistrationDate        *time.Time `json:"registrationDate"`
	GuardianName            string     `gorm:"size:160" json:"guardianName"`
	GuardianType            string     `gorm:"size:64" json:"guardianType"`
	GuardianPhone           string     `gorm:"size:32" json:"guardianPhone"`
	Address                 string     `gorm:"size:300" json:"address"`
	PreviousMadrasah        string     `gorm:"size:200" json:"previousMadrasah"`
	Notes                   string     `gorm:"type:text" json:"notes"`
	ProfileImage            string     `gorm:"size:500" json:"profileImage"`
	MonthlyFeeAmount        *float64   `gorm:"type:numeric(14,2)" json:"monthlyFeeAmount"`
	MonthlyFeeExempt        bool       `gorm:"not null;default:false" json:"monthlyFeeExempt"`
	MonthlyFeeEffectiveFrom *time.Time `json:"monthlyFeeEffectiveFrom"`
	IsActive                bool       `gorm:"not null;default:true;index" json:"isActive"`
	DeactivatedAt           *time.Time `json:"deactivatedAt"`
	QuranStatus             string     `gorm:"size:24;default:wada;index" json:"quranStatus"`
	QuranStartSurah         *int       `json:"quranStartSurah"`
	QuranStartAyah          *int       `json:"quranStartAyah"`
	HigaadStart             string     `gorm:"size:200" json:"higaadStart"`
	AssessmentActive        bool       `gorm:"not null;default:false" json:"assessmentActive"`
	AssessmentsJSON         string     `gorm:"type:text" json:"assessmentsJson"`
	LegacyID                string     `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt               time.Time  `json:"createdAt"`
	UpdatedAt               time.Time  `json:"updatedAt"`
}

type Attendance struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	SchoolID  uint      `gorm:"not null;index:idx_att_school_date_student,priority:1" json:"schoolId"`
	BranchID  *uint     `gorm:"index" json:"branchId"`
	StudentID uint      `gorm:"not null;index:idx_att_school_date_student,priority:3" json:"studentId"`
	ClassID   *uint     `gorm:"index" json:"classId"`
	TeacherID *uint     `gorm:"index" json:"teacherId"`
	Date      string    `gorm:"size:10;not null;index:idx_att_school_date_student,priority:2" json:"date"` // YYYY-MM-DD
	Status    string    `gorm:"size:16;not null" json:"status"`                                            // present|absent|late
	Note      string    `gorm:"size:500" json:"note"`
	LegacyID  string    `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// FlexibleString accepts JSON strings and numbers (and booleans) while
// remaining a string in storage and JSON responses. Some clients send numeric
// ayah ranges even though the model stores text, so binding must not reject them.
type FlexibleString string

func (s *FlexibleString) UnmarshalJSON(data []byte) error {
	data = bytes.TrimSpace(data)
	if string(data) == "null" {
		*s = ""
		return nil
	}
	if len(data) > 0 && data[0] == '"' {
		var str string
		if err := json.Unmarshal(data, &str); err != nil {
			return err
		}
		*s = FlexibleString(str)
		return nil
	}
	*s = FlexibleString(string(data))
	return nil
}

func (s FlexibleString) MarshalJSON() ([]byte, error) {
	return json.Marshal(string(s))
}

type QuranRecord struct {
	ID        uint           `gorm:"primaryKey" json:"id"`
	SchoolID  uint           `gorm:"not null;index" json:"schoolId"`
	BranchID  *uint          `gorm:"index" json:"branchId"`
	StudentID uint           `gorm:"not null;index" json:"studentId"`
	TeacherID *uint          `gorm:"index" json:"teacherId"`
	ClassID   *uint          `gorm:"index" json:"classId"`
	Surah     string         `gorm:"size:120;not null" json:"surah"`
	AyahFrom  FlexibleString `gorm:"size:32" json:"ayahFrom"`
	AyahTo    FlexibleString `gorm:"size:32" json:"ayahTo"`
	Type      string         `gorm:"size:32;default:sabaq" json:"type"` // sabaq|sabqi|manzil
	Notes     string         `gorm:"size:1000" json:"notes"`
	Date      string         `gorm:"size:10;not null;index" json:"date"`
	CreatedAt time.Time      `json:"createdAt"`
	UpdatedAt time.Time      `json:"updatedAt"`
}

// ---- Refresh-token sessions (rotation + reuse detection) ------------------
// Only the SHA-256 hash of the refresh token is stored. Tokens belong to a
// rotation "family": every refresh revokes the presented token and issues a
// successor in the same family. Presenting an already-revoked token is reuse
// (possible theft) and revokes the whole family.

type RefreshSession struct {
	ID         uint       `gorm:"primaryKey" json:"id"`
	UserID     uint       `gorm:"not null;index" json:"userId"`
	FamilyID   string     `gorm:"size:64;not null;index" json:"familyId"`
	TokenHash  string     `gorm:"size:64;uniqueIndex;not null" json:"-"`
	ExpiresAt  time.Time  `gorm:"not null;index" json:"expiresAt"`
	RevokedAt  *time.Time `gorm:"index" json:"revokedAt"`
	ReplacedBy *uint      `json:"replacedBy"`
	IP         string     `gorm:"size:64" json:"ip"`
	UserAgent  string     `gorm:"size:255" json:"userAgent"`
	CreatedAt  time.Time  `json:"createdAt"`
	UpdatedAt  time.Time  `json:"updatedAt"`
}

// RevokedAccessToken records access-token JTIs that have been invalidated
// before their natural expiry (e.g. on logout). Checked by the auth middleware
// on every authenticated request so a logged-out access token is rejected
// immediately instead of waiting for JWT expiry.
type RevokedAccessToken struct {
	JTI       string    `gorm:"size:64;primaryKey" json:"jti"`
	UserID    uint      `gorm:"not null;index" json:"userId"`
	RevokedAt time.Time `gorm:"not null" json:"revokedAt"`
	ExpiresAt time.Time `gorm:"not null;index" json:"expiresAt"`
	CreatedAt time.Time `json:"createdAt"`
}

// ---- Email outbox (transactional notifications with retry) ----------------

const (
	OutboxPending = "pending"
	OutboxSent    = "sent"
	OutboxFailed  = "failed"
)

type OutboxEmail struct {
	ID          uint       `gorm:"primaryKey" json:"id"`
	ToEmail     string     `gorm:"size:190;not null;index" json:"toEmail"`
	Subject     string     `gorm:"size:255;not null" json:"subject"`
	Body        string     `gorm:"type:text;not null" json:"body"`
	Event       string     `gorm:"size:64;not null;index" json:"event"`
	Status      string     `gorm:"size:16;not null;default:pending;index" json:"status"`
	Attempts    int        `gorm:"not null;default:0" json:"attempts"`
	LastError   string     `gorm:"type:text" json:"lastError"`
	UserID      *uint      `gorm:"index" json:"userId"`
	SchoolID    *uint      `gorm:"index" json:"schoolId"`
	NextRetryAt *time.Time `gorm:"index" json:"nextRetryAt"`
	SentAt      *time.Time `json:"sentAt"`
	CreatedAt   time.Time  `gorm:"index" json:"createdAt"`
	UpdatedAt   time.Time  `json:"updatedAt"`
}

// ---- Audit ----------------------------------------------------------------

type AuditLog struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	ActorUserID *uint     `gorm:"index" json:"actorUserId"`
	SchoolID    *uint     `gorm:"index" json:"schoolId"`
	Action      string    `gorm:"size:80;not null;index" json:"action"`
	EntityType  string    `gorm:"size:80" json:"entityType"`
	EntityID    string    `gorm:"size:64" json:"entityId"`
	Details     string    `gorm:"type:text" json:"details"`
	IP          string    `gorm:"size:64" json:"ip"`
	CreatedAt   time.Time `gorm:"index" json:"createdAt"`
}
