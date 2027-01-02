// Package main is the legacy Mongo -> Postgres migration tool.
// It reads a JSON snapshot (exported from Mongo using the script in
// docs/legacy-mongo-export.mjs) and inserts the data into the Go
// Postgres database with correct FK remapping.
//
// Usage:
//
//	go run ./cmd/migrate-legacy --input=legacy-snapshot.json --school-id=1
//
// The snapshot must contain a top-level object with arrays named after
// the collections: users, teachers, students, classes, subjects, exams,
// fees, family_fees, salaries, finance, discipline, health, teacher_attendance,
// halaqas, lesson_records, daily_quran, attendances.
// Each document may have an "_id" string (Mongo ObjectId). The tool
// stores that in the LegacyID field and remaps all refs.
//
// Idempotent: re-running with the same snapshot and school-id will skip
// any row whose LegacyID already exists in the target table.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"os"
	"strconv"
	"strings"
	"time"

	"quranic-academy/config"
	"quranic-academy/database"
	"quranic-academy/models"
	"quranic-academy/repositories"
	"quranic-academy/utils"
)

// LegacyDoc is one document from the Mongo snapshot.
// We only use _id (legacy id) and the raw fields; the rest is unmarshalled
// per-collection into the appropriate Go struct.
type LegacyDoc map[string]interface{}

// Snapshot is the full JSON export.
type Snapshot struct {
	Users             []LegacyDoc `json:"users"`
	Teachers          []LegacyDoc `json:"teachers"`
	Students          []LegacyDoc `json:"students"`
	Classes           []LegacyDoc `json:"classes"`
	Subjects          []LegacyDoc `json:"subjects"`
	Exams             []LegacyDoc `json:"exams"`
	Fees              []LegacyDoc `json:"fees"`
	FamilyFees        []LegacyDoc `json:"family_fees"`
	Salaries          []LegacyDoc `json:"salaries"`
	Finance           []LegacyDoc `json:"finance"`
	Discipline        []LegacyDoc `json:"discipline"`
	Health            []LegacyDoc `json:"health"`
	TeacherAttendance []LegacyDoc `json:"teacher_attendance"`
	Halaqas           []LegacyDoc `json:"halaqas"`
	LessonRecords     []LegacyDoc `json:"lesson_records"`
	DailyQuran        []LegacyDoc `json:"daily_quran"`
	Attendances       []LegacyDoc `json:"attendances"`
}

func main() {
	var (
		inputPath string
		schoolID  uint
		dryRun    bool
	)
	flag.StringVar(&inputPath, "input", "", "Path to legacy-snapshot.json (required)")
	flag.UintVar(&schoolID, "school-id", 0, "Target School ID (required)")
	flag.BoolVar(&dryRun, "dry-run", true, "If true, only validate and report; do not write")
	flag.Parse()

	if inputPath == "" || schoolID == 0 {
		fmt.Fprintln(os.Stderr, "Usage: migrate-legacy --input=legacy-snapshot.json --school-id=1 [--dry-run=false]")
		os.Exit(2)
	}

	cfg := config.Load()
	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatalf("DB connect: %v", err)
	}
	if err := database.Migrate(db); err != nil {
		log.Fatalf("AutoMigrate: %v", err)
	}

	// Load snapshot
	data, err := os.ReadFile(inputPath)
	if err != nil {
		log.Fatalf("Read snapshot: %v", err)
	}
	var snap Snapshot
	if err := json.Unmarshal(data, &snap); err != nil {
		log.Fatalf("Parse snapshot: %v", err)
	}

	// Build helper repos (some need DB access for FK lookups)
	userRepo := repositories.NewUserRepo(db)

	// Legacy ID -> new numeric ID maps (for FK remapping)
	userMap := make(map[string]uint)
	teacherMap := make(map[string]uint)
	studentMap := make(map[string]uint)
	classMap := make(map[string]uint)
	subjectMap := make(map[string]uint)

	log.Printf("Snapshot loaded: %d users, %d teachers, %d students, %d classes, %d subjects",
		len(snap.Users), len(snap.Teachers), len(snap.Students), len(snap.Classes), len(snap.Subjects))

	// --- 1. Users ---
	// Role mapping: super_admin->school_owner (legacy school owner), admin->school_admin, teacher->teacher
	// platform_super_admin stays platform_super_admin
	for _, doc := range snap.Users {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		// Check if already migrated
		if _, ok := userMap[legacyID]; ok {
			continue
		}
		var existing models.User
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			userMap[legacyID] = existing.ID
			continue
		}
		role := getString(doc, "role")
		goRole, roleOK := mapLegacyRole(role)
		if !roleOK {
			// Unknown roles are skipped, never defaulted to a real role.
			log.Printf("User %s: unsupported legacy role %q, skipping", legacyID, role)
			continue
		}
		roleID, err := database.RoleIDByName(db, goRole)
		if err != nil {
			log.Printf("User %s: role lookup failed: %v", legacyID, err)
			continue
		}
		email := strings.ToLower(strings.TrimSpace(getString(doc, "email")))
		if email == "" {
			log.Printf("User %s: missing email", legacyID)
			continue
		}
		// Check if user with this email already exists (avoid dup)
		if _, err := userRepo.ByEmail(email); err == nil {
			log.Printf("User %s: email %s already exists, skipping", legacyID, email)
			continue
		}
		u := models.User{
			FullName:               strings.TrimSpace(getString(doc, "username")),
			Username:               strings.TrimSpace(getString(doc, "username")),
			Email:                  email,
			PhoneNumber:            getString(doc, "phoneNumber"),
			PasswordHash:           getString(doc, "password"),
			RoleID:                 roleID,
			AccountStatus:          models.AccountActive,
			ProfilePicture:         getString(doc, "profilePicture"),
			ResetPasswordTokenHash: getString(doc, "resetPasswordToken"),
			LegacyID:               legacyID,
			SchoolID:               &schoolID,
		}
		// Parse reset token expiry if present
		if expStr := getString(doc, "resetPasswordExpires"); expStr != "" {
			if ts, err := strconv.ParseInt(expStr, 10, 64); err == nil {
				t := utils.UnixMilliToTime(ts)
				u.ResetPasswordExpiresAt = &t
			}
		}
		if !dryRun {
			if err := db.Create(&u).Error; err != nil {
				log.Printf("User %s: create failed: %v", legacyID, err)
				continue
			}
		}
		userMap[legacyID] = u.ID
	}
	log.Printf("Users migrated: %d", len(userMap))

	// --- 2. Classes (before Teachers/Students who reference them) ---
	for _, doc := range snap.Classes {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		if _, ok := classMap[legacyID]; ok {
			continue
		}
		var existing models.Class
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			classMap[legacyID] = existing.ID
			continue
		}
		name := strings.TrimSpace(getString(doc, "name"))
		if name == "" {
			continue
		}
		c := models.Class{
			SchoolID: schoolID,
			Name:     name,
			Level:    strings.TrimSpace(getString(doc, "level")),
			IsActive: true,
			LegacyID: legacyID,
		}
		if !dryRun {
			if err := db.Create(&c).Error; err != nil {
				log.Printf("Class %s: create failed: %v", legacyID, err)
				continue
			}
		}
		classMap[legacyID] = c.ID
	}
	log.Printf("Classes migrated: %d", len(classMap))

	// --- 3. Teachers ---
	for _, doc := range snap.Teachers {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		if _, ok := teacherMap[legacyID]; ok {
			continue
		}
		var existing models.Teacher
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			teacherMap[legacyID] = existing.ID
			continue
		}
		// assignedClasses are legacy class IDs -> remap to new class IDs
		var assignedClassIDs []uint
		if raw, ok := doc["assignedClasses"].([]interface{}); ok {
			for _, v := range raw {
				if s, ok := v.(string); ok {
					if nid, ok := classMap[s]; ok {
						assignedClassIDs = append(assignedClassIDs, nid)
					}
				}
			}
		}
		t := models.Teacher{
			SchoolID:       schoolID,
			Name:           strings.TrimSpace(getString(doc, "name")),
			Phone:          getString(doc, "number"),
			Email:          strings.ToLower(strings.TrimSpace(getString(doc, "email"))),
			Subject:        strings.TrimSpace(getString(doc, "subject")),
			ProfilePicture: getString(doc, "profilePicture"),
			Certificate:    getString(doc, "certificate"),
			LegacyID:       legacyID,
		}
		if !dryRun {
			if err := db.Create(&t).Error; err != nil {
				log.Printf("Teacher %s: create failed: %v", legacyID, err)
				continue
			}
			// Create TeacherClass links
			for _, cid := range assignedClassIDs {
				db.Create(&models.TeacherClass{TeacherID: t.ID, ClassID: cid})
			}
		}
		teacherMap[legacyID] = t.ID
	}
	log.Printf("Teachers migrated: %d", len(teacherMap))

	// --- 4. Students ---
	for _, doc := range snap.Students {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		if _, ok := studentMap[legacyID]; ok {
			continue
		}
		var existing models.Student
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			studentMap[legacyID] = existing.ID
			continue
		}
		name := strings.TrimSpace(getString(doc, "fullname"))
		if name == "" {
			continue
		}
		var classID *uint
		if classLegacy := getString(doc, "class"); classLegacy != "" {
			if nid, ok := classMap[classLegacy]; ok {
				classID = &nid
			}
		}
		s := models.Student{
			SchoolID:     schoolID,
			FullName:     name,
			Age:          parseIntPtr(getString(doc, "age")),
			Gender:       strings.ToLower(strings.TrimSpace(getString(doc, "gender"))),
			ClassID:      classID,
			MotherNumber: getString(doc, "motherNumber"),
			FatherNumber: getString(doc, "fatherNumber"),
			FeeTotal:     parseFloat(getString(doc, "fee.total")),
			FeePaid:      parseFloat(getString(doc, "fee.paid")),
			Status:       "active",
			LegacyID:     legacyID,
		}
		if !dryRun {
			if err := db.Create(&s).Error; err != nil {
				log.Printf("Student %s: create failed: %v", legacyID, err)
				continue
			}
		}
		studentMap[legacyID] = s.ID
	}
	log.Printf("Students migrated: %d", len(studentMap))

	// --- 5. Subjects ---
	for _, doc := range snap.Subjects {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		if _, ok := subjectMap[legacyID]; ok {
			continue
		}
		var existing models.Subject
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			subjectMap[legacyID] = existing.ID
			continue
		}
		name := strings.TrimSpace(getString(doc, "name"))
		if name == "" {
			continue
		}
		var teacherID *uint
		if tLegacy := getString(doc, "teacher"); tLegacy != "" {
			if nid, ok := teacherMap[tLegacy]; ok {
				teacherID = &nid
			}
		}
		subj := models.Subject{
			SchoolID:  schoolID,
			Name:      name,
			Code:      strings.TrimSpace(getString(doc, "code")),
			TeacherID: teacherID,
			LegacyID:  legacyID,
		}
		if !dryRun {
			if err := db.Create(&subj).Error; err != nil {
				log.Printf("Subject %s: create failed: %v", legacyID, err)
				continue
			}
		}
		subjectMap[legacyID] = subj.ID
	}
	log.Printf("Subjects migrated: %d", len(subjectMap))

	// --- 6. Exams ---
	for _, doc := range snap.Exams {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		var existing models.Exam
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			continue
		}
		studentID := studentMap[getString(doc, "student")]
		if studentID == 0 {
			continue
		}
		var classID *uint
		if cLegacy := getString(doc, "class"); cLegacy != "" {
			if nid, ok := classMap[cLegacy]; ok {
				classID = &nid
			}
		}
		var teacherID, teacherUserID *uint
		if tLegacy := getString(doc, "teacher"); tLegacy != "" {
			if nid, ok := teacherMap[tLegacy]; ok {
				teacherID = &nid
			}
		}
		var subjectID *uint
		if sLegacy := getString(doc, "subjectId"); sLegacy != "" {
			if nid, ok := subjectMap[sLegacy]; ok {
				subjectID = &nid
			}
		}
		e := models.Exam{
			SchoolID:      schoolID,
			StudentID:     studentID,
			ClassID:       classID,
			TeacherID:     teacherID,
			TeacherUserID: teacherUserID,
			SubjectID:     subjectID,
			ExamType:      strings.TrimSpace(getString(doc, "examType")),
			Date:          parseTime(getString(doc, "date")),
			TotalMarks:    parseFloat(getString(doc, "totalMarks")),
			ObtainedMarks: parseFloat(getString(doc, "obtainedMarks")),
			AcademicYear:  strings.TrimSpace(getString(doc, "academicYear")),
			LegacyID:      legacyID,
		}
		if !dryRun {
			db.Create(&e)
		}
	}
	log.Printf("Exams migrated")

	// --- 7. Fees ---
	for _, doc := range snap.Fees {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		var existing models.FeeRecord
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			continue
		}
		studentID := studentMap[getString(doc, "student")]
		if studentID == 0 {
			continue
		}
		var classID *uint
		if cLegacy := getString(doc, "class"); cLegacy != "" {
			if nid, ok := classMap[cLegacy]; ok {
				classID = &nid
			}
		}
		paidVal := parseBoolFlexible(getAny(doc, "paid"))
		f := models.FeeRecord{
			SchoolID:  schoolID,
			StudentID: studentID,
			ClassID:   classID,
			Month:     parseInt(getString(doc, "month")),
			Year:      parseInt(getString(doc, "year")),
			Amount:    parseFloat(getString(doc, "amount")),
			Paid:      paidVal,
			Status:    mapPaidStatus(paidVal, getString(doc, "status")),
			DueDate:   parseTimePtr(getString(doc, "dueDate")),
			PaidDate:  parseTimePtr(getString(doc, "paidDate")),
			Note:      getString(doc, "note"),
			LegacyID:  legacyID,
		}
		if !dryRun {
			db.Create(&f)
		}
	}
	log.Printf("Fees migrated")

	// --- 8. Family Fees ---
	for _, doc := range snap.FamilyFees {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		var existing models.FamilyFee
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			continue
		}
		// students array contains {student: <legacyId>}
		var studentIDs []uint
		if raw, ok := doc["students"].([]interface{}); ok {
			for _, v := range raw {
				if m, ok := v.(map[string]interface{}); ok {
					if sLegacy := getString(m, "student"); sLegacy != "" {
						if nid, ok := studentMap[sLegacy]; ok {
							studentIDs = append(studentIDs, nid)
						}
					}
				}
			}
		}
		paidVal := parseBoolFlexible(getAny(doc, "paid"))
		ff := models.FamilyFee{
			SchoolID:      schoolID,
			FamilyName:    strings.TrimSpace(getString(doc, "familyName")),
			Month:         parseInt(getString(doc, "month")),
			Year:          parseInt(getString(doc, "year")),
			TotalAmount:   parseFloat(getString(doc, "totalAmount")),
			PaidAmount:    parseFloat(getString(doc, "paidAmount")),
			Paid:          paidVal,
			Status:        mapPaidStatus(paidVal, getString(doc, "status")),
			DueDate:       parseTimePtr(getString(doc, "dueDate")),
			PaidDate:      parseTimePtr(getString(doc, "paidDate")),
			Note:          getString(doc, "note"),
			PaymentMethod: getString(doc, "paymentMethod"),
			LegacyID:      legacyID,
		}
		if !dryRun {
			if err := db.Create(&ff).Error; err == nil {
				for _, sid := range studentIDs {
					db.Create(&models.FamilyFeeStudent{FamilyFeeID: ff.ID, StudentID: sid})
				}
			}
		}
	}
	log.Printf("Family fees migrated")

	// --- 9. Salaries ---
	for _, doc := range snap.Salaries {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		var existing models.Salary
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			continue
		}
		teacherID := teacherMap[getString(doc, "teacher")]
		if teacherID == 0 {
			continue
		}
		paidVal := parseBoolFlexible(getAny(doc, "paid"))
		sal := models.Salary{
			SchoolID:    schoolID,
			TeacherID:   teacherID,
			Amount:      parseFloat(getString(doc, "amount")),
			Bonus:       parseFloat(getString(doc, "bonus")),
			Deductions:  parseFloat(getString(doc, "deductions")),
			TotalAmount: parseFloat(getString(doc, "totalAmount")),
			Month:       parseInt(getString(doc, "month")),
			Year:        parseInt(getString(doc, "year")),
			Paid:        paidVal,
			PaidDate:    parseTimePtr(getString(doc, "paidDate")),
			Note:        getString(doc, "note"),
			LegacyID:    legacyID,
		}
		if !dryRun {
			db.Create(&sal)
		}
	}
	log.Printf("Salaries migrated")

	// --- 10. Finance (auto-generated rows are recomputed later; we just copy manual ones) ---
	for _, doc := range snap.Finance {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		var existing models.FinanceRecord
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			continue
		}
		isAuto := parseBoolFlexible(getAny(doc, "isAutoGenerated"))
		fr := models.FinanceRecord{
			SchoolID:          schoolID,
			Date:              parseTime(getString(doc, "date")),
			Month:             parseInt(getString(doc, "month")),
			Year:              parseInt(getString(doc, "year")),
			Income:            parseFloat(getString(doc, "income")),
			Expenses:          parseFloat(getString(doc, "expenses")),
			Debt:              parseFloat(getString(doc, "debt")),
			IsAutoGenerated:   isAuto,
			PaidFeesCount:     parseInt(getString(doc, "paidFeesCount")),
			PaidSalariesCount: parseInt(getString(doc, "paidSalariesCount")),
			UnpaidFeesCount:   parseInt(getString(doc, "unpaidFeesCount")),
			LastUpdated:       parseTime(getString(doc, "lastUpdated")),
			LegacyID:          legacyID,
		}
		if !dryRun {
			db.Create(&fr)
		}
	}
	log.Printf("Finance records migrated")

	// --- 11. Discipline ---
	for _, doc := range snap.Discipline {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		var existing models.DisciplineRecord
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			continue
		}
		studentID := studentMap[getString(doc, "student")]
		if studentID == 0 {
			continue
		}
		d := models.DisciplineRecord{
			SchoolID:  schoolID,
			StudentID: studentID,
			Date:      parseTime(getString(doc, "date")),
			Issue:     getString(doc, "issue"),
			Reason:    getString(doc, "reason"),
			Type:      getString(doc, "type"),
			Note:      getString(doc, "note"),
			LegacyID:  legacyID,
		}
		if !dryRun {
			db.Create(&d)
		}
	}
	log.Printf("Discipline records migrated")

	// --- 12. Health ---
	for _, doc := range snap.Health {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		var existing models.HealthRecord
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			continue
		}
		studentID := studentMap[getString(doc, "student")]
		if studentID == 0 {
			continue
		}
		h := models.HealthRecord{
			SchoolID:     schoolID,
			StudentID:    studentID,
			Date:         parseTime(getString(doc, "date")),
			Condition:    getString(doc, "condition"),
			Treated:      parseBoolFlexible(getAny(doc, "treated")),
			Notes:        getString(doc, "note"),
			HealthStatus: getString(doc, "healthStatus"),
			LegacyID:     legacyID,
		}
		if !dryRun {
			db.Create(&h)
		}
	}
	log.Printf("Health records migrated")

	// --- 13. Teacher Attendance ---
	for _, doc := range snap.TeacherAttendance {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		var existing models.TeacherAttendance
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			continue
		}
		teacherID := teacherMap[getString(doc, "teacher")]
		if teacherID == 0 {
			continue
		}
		ta := models.TeacherAttendance{
			SchoolID:  schoolID,
			TeacherID: teacherID,
			Date:      parseTime(getString(doc, "date")),
			Status:    getString(doc, "status"),
			Note:      getString(doc, "note"),
			LegacyID:  legacyID,
		}
		if !dryRun {
			db.Create(&ta)
		}
	}
	log.Printf("Teacher attendance migrated")

	// --- 14. Halaqas ---
	for _, doc := range snap.Halaqas {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		var existing models.Halaqa
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			continue
		}
		var classID *uint
		if cLegacy := getString(doc, "class"); cLegacy != "" {
			if nid, ok := classMap[cLegacy]; ok {
				classID = &nid
			}
		}
		var teacherID *uint
		if tLegacy := getString(doc, "teacher"); tLegacy != "" {
			if nid, ok := teacherMap[tLegacy]; ok {
				teacherID = &nid
			}
		}
		var ownerID *uint
		if oLegacy := getString(doc, "owner"); oLegacy != "" {
			if nid, ok := userMap[oLegacy]; ok {
				ownerID = &nid
			}
		}
		// students array
		var studentIDs []uint
		if raw, ok := doc["students"].([]interface{}); ok {
			for _, v := range raw {
				if sLegacy, ok := v.(string); ok {
					if nid, ok := studentMap[sLegacy]; ok {
						studentIDs = append(studentIDs, nid)
					}
				}
			}
		}
		h := models.Halaqa{
			SchoolID:  schoolID,
			Name:      strings.TrimSpace(getString(doc, "name")),
			ClassID:   classID,
			TeacherID: teacherID,
			OwnerID:   ownerID,
			LegacyID:  legacyID,
		}
		if !dryRun {
			if err := db.Create(&h).Error; err == nil {
				for _, sid := range studentIDs {
					db.Create(&models.HalaqaStudent{HalaqaID: h.ID, StudentID: sid})
				}
			}
		}
	}
	log.Printf("Halaqas migrated")

	// --- 15. Lesson Records ---
	for _, doc := range snap.LessonRecords {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		var existing models.LessonRecord
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			continue
		}
		var classID, studentID, teacherID *uint
		if cLegacy := getString(doc, "class"); cLegacy != "" {
			if nid, ok := classMap[cLegacy]; ok {
				classID = &nid
			}
		}
		if sLegacy := getString(doc, "student"); sLegacy != "" {
			if nid, ok := studentMap[sLegacy]; ok {
				studentID = &nid
			}
		}
		if tLegacy := getString(doc, "teacher"); tLegacy != "" {
			if nid, ok := teacherMap[tLegacy]; ok {
				teacherID = &nid
			}
		}
		// topics and studentPerformances are JSON strings
		topicsJSON := ""
		if t, ok := doc["topics"].([]interface{}); ok {
			if b, err := json.Marshal(t); err == nil {
				topicsJSON = string(b)
			}
		}
		perfJSON := ""
		if p, ok := doc["studentPerformances"].([]interface{}); ok {
			if b, err := json.Marshal(p); err == nil {
				perfJSON = string(b)
			}
		}
		lr := models.LessonRecord{
			SchoolID:         schoolID,
			Type:             strings.TrimSpace(getString(doc, "type")),
			Date:             parseTime(getString(doc, "date")),
			StudentID:        studentID,
			ClassID:          classID,
			TeacherID:        teacherID,
			DailyLessonHint:  getString(doc, "dailyLessonHint"),
			CurrentSurah:     getString(doc, "currentSurah"),
			Taxdiid:          getString(doc, "taxdiid"),
			StudentStatus:    getString(doc, "studentStatus"),
			StartingSurah:    getString(doc, "startingSurah"),
			Notes:            getString(doc, "notes"),
			TopicsJSON:       topicsJSON,
			PerformancesJSON: perfJSON,
			LegacyID:         legacyID,
		}
		if !dryRun {
			db.Create(&lr)
		}
	}
	log.Printf("Lesson records migrated")

	// --- 16. Daily Quran ---
	for _, doc := range snap.DailyQuran {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		var existing models.DailyQuranRecord
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			continue
		}
		studentID := studentMap[getString(doc, "student")]
		if studentID == 0 {
			continue
		}
		var classID *uint
		if cLegacy := getString(doc, "class"); cLegacy != "" {
			if nid, ok := classMap[cLegacy]; ok {
				classID = &nid
			}
		}
		dq := models.DailyQuranRecord{
			SchoolID:  schoolID,
			StudentID: studentID,
			ClassID:   classID,
			Date:      parseTime(getString(doc, "date")),
			Status:    strings.TrimSpace(getString(doc, "status")),
			Surah:     getString(doc, "surah"),
			FromVerse: getString(doc, "fromVerse"),
			ToVerse:   getString(doc, "toVerse"),
			Pages:     parseFloat(getString(doc, "pages")),
			Notes:     getString(doc, "notes"),
			LegacyID:  legacyID,
		}
		if !dryRun {
			db.Create(&dq)
		}
	}
	log.Printf("Daily Quran records migrated")

	// --- 17. Attendances (row-per-student) ---
	for _, doc := range snap.Attendances {
		legacyID := getString(doc, "_id")
		if legacyID == "" {
			continue
		}
		var existing models.Attendance
		if err := db.Where("legacy_id = ?", legacyID).First(&existing).Error; err == nil {
			continue
		}
		studentID := studentMap[getString(doc, "student")]
		if studentID == 0 {
			continue
		}
		var classID *uint
		if cLegacy := getString(doc, "class"); cLegacy != "" {
			if nid, ok := classMap[cLegacy]; ok {
				classID = &nid
			}
		}
		var teacherID *uint
		if tLegacy := getString(doc, "teacher"); tLegacy != "" {
			if nid, ok := teacherMap[tLegacy]; ok {
				teacherID = &nid
			}
		}
		att := models.Attendance{
			SchoolID:  schoolID,
			StudentID: studentID,
			ClassID:   classID,
			TeacherID: teacherID,
			Date:      parseDateOnly(getString(doc, "date")),
			Status:    strings.TrimSpace(getString(doc, "status")),
			LegacyID:  legacyID,
		}
		if !dryRun {
			db.Create(&att)
		}
	}
	log.Printf("Attendances migrated")

	if dryRun {
		log.Println("DRY RUN complete — no data written. Re-run with --dry-run=false to apply.")
	} else {
		log.Println("Migration complete.")
	}
}

// --- Helpers ---------------------------------------------------------------

func getString(m map[string]interface{}, key string) string {
	if v, ok := m[key]; ok {
		if s, ok := v.(string); ok {
			return s
		}
	}
	return ""
}

func getAny(m map[string]interface{}, key string) interface{} {
	if v, ok := m[key]; ok {
		return v
	}
	return nil
}

func parseInt(s string) int {
	v, _ := strconv.Atoi(strings.TrimSpace(s))
	return v
}

func parseIntPtr(s string) *int {
	v := parseInt(s)
	if v == 0 && strings.TrimSpace(s) == "" {
		return nil
	}
	return &v
}

func parseFloat(s string) float64 {
	v, _ := strconv.ParseFloat(strings.TrimSpace(s), 64)
	return v
}

func parseBoolFlexible(v interface{}) bool {
	if v == nil {
		return false
	}
	switch x := v.(type) {
	case bool:
		return x
	case float64:
		return x != 0
	case string:
		s := strings.ToLower(strings.TrimSpace(x))
		return s == "true" || s == "1" || s == "yes"
	default:
		return false
	}
}

func mapPaidStatus(paid bool, status string) string {
	if paid {
		return "paid"
	}
	if status != "" {
		return status
	}
	return "pending"
}

func parseTime(s string) time.Time {
	s = strings.TrimSpace(s)
	if s == "" {
		return time.Time{}
	}
	// Try common formats
	for _, layout := range []string{
		time.RFC3339,
		"2006-01-02T15:04:05.000Z",
		"2006-01-02T15:04:05Z",
		"2006-01-02 15:04:05",
		"2006-01-02",
	} {
		if t, err := time.Parse(layout, s); err == nil {
			return t
		}
	}
	// Last resort: Unix ms
	if ms, err := strconv.ParseInt(s, 10, 64); err == nil {
		return time.UnixMilli(ms)
	}
	return time.Time{}
}

func parseTimePtr(s string) *time.Time {
	t := parseTime(s)
	if t.IsZero() {
		return nil
	}
	return &t
}

func parseDateOnly(s string) string {
	s = strings.TrimSpace(s)
	if len(s) >= 10 {
		return s[:10] // YYYY-MM-DD
	}
	return ""
}

// mapLegacyRole maps Node role strings to Go role names.
// Only explicitly supported roles are recognized; unknown roles return
// ok=false and callers must reject/skip them (never default to a role).
func mapLegacyRole(legacy string) (goRole string, ok bool) {
	l := strings.ToLower(strings.TrimSpace(legacy))
	switch l {
	case "super_admin", "superadmin":
		return models.RoleSchoolOwner, true // legacy school owner becomes school_owner
	case "admin":
		return models.RoleSchoolAdmin, true
	case "teacher":
		return models.RoleTeacher, true
	case "platform_super_admin":
		return models.RolePlatformSuperAdmin, true
	default:
		return "", false
	}
}

// UnixMilliToTime converts a millisecond timestamp to time.Time
func UnixMilliToTime(ms int64) time.Time {
	return time.UnixMilli(ms)
}
