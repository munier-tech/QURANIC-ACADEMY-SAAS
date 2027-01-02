package services

import (
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"

	"quranic-academy/config"
	"quranic-academy/models"
	"quranic-academy/repositories"
	"quranic-academy/utils"
)

// LegacySchoolService handles all Node-shaped school management endpoints
// under /api/... with the same request/response shapes as the Node backend.
type LegacySchoolService struct {
	DB            *gorm.DB
	Users         *repositories.UserRepo
	Teachers      *repositories.TeacherRepo
	Students      *repositories.StudentRepo
	Classes       *repositories.ClassRepo
	Subjects      *repositories.SubjectRepo
	Audit         *repositories.AuditRepo
	Cfg           config.Config
	UploadDir     string
	Subscriptions *SubscriptionService
}

type LegacyActor struct {
	User     *models.User
	SchoolID uint
}

// --- Teacher endpoints ------------------------------------------------------

// LegacyTeacherCreate handles POST /api/teachers/create
// Accepts multipart form (profilePicture, certificate files) or JSON with base64 data URLs.
func (s *LegacySchoolService) LegacyTeacherCreate(actor LegacyActor, r *http.Request) (*models.Teacher, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return nil, ErrForbidden
	}

	name := r.FormValue("name")
	number := r.FormValue("number")
	email := strings.ToLower(strings.TrimSpace(r.FormValue("email")))
	subject := r.FormValue("subject")
	profilePicture := r.FormValue("profilePicture")
	certificate := r.FormValue("certificate")
	assignedClassesStr := r.FormValue("assignedClasses")

	if name == "" || number == "" || email == "" || subject == "" {
		return nil, ErrValidation
	}

	if s.Teachers.ExistsByEmail(actor.SchoolID, email) {
		return nil, ErrConflict
	}

	if s.Subscriptions != nil {
		if err := s.Subscriptions.EnsureCapacity(Actor{User: actor.User, SchoolID: actor.SchoolID}, "teacher", 1); err != nil {
			return nil, err
		}
	}

	var assignedClassIDs []uint
	if assignedClassesStr != "" {
		// Parse JSON array of class IDs
		// Simple parsing - in practice use encoding/json
		ids := strings.Split(strings.Trim(assignedClassesStr, "[]"), ",")
		for _, idStr := range ids {
			idStr = strings.TrimSpace(idStr)
			if idStr != "" {
				var id uint
				fmt.Sscanf(idStr, "%d", &id)
				if id > 0 {
					assignedClassIDs = append(assignedClassIDs, id)
				}
			}
		}
	}

	// Handle file uploads
	profileURL := ""
	certURL := ""

	// Multipart files take precedence
	if r.MultipartForm != nil {
		if files := r.MultipartForm.File["profilePicture"]; len(files) > 0 {
			url, err := s.saveUpload(files[0], "teachers/profiles")
			if err == nil {
				profileURL = url
			}
		}
		if files := r.MultipartForm.File["certificate"]; len(files) > 0 {
			url, err := s.saveUpload(files[0], "teachers/certificates")
			if err == nil {
				certURL = url
			}
		}
	}

	// Fallback to base64 data URLs from JSON
	if profileURL == "" && utils.ShouldUploadProfilePicture(profilePicture) {
		profileURL = profilePicture // Store data URL as-is for legacy compat
	}
	if certURL == "" && utils.ShouldUploadProfilePicture(certificate) {
		certURL = certificate
	}

	t := models.Teacher{
		SchoolID:       actor.SchoolID,
		Name:           name,
		Phone:          number,
		Email:          email,
		Subject:        subject,
		ProfilePicture: profileURL,
		Certificate:    certURL,
	}

	if err := s.DB.Create(&t).Error; err != nil {
		return nil, err
	}

	// Create TeacherClass links
	for _, cid := range assignedClassIDs {
		var cls models.Class
		if s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, cid).First(&cls).Error == nil {
			s.DB.Create(&models.TeacherClass{TeacherID: t.ID, ClassID: cid})
		}
	}

	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.teacher.create", "teacher", fmt.Sprintf("%d", t.ID), name, "")
	return &t, nil
}

func (s *LegacySchoolService) LegacyTeacherList(actor LegacyActor) ([]models.Teacher, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin && actor.User.Role.Name != models.RoleTeacher {
		return nil, ErrForbidden
	}
	return s.Teachers.List(actor.SchoolID)
}

func (s *LegacySchoolService) LegacyTeacherGetByID(actor LegacyActor, id uint) (*models.Teacher, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin && actor.User.Role.Name != models.RoleTeacher {
		return nil, ErrForbidden
	}
	return s.Teachers.ByID(actor.SchoolID, id)
}

func (s *LegacySchoolService) LegacyTeacherUpdate(actor LegacyActor, id uint, r *http.Request) (*models.Teacher, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return nil, ErrForbidden
	}

	var t models.Teacher
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&t).Error; err != nil {
		return nil, ErrNotFound
	}

	name := r.FormValue("name")
	number := r.FormValue("number")
	email := strings.ToLower(strings.TrimSpace(r.FormValue("email")))
	subject := r.FormValue("subject")
	profilePicture := r.FormValue("profilePicture")
	certificate := r.FormValue("certificate")
	assignedClassesStr := r.FormValue("assignedClasses")

	if name != "" {
		t.Name = name
	}
	if number != "" {
		t.Phone = number
	}
	if email != "" {
		// Check email uniqueness
		if email != t.Email {
			if s.Teachers.ExistsByEmail(actor.SchoolID, email) {
				return nil, ErrConflict
			}
			t.Email = email
		}
	}
	if subject != "" {
		t.Subject = subject
	}

	// Handle file uploads (replace old files)
	if r.MultipartForm != nil {
		if files := r.MultipartForm.File["profilePicture"]; len(files) > 0 {
			if t.ProfilePicture != "" {
				s.deleteFile(t.ProfilePicture)
			}
			url, err := s.saveUpload(files[0], "teachers/profiles")
			if err == nil {
				t.ProfilePicture = url
			}
		}
		if files := r.MultipartForm.File["certificate"]; len(files) > 0 {
			if t.Certificate != "" {
				s.deleteFile(t.Certificate)
			}
			url, err := s.saveUpload(files[0], "teachers/certificates")
			if err == nil {
				t.Certificate = url
			}
		}
	}

	// Fallback to base64 data URLs
	if utils.ShouldUploadProfilePicture(profilePicture) {
		if t.ProfilePicture != "" {
			s.deleteFile(t.ProfilePicture)
		}
		t.ProfilePicture = profilePicture
	}
	if utils.ShouldUploadProfilePicture(certificate) {
		if t.Certificate != "" {
			s.deleteFile(t.Certificate)
		}
		t.Certificate = certificate
	}

	// Update assigned classes
	if assignedClassesStr != "" {
		ids := strings.Split(strings.Trim(assignedClassesStr, "[]"), ",")
		// Clear existing
		s.DB.Where("teacher_id = ?", t.ID).Delete(&models.TeacherClass{})
		for _, idStr := range ids {
			idStr = strings.TrimSpace(idStr)
			if idStr != "" {
				var cid uint
				fmt.Sscanf(idStr, "%d", &cid)
				if cid > 0 {
					var cls models.Class
					if s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, cid).First(&cls).Error == nil {
						s.DB.Create(&models.TeacherClass{TeacherID: t.ID, ClassID: cid})
					}
				}
			}
		}
	}

	if err := s.DB.Save(&t).Error; err != nil {
		return nil, err
	}

	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.teacher.update", "teacher", fmt.Sprintf("%d", t.ID), name, "")
	return &t, nil
}

func (s *LegacySchoolService) LegacyTeacherDelete(actor LegacyActor, id uint) error {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return ErrForbidden
	}
	var t models.Teacher
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&t).Error; err != nil {
		return ErrNotFound
	}
	if t.ProfilePicture != "" {
		s.deleteFile(t.ProfilePicture)
	}
	if t.Certificate != "" {
		s.deleteFile(t.Certificate)
	}
	s.DB.Where("teacher_id = ?", t.ID).Delete(&models.TeacherClass{})
	s.DB.Delete(&t)
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.teacher.delete", "teacher", fmt.Sprintf("%d", id), t.Name, "")
	return nil
}

// --- Student endpoints ------------------------------------------------------

func (s *LegacySchoolService) LegacyStudentCreate(actor LegacyActor, fullName, ageStr, gender, classIDStr, motherNumber, fatherNumber string) (*models.Student, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return nil, ErrForbidden
	}
	if fullName == "" || motherNumber == "" || fatherNumber == "" || classIDStr == "" {
		return nil, ErrValidation
	}
	classID := parseUint(classIDStr)
	if classID == 0 {
		return nil, ErrValidation
	}

	var cls models.Class
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, classID).First(&cls).Error; err != nil {
		return nil, ErrNotFound
	}

	if s.Students.ExistsByFullNameAndClass(actor.SchoolID, fullName, &classID) {
		return nil, ErrConflict
	}

	if s.Subscriptions != nil {
		if err := s.Subscriptions.EnsureCapacity(Actor{User: actor.User, SchoolID: actor.SchoolID}, "student", 1); err != nil {
			return nil, err
		}
	}

	var age *int
	if ageStr != "" {
		a := parseInt(ageStr)
		if a >= 0 {
			age = &a
		}
	}

	st := models.Student{
		SchoolID:     actor.SchoolID,
		FullName:     fullName,
		Age:          age,
		Gender:       strings.ToLower(gender),
		ClassID:      &classID,
		MotherNumber: motherNumber,
		FatherNumber: fatherNumber,
		Status:       "active",
	}
	if err := s.DB.Create(&st).Error; err != nil {
		return nil, err
	}
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.student.create", "student", fmt.Sprintf("%d", st.ID), fullName, "")
	return &st, nil
}

func (s *LegacySchoolService) LegacyStudentCreateMultiple(actor LegacyActor, students []map[string]interface{}, classIDStr string, xlsxFile *multipart.FileHeader) ([]models.Student, []string, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return nil, nil, ErrForbidden
	}
	classID := parseUint(classIDStr)
	if classID == 0 {
		return nil, nil, ErrValidation
	}

	var cls models.Class
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, classID).First(&cls).Error; err != nil {
		return nil, nil, ErrNotFound
	}

	var parsed []utils.XLSXStudentRow
	var err error

	if xlsxFile != nil {
		f, _ := xlsxFile.Open()
		defer f.Close()
		parsed, err = utils.ParseStudentXLSX(f)
		if err != nil {
			return nil, nil, ErrValidation
		}
	} else if len(students) > 0 {
		for _, stu := range students {
			parsed = append(parsed, utils.XLSXStudentRow{
				FullName:     getString(stu, "fullname"),
				Age:          getIntPtr(stu, "age"),
				Gender:       getString(stu, "gender"),
				MotherNumber: getString(stu, "motherNumber"),
				FatherNumber: getString(stu, "fatherNumber"),
				FeeTotal:     getFloat(stu, "fee.total"),
				FeePaid:      getFloat(stu, "fee.paid"),
			})
		}
	}

	var created []models.Student
	var errors []string

	if s.Subscriptions != nil {
		if err := s.Subscriptions.EnsureCapacity(Actor{User: actor.User, SchoolID: actor.SchoolID}, "student", len(parsed)); err != nil {
			return nil, nil, err
		}
	}

	for _, rec := range parsed {
		if rec.FullName == "" || rec.MotherNumber == "" || rec.FatherNumber == "" {
			errors = append(errors, fmt.Sprintf("Missing required fields for %s", rec.FullName))
			continue
		}
		if s.Students.ExistsByFullNameAndClass(actor.SchoolID, rec.FullName, &classID) {
			errors = append(errors, fmt.Sprintf("Duplicate: %s", rec.FullName))
			continue
		}
		var age *int
		if rec.Age != nil && *rec.Age >= 0 {
			age = rec.Age
		}
		st := models.Student{
			SchoolID:     actor.SchoolID,
			FullName:     rec.FullName,
			Age:          age,
			Gender:       rec.Gender,
			ClassID:      &classID,
			MotherNumber: rec.MotherNumber,
			FatherNumber: rec.FatherNumber,
			FeeTotal:     utils.RoundMoney(rec.FeeTotal),
			FeePaid:      utils.RoundMoney(rec.FeePaid),
			Status:       "active",
		}
		if err := s.DB.Create(&st).Error; err != nil {
			errors = append(errors, fmt.Sprintf("DB error for %s: %v", rec.FullName, err))
			continue
		}
		created = append(created, st)
	}

	return created, errors, nil
}

// GenerateStudentTemplate returns a two-sheet .xlsx file (bytes) for
// student bulk registration. Sheet 1 is the data template; Sheet 2
// ("Tilmaamaha") contains Somali instructions.
func (s *LegacySchoolService) requireSchool(actor LegacyActor) error {
	if actor.SchoolID == 0 {
		return ErrForbidden
	}
	return nil
}

func (s *LegacySchoolService) GenerateStudentTemplate() ([]byte, error) {
	return utils.GenerateStudentTemplateXLSX()
}

// PreviewStudentImport parses an uploaded .xlsx, validates every row
// against student registration rules, and returns valid/invalid rows
// with row numbers and error messages. No database writes occur.
func (s *LegacySchoolService) PreviewStudentImport(actor LegacyActor, file *multipart.FileHeader) (*utils.XLSXImportResult, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if file == nil {
		return nil, ErrValidation
	}
	f, err := file.Open()
	if err != nil {
		return nil, fmt.Errorf("invalid excel file")
	}
	defer f.Close()
	result, err := utils.ParseStudentXLSXDetailed(f)
	if err != nil {
		return nil, fmt.Errorf("invalid excel file: %w", err)
	}
	return result, nil
}

// ConfirmStudentImport creates the given import rows as students
// inside a single database transaction. Each row is independently
// validated (not trusted from preview) and its class is resolved
// individually (by ID or exact name) within the authenticated school.
func (s *LegacySchoolService) ConfirmStudentImport(actor LegacyActor, rows []utils.XLSXImportRow) ([]models.Student, []string, error) {
	if !isAdminActor(actor) {
		return nil, nil, ErrForbidden
	}
	if err := s.requireSchool(actor); err != nil {
		return nil, nil, err
	}
	if len(rows) == 0 {
		return nil, nil, ErrValidation
	}

	if s.Subscriptions != nil {
		if err := s.Subscriptions.EnsureCapacity(Actor{User: actor.User, SchoolID: actor.SchoolID}, "student", len(rows)); err != nil {
			return nil, nil, err
		}
	}

	tx := s.DB.Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	var created []models.Student
	var errs []string

	for _, rec := range rows {
		label := rec.FullName
		if label == "" {
			label = "mid ka mid ah"
		}

		// ---- Independent validation (not trusted from preview) ----
		var validationErrs []string
		if strings.TrimSpace(rec.FullName) == "" {
			validationErrs = append(validationErrs, "Missing student name (Magaca Dhan is required).")
		}
		g := strings.ToLower(strings.TrimSpace(rec.Gender))
		if g != "male" && g != "female" && g != "m" && g != "f" {
			validationErrs = append(validationErrs, "Invalid gender. Allowed: male (Wiil) or female (Gabar).")
		} else if g == "m" {
			g = "male"
		} else if g == "f" {
			g = "female"
		}
		if strings.TrimSpace(rec.ClassRef) == "" {
			validationErrs = append(validationErrs, "Missing class (Fasalka is required).")
		}
		ft := strings.ToLower(strings.TrimSpace(rec.FeeType))
		if ft != "monthly" && ft != "no_fee" && ft != "khidmadbabishii" && ft != "kadhaaf" {
			validationErrs = append(validationErrs, "Invalid fee type. Allowed: monthly (Khidmadda Bishii) or no_fee (Ka Dhaaf / No Fee).")
		} else if ft == "khidmadbabishii" {
			ft = "monthly"
		} else if ft == "kadhaaf" {
			ft = "no_fee"
		}
		if ft == "monthly" && (rec.MonthlyFee == nil || *rec.MonthlyFee <= 0) {
			validationErrs = append(validationErrs, "Missing monthly fee amount (Qadarka Khidmadda Bishii is required when fee type is monthly).")
		}
		if strings.TrimSpace(rec.GuardianName) == "" {
			validationErrs = append(validationErrs, "Missing guardian name (Magaca Waalidka / Mas'uulka is required).")
		}
		gt := strings.ToLower(strings.TrimSpace(rec.GuardianType))
		if gt != "father" && gt != "mother" && gt != "guardian" && gt != "aabe" && gt != "hooyo" && gt != "masuul" {
			validationErrs = append(validationErrs, "Invalid relationship. Allowed: father (Aabe), mother (Hooyo), or guardian (Mas'uul Kale).")
		} else if gt == "aabe" {
			gt = "father"
		} else if gt == "hooyo" {
			gt = "mother"
		} else if gt == "masuul" {
			gt = "guardian"
		}
		if strings.TrimSpace(rec.GuardianPhone) == "" {
			validationErrs = append(validationErrs, "Missing guardian phone (Telefoonka Mas'uulka is required).")
		}
		if len(validationErrs) > 0 {
			errs = append(errs, fmt.Sprintf("Row %d: %s", rec.RowNumber, strings.Join(validationErrs, " ")))
			continue
		}

		// Resolve class by ID or exact name within this school.
		var classID uint
		if parsedID := parseUint(rec.ClassRef); parsedID != 0 {
			classID = parsedID
		} else {
			var cls models.Class
			if err := tx.Where("school_id = ? AND name = ?", actor.SchoolID, rec.ClassRef).First(&cls).Error; err != nil {
				errs = append(errs, fmt.Sprintf("Row %d: class %q does not exist in this school.", rec.RowNumber, rec.ClassRef))
				continue
			}
			classID = cls.ID
		}
		if classID == 0 {
			errs = append(errs, fmt.Sprintf("Row %d: invalid class reference %q.", rec.RowNumber, rec.ClassRef))
			continue
		}
		var cls models.Class
		if err := tx.Where("school_id = ? AND id = ?", actor.SchoolID, classID).First(&cls).Error; err != nil {
			errs = append(errs, fmt.Sprintf("Row %d: class %q does not exist in this school.", rec.RowNumber, rec.ClassRef))
			continue
		}

		// Duplicate check within same class.
		classIDPtr := &classID
		if s.studentNameExistsInTx(tx, actor.SchoolID, strings.TrimSpace(rec.FullName), classIDPtr) {
			errs = append(errs, fmt.Sprintf("Row %d: student %q already exists in this class.", rec.RowNumber, rec.FullName))
			continue
		}

		// Generate unique student code.
		studentCode, err := s.generateStudentCode(tx, actor.SchoolID)
		if err != nil {
			errs = append(errs, fmt.Sprintf("Row %d: unable to generate student code: %v", rec.RowNumber, err))
			continue
		}

		var age *int
		if rec.Age != nil {
			age = rec.Age
		}

		monthlyExempt := ft == "no_fee"
		var monthlyFee *float64
		if !monthlyExempt && rec.MonthlyFee != nil {
			monthlyFee = rec.MonthlyFee
		}

		eduCat := strings.ToUpper(strings.TrimSpace(rec.EducationLevel))
		if eduCat == "" {
			eduCat = "QURAN"
		}

		st := models.Student{
			SchoolID:          actor.SchoolID,
			StudentCode:       studentCode,
			FullName:          strings.TrimSpace(rec.FullName),
			Age:               age,
			Gender:            g,
			ClassID:           &classID,
			EducationCategory: eduCat,
			GuardianName:      strings.TrimSpace(rec.GuardianName),
			GuardianType:      gt,
			GuardianPhone:     strings.TrimSpace(rec.GuardianPhone),
			MotherNumber:      strings.TrimSpace(rec.MotherPhone),
			FatherNumber:      strings.TrimSpace(rec.FatherPhone),
			MonthlyFeeAmount:  monthlyFee,
			MonthlyFeeExempt:  monthlyExempt,
			Status:            "active",
			IsActive:          true,
		}
		if err := tx.Create(&st).Error; err != nil {
			errs = append(errs, fmt.Sprintf("Row %d: database error for %q: %v", rec.RowNumber, rec.FullName, err))
			continue
		}
		created = append(created, st)
	}

	if len(errs) > 0 {
		tx.Rollback()
		// Do not return created rows: the transaction was rolled back,
		// so any students in "created" were not persisted.
		return nil, errs, nil
	}

	if err := tx.Commit().Error; err != nil {
		return nil, nil, fmt.Errorf("commit failed: %w", err)
	}
	return created, nil, nil
}

// generateStudentCode creates a unique, school-scoped student code within a transaction.
// Format: SCH{schoolID:04d}-{seq:06d} (e.g., SCH0006-000001).
func (s *LegacySchoolService) generateStudentCode(tx *gorm.DB, schoolID uint) (string, error) {
	var maxCode string
	if err := tx.Model(&models.Student{}).
		Where("school_id = ? AND student_code LIKE ?", schoolID, "SCH%-%").
		Order("student_code DESC").
		Limit(1).
		Pluck("student_code", &maxCode).Error; err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return "", err
	}

	nextSeq := 1
	if maxCode != "" {
		parts := strings.SplitN(maxCode, "-", 2)
		if len(parts) == 2 {
			if n, err := strconv.Atoi(parts[1]); err == nil {
				nextSeq = n + 1
			}
		}
	}

	code := fmt.Sprintf("SCH%04d-%06d", schoolID, nextSeq)

	for attempt := 0; attempt < 10; attempt++ {
		var existing models.Student
		err := tx.Where("school_id = ? AND student_code = ?", schoolID, code).First(&existing).Error
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return code, nil
			}
			return "", err
		}
		nextSeq++
		code = fmt.Sprintf("SCH%04d-%06d", schoolID, nextSeq)
	}
	return "", fmt.Errorf("unable to generate unique student code after 10 attempts")
}

// studentNameExistsInTx checks for duplicate student name within a class in a transaction.
func (s *LegacySchoolService) studentNameExistsInTx(tx *gorm.DB, schoolID uint, name string, classID *uint) bool {
	q := tx.Model(&models.Student{}).Where("school_id = ? AND full_name = ?", schoolID, name)
	if classID != nil {
		q = q.Where("class_id = ?", *classID)
	}
	var n int64
	q.Count(&n)
	return n > 0
}

func (s *LegacySchoolService) LegacyStudentList(actor LegacyActor) ([]models.Student, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin && actor.User.Role.Name != models.RoleTeacher {
		return nil, ErrForbidden
	}
	return s.Students.List(actor.SchoolID, nil)
}

func (s *LegacySchoolService) LegacyStudentListByClass(actor LegacyActor, classID uint) ([]models.Student, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin && actor.User.Role.Name != models.RoleTeacher {
		return nil, ErrForbidden
	}
	return s.Students.List(actor.SchoolID, &classID)
}

func (s *LegacySchoolService) LegacyStudentGetByID(actor LegacyActor, id uint) (*models.Student, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin && actor.User.Role.Name != models.RoleTeacher {
		return nil, ErrForbidden
	}
	return s.Students.ByID(actor.SchoolID, id)
}

func (s *LegacySchoolService) LegacyStudentUpdate(actor LegacyActor, id uint, fullName, ageStr, gender, classIDStr, motherNumber, fatherNumber string) (*models.Student, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return nil, ErrForbidden
	}
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&st).Error; err != nil {
		return nil, ErrNotFound
	}

	if fullName != "" {
		st.FullName = fullName
	}
	if ageStr != "" {
		a := parseInt(ageStr)
		if a >= 0 {
			st.Age = &a
		}
	}
	if gender != "" {
		st.Gender = strings.ToLower(gender)
	}
	if motherNumber != "" {
		st.MotherNumber = motherNumber
	}
	if fatherNumber != "" {
		st.FatherNumber = fatherNumber
	}
	if classIDStr != "" {
		newClassID := parseUint(classIDStr)
		if newClassID > 0 {
			var cls models.Class
			if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, newClassID).First(&cls).Error; err != nil {
				return nil, ErrNotFound
			}
			st.ClassID = &newClassID
		} else {
			st.ClassID = nil
		}
	}

	if err := s.DB.Save(&st).Error; err != nil {
		return nil, err
	}

	// Sync class roster (handled by FK, but legacy expected explicit sync)
	// The FK is the single source of truth now.

	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.student.update", "student", fmt.Sprintf("%d", id), fullName, "")
	return &st, nil
}

func (s *LegacySchoolService) LegacyStudentDelete(actor LegacyActor, id uint) error {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return ErrForbidden
	}
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&st).Error; err != nil {
		return ErrNotFound
	}
	s.DB.Delete(&st)
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.student.delete", "student", fmt.Sprintf("%d", id), st.FullName, "")
	return nil
}

func (s *LegacySchoolService) LegacyStudentAssignClass(actor LegacyActor, studentID, classID uint) (*models.Student, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return nil, ErrForbidden
	}
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, studentID).First(&st).Error; err != nil {
		return nil, ErrNotFound
	}
	var cls models.Class
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, classID).First(&cls).Error; err != nil {
		return nil, ErrNotFound
	}
	st.ClassID = &classID
	s.DB.Save(&st)
	return &st, nil
}

func (s *LegacySchoolService) LegacyStudentTrackFee(actor LegacyActor, studentID uint, totalStr, paidStr string) (*models.Student, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return nil, ErrForbidden
	}
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, studentID).First(&st).Error; err != nil {
		return nil, ErrNotFound
	}
	if totalStr != "" {
		st.FeeTotal = utils.RoundMoney(getFloatFromString(totalStr))
	}
	if paidStr != "" {
		st.FeePaid = utils.RoundMoney(st.FeePaid + getFloatFromString(paidStr)) // increment like Node, rounded to cents
	}
	s.DB.Save(&st)
	return &st, nil
}

func (s *LegacySchoolService) LegacyStudentUpdateFee(actor LegacyActor, studentID uint, totalStr, paidStr string) (*models.Student, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return nil, ErrForbidden
	}
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, studentID).First(&st).Error; err != nil {
		return nil, ErrNotFound
	}
	if totalStr != "" {
		st.FeeTotal = utils.RoundMoney(getFloatFromString(totalStr))
	}
	if paidStr != "" {
		st.FeePaid = utils.RoundMoney(getFloatFromString(paidStr)) // set, not increment
	}
	s.DB.Save(&st)
	return &st, nil
}

func (s *LegacySchoolService) LegacyStudentResetFee(actor LegacyActor, studentID uint) (*models.Student, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return nil, ErrForbidden
	}
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, studentID).First(&st).Error; err != nil {
		return nil, ErrNotFound
	}
	st.FeeTotal = 0
	st.FeePaid = 0
	s.DB.Save(&st)
	return &st, nil
}

// --- Class endpoints --------------------------------------------------------

func (s *LegacySchoolService) LegacyClassCreate(actor LegacyActor, name, level string) (*models.Class, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return nil, ErrForbidden
	}
	if name == "" || level == "" {
		return nil, ErrValidation
	}
	if s.Classes.ExistsByName(actor.SchoolID, name) {
		return nil, ErrConflict
	}
	c := models.Class{
		SchoolID: actor.SchoolID,
		Name:     name,
		Level:    level,
		IsActive: true,
	}
	if err := s.DB.Create(&c).Error; err != nil {
		return nil, err
	}
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.class.create", "class", fmt.Sprintf("%d", c.ID), name, "")
	return &c, nil
}

func (s *LegacySchoolService) LegacyClassList(actor LegacyActor) ([]models.Class, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin && actor.User.Role.Name != models.RoleTeacher {
		return nil, ErrForbidden
	}
	return s.Classes.List(actor.SchoolID)
}

func (s *LegacySchoolService) LegacyClassGetByID(actor LegacyActor, id uint) (*models.Class, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin && actor.User.Role.Name != models.RoleTeacher {
		return nil, ErrForbidden
	}
	// Teacher access check
	if actor.User.Role.Name == models.RoleTeacher {
		var tcs []models.TeacherClass
		s.DB.Where("teacher_id = ?", actor.User.ID).Find(&tcs)
		allowed := false
		for _, tc := range tcs {
			if tc.ClassID == id {
				allowed = true
				break
			}
		}
		if !allowed {
			return nil, ErrForbidden
		}
	}
	return s.Classes.ByID(actor.SchoolID, id)
}

func (s *LegacySchoolService) LegacyClassUpdate(actor LegacyActor, id uint, name, level string) (*models.Class, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return nil, ErrForbidden
	}
	var c models.Class
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&c).Error; err != nil {
		return nil, ErrNotFound
	}
	if name != "" {
		c.Name = name
	}
	if level != "" {
		c.Level = level
	}
	s.DB.Save(&c)
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.class.update", "class", fmt.Sprintf("%d", id), name, "")
	return &c, nil
}

func (s *LegacySchoolService) LegacyClassDelete(actor LegacyActor, id uint) error {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return ErrForbidden
	}
	var c models.Class
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&c).Error; err != nil {
		return ErrNotFound
	}
	s.DB.Delete(&c)
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.class.delete", "class", fmt.Sprintf("%d", id), c.Name, "")
	return nil
}

func (s *LegacySchoolService) LegacyClassAssignTeacher(actor LegacyActor, classID, teacherID uint) error {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return ErrForbidden
	}
	var cls models.Class
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, classID).First(&cls).Error; err != nil {
		return ErrNotFound
	}
	var t models.Teacher
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, teacherID).First(&t).Error; err != nil {
		return ErrNotFound
	}
	cls.TeacherID = &teacherID
	s.DB.Save(&cls)
	// Also create TeacherClass link
	s.DB.Where("teacher_id = ? AND class_id = ?", teacherID, classID).FirstOrCreate(&models.TeacherClass{TeacherID: teacherID, ClassID: classID})
	return nil
}

func (s *LegacySchoolService) LegacyClassGetStudents(actor LegacyActor, classID uint) ([]models.Student, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin && actor.User.Role.Name != models.RoleTeacher {
		return nil, ErrForbidden
	}
	return s.Students.List(actor.SchoolID, &classID)
}

// --- Subject endpoints ------------------------------------------------------

func (s *LegacySchoolService) LegacySubjectCreate(actor LegacyActor, name, code string) (*models.Subject, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return nil, ErrForbidden
	}
	if name == "" {
		return nil, ErrValidation
	}
	if s.Subjects.ExistsByName(actor.SchoolID, name) {
		return nil, ErrConflict
	}
	subj := models.Subject{
		SchoolID: actor.SchoolID,
		Name:     name,
		Code:     code,
	}
	if err := s.DB.Create(&subj).Error; err != nil {
		return nil, err
	}
	return &subj, nil
}

func (s *LegacySchoolService) LegacySubjectList(actor LegacyActor) ([]models.Subject, error) {
	// Node allowed public GET /api/subjects
	return s.Subjects.List(actor.SchoolID)
}

func (s *LegacySchoolService) LegacySubjectGetByID(actor LegacyActor, id uint) (*models.Subject, error) {
	return s.Subjects.ByID(actor.SchoolID, id)
}

func (s *LegacySchoolService) LegacySubjectUpdate(actor LegacyActor, id uint, name, code, teacherIDStr string) (*models.Subject, error) {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return nil, ErrForbidden
	}
	var subj models.Subject
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&subj).Error; err != nil {
		return nil, ErrNotFound
	}
	if name != "" {
		if name != subj.Name && s.Subjects.ExistsByName(actor.SchoolID, name) {
			return nil, ErrConflict
		}
		subj.Name = name
	}
	if code != "" {
		subj.Code = code
	}
	if teacherIDStr != "" {
		tid := parseUint(teacherIDStr)
		if tid > 0 {
			var t models.Teacher
			if s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, tid).First(&t).Error == nil {
				subj.TeacherID = &tid
			}
		}
	}
	s.DB.Save(&subj)
	return &subj, nil
}

func (s *LegacySchoolService) LegacySubjectDelete(actor LegacyActor, id uint) error {
	if actor.User.Role.Name != models.RoleSchoolOwner && actor.User.Role.Name != models.RoleSchoolAdmin {
		return ErrForbidden
	}
	var subj models.Subject
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&subj).Error; err != nil {
		return ErrNotFound
	}
	s.DB.Delete(&subj)
	return nil
}

// --- Helpers ----------------------------------------------------------------

func (s *LegacySchoolService) saveUpload(file *multipart.FileHeader, subdir string) (string, error) {
	src, err := file.Open()
	if err != nil {
		return "", err
	}
	defer src.Close()

	dir := filepath.Join(s.UploadDir, subdir)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}

	ext := filepath.Ext(file.Filename)
	if ext == "" {
		ext = ".bin"
	}
	base := strings.TrimSuffix(filepath.Base(file.Filename), ext)
	name := fmt.Sprintf("%s_%d%s", base, time.Now().UnixNano(), ext)
	path := filepath.Join(dir, name)

	dst, err := os.Create(path)
	if err != nil {
		return "", err
	}
	defer dst.Close()

	if _, err := io.Copy(dst, src); err != nil {
		return "", err
	}
	return "/uploads/" + subdir + "/" + name, nil
}

func (s *LegacySchoolService) deleteFile(webPath string) {
	if webPath == "" || !strings.HasPrefix(webPath, "/uploads/") {
		return
	}
	rel := strings.TrimPrefix(webPath, "/uploads/")
	abs := filepath.Join(s.UploadDir, rel)
	os.Remove(abs)
}

// --- Small helpers for parsing ---

func parseUint(s string) uint {
	var v uint
	fmt.Sscanf(strings.TrimSpace(s), "%d", &v)
	return v
}

func parseInt(s string) int {
	var v int
	fmt.Sscanf(strings.TrimSpace(s), "%d", &v)
	return v
}

func getFloatFromString(s string) float64 {
	var v float64
	fmt.Sscanf(strings.TrimSpace(s), "%f", &v)
	return v
}

func getString(m map[string]interface{}, key string) string {
	if v, ok := m[key]; ok {
		if s, ok := v.(string); ok {
			return s
		}
	}
	return ""
}

func getIntPtr(m map[string]interface{}, key string) *int {
	if v, ok := m[key]; ok {
		switch x := v.(type) {
		case float64:
			i := int(x)
			return &i
		case int:
			return &x
		case string:
			var i int
			fmt.Sscanf(x, "%d", &i)
			return &i
		}
	}
	return nil
}

func getFloat(m map[string]interface{}, key string) float64 {
	if v, ok := m[key]; ok {
		switch x := v.(type) {
		case float64:
			return x
		case int:
			return float64(x)
		case string:
			var f float64
			fmt.Sscanf(x, "%f", &f)
			return f
		}
	}
	return 0
}
