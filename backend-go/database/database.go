package database

import (
	"fmt"
	"log"
	"strings"

	"github.com/glebarez/sqlite"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"

	"quranic-academy/config"
	"quranic-academy/models"
	"quranic-academy/utils"
)

func Connect(cfg config.Config) (*gorm.DB, error) {
	var db *gorm.DB
	var err error
	gormCfg := &gorm.Config{Logger: logger.Default.LogMode(logger.Warn)}
	switch cfg.DBDriver {
	case "postgres":
		db, err = gorm.Open(postgres.Open(cfg.DatabaseURL), gormCfg)
	case "sqlite":
		log.Printf("[WARN] DB_DRIVER=sqlite (%s) — local dev/test fallback only. Production must use PostgreSQL via DATABASE_URL.", cfg.SQLitePath)
		db, err = gorm.Open(sqlite.Open(cfg.SQLitePath), gormCfg)
	default:
		return nil, fmt.Errorf("unsupported DB_DRIVER %q", cfg.DBDriver)
	}
	if err != nil {
		return nil, err
	}
	sqlDB, err := db.DB()
	if err == nil {
		sqlDB.SetMaxOpenConns(25)
	}
	return db, nil
}

func Migrate(db *gorm.DB) error {
	if err := db.AutoMigrate(
		&models.Role{}, &models.Permission{}, &models.RolePermission{},
		&models.User{}, &models.School{}, &models.SchoolSetting{},
		&models.SchoolApplication{},
		&models.Teacher{}, &models.Class{}, &models.Student{},
		&models.Attendance{}, &models.QuranRecord{},
		// Legacy school-management entities migrated from the Node backend.
		// Additive only: AutoMigrate creates missing tables/columns and never
		// drops existing data.
		&models.TeacherClass{},
		&models.Subject{}, &models.Exam{},
		&models.DisciplineRecord{}, &models.HealthRecord{}, &models.TeacherAttendance{},
		&models.FeeRecord{}, &models.FamilyFee{}, &models.FamilyFeeStudent{},
		&models.Salary{}, &models.FinanceRecord{},
		&models.Halaqa{}, &models.HalaqaStudent{},
		&models.DailyQuranRecord{}, 		&models.LessonRecord{},
		&models.AcademicYear{}, &models.PaymentAccount{}, &models.ExchangeRate{},
		&models.CurrencyConfig{}, &models.Expense{}, &models.SystemSetting{},
		&models.ActivityCategory{}, &models.Activity{}, &models.Term{},
		&models.ExamFormat{}, &models.ModuleExam{}, &models.ModuleExamResult{},
		&models.MonthlyExam{}, &models.MonthlyExamClass{}, &models.MonthlyExamRecord{},
		&models.Holiday{}, &models.HigaadLearningPoint{}, &models.HigaadRecord{},
		&models.HigaadTahdiid{}, &models.QuranCompletion{}, &models.QuranStopped{},
		&models.TaskPlan{}, &models.Task{}, &models.DisciplineType{},
		&models.StudentSubject{}, &models.FeePayment{}, &models.FeeExemption{},
		&models.PaymentAppointment{}, &models.LoginDevice{}, &models.LoginEvent{},
		&models.AuditLog{},
		&models.RefreshSession{}, &models.OutboxEmail{},
		&models.RevokedAccessToken{},
	); err != nil {
		return err
	}
	if err := ensureLegacyIDIndexes(db); err != nil {
		return err
	}
	return ensureStudentCodeIndex(db)
}

// legacyIDTables lists every table carrying a LegacyID column (the old Mongo
// ObjectId, set only by cmd/migrate-legacy; Go-created rows leave it '').
// Table names are GORM's defaults (plural snake_case) — no model overrides
// TableName(). Identifiers here are a hardcoded allowlist, safe to interpolate.
var legacyIDTables = []string{
	"users", "teachers", "classes", "students", "attendances",
	"subjects", "exams", "discipline_records", "health_records",
	"teacher_attendances", "fee_records", "family_fees", "salaries",
	"finance_records", "halaqas", "daily_quran_records", "lesson_records",
}

// ensureLegacyIDIndexes enforces uniqueness of legacy_id only among migrated
// rows. A plain UNIQUE index would reject the second Go-created row in any
// table (all have legacy_id=''), so the index is partial: WHERE legacy_id <> ''.
// It also drops the old full unique index (idx_<table>_legacy_id) left behind
// by earlier AutoMigrate runs, which would otherwise keep rejecting '' rows
// and, on PostgreSQL, may require DROP INDEX CONCURRENTLY in production if
// the table is large. Idempotent; supported by both PostgreSQL and SQLite.
func ensureLegacyIDIndexes(db *gorm.DB) error {
	for _, table := range legacyIDTables {
		oldIndex := "idx_" + table + "_legacy_id"
		if err := db.Exec("DROP INDEX IF EXISTS " + oldIndex).Error; err != nil {
			return fmt.Errorf("drop legacy index %s on %s: %w", oldIndex, table, err)
		}
		newIndex := oldIndex + "_nonempty"
		stmt := fmt.Sprintf("CREATE UNIQUE INDEX IF NOT EXISTS %s ON %s (legacy_id) WHERE legacy_id <> ''", newIndex, table)
		if err := db.Exec(stmt).Error; err != nil {
			return fmt.Errorf("create partial unique index %s on %s: %w", newIndex, table, err)
		}
	}
	return nil
}

// ensureStudentCodeIndex creates a partial unique index on (school_id, student_code)
// for non-empty codes, preventing duplicate student codes within a school.
// Idempotent; safe on existing data (empty codes are excluded).
func ensureStudentCodeIndex(db *gorm.DB) error {
	const idxName = "idx_students_student_code_nonempty"
	if err := db.Exec("DROP INDEX IF EXISTS " + idxName).Error; err != nil {
		return fmt.Errorf("drop student_code index: %w", err)
	}
	stmt := fmt.Sprintf("CREATE UNIQUE INDEX IF NOT EXISTS %s ON students (school_id, student_code) WHERE student_code <> ''", idxName)
	if err := db.Exec(stmt).Error; err != nil {
		return fmt.Errorf("create student_code index: %w", err)
	}
	return nil
}

var roleDefs = []struct {
	Name, Scope, Desc string
	Perms             []string
}{
	// Exactly three primary roles: platform_super_admin, school_owner, teacher.
	// school_admin is a school-scoped legacy compatibility alias (see models.go);
	// note it intentionally lacks users.manage/settings.manage and, in the legacy
	// routes, is excluded from owner-only Finance/Salary endpoints.
	{models.RolePlatformSuperAdmin, "platform", "Platform administrator", []string{"platform.dashboard", "applications.view", "applications.review", "schools.manage", "audit.view", "platform.users.view"}},
	{models.RoleSchoolOwner, "school", "School owner", []string{"school.dashboard", "school.profile", "school.users.manage", "students.manage", "teachers.manage", "classes.manage", "attendance.manage", "quran.manage", "reports.view", "settings.manage"}},
	{models.RoleSchoolAdmin, "school", "School admin", []string{"school.dashboard", "school.profile", "students.manage", "teachers.manage", "classes.manage", "attendance.manage", "quran.manage", "reports.view"}},
	{models.RoleTeacher, "school", "Teacher", []string{"teacher.dashboard", "attendance.manage", "quran.manage", "reports.view"}},
}

func SeedRoles(db *gorm.DB) error {
	allPerms := map[string]bool{}
	for _, r := range roleDefs {
		for _, p := range r.Perms {
			allPerms[p] = true
		}
	}
	permIDs := map[string]uint{}
	for p := range allPerms {
		perm := models.Permission{Name: p}
		if err := db.Where("name = ?", p).FirstOrCreate(&perm).Error; err != nil {
			return err
		}
		permIDs[p] = perm.ID
	}
	for _, rd := range roleDefs {
		role := models.Role{Name: rd.Name, Scope: rd.Scope, Description: rd.Desc}
		if err := db.Where("name = ?", rd.Name).FirstOrCreate(&role).Error; err != nil {
			return err
		}
		for _, p := range rd.Perms {
			rp := models.RolePermission{RoleID: role.ID, PermissionID: permIDs[p]}
			if err := db.FirstOrCreate(&rp, rp).Error; err != nil {
				return err
			}
		}
	}
	return nil
}

// BootstrapSuperAdmin ensures exactly one platform Super Admin exists.
//
// Configuration (environment, never hardcoded):
//   SUPERADMIN_NAME (default "Platform Super Admin")
//   SUPERADMIN_EMAIL (default admin@quranicacademy.so)
//   SUPERADMIN_USERNAME (default "superadmin")
//   SUPERADMIN_PASSWORD (required to create or rotate; never logged/returned)
// Legacy SUPER_ADMIN_* names are accepted as fallbacks.
//
// Idempotent: if a Super Admin already exists it is returned unchanged and
// its password is NEVER overwritten — unless reset=true (bootstrap CLI with
// SUPERADMIN_RESET_PASSWORD=true) and a new password is supplied.
// The account has no school tenant (SchoolID nil) and the
// platform_super_admin role. Returns (user, created, error).
func BootstrapSuperAdmin(db *gorm.DB, cfg config.Config, reset bool) (*models.User, bool, error) {
	var role models.Role
	if err := db.Where("name = ?", models.RolePlatformSuperAdmin).First(&role).Error; err != nil {
		return nil, false, err
	}
	// Existing Super Admin? (detect by role — the authoritative signal)
	var existing models.User
	err := db.Where("role_id = ?", role.ID).Order("id ASC").First(&existing).Error
	if err == nil {
		if reset && cfg.SuperAdminPass != "" {
			hash, herr := utils.HashPassword(cfg.SuperAdminPass)
			if herr != nil {
				return nil, false, herr
			}
			if err := db.Model(&existing).Updates(map[string]interface{}{
				"password_hash": hash, "account_status": models.AccountActive, "school_id": nil,
			}).Error; err != nil {
				return nil, false, err
			}
			log.Printf("[bootstrap] existing Super Admin password rotated for user %q (unchanged otherwise)", existing.Username)
		} else {
			log.Printf("[bootstrap] Super Admin already exists (user %q) — idempotent no-op, password unchanged", existing.Username)
		}
		return &existing, false, nil
	}
	if cfg.SuperAdminPass == "" {
		log.Printf("[WARN] SUPERADMIN_PASSWORD not set — Super Admin NOT created. Set SUPERADMIN_PASSWORD and run the bootstrap (or restart the server).")
		return nil, false, nil
	}
	email := strings.ToLower(strings.TrimSpace(cfg.SuperAdminEmail))
	username := strings.TrimSpace(cfg.SuperAdminUser)
	// Refuse to hijack an existing non-Super-Admin account (email or username collision).
	var clash models.User
	if err := db.Where("email = ? OR username = ?", email, username).First(&clash).Error; err == nil {
		return nil, false, fmt.Errorf("bootstrap refused: email/username already belongs to non-Super-Admin user %q (id %d); choose different SUPERADMIN_EMAIL/USERNAME", clash.Username, clash.ID)
	}
	hash, err := utils.HashPassword(cfg.SuperAdminPass)
	if err != nil {
		return nil, false, err
	}
	name := strings.TrimSpace(cfg.SuperAdminName)
	if name == "" {
		name = "Platform Super Admin"
	}
	u := models.User{
		FullName: name, Username: username, Email: email,
		PasswordHash: hash, RoleID: role.ID, AccountStatus: models.AccountActive, SchoolID: nil,
	}
	if err := db.Create(&u).Error; err != nil {
		return nil, false, err
	}
	log.Printf("[bootstrap] Super Admin created: username=%q email=%q role=%s school=(none)", u.Username, u.Email, models.RolePlatformSuperAdmin)
	return &u, true, nil
}

// EnsureSuperAdmin is the server-startup wrapper: create-if-absent, never rotate.
func EnsureSuperAdmin(db *gorm.DB, cfg config.Config) error {
	_, _, err := BootstrapSuperAdmin(db, cfg, false)
	return err
}

func RoleIDByName(db *gorm.DB, name string) (uint, error) {
	var r models.Role
	err := db.Where("name = ?", name).First(&r).Error
	return r.ID, err
}
