package database

import (
	"errors"
	"fmt"
	"log"
	"reflect"
	"strings"
	"time"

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
		&models.Branch{},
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
		&models.DailyQuranRecord{}, &models.LessonRecord{},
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
		&models.SubscriptionPlan{}, &models.SchoolSubscription{},
	); err != nil {
		return err
	}
	if err := ensureLegacyIDIndexes(db); err != nil {
		return err
	}
	if err := migrateBranches(db); err != nil {
		return err
	}
	if err := ensureStudentCodeIndex(db); err != nil {
		return err
	}
	if err := seedSubscriptionPlans(db); err != nil {
		return err
	}
	if err := backfillSchoolSubscriptions(db); err != nil {
		return err
	}
	return nil
}

// subscriptionSeedPlans defines the built-in Free/Pro catalogue. Existing rows
// with the same code are never overwritten, except that the Free plan's teacher
// default is corrected to 1 without touching any other field or plan.
var subscriptionSeedPlans = []models.SubscriptionPlan{
	{
		Code: "free", Name: "Free", PriceMinor: 0, Currency: "USD",
		MaxStudents: 100, MaxTeachers: 1, MaxAdmins: 1,
		Features: "student_records,attendance,quran_subcis,basic_reports",
		IsActive: true,
	},
	{
		Code: "pro", Name: "Pro", PriceMinor: 0, Currency: "USD",
		MaxStudents: 500, MaxTeachers: 10, MaxAdmins: 5,
		Features: "student_records,attendance,quran_subcis,basic_reports,advanced_reports,bulk_student_import,branches",
		IsActive: true,
	},
}

func seedSubscriptionPlans(db *gorm.DB) error {
	for _, p := range subscriptionSeedPlans {
		plan := p
		if err := db.Where("code = ?", plan.Code).FirstOrCreate(&plan).Error; err != nil {
			return err
		}
	}
	// FirstOrCreate cannot correct a pre-existing Free plan. Correct only the
	// teacher default, and only when it differs, leaving every other column and
	// every other plan untouched.
	return db.Model(&models.SubscriptionPlan{}).
		Where("code = ? AND max_teachers <> ?", "free", 1).
		Updates(map[string]interface{}{"max_teachers": 1}).Error
}

// backfillSchoolSubscriptions gives every existing school an active Free
// subscription. It only inserts missing rows and never modifies existing
// subscriptions or assigns a paid plan.
func backfillSchoolSubscriptions(db *gorm.DB) error {
	var free models.SubscriptionPlan
	if err := db.Where("code = ?", "free").First(&free).Error; err != nil {
		return err
	}
	var schools []models.School
	if err := db.Find(&schools).Error; err != nil {
		return err
	}
	for _, school := range schools {
		var sub models.SchoolSubscription
		err := db.Where("school_id = ?", school.ID).First(&sub).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		now := time.Now()
		if err := db.Create(&models.SchoolSubscription{
			SchoolID:  school.ID,
			PlanID:    free.ID,
			Status:    models.SubscriptionActive,
			StartDate: now,
		}).Error; err != nil {
			return err
		}
	}
	return nil
}

// migrateBranches ensures every school has at least one branch (a "Main Branch"
// default created only when the school has none), assigns pre-existing classes
// and teachers with NULL branch_id to their school's default branch, and
// backfills the branch_id snapshot on class-based academic records from their
// class's branch. Idempotent and safe to re-run; never drops data.
func migrateBranches(db *gorm.DB) error {
	var schools []models.School
	if err := db.Find(&schools).Error; err != nil {
		return err
	}
	for _, sch := range schools {
		var b models.Branch
		err := db.Where("school_id = ?", sch.ID).
			Order("CASE WHEN code = 'MAIN' THEN 0 ELSE 1 END").Order("id ASC").First(&b).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			code := "MAIN"
			for i := 1; i <= 10; i++ {
				var n int64
				if err := db.Model(&models.Branch{}).Where("school_id = ? AND code = ?", sch.ID, code).Count(&n).Error; err != nil {
					return err
				}
				if n == 0 {
					break
				}
				code = fmt.Sprintf("MAIN%d", i)
			}
			b = models.Branch{SchoolID: sch.ID, Code: code, Name: "Main Branch",
				Description: "Default branch created during multi-branch migration. Pre-existing classes, teachers and academic records of this school were assigned here.", IsActive: true}
			if err := db.Create(&b).Error; err != nil {
				return err
			}
		} else if err != nil {
			return err
		}
		if err := db.Exec("UPDATE classes SET branch_id = ? WHERE school_id = ? AND branch_id IS NULL", b.ID, sch.ID).Error; err != nil {
			return err
		}
		if err := db.Exec("UPDATE teachers SET branch_id = ? WHERE school_id = ? AND branch_id IS NULL", b.ID, sch.ID).Error; err != nil {
			return err
		}
		if err := db.Exec("UPDATE users SET branch_id = ? WHERE school_id = ? AND branch_id IS NULL AND EXISTS (SELECT 1 FROM teachers WHERE teachers.user_id = users.id AND teachers.school_id = ? AND teachers.branch_id = ?)", b.ID, sch.ID, sch.ID, b.ID).Error; err != nil {
			return err
		}
	}

	// Backfill the branch_id snapshot on class-based academic records from
	// their class's branch (historical records keep the branch they were
	// created under; this only fills rows created before branches existed).
	classToBranch := classBranchMap(db)
	studentToClass := studentClassMap(db)
	branchOfClass := func(classID *uint) *uint {
		if classID == nil {
			return nil
		}
		return classToBranch[*classID]
	}
	branchOfStudent := func(studentID uint) *uint {
		cid := studentToClass[studentID]
		if cid == nil {
			return nil
		}
		return classToBranch[*cid]
	}

	// backfill loads every row of slicePtr with branch_id IS NULL and assigns
	// the resolved branch, saving each row by primary key.
	backfill := func(slicePtr interface{}, resolve func(interface{}) *uint) error {
		v := reflect.ValueOf(slicePtr).Elem()
		if v.Kind() != reflect.Slice {
			return nil
		}
		for i := 0; i < v.Len(); i++ {
			elem := v.Index(i).Addr().Interface()
			bid := resolve(elem)
			if bid == nil {
				continue
			}
			if err := db.Model(elem).Update("branch_id", bid).Error; err != nil {
				return err
			}
		}
		return nil
	}

	attendances := []models.Attendance{}
	if err := db.Where("branch_id IS NULL").Find(&attendances).Error; err != nil {
		return err
	}
	if err := backfill(&attendances, func(r interface{}) *uint {
		return branchOfClass(r.(*models.Attendance).ClassID)
	}); err != nil {
		return err
	}
	qurans := []models.QuranRecord{}
	if err := db.Where("branch_id IS NULL").Find(&qurans).Error; err != nil {
		return err
	}
	if err := backfill(&qurans, func(r interface{}) *uint {
		return branchOfClass(r.(*models.QuranRecord).ClassID)
	}); err != nil {
		return err
	}
	exams := []models.Exam{}
	if err := db.Where("branch_id IS NULL").Find(&exams).Error; err != nil {
		return err
	}
	if err := backfill(&exams, func(r interface{}) *uint {
		return branchOfClass(r.(*models.Exam).ClassID)
	}); err != nil {
		return err
	}
	daily := []models.DailyQuranRecord{}
	if err := db.Where("branch_id IS NULL").Find(&daily).Error; err != nil {
		return err
	}
	if err := backfill(&daily, func(r interface{}) *uint {
		return branchOfClass(r.(*models.DailyQuranRecord).ClassID)
	}); err != nil {
		return err
	}
	lessons := []models.LessonRecord{}
	if err := db.Where("branch_id IS NULL").Find(&lessons).Error; err != nil {
		return err
	}
	if err := backfill(&lessons, func(r interface{}) *uint {
		return branchOfClass(r.(*models.LessonRecord).ClassID)
	}); err != nil {
		return err
	}
	fees := []models.FeeRecord{}
	if err := db.Where("branch_id IS NULL").Find(&fees).Error; err != nil {
		return err
	}
	if err := backfill(&fees, func(r interface{}) *uint {
		return branchOfClass(r.(*models.FeeRecord).ClassID)
	}); err != nil {
		return err
	}
	moduleResults := []models.ModuleExamResult{}
	if err := db.Where("branch_id IS NULL").Find(&moduleResults).Error; err != nil {
		return err
	}
	if err := backfill(&moduleResults, func(r interface{}) *uint {
		return branchOfClass(&r.(*models.ModuleExamResult).ClassID)
	}); err != nil {
		return err
	}
	monthly := []models.MonthlyExamRecord{}
	if err := db.Where("branch_id IS NULL").Find(&monthly).Error; err != nil {
		return err
	}
	if err := backfill(&monthly, func(r interface{}) *uint {
		return branchOfClass(r.(*models.MonthlyExamRecord).ClassID)
	}); err != nil {
		return err
	}
	higaads := []models.HigaadRecord{}
	if err := db.Where("branch_id IS NULL").Find(&higaads).Error; err != nil {
		return err
	}
	if err := backfill(&higaads, func(r interface{}) *uint {
		return branchOfClass(&r.(*models.HigaadRecord).ClassID)
	}); err != nil {
		return err
	}
	tahdiids := []models.HigaadTahdiid{}
	if err := db.Where("branch_id IS NULL").Find(&tahdiids).Error; err != nil {
		return err
	}
	if err := backfill(&tahdiids, func(r interface{}) *uint {
		return branchOfClass(&r.(*models.HigaadTahdiid).ClassID)
	}); err != nil {
		return err
	}
	activities := []models.Activity{}
	if err := db.Where("branch_id IS NULL").Find(&activities).Error; err != nil {
		return err
	}
	if err := backfill(&activities, func(r interface{}) *uint {
		return branchOfClass(&r.(*models.Activity).ClassID)
	}); err != nil {
		return err
	}
	qcompletions := []models.QuranCompletion{}
	if err := db.Where("branch_id IS NULL").Find(&qcompletions).Error; err != nil {
		return err
	}
	if err := backfill(&qcompletions, func(r interface{}) *uint {
		return branchOfClass(&r.(*models.QuranCompletion).ClassID)
	}); err != nil {
		return err
	}
	qstopped := []models.QuranStopped{}
	if err := db.Where("branch_id IS NULL").Find(&qstopped).Error; err != nil {
		return err
	}
	if err := backfill(&qstopped, func(r interface{}) *uint {
		return branchOfClass(&r.(*models.QuranStopped).ClassID)
	}); err != nil {
		return err
	}
	payments := []models.PaymentAppointment{}
	if err := db.Where("branch_id IS NULL").Find(&payments).Error; err != nil {
		return err
	}
	if err := backfill(&payments, func(r interface{}) *uint {
		return branchOfClass(&r.(*models.PaymentAppointment).ClassID)
	}); err != nil {
		return err
	}
	subjects := []models.StudentSubject{}
	if err := db.Where("branch_id IS NULL").Find(&subjects).Error; err != nil {
		return err
	}
	if err := backfill(&subjects, func(r interface{}) *uint {
		return branchOfClass(r.(*models.StudentSubject).ClassID)
	}); err != nil {
		return err
	}
	// DisciplineRecord has no class_id; resolve via the student's class.
	discipline := []models.DisciplineRecord{}
	if err := db.Where("branch_id IS NULL").Find(&discipline).Error; err != nil {
		return err
	}
	if err := backfill(&discipline, func(r interface{}) *uint {
		return branchOfStudent(r.(*models.DisciplineRecord).StudentID)
	}); err != nil {
		return err
	}

	return nil
}

// classBranchMap returns class_id -> branch_id for every class.
func classBranchMap(db *gorm.DB) map[uint]*uint {
	out := map[uint]*uint{}
	var rows []struct {
		ClassID  uint
		BranchID *uint
	}
	if err := db.Model(&models.Class{}).Select("id, branch_id").Scan(&rows).Error; err != nil {
		return out
	}
	for _, r := range rows {
		out[r.ClassID] = r.BranchID
	}
	return out
}

// studentClassMap returns student_id -> class_id for every student.
func studentClassMap(db *gorm.DB) map[uint]*uint {
	out := map[uint]*uint{}
	var rows []struct {
		StudentID uint
		ClassID   *uint
	}
	if err := db.Model(&models.Student{}).Select("id, class_id").Scan(&rows).Error; err != nil {
		return out
	}
	for _, r := range rows {
		out[r.StudentID] = r.ClassID
	}
	return out
}

// legacyIDTables lists every table carrying a LegacyID column (the old Mongo
// ObjectId, set only by cmd/migrate-legacy; Go-created rows leave it ”).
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
// table (all have legacy_id=”), so the index is partial: WHERE legacy_id <> ”.
// It also drops the old full unique index (idx_<table>_legacy_id) left behind
// by earlier AutoMigrate runs, which would otherwise keep rejecting ” rows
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
	// Three primary roles: platform_super_admin, school_owner, teacher.
	// school_administrator is the additional school administrator role; school_admin
	// is a school-scoped legacy compatibility alias (see models.go).
	{models.RolePlatformSuperAdmin, "platform", "Platform administrator", []string{"platform.dashboard", "applications.view", "applications.review", "schools.manage", "audit.view", "platform.users.view"}},
	{models.RoleSchoolOwner, "school", "School owner", []string{"school.dashboard", "school.profile", "school.users.manage", "students.manage", "teachers.manage", "classes.manage", "attendance.manage", "quran.manage", "reports.view", "settings.manage"}},
	{models.RoleSchoolAdmin, "school", "School admin", []string{"school.dashboard", "school.profile", "students.manage", "teachers.manage", "classes.manage", "attendance.manage", "quran.manage", "reports.view"}},
	{models.RoleSchoolAdministrator, "school", "Additional school administrator", []string{"school.dashboard", "school.profile", "school.users.manage", "students.manage", "teachers.manage", "classes.manage", "attendance.manage", "quran.manage", "reports.view", "settings.manage"}},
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
//
//	SUPERADMIN_NAME (default "Platform Super Admin")
//	SUPERADMIN_EMAIL (default admin@quranicacademy.so)
//	SUPERADMIN_USERNAME (default "superadmin")
//	SUPERADMIN_PASSWORD (required to create or rotate; never logged/returned)
//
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
