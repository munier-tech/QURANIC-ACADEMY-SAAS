package models

import "time"

// This file holds the school-management entities that used to live in the
// Node/Mongo backend (see docs/consolidation-audit.md). They were migrated
// into Go so there is ONE backend and ONE PostgreSQL database.
//
// Conventions used in every struct below:
//   - SchoolID is the tenant column. Every query must filter by it.
//   - LegacyID stores the old Mongo ObjectId. It is empty for records created
//     by the Go API and set only by the migration tool, which makes the
//     migration safe to re-run (it skips rows that already have that id).
//     Uniqueness is a partial unique index (legacy_id <> '') created in
//     database.Migrate, so the many Go-created rows with LegacyID='' never
//     collide with each other.
//   - IDs are boring auto-increment numbers. The legacy HTTP layer renders
//     them to clients as string "_id" values, exactly like Mongo did.
//   - Money fields use PostgreSQL NUMERIC(14,2) columns. The Go type stays
//     float64 for JSON compatibility with the legacy frontend, so services
//     must round every money write with utils.RoundMoney (see utils.go).
//     Non-money floats (exam marks, Quran pages) intentionally stay plain
//     float64 because they are legitimately fractional.

// TeacherClass links a Teacher profile to the classes they teach.
// The legacy app called this list "assignedClasses" on the teacher.
type TeacherClass struct {
	TeacherID uint `gorm:"primaryKey" json:"teacherId"`
	ClassID   uint `gorm:"primaryKey" json:"classId"`
}

// Subject is a school subject (legacy /api/subjects).
type Subject struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	SchoolID  uint      `gorm:"not null;uniqueIndex:idx_subject_school_name,priority:1;index" json:"schoolId"`
	Name      string    `gorm:"size:160;not null;uniqueIndex:idx_subject_school_name,priority:2" json:"name"`
	Code      string    `gorm:"size:64" json:"code"`
	TeacherID *uint     `gorm:"index" json:"teacherId"`
	LegacyID  string    `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// Exam is one student's mark in one subject (legacy /api/exams).
// TeacherID may point at a Teacher profile or stay nil when the legacy
// client recorded the acting user's id instead.
type Exam struct {
	ID            uint      `gorm:"primaryKey" json:"id"`
	SchoolID      uint      `gorm:"not null;index" json:"schoolId"`
	BranchID      *uint     `gorm:"index" json:"branchId"`
	StudentID     uint      `gorm:"not null;index" json:"studentId"`
	ClassID       *uint     `gorm:"index" json:"classId"`
	TeacherID     *uint     `gorm:"index" json:"teacherId"`
	TeacherUserID *uint     `gorm:"index" json:"teacherUserId"`
	SubjectID     *uint     `gorm:"index" json:"subjectId"`
	ExamType      string    `gorm:"size:32;not null" json:"examType"` // mid-term|final|quiz|assignment
	Date          time.Time `gorm:"not null;index" json:"date"`
	TotalMarks    float64   `gorm:"not null" json:"totalMarks"`
	ObtainedMarks float64   `gorm:"not null" json:"obtainedMarks"`
	AcademicYear  string    `gorm:"size:16;index" json:"academicYear"` // e.g. "2025/2026"
	LegacyID      string    `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt     time.Time `json:"createdAt"`
	UpdatedAt     time.Time `json:"updatedAt"`
}

// DisciplineRecord is a behaviour note about a student (legacy /api/discipline).
type DisciplineRecord struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	SchoolID  uint      `gorm:"not null;index" json:"schoolId"`
	BranchID  *uint     `gorm:"index" json:"branchId"`
	StudentID uint      `gorm:"not null;index" json:"studentId"`
	Date      time.Time `gorm:"index" json:"date"`
	Issue     string    `gorm:"size:500" json:"issue"`
	Reason    string    `gorm:"size:1000" json:"reason"`
	Type      string    `gorm:"size:120" json:"type"`
	Note      string    `gorm:"type:text" json:"note"`
	LegacyID  string    `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// HealthRecord is a student health visit (legacy /api/health).
// The legacy frontend sends condition/treated/note; the old Mongoose schema
// named the fields differently and silently dropped them. Go stores what
// the frontend actually sends.
type HealthRecord struct {
	ID           uint      `gorm:"primaryKey" json:"id"`
	SchoolID     uint      `gorm:"not null;index" json:"schoolId"`
	StudentID    uint      `gorm:"not null;index" json:"studentId"`
	Date         time.Time `gorm:"index" json:"date"`
	Condition    string    `gorm:"size:500" json:"condition"`
	Treated      bool      `gorm:"not null;default:false" json:"treated"`
	Notes        string    `gorm:"type:text" json:"notes"`
	HealthStatus string    `gorm:"size:64;default:normal" json:"healthStatus"`
	LegacyID     string    `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt    time.Time `json:"createdAt"`
	UpdatedAt    time.Time `json:"updatedAt"`
}

// TeacherAttendance is one teacher's attendance on one day (legacy /api/teachersAttendance).
type TeacherAttendance struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	SchoolID  uint      `gorm:"not null;index" json:"schoolId"`
	TeacherID uint      `gorm:"not null;index" json:"teacherId"`
	Date      time.Time `gorm:"not null;index" json:"date"`
	Status    string    `gorm:"size:16;not null;default:present" json:"status"` // present|absent|late
	Note      string    `gorm:"size:500" json:"note"`
	LegacyID  string    `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// FeeRecord is one student's monthly fee (legacy /api/fees).
// A row is unique per student + month + year (the legacy upsert rule).
type FeeRecord struct {
	ID           uint       `gorm:"primaryKey" json:"id"`
	SchoolID     uint       `gorm:"not null;uniqueIndex:idx_fee_student_month,priority:1;index" json:"schoolId"`
	BranchID     *uint      `gorm:"index" json:"branchId"`
	StudentID    uint       `gorm:"not null;uniqueIndex:idx_fee_student_month,priority:2;index" json:"studentId"`
	ClassID      *uint      `gorm:"index" json:"classId"`
	Month        int        `gorm:"not null;uniqueIndex:idx_fee_student_month,priority:3" json:"month"`
	Year         int        `gorm:"not null;uniqueIndex:idx_fee_student_month,priority:4" json:"year"`
	Amount       float64    `gorm:"type:numeric(14,2);not null;default:0" json:"amount"`
	PaidAmount   float64    `gorm:"type:numeric(14,2);not null;default:0" json:"paidAmount"`
	Currency     string     `gorm:"size:16;default:USD" json:"currency"`
	ExchangeRate float64    `gorm:"not null;default:1" json:"exchangeRate"`
	IsVoided     bool       `gorm:"not null;default:false" json:"isVoided"`
	Paid         bool       `gorm:"not null;default:false;index" json:"paid"`
	Status       string     `gorm:"size:16;default:pending" json:"status"` // pending|paid|partial
	DueDate      *time.Time `json:"dueDate"`
	PaidDate     *time.Time `json:"paidDate"`
	Note         string     `gorm:"size:500" json:"note"`
	CreatedBy    *uint      `gorm:"index" json:"createdBy"`
	LegacyID     string     `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt    time.Time  `json:"createdAt"`
	UpdatedAt    time.Time  `json:"updatedAt"`
}

// FamilyFeeStudent is one student covered by a family fee.
type FamilyFeeStudent struct {
	FamilyFeeID uint `gorm:"primaryKey" json:"familyFeeId"`
	StudentID   uint `gorm:"primaryKey" json:"studentId"`
}

// FamilyFee charges one family (several students) a single monthly amount.
// Implements the shape the legacy controller/frontend used (students list,
// totalAmount, paidAmount); see the audit doc note about the old schema.
type FamilyFee struct {
	ID            uint       `gorm:"primaryKey" json:"id"`
	SchoolID      uint       `gorm:"not null;index" json:"schoolId"`
	FamilyName    string     `gorm:"size:200;index" json:"familyName"`
	Month         int        `gorm:"not null;index" json:"month"`
	Year          int        `gorm:"not null;index" json:"year"`
	TotalAmount   float64    `gorm:"type:numeric(14,2);not null;default:0" json:"totalAmount"`
	PaidAmount    float64    `gorm:"type:numeric(14,2);not null;default:0" json:"paidAmount"`
	Paid          bool       `gorm:"not null;default:false" json:"paid"`
	Status        string     `gorm:"size:16;default:pending" json:"status"`
	DueDate       *time.Time `json:"dueDate"`
	PaidDate      *time.Time `json:"paidDate"`
	Note          string     `gorm:"size:500" json:"note"`
	PaymentMethod string     `gorm:"size:32;default:cash" json:"paymentMethod"`
	CreatedBy     *uint      `gorm:"index" json:"createdBy"`
	Students      []Student  `gorm:"many2many:family_fee_students" json:"-"`
	LegacyID      string     `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt     time.Time  `json:"createdAt"`
	UpdatedAt     time.Time  `json:"updatedAt"`
}

// Salary is one teacher's monthly salary (legacy /api/salaries).
// TotalAmount is always computed on the server: amount + bonus - deductions.
type Salary struct {
	ID          uint       `gorm:"primaryKey" json:"id"`
	SchoolID    uint       `gorm:"not null;index" json:"schoolId"`
	TeacherID   uint       `gorm:"not null;uniqueIndex:idx_salary_teacher_month,priority:2;index" json:"teacherId"`
	Amount      float64    `gorm:"type:numeric(14,2);not null;default:0" json:"amount"`
	Bonus       float64    `gorm:"type:numeric(14,2);not null;default:0" json:"bonus"`
	Deductions  float64    `gorm:"type:numeric(14,2);not null;default:0" json:"deductions"`
	TotalAmount float64    `gorm:"type:numeric(14,2);not null;default:0" json:"totalAmount"`
	Month       int        `gorm:"not null;uniqueIndex:idx_salary_teacher_month,priority:3" json:"month"`
	Year        int        `gorm:"not null;uniqueIndex:idx_salary_teacher_month,priority:4" json:"year"`
	Paid        bool       `gorm:"not null;default:false" json:"paid"`
	PaidDate    *time.Time `json:"paidDate"`
	Note        string     `gorm:"size:500" json:"note"`
	CreatedBy   *uint      `gorm:"index" json:"createdBy"`
	LegacyID    string     `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt   time.Time  `json:"createdAt"`
	UpdatedAt   time.Time  `json:"updatedAt"`
}

// FinanceRecord is one school's finance summary for one month, plus any
// manual rows the owner adds (legacy /api/finance).
// The auto-generated row (IsAutoGenerated=true) is unique per month and is
// RECOMPUTED from fee/salary/family-fee rows — the Node code mutated it
// incrementally and drifted; recomputing keeps the same outward numbers.
type FinanceRecord struct {
	ID                uint      `gorm:"primaryKey" json:"id"`
	SchoolID          uint      `gorm:"not null;index" json:"schoolId"`
	Date              time.Time `gorm:"index" json:"date"`
	Month             int       `gorm:"not null;index" json:"month"`
	Year              int       `gorm:"not null;index" json:"year"`
	Income            float64   `gorm:"type:numeric(14,2);not null;default:0" json:"income"`
	Expenses          float64   `gorm:"type:numeric(14,2);not null;default:0" json:"expenses"`
	Debt              float64   `gorm:"type:numeric(14,2);not null;default:0" json:"debt"`
	IsAutoGenerated   bool      `gorm:"not null;default:false" json:"isAutoGenerated"`
	PaidFeesCount     int       `gorm:"not null;default:0" json:"paidFeesCount"`
	PaidSalariesCount int       `gorm:"not null;default:0" json:"paidSalariesCount"`
	UnpaidFeesCount   int       `gorm:"not null;default:0" json:"unpaidFeesCount"`
	LastUpdated       time.Time `json:"lastUpdated"`
	LegacyID          string    `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt         time.Time `json:"createdAt"`
	UpdatedAt         time.Time `json:"updatedAt"`
}

// HalaqaStudent is one student in a halaqa (Quran circle group).
type HalaqaStudent struct {
	HalaqaID  uint `gorm:"primaryKey" json:"halaqaId"`
	StudentID uint `gorm:"primaryKey" json:"studentId"`
}

// Halaqa is a Quran circle group owned by one teacher user (legacy /api/halaqas).
// OwnerID is the teacher USER id — legacy ownership checks compare against it.
type Halaqa struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	SchoolID  uint      `gorm:"not null;index" json:"schoolId"`
	Name      string    `gorm:"size:200;not null;index" json:"name"`
	ClassID   *uint     `gorm:"index" json:"classId"`
	TeacherID *uint     `gorm:"index" json:"teacherId"` // Teacher profile id
	OwnerID   *uint     `gorm:"index" json:"ownerId"`   // owning user id (teacher isolation)
	Students  []Student `gorm:"many2many:halaqa_students" json:"-"`
	LegacyID  string    `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// DailyQuranRecord is one student's daily Quran lesson result
// (legacy /api/dailyQuran). Status uses the legacy Somali vocabulary:
// "gartay" (passed), "garan waayay" (failed), "majoogo" (absent),
// plus present/absent/late. This is separate from QuranRecord above, which
// holds sabaq/sabqi/manzil entries for the newer school pages.
type DailyQuranRecord struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	SchoolID  uint      `gorm:"not null;index" json:"schoolId"`
	BranchID  *uint     `gorm:"index" json:"branchId"`
	StudentID uint      `gorm:"not null;index" json:"studentId"`
	ClassID   *uint     `gorm:"index" json:"classId"`
	HalaqaID  *uint     `gorm:"index" json:"halaqaId"`
	Date      time.Time `gorm:"not null;index" json:"date"`
	Status    string    `gorm:"size:24;not null;default:majoogo;index" json:"status"`
	Surah     string    `gorm:"size:200" json:"surah"`
	FromVerse string    `gorm:"size:64" json:"fromVerse"`
	ToVerse   string    `gorm:"size:64" json:"toVerse"`
	Pages     float64   `gorm:"not null;default:0" json:"pages"`
	Notes     string    `gorm:"type:text" json:"notes"`
	LegacyID  string    `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// LessonRecord covers the two legacy lesson books (legacy /api/lesson-records):
//   - Type "quran":  class-based Quran lessons (Quran* columns filled)
//   - Type "subcis": halaqa-based Subci lessons (Subci* columns filled)
//
// Per-student performances were an embedded array in Mongo; here they are
// one JSON text column (PerformancesJSON) holding the exact same objects.
type LessonRecord struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	SchoolID  uint      `gorm:"not null;index" json:"schoolId"`
	BranchID  *uint     `gorm:"index" json:"branchId"`
	Type      string    `gorm:"size:16;not null;index" json:"type"` // quran | subcis
	Date      time.Time `gorm:"index" json:"date"`
	StudentID *uint     `gorm:"index" json:"studentId"`
	ClassID   *uint     `gorm:"index" json:"classId"`
	HalaqaID  *uint     `gorm:"index" json:"halaqaId"`
	TeacherID *uint     `gorm:"index" json:"teacherId"`
	// Quran lesson fields
	DailyLessonHint string `gorm:"size:500" json:"dailyLessonHint"`
	CurrentSurah    string `gorm:"size:200" json:"currentSurah"`
	Taxdiid         string `gorm:"size:200" json:"taxdiid"`
	StudentStatus   string `gorm:"size:64" json:"studentStatus"`
	// Subci lesson fields
	StartingSurah string `gorm:"size:200" json:"startingSurah"`
	// Shared
	Notes            string    `gorm:"type:text" json:"notes"`
	TopicsJSON       string    `gorm:"type:text" json:"topicsJson"`       // JSON array of strings
	PerformancesJSON string    `gorm:"type:text" json:"performancesJson"` // JSON: studentPerformances
	LegacyID         string    `gorm:"size:64" json:"legacyId,omitempty"`
	CreatedAt        time.Time `json:"createdAt"`
	UpdatedAt        time.Time `json:"updatedAt"`
}
