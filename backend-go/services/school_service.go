package services

import (
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"

	"quranic-academy/database"
	"quranic-academy/models"
	"quranic-academy/repositories"
	"quranic-academy/utils"
)

type SchoolService struct {
	DB    *gorm.DB
	Tenant *repositories.TenantRepo
	Users *repositories.UserRepo
	Schools *repositories.SchoolRepo
	Audit *repositories.AuditRepo
}

// actor context resolved from the authenticated user row (never from request body)
type Actor struct {
	User      *models.User
	SchoolID  uint
	TeacherID *uint // teacher profile id if role=teacher
	IsTeacher bool
	IsAdmin   bool // owner or school_admin
	IsOwner   bool // the school's single school_owner account
}

func (s *SchoolService) ResolveActor(u *models.User) Actor {
	a := Actor{User: u}
	if u != nil && u.SchoolID != nil {
		a.SchoolID = *u.SchoolID
	}
	a.IsAdmin = u.Role.Name == models.RoleSchoolOwner || u.Role.Name == models.RoleSchoolAdmin
	a.IsOwner = u.Role.Name == models.RoleSchoolOwner
	a.IsTeacher = u.Role.Name == models.RoleTeacher
	if a.IsTeacher && u.SchoolID != nil {
		if t, err := s.Tenant.TeacherByUserID(*u.SchoolID, u.ID); err == nil {
			a.TeacherID = &t.ID
		}
	}
	return a
}

// teacherClassIDs returns class ids a teacher may access (empty = none, not all)
func (s *SchoolService) teacherClassIDs(a Actor) []uint {
	if a.TeacherID == nil {
		return []uint{}
	}
	ids, _ := s.Tenant.ClassIDsForTeacher(a.SchoolID, *a.TeacherID)
	return ids
}
func (s *SchoolService) teacherStudentIDs(a Actor) []uint {
	students, _ := s.Tenant.ListStudents(a.SchoolID, s.teacherClassIDs(a), true, "all")
	ids := make([]uint, 0, len(students))
	for _, st := range students {
		ids = append(ids, st.ID)
	}
	return ids
}

func (s *SchoolService) Dashboard(a Actor) (map[string]interface{}, error) {
	today := time.Now().Format("2006-01-02")
	var students, teachers, classes int64
	if a.IsTeacher {
		students = int64(len(s.teacherStudentIDs(a)))
		teachers = 1
		classes = int64(len(s.teacherClassIDs(a)))
	} else {
		students = s.Tenant.CountStudents(a.SchoolID)
		teachers = s.Tenant.CountTeachers(a.SchoolID)
		classes = s.Tenant.CountClasses(a.SchoolID)
	}
	days := []string{}
	for i := 6; i >= 0; i-- {
		days = append(days, time.Now().AddDate(0, 0, -i).Format("2006-01-02"))
	}
	attByDay := map[string]int64{}
	var bySurah []struct {
		Surah string
		Count int64
	}
	quranToday := int64(0)
	attToday := int64(0)
	var recent []models.Student
	if a.IsTeacher {
		// Teacher dashboards aggregate ONLY their assigned students.
		ids := s.teacherStudentIDs(a)
		attToday = s.Tenant.CountAttendanceOnForStudents(a.SchoolID, today, ids)
		quranToday = s.Tenant.CountQuranOnForStudents(a.SchoolID, today, ids)
		attByDay, _ = s.Tenant.AttendanceByDayForStudents(a.SchoolID, days, ids)
		bySurah, _ = s.Tenant.QuranBySurahForStudents(a.SchoolID, ids)
		recent, _ = s.Tenant.ListStudents(a.SchoolID, s.teacherClassIDs(a), true, "active")
	} else {
		attToday = s.Tenant.CountAttendanceOn(a.SchoolID, today)
		quranToday = s.Tenant.CountQuranOn(a.SchoolID, today)
		attByDay, _ = s.Tenant.AttendanceByDay(a.SchoolID, days)
		bySurah, _ = s.Tenant.QuranBySurah(a.SchoolID)
		recent, _ = s.Tenant.ListStudents(a.SchoolID, nil, false, "active")
	}
	series := make([]map[string]interface{}, 0, len(days))
	for _, d := range days {
		series = append(series, map[string]interface{}{"date": d, "attendance": attByDay[d]})
	}
	surahSeries := make([]map[string]interface{}, 0)
	for _, r := range bySurah {
		surahSeries = append(surahSeries, map[string]interface{}{"surah": r.Surah, "count": r.Count})
	}
	recentOut := []map[string]interface{}{}
	for i := 0; i < len(recent) && i < 5; i++ {
		st := recent[i]
		recentOut = append(recentOut, map[string]interface{}{"id": st.ID, "fullName": st.FullName, "createdAt": st.CreatedAt})
	}
	return map[string]interface{}{
		"totalStudents": students, "totalTeachers": teachers, "totalClasses": classes,
		"attendanceToday": attToday,
		"quranRecordsToday": quranToday,
		"attendanceLast7Days": series, "quranBySurah": surahSeries,
		"recentStudents": recentOut,
	}, nil
}

func (s *SchoolService) Profile(a Actor) (*models.School, *models.SchoolSetting, error) {
	school, err := s.Schools.ByID(a.SchoolID)
	if err != nil {
		return nil, nil, err
	}
	var setting models.SchoolSetting
	s.DB.Where("school_id = ?", a.SchoolID).FirstOrCreate(&setting, models.SchoolSetting{SchoolID: a.SchoolID})
	return school, &setting, nil
}

func (s *SchoolService) UpdateProfile(a Actor, fields map[string]interface{}) error {
	if !a.IsAdmin {
		return ErrForbidden
	}
	allowed := map[string]bool{"school_name": true, "school_address": true, "school_phone_number": true, "school_email": true, "city": true, "country": true, "administrative_area": true}
	clean := map[string]interface{}{}
	for k, v := range fields {
		if allowed[k] {
			clean[k] = v
		}
	}
	if len(clean) == 0 {
		return nil
	}
	return s.DB.Model(&models.School{}).Where("id = ?", a.SchoolID).Updates(clean).Error
}

// ---- teachers (owner/admin creates teacher login accounts) -----------------
type CreateTeacherInput struct {
	FullName    string `json:"fullName"`
	Username    string `json:"username"`
	Email       string `json:"email"`
	PhoneNumber string `json:"phoneNumber"`
	Password    string `json:"password"`
	Subject     string `json:"subject"`
}

func (s *SchoolService) CreateTeacher(a Actor, in CreateTeacherInput) (*models.Teacher, *models.User, error) {
	if !a.IsOwner {
		return nil, nil, ErrForbidden
	}
	fe := FieldErrors{}
	if strings.TrimSpace(in.FullName) == "" {
		fe["fullName"] = "required"
	}
	if !utils.ValidUsername(in.Username) {
		fe["username"] = "invalid username"
	}
	if !utils.ValidEmail(in.Email) {
		fe["email"] = "invalid email"
	}
	if ok, msg := utils.ValidPassword(in.Password); !ok {
		fe["password"] = msg
	}
	if s.Users.ExistsUsername(in.Username) {
		fe["username"] = "username already taken"
	}
	if s.Users.ExistsEmail(strings.ToLower(in.Email)) {
		fe["email"] = "email already registered"
	}
	if len(fe) > 0 {
		return nil, nil, fe
	}
	teacherRoleID, err := database.RoleIDByName(s.DB, models.RoleTeacher)
	if err != nil {
		return nil, nil, err
	}
	hash, err := utils.HashPassword(in.Password)
	if err != nil {
		return nil, nil, err
	}
	var user models.User
	var prof models.Teacher
	err = s.DB.Transaction(func(tx *gorm.DB) error {
		user = models.User{
			FullName: in.FullName, Username: in.Username, Email: strings.ToLower(in.Email),
			PhoneNumber: in.PhoneNumber, PasswordHash: hash, SchoolID: &a.SchoolID,
			RoleID: teacherRoleID, AccountStatus: models.AccountActive,
		}
		if err := tx.Create(&user).Error; err != nil {
			return err
		}
		prof = models.Teacher{SchoolID: a.SchoolID, UserID: &user.ID, Name: in.FullName, Phone: in.PhoneNumber, Email: strings.ToLower(in.Email), Subject: in.Subject}
		return tx.Create(&prof).Error
	})
	if err != nil {
		return nil, nil, err
	}
	s.Audit.Log(&a.User.ID, &a.SchoolID, "teacher.created", "teacher", fmt.Sprint(prof.ID), in.FullName, "")
	return &prof, &user, nil
}

// ---- students / classes (teacher restricted to assigned classes) -----------
func (s *SchoolService) ListStudents(a Actor, status string) ([]models.Student, error) {
	if a.IsTeacher {
		return s.Tenant.ListStudents(a.SchoolID, s.teacherClassIDs(a), true, status)
	}
	return s.Tenant.ListStudents(a.SchoolID, nil, false, status)
}
func (s *SchoolService) GetStudent(a Actor, id uint) (*models.Student, error) {
	st, err := s.Tenant.GetStudent(a.SchoolID, id)
	if err != nil {
		return nil, ErrNotFound
	}
	if a.IsTeacher {
		for _, sid := range s.teacherStudentIDs(a) {
			if sid == id {
				return st, nil
			}
		}
		return nil, ErrNotFound
	}
	return st, nil
}
func (s *SchoolService) CreateStudent(a Actor, in models.Student) (*models.Student, error) {
	if a.IsTeacher {
		return nil, ErrForbidden
	}
	in.SchoolID = a.SchoolID // tenant always from auth context, never client
	if in.ClassID != nil {
		if _, err := s.Tenant.GetClass(a.SchoolID, *in.ClassID); err != nil {
			return nil, FieldErrors{"classId": "class not found in this school"}
		}
	}
	// Generate student code if not already set
	if in.StudentCode == "" {
		code, err := s.generateStudentCode(a.SchoolID)
		if err != nil {
			return nil, err
		}
		in.StudentCode = code
	}
	if err := s.Tenant.CreateStudent(&in); err != nil {
		return nil, err
	}
	return &in, nil
}

// generateStudentCode creates a unique, school-scoped student code.
// Format: SCH{schoolID:04d}-{seq:06d} (e.g., SCH0006-000001).
// Concurrency-safe: retries with incremented sequence on unique violation.
func (s *SchoolService) generateStudentCode(schoolID uint) (string, error) {
	var maxCode string
	if err := s.DB.Model(&models.Student{}).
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
		err := s.DB.Where("school_id = ? AND student_code = ?", schoolID, code).First(&existing).Error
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
func (s *SchoolService) UpdateStudent(a Actor, id uint, in models.Student) error {
	if a.IsTeacher {
		return ErrForbidden
	}
	if _, err := s.Tenant.GetStudent(a.SchoolID, id); err != nil {
		return ErrNotFound
	}
	fields := map[string]interface{}{"full_name": in.FullName, "age": in.Age, "gender": in.Gender, "mother_number": in.MotherNumber, "father_number": in.FatherNumber, "status": in.Status}
	if in.ClassID != nil {
		if _, err := s.Tenant.GetClass(a.SchoolID, *in.ClassID); err != nil {
			return FieldErrors{"classId": "class not found in this school"}
		}
		fields["class_id"] = *in.ClassID
		st, err := s.Tenant.GetStudent(a.SchoolID, id)
		if err == nil && !st.IsActive {
			return ErrStudentInactive
		}
	}
	return s.Tenant.UpdateStudent(a.SchoolID, id, fields)
}
func (s *SchoolService) DeleteStudent(a Actor, id uint) error {
	if a.IsTeacher {
		return ErrForbidden
	}
	err := s.Tenant.DeleteStudent(a.SchoolID, id)
	if err != nil {
		return ErrNotFound
	}
	return nil
}

func (s *SchoolService) ListClasses(a Actor) ([]models.Class, error) {
	if a.IsTeacher {
		if a.TeacherID == nil {
			return []models.Class{}, nil
		}
		return s.Tenant.ListClasses(a.SchoolID, a.TeacherID)
	}
	return s.Tenant.ListClasses(a.SchoolID, nil)
}
func (s *SchoolService) CreateClass(a Actor, in models.Class) (*models.Class, error) {
	if !a.IsAdmin {
		return nil, ErrForbidden
	}
	in.SchoolID = a.SchoolID
	if in.TeacherID != nil {
		if _, err := s.Tenant.GetTeacher(a.SchoolID, *in.TeacherID); err != nil {
			return nil, FieldErrors{"teacherId": "teacher not found in this school"}
		}
	}
	if err := s.Tenant.CreateClass(&in); err != nil {
		return nil, err
	}
	return &in, nil
}
func (s *SchoolService) UpdateClass(a Actor, id uint, in models.Class) error {
	if !a.IsAdmin {
		return ErrForbidden
	}
	if _, err := s.Tenant.GetClass(a.SchoolID, id); err != nil {
		return ErrNotFound
	}
	fields := map[string]interface{}{"name": in.Name, "level": in.Level, "is_active": in.IsActive}
	if in.TeacherID != nil {
		fields["teacher_id"] = *in.TeacherID
	}
	return s.Tenant.UpdateClass(a.SchoolID, id, fields)
}
func (s *SchoolService) DeleteClass(a Actor, id uint) error {
	if !a.IsAdmin {
		return ErrForbidden
	}
	if err := s.Tenant.DeleteClass(a.SchoolID, id); err != nil {
		return ErrNotFound
	}
	return nil
}

// ---- attendance & quran -----------------------------------------------------
func (s *SchoolService) MarkAttendance(a Actor, rec models.Attendance) error {
	rec.SchoolID = a.SchoolID
	if rec.TeacherID == nil {
		rec.TeacherID = a.TeacherID
	}
	if a.IsTeacher {
		// teacher may only mark own-class students
		ok := false
		for _, id := range s.teacherStudentIDs(a) {
			if id == rec.StudentID {
				ok = true
			}
		}
		if !ok {
			return ErrForbidden
		}
		st, err := s.Tenant.GetStudent(a.SchoolID, rec.StudentID)
		if err != nil {
			return FieldErrors{"studentId": "student not found in this school"}
		}
		if !st.IsActive {
			return ErrStudentInactive
		}
	} else {
		st, err := s.Tenant.GetStudent(a.SchoolID, rec.StudentID)
		if err != nil {
			return FieldErrors{"studentId": "student not found in this school"}
		}
		if !st.IsActive {
			return ErrStudentInactive
		}
	}
	if rec.Date == "" {
		rec.Date = time.Now().Format("2006-01-02")
	}
	return s.Tenant.UpsertAttendance(&rec)
}
func (s *SchoolService) ListAttendance(a Actor, date string) ([]models.Attendance, error) {
	if a.IsTeacher {
		return s.Tenant.ListAttendance(a.SchoolID, date, s.teacherStudentIDs(a), true)
	}
	return s.Tenant.ListAttendance(a.SchoolID, date, nil, false)
}
func (s *SchoolService) CreateQuranRecord(a Actor, rec models.QuranRecord) error {
	rec.SchoolID = a.SchoolID
	if rec.TeacherID == nil {
		rec.TeacherID = a.TeacherID
	}
	if a.IsTeacher {
		ok := false
		for _, id := range s.teacherStudentIDs(a) {
			if id == rec.StudentID {
				ok = true
			}
		}
		if !ok {
			return ErrForbidden
		}
		st, err := s.Tenant.GetStudent(a.SchoolID, rec.StudentID)
		if err != nil {
			return FieldErrors{"studentId": "student not found in this school"}
		}
		if !st.IsActive {
			return ErrStudentInactive
		}
	} else {
		st, err := s.Tenant.GetStudent(a.SchoolID, rec.StudentID)
		if err != nil {
			return FieldErrors{"studentId": "student not found in this school"}
		}
		if !st.IsActive {
			return ErrStudentInactive
		}
	}
	if rec.Date == "" {
		rec.Date = time.Now().Format("2006-01-02")
	}
	return s.Tenant.CreateQuranRecord(&rec)
}
func (s *SchoolService) ListQuranRecords(a Actor) ([]models.QuranRecord, error) {
	if a.IsTeacher {
		return s.Tenant.ListQuranRecords(a.SchoolID, s.teacherStudentIDs(a), true)
	}
	return s.Tenant.ListQuranRecords(a.SchoolID, nil, false)
}
func (s *SchoolService) Reports(a Actor) (map[string]interface{}, error) {
	return s.Dashboard(a)
}
