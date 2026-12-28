package models

import "time"

// Additional tenant-owned models backing the genuine LUQMAAN modules that
// were integrated into Quranic Academy (settings, academic years, payment
// accounts/expenses, activities, the standard + monthly exam modules,
// holidays, higaad, quran completion/stopped, tasks, student subjects,
// fee payments/exemptions/appointments and login devices). Every table is
// additive: existing tables and rows are untouched.

type AcademicYear struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	SchoolID  uint      `gorm:"not null;uniqueIndex:idx_ay_school_name,priority:1;index" json:"schoolId"`
	Name      string    `gorm:"size:32;not null;uniqueIndex:idx_ay_school_name,priority:2" json:"name"`
	StartDate time.Time `gorm:"not null;index" json:"startDate"`
	EndDate   time.Time `gorm:"not null" json:"endDate"`
	IsActive  bool      `gorm:"not null;default:false;index" json:"isActive"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type PaymentAccount struct {
	ID             uint      `gorm:"primaryKey" json:"id"`
	SchoolID       uint      `gorm:"not null;index" json:"schoolId"`
	Name           string    `gorm:"size:160;not null" json:"name"`
	Currency       string    `gorm:"size:16;not null" json:"currency"`
	Provider       string    `gorm:"size:120" json:"provider"`
	Branch         string    `gorm:"size:120" json:"branch"`
	AccountNumber  string    `gorm:"size:120" json:"accountNumber"`
	Description    string    `gorm:"size:300" json:"description"`
	OpeningBalance float64   `gorm:"type:numeric(14,2);not null;default:0" json:"openingBalance"`
	IsActive       bool      `gorm:"not null;default:true;index" json:"isActive"`
	CreatedBy      *uint     `gorm:"index" json:"createdBy"`
	UpdatedBy      *uint     `gorm:"index" json:"updatedBy"`
	CreatedAt      time.Time `json:"createdAt"`
	UpdatedAt      time.Time `json:"updatedAt"`
}

type ExchangeRate struct {
	ID            uint      `gorm:"primaryKey" json:"id"`
	SchoolID      uint      `gorm:"not null;index" json:"schoolId"`
	Currency      string    `gorm:"size:16;not null;index" json:"currency"`
	RatePerUsd    float64   `gorm:"not null;default:1" json:"ratePerUsd"`
	EffectiveDate time.Time `gorm:"not null;index" json:"effectiveDate"`
	CreatedBy     *uint     `gorm:"index" json:"createdBy"`
	CreatedAt     time.Time `json:"createdAt"`
	UpdatedAt     time.Time `json:"updatedAt"`
}

type CurrencyConfig struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	SchoolID  uint      `gorm:"not null;uniqueIndex:idx_curr_school_code,priority:1" json:"schoolId"`
	Code      string    `gorm:"size:16;not null;uniqueIndex:idx_curr_school_code,priority:2" json:"code"`
	Name      string    `gorm:"size:160;not null" json:"name"`
	Providers string    `gorm:"type:text" json:"providers"` // JSON array of strings
	IsActive  bool      `gorm:"not null;default:true" json:"isActive"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type Expense struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	SchoolID    uint      `gorm:"not null;index" json:"schoolId"`
	AccountID   uint      `gorm:"not null;index" json:"accountId"`
	Currency    string    `gorm:"size:16;not null" json:"currency"`
	Amount      float64   `gorm:"type:numeric(14,2);not null;default:0" json:"amount"`
	Category    string    `gorm:"size:64;not null" json:"category"`
	Date        time.Time `gorm:"not null;index" json:"date"`
	Description string    `gorm:"size:500" json:"description"`
	IsVoided    bool      `gorm:"not null;default:false" json:"isVoided"`
	VoidedBy    *uint     `gorm:"index" json:"voidedBy"`
	VoidNote    string    `gorm:"size:300" json:"voidNote"`
	CreatedBy   *uint     `gorm:"index" json:"createdBy"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

// SystemSetting stores per-school settings blobs (language, school profile,
// exam settings, monthly-exam grading...) under a key.
type SystemSetting struct {
	ID              uint      `gorm:"primaryKey" json:"id"`
	SchoolID        uint      `gorm:"not null;uniqueIndex:idx_setting_school_key,priority:1" json:"schoolId"`
	Key             string    `gorm:"size:64;not null;uniqueIndex:idx_setting_school_key,priority:2" json:"key"`
	DefaultLanguage string    `gorm:"size:8;default:so" json:"defaultLanguage"`
	ProfileJSON     string    `gorm:"type:text" json:"profileJson"`
	SettingsJSON    string    `gorm:"type:text" json:"settingsJson"`
	CreatedAt       time.Time `json:"createdAt"`
	UpdatedAt       time.Time `json:"updatedAt"`
}

type ActivityCategory struct {
	ID             uint      `gorm:"primaryKey" json:"id"`
	SchoolID       uint      `gorm:"not null;index" json:"schoolId"`
	Name           string    `gorm:"size:160;not null" json:"name"`
	NormalizedName string    `gorm:"size:160;index" json:"normalizedName"`
	IsActive       bool      `gorm:"not null;default:true" json:"isActive"`
	CreatedAt      time.Time `json:"createdAt"`
	UpdatedAt      time.Time `json:"updatedAt"`
}

type Activity struct {
	ID               uint      `gorm:"primaryKey" json:"id"`
	SchoolID         uint      `gorm:"not null;index" json:"schoolId"`
	BranchID         *uint     `gorm:"index" json:"branchId"`
	ClassID          uint      `gorm:"not null;index" json:"classId"`
	Date             time.Time `gorm:"not null;index" json:"date"`
	CategoryID       uint      `gorm:"not null;index" json:"categoryId"`
	Description      string    `gorm:"type:text;not null" json:"description"`
	ImageURL         *string   `gorm:"size:500" json:"imageUrl"`
	ImagePublicID    *string   `gorm:"size:300" json:"imagePublicId"`
	CreatedBy        uint      `gorm:"not null;index" json:"createdBy"`
	TeacherProfileID *uint     `gorm:"index" json:"teacherProfileId"`
	CreatedByName    string    `gorm:"size:160;not null" json:"createdByName"`
	CreatorRole      string    `gorm:"size:32;not null" json:"creatorRole"`
	SubmissionKey    string    `gorm:"size:120;index" json:"submissionKey"`
	CreatedAt        time.Time `json:"createdAt"`
	UpdatedAt        time.Time `json:"updatedAt"`
}

// Term is an academic term (Backend Term).
type Term struct {
	ID               uint      `gorm:"primaryKey" json:"id"`
	SchoolID         uint      `gorm:"not null;index" json:"schoolId"`
	Name             string    `gorm:"size:160;not null" json:"name"`
	AcademicYearID   *uint     `gorm:"index" json:"academicYearId"`
	AcademicYearName *string   `gorm:"size:32" json:"academicYearName"`
	IsActive         bool      `gorm:"not null;default:true" json:"isActive"`
	Order            int       `gorm:"not null;default:0" json:"order"`
	PayloadJSON      string    `gorm:"type:text" json:"-"`
	CreatedAt        time.Time `json:"createdAt"`
	UpdatedAt        time.Time `json:"updatedAt"`
}

type ExamFormat struct {
	ID               uint      `gorm:"primaryKey" json:"id"`
	SchoolID         uint      `gorm:"not null;index" json:"schoolId"`
	SubjectID        uint      `gorm:"not null;index" json:"subjectId"`
	SubjectName      string    `gorm:"size:160" json:"subjectName"`
	AcademicYearID   *uint     `gorm:"index" json:"academicYearId"`
	AcademicYearName *string   `gorm:"size:32" json:"academicYearName"`
	MaxMarks         float64   `gorm:"not null;default:100" json:"maxMarks"`
	TermID           *uint     `gorm:"index" json:"termId"`
	TermName         *string   `gorm:"size:160" json:"termName"`
	IsActive         bool      `gorm:"not null;default:true" json:"isActive"`
	PayloadJSON      string    `gorm:"type:text" json:"-"`
	CreatedAt        time.Time `json:"createdAt"`
	UpdatedAt        time.Time `json:"updatedAt"`
}

// ModuleExam is the standard-exam module record (separate from the legacy
// per-student Exam marks table).
type ModuleExam struct {
	ID             uint      `gorm:"primaryKey" json:"id"`
	SchoolID       uint      `gorm:"not null;index" json:"schoolId"`
	Name           string    `gorm:"size:200" json:"name"`
	DisplayName    string    `gorm:"size:200" json:"displayName"`
	StudentID      *uint     `gorm:"index" json:"studentId"`
	ClassID        *uint     `gorm:"index" json:"classId"`
	ClassesJSON    string    `gorm:"type:text" json:"classesJson"`
	TeacherID      *uint     `gorm:"index" json:"teacherId"`
	SubjectID      *uint     `gorm:"index" json:"subjectId"`
	ExamType       string    `gorm:"size:32;default:mid-term" json:"examType"`
	Type           string    `gorm:"size:32;default:written" json:"type"`
	Date           time.Time `gorm:"index" json:"date"`
	TotalMarks     *float64  `json:"totalMarks"`
	ObtainedMarks  *float64  `json:"obtainedMarks"`
	Blank          float64   `gorm:"not null;default:0" json:"blank"`
	AcademicYear   *string   `gorm:"size:32" json:"academicYear"`
	AcademicYearID *uint     `gorm:"index" json:"academicYearId"`
	TermID         *uint     `gorm:"index" json:"termId"`
	TermName       *string   `gorm:"size:160" json:"termName"`
	Status         string    `gorm:"size:32;default:draft;index" json:"status"`
	Published      bool      `gorm:"not null;default:false" json:"published"`
	StudentsJSON   string    `gorm:"type:text" json:"studentsJson"`
	PayloadJSON    string    `gorm:"type:text" json:"-"`
	CreatedAt      time.Time `json:"createdAt"`
	UpdatedAt      time.Time `json:"updatedAt"`
}

type ModuleExamResult struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	SchoolID  uint      `gorm:"not null;index" json:"schoolId"`
	BranchID  *uint     `gorm:"index" json:"branchId"`
	ExamID    uint      `gorm:"not null;uniqueIndex:idx_mer_exam_student,priority:1;index" json:"examId"`
	StudentID uint      `gorm:"not null;uniqueIndex:idx_mer_exam_student,priority:2" json:"studentId"`
	ClassID   uint      `gorm:"not null" json:"classId"`
	Marks     *float64  `json:"marks"`
	Status    string    `gorm:"size:32;default:present" json:"status"`
	Notes     string    `gorm:"size:500" json:"notes"`
	Published bool      `gorm:"not null;default:false" json:"published"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type MonthlyExam struct {
	ID             uint      `gorm:"primaryKey" json:"id"`
	SchoolID       uint      `gorm:"not null;index" json:"schoolId"`
	Name           string    `gorm:"size:200;not null" json:"name"`
	AcademicYearID uint      `gorm:"not null;index" json:"academicYearId"`
	StartDate      time.Time `gorm:"not null" json:"startDate"`
	EndDate        time.Time `gorm:"not null" json:"endDate"`
	Session        string    `gorm:"size:32;default:all" json:"session"`
	IsActive       bool      `gorm:"not null;default:true" json:"isActive"`
	CreatedBy      *uint     `gorm:"index" json:"createdBy"`
	PayloadJSON    string    `gorm:"type:text" json:"-"`
	CreatedAt      time.Time `json:"createdAt"`
	UpdatedAt      time.Time `json:"updatedAt"`
}

type MonthlyExamClass struct {
	ID         uint      `gorm:"primaryKey" json:"id"`
	SchoolID   uint      `gorm:"not null;index" json:"schoolId"`
	ExamID     uint      `gorm:"not null;uniqueIndex:idx_mec_exam_class,priority:1" json:"examId"`
	ClassID    uint      `gorm:"not null;uniqueIndex:idx_mec_exam_class,priority:2" json:"classId"`
	AssignedAt time.Time `gorm:"not null" json:"assignedAt"`
}

type MonthlyExamRecord struct {
	ID         uint      `gorm:"primaryKey" json:"id"`
	SchoolID   uint      `gorm:"not null;index" json:"schoolId"`
	BranchID   *uint     `gorm:"index" json:"branchId"`
	ExamID     uint      `gorm:"not null;uniqueIndex:idx_mer2_exam_student,priority:1" json:"examId"`
	StudentID  uint      `gorm:"not null;uniqueIndex:idx_mer2_exam_student,priority:2" json:"studentId"`
	ClassID    *uint     `gorm:"index" json:"classId"`
	Date       time.Time `gorm:"not null;index" json:"date"`
	Attendance string    `gorm:"size:32;default:Xaadir" json:"attendance"`
	Change     float64   `gorm:"not null;default:0" json:"change"`
	Tajweed    float64   `gorm:"not null;default:0" json:"tajweed"`
	Tawaqquf   float64   `gorm:"not null;default:0" json:"tawaqquf"`
	Grade      float64   `gorm:"not null;default:0" json:"grade"`
	Completed  bool      `gorm:"not null;default:false" json:"completed"`
	CreatedBy  *uint     `gorm:"index" json:"createdBy"`
	UpdatedBy  *uint     `gorm:"index" json:"updatedBy"`
	CreatedAt  time.Time `json:"createdAt"`
	UpdatedAt  time.Time `json:"updatedAt"`
}

type Holiday struct {
	ID               uint      `gorm:"primaryKey" json:"id"`
	SchoolID         uint      `gorm:"not null;index" json:"schoolId"`
	Name             string    `gorm:"size:200;not null" json:"name"`
	Type             string    `gorm:"size:64;not null" json:"type"`
	AcademicYearID   uint      `gorm:"not null;index" json:"academicYearId"`
	Duration         string    `gorm:"size:32;not null" json:"duration"`
	StartDate        time.Time `gorm:"not null;index" json:"startDate"`
	EndDate          time.Time `gorm:"not null" json:"endDate"`
	ReturnDate       time.Time `gorm:"not null" json:"returnDate"`
	Scope            string    `gorm:"size:32;default:madarasa" json:"scope"`
	ClassesJSON      string    `gorm:"type:text" json:"classesJson"`
	IsActive         bool      `gorm:"not null;default:true" json:"isActive"`
	CreatedBy        *uint     `gorm:"index" json:"createdBy"`
	RegistrationDate time.Time `gorm:"not null" json:"registrationDate"`
	PayloadJSON      string    `gorm:"type:text" json:"-"`
	CreatedAt        time.Time `json:"createdAt"`
	UpdatedAt        time.Time `json:"updatedAt"`
}

type HigaadLearningPoint struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	SchoolID  uint      `gorm:"not null;uniqueIndex:idx_hlp_school_name,priority:1" json:"schoolId"`
	Name      string    `gorm:"size:200;not null;uniqueIndex:idx_hlp_school_name,priority:2" json:"name"`
	Order     int       `gorm:"not null;default:0" json:"order"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type HigaadRecord struct {
	ID                uint      `gorm:"primaryKey" json:"id"`
	SchoolID          uint      `gorm:"not null;index" json:"schoolId"`
	BranchID          *uint     `gorm:"index" json:"branchId"`
	ClassID           uint      `gorm:"not null;uniqueIndex:idx_hgr_school_class_date,priority:1" json:"classId"`
	Date              time.Time `gorm:"not null;uniqueIndex:idx_hgr_school_class_date,priority:2;index" json:"date"`
	StartingPointID   *uint     `gorm:"index" json:"startingPointId"`
	EndingPointID     *uint     `gorm:"index" json:"endingPointId"`
	StartingPointText string    `gorm:"size:200" json:"startingPointText"`
	EndingPointText   string    `gorm:"size:200" json:"endingPointText"`
	AssessmentsJSON   string    `gorm:"type:text;not null" json:"assessmentsJson"`
	TeacherID         *uint     `gorm:"index" json:"teacherId"`
	CreatedAt         time.Time `json:"createdAt"`
	UpdatedAt         time.Time `json:"updatedAt"`
}

type HigaadTahdiid struct {
	ID               uint       `gorm:"primaryKey" json:"id"`
	SchoolID         uint       `gorm:"not null;index" json:"schoolId"`
	BranchID         *uint      `gorm:"index" json:"branchId"`
	Type             string     `gorm:"size:16;not null;index" json:"type"`
	ClassID          uint       `gorm:"not null;index" json:"classId"`
	StudentID        *uint      `gorm:"index" json:"studentId"`
	Date             *time.Time `gorm:"index" json:"date"`
	CurrentPointID   *uint      `gorm:"index" json:"currentPointId"`
	TargetPointID    *uint      `gorm:"index" json:"targetPointId"`
	CurrentPointText string     `gorm:"size:200;not null" json:"currentPointText"`
	TargetPointText  string     `gorm:"size:200;not null" json:"targetPointText"`
	Status           string     `gorm:"size:32;default:SOCDA;index" json:"status"`
	TeacherID        *uint      `gorm:"index" json:"teacherId"`
	CreatedAt        time.Time  `json:"createdAt"`
	UpdatedAt        time.Time  `json:"updatedAt"`
}

type QuranCompletion struct {
	ID                  uint      `gorm:"primaryKey" json:"id"`
	SchoolID            uint      `gorm:"not null;index" json:"schoolId"`
	BranchID            *uint     `gorm:"index" json:"branchId"`
	StudentID           uint      `gorm:"not null;uniqueIndex:idx_qc_school_student,priority:1" json:"studentId"`
	ClassID             uint      `gorm:"not null" json:"classId"`
	CompletionDate      time.Time `gorm:"not null;index" json:"completionDate"`
	CompletionTime      string    `gorm:"size:64" json:"completionTime"`
	CompletionType      string    `gorm:"size:32;not null" json:"completionType"`
	Grade               string    `gorm:"size:32;not null" json:"grade"`
	CertificateURL      string    `gorm:"size:500" json:"certificateUrl"`
	CertificatePublicID string    `gorm:"size:300" json:"certificatePublicId"`
	Notes               string    `gorm:"type:text" json:"notes"`
	CreatedBy           *uint     `gorm:"index" json:"createdBy"`
	PayloadJSON         string    `gorm:"type:text" json:"-"`
	CreatedAt           time.Time `json:"createdAt"`
	UpdatedAt           time.Time `json:"updatedAt"`
}

type QuranStopped struct {
	ID                uint       `gorm:"primaryKey" json:"id"`
	SchoolID          uint       `gorm:"not null;index" json:"schoolId"`
	BranchID          *uint      `gorm:"index" json:"branchId"`
	StudentID         uint       `gorm:"not null;index" json:"studentId"`
	ClassID           uint       `gorm:"not null" json:"classId"`
	Reason            string     `gorm:"type:text;not null" json:"reason"`
	StoppedDate       time.Time  `gorm:"not null;index" json:"stoppedDate"`
	StoppedBy         *uint      `gorm:"index" json:"stoppedBy"`
	RestoredAt        *time.Time `json:"restoredAt"`
	RestoredBy        *uint      `gorm:"index" json:"restoredBy"`
	RestorationReason string     `gorm:"size:500" json:"restorationReason"`
	PayloadJSON       string     `gorm:"type:text" json:"-"`
	CreatedAt         time.Time  `json:"createdAt"`
	UpdatedAt         time.Time  `json:"updatedAt"`
}

type TaskPlan struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	SchoolID    uint      `gorm:"not null;index" json:"schoolId"`
	Title       string    `gorm:"size:200;not null" json:"title"`
	Description string    `gorm:"size:500" json:"description"`
	StartDate   time.Time `gorm:"not null" json:"startDate"`
	EndDate     time.Time `gorm:"not null" json:"endDate"`
	IsActive    bool      `gorm:"not null;default:true" json:"isActive"`
	CreatedBy   uint      `gorm:"not null;index" json:"createdBy"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

type Task struct {
	ID          uint       `gorm:"primaryKey" json:"id"`
	SchoolID    uint       `gorm:"not null;index" json:"schoolId"`
	PlanID      uint       `gorm:"not null;index" json:"planId"`
	Title       string     `gorm:"size:300;not null" json:"title"`
	Description string     `gorm:"type:text" json:"description"`
	StartDate   time.Time  `gorm:"not null" json:"startDate"`
	DueDate     time.Time  `gorm:"not null;index" json:"dueDate"`
	Status      string     `gorm:"size:32;default:sugaya;index" json:"status"`
	AssignedTo  *uint      `gorm:"index" json:"assignedTo"`
	CompletedAt *time.Time `json:"completedAt"`
	CancelledAt *time.Time `json:"cancelledAt"`
	CreatedBy   uint       `gorm:"not null;index" json:"createdBy"`
	CreatedAt   time.Time  `json:"createdAt"`
	UpdatedAt   time.Time  `json:"updatedAt"`
}

type DisciplineType struct {
	ID             uint      `gorm:"primaryKey" json:"id"`
	SchoolID       uint      `gorm:"not null;index" json:"schoolId"`
	Category       string    `gorm:"size:16;not null;index" json:"category"`
	Name           string    `gorm:"size:160;not null" json:"name"`
	NormalizedName string    `gorm:"size:160;index" json:"normalizedName"`
	IsSystemType   bool      `gorm:"not null;default:false" json:"isSystemType"`
	CreatedAt      time.Time `json:"createdAt"`
	UpdatedAt      time.Time `json:"updatedAt"`
}

type StudentSubject struct {
	ID         uint       `gorm:"primaryKey" json:"id"`
	SchoolID   uint       `gorm:"not null;index" json:"schoolId"`
	BranchID   *uint      `gorm:"index" json:"branchId"`
	StudentID  uint       `gorm:"not null;uniqueIndex:idx_ss_school_student_subject,priority:1" json:"studentId"`
	SubjectID  uint       `gorm:"not null;uniqueIndex:idx_ss_school_student_subject,priority:2" json:"subjectId"`
	ClassID    *uint      `gorm:"index" json:"classId"`
	AssignedAt time.Time  `gorm:"not null" json:"assignedAt"`
	IsActive   bool       `gorm:"not null;default:true;index" json:"isActive"`
	RemovedAt  *time.Time `json:"removedAt"`
	AssignedBy *uint      `gorm:"index" json:"assignedBy"`
	Note       string     `gorm:"size:500" json:"note"`
	CreatedAt  time.Time  `json:"createdAt"`
	UpdatedAt  time.Time  `json:"updatedAt"`
}

type FeePayment struct {
	ID                    uint      `gorm:"primaryKey" json:"id"`
	SchoolID              uint      `gorm:"not null;index" json:"schoolId"`
	FeeID                 *uint     `gorm:"index" json:"feeId"`
	StudentID             uint      `gorm:"not null;index" json:"studentId"`
	Amount                float64   `gorm:"type:numeric(14,2);not null;default:0" json:"amount"`
	Currency              string    `gorm:"size:16;default:USD" json:"currency"`
	ExchangeRate          float64   `gorm:"not null;default:1" json:"exchangeRate"`
	AmountUsd             float64   `gorm:"type:numeric(14,2);not null;default:0" json:"amountUsd"`
	AmountAccountCurrency float64   `gorm:"type:numeric(14,2);not null;default:0" json:"amountAccountCurrency"`
	Date                  time.Time `gorm:"not null;index" json:"date"`
	Method                string    `gorm:"size:64" json:"method"`
	Note                  string    `gorm:"size:500" json:"note"`
	RecordedBy            *uint     `gorm:"index" json:"recordedBy"`
	ReceivingAccount      *uint     `gorm:"index" json:"receivingAccount"`
	CorrectionOf          *uint     `gorm:"index" json:"correctionOf"`
	IsVoided              bool      `gorm:"not null;default:false" json:"isVoided"`
	VoidedBy              *uint     `gorm:"index" json:"voidedBy"`
	VoidNote              string    `gorm:"size:300" json:"voidNote"`
	CreatedAt             time.Time `json:"createdAt"`
	UpdatedAt             time.Time `json:"updatedAt"`
}

type FeeExemption struct {
	ID             uint      `gorm:"primaryKey" json:"id"`
	SchoolID       uint      `gorm:"not null;index" json:"schoolId"`
	StudentID      uint      `gorm:"not null;index" json:"studentId"`
	FeeID          *uint     `gorm:"index" json:"feeId"`
	BillingMonth   int       `gorm:"not null" json:"billingMonth"`
	BillingYear    int       `gorm:"not null" json:"billingYear"`
	OriginalAmount float64   `gorm:"type:numeric(14,2);not null;default:0" json:"originalAmount"`
	AmountWaived   float64   `gorm:"type:numeric(14,2);not null;default:0" json:"amountWaived"`
	Reason         string    `gorm:"size:500" json:"reason"`
	ApprovedBy     uint      `gorm:"not null;index" json:"approvedBy"`
	ApprovedAt     time.Time `gorm:"not null" json:"approvedAt"`
	IsActive       bool      `gorm:"not null;default:true" json:"isActive"`
	CreatedAt      time.Time `json:"createdAt"`
	UpdatedAt      time.Time `json:"updatedAt"`
}

type PaymentAppointment struct {
	ID              uint       `gorm:"primaryKey" json:"id"`
	SchoolID        uint       `gorm:"not null;index" json:"schoolId"`
	BranchID        *uint      `gorm:"index" json:"branchId"`
	StudentID       uint       `gorm:"not null;index" json:"studentId"`
	ClassID         uint       `gorm:"not null;index" json:"classId"`
	GuardianName    string     `gorm:"size:160" json:"guardianName"`
	GuardianPhone   string     `gorm:"size:32" json:"guardianPhone"`
	BillingMonth    int        `gorm:"not null" json:"billingMonth"`
	BillingYear     int        `gorm:"not null" json:"billingYear"`
	AppointmentDate time.Time  `gorm:"not null;index" json:"appointmentDate"`
	AppointmentTime string     `gorm:"size:32;not null" json:"appointmentTime"`
	TimeSlot        string     `gorm:"size:32;not null" json:"timeSlot"`
	CustomTime      string     `gorm:"size:32" json:"customTime"`
	Notes           string     `gorm:"type:text" json:"notes"`
	Status          string     `gorm:"size:32;default:sugaya;index" json:"status"`
	CreatedBy       uint       `gorm:"not null;index" json:"createdBy"`
	UpdatedBy       *uint      `gorm:"index" json:"updatedBy"`
	CompletedAt     *time.Time `json:"completedAt"`
	CompletedBy     *uint      `gorm:"index" json:"completedBy"`
	CancelledAt     *time.Time `json:"cancelledAt"`
	CancelledBy     *uint      `gorm:"index" json:"cancelledBy"`
	CancelReason    string     `gorm:"size:500" json:"cancelReason"`
	CreatedAt       time.Time  `json:"createdAt"`
	UpdatedAt       time.Time  `json:"updatedAt"`
}

type LoginDevice struct {
	ID                uint      `gorm:"primaryKey" json:"id"`
	UserID            uint      `gorm:"not null;uniqueIndex:idx_ld_user_key,priority:1;index" json:"userId"`
	DeviceKey         string    `gorm:"size:500;not null;uniqueIndex:idx_ld_user_key,priority:2" json:"deviceKey"`
	DeviceType        string    `gorm:"size:32;default:unknown" json:"deviceType"`
	Browser           string    `gorm:"size:120;default:Unknown" json:"browser"`
	BrowserVersion    string    `gorm:"size:64" json:"browserVersion"`
	OS                string    `gorm:"size:120;default:Unknown" json:"os"`
	OSVersion         string    `gorm:"size:64" json:"osVersion"`
	Platform          string    `gorm:"size:120" json:"platform"`
	FirstSeen         time.Time `gorm:"not null" json:"firstSeen"`
	LastSeen          time.Time `gorm:"not null;index" json:"lastSeen"`
	RecentIPs         string    `gorm:"type:text" json:"recentIpsJson"`
	SuccessCount      int       `gorm:"not null;default:0" json:"successCount"`
	FailureCount      int       `gorm:"not null;default:0" json:"failureCount"`
	LastResult        string    `gorm:"size:32;default:success" json:"lastResult"`
	LastFailureReason string    `gorm:"size:300" json:"lastFailureReason"`
	SessionRevoked    bool      `gorm:"not null;default:false" json:"sessionRevoked"`
	CreatedAt         time.Time `json:"createdAt"`
	UpdatedAt         time.Time `json:"updatedAt"`
}

type LoginEvent struct {
	ID             uint      `gorm:"primaryKey" json:"id"`
	UserID         *uint     `gorm:"index" json:"userId"`
	DeviceID       *uint     `gorm:"index" json:"deviceId"`
	DeviceKey      string    `gorm:"size:500" json:"deviceKey"`
	IP             string    `gorm:"size:64" json:"ip"`
	UserAgent      string    `gorm:"size:500" json:"userAgent"`
	DeviceType     string    `gorm:"size:32;default:unknown" json:"deviceType"`
	Browser        string    `gorm:"size:120;default:Unknown" json:"browser"`
	BrowserVersion string    `gorm:"size:64" json:"browserVersion"`
	OS             string    `gorm:"size:120;default:Unknown" json:"os"`
	OSVersion      string    `gorm:"size:64" json:"osVersion"`
	Success        bool      `gorm:"not null;default:false" json:"success"`
	FailureReason  string    `gorm:"size:300" json:"failureReason"`
	Timestamp      time.Time `gorm:"not null;index" json:"timestamp"`
	CreatedAt      time.Time `json:"createdAt"`
	UpdatedAt      time.Time `json:"updatedAt"`
}
