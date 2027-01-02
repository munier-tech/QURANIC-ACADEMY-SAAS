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
	"quranic-academy/pkg/pagination"
	"quranic-academy/repositories"
	"quranic-academy/utils"
)

type SchoolService struct {
	DB            *gorm.DB
	Tenant        *repositories.TenantRepo
	Users         *repositories.UserRepo
	Schools       *repositories.SchoolRepo
	Audit         *repositories.AuditRepo
	Subscriptions *SubscriptionService
}

// actor context resolved from the authenticated user row (never from request body)
type Actor struct {
	User      *models.User
	SchoolID  uint
	TeacherID *uint // teacher profile id if role=teacher
	IsTeacher bool
	IsAdmin   bool // owner, additional administrator, or legacy school_admin
	IsOwner   bool // the school's single school_owner account
}

func (a Actor) CanManageUsers() bool {
	return a.User != nil && (a.IsOwner || a.User.Role.Name == models.RoleSchoolAdministrator)
}

func (a Actor) CanManageTeachers() bool {
	return a.CanManageUsers()
}

func (s *SchoolService) ResolveActor(u *models.User) Actor {
	a := Actor{User: u}
	if u != nil && u.SchoolID != nil {
		a.SchoolID = *u.SchoolID
	}
	a.IsAdmin = u.Role.Name == models.RoleSchoolOwner || u.Role.Name == models.RoleSchoolAdmin || u.Role.Name == models.RoleSchoolAdministrator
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
		"attendanceToday":     attToday,
		"quranRecordsToday":   quranToday,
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

// ---- teachers / administrators (owner or additional administrator) -----------------
type CreateTeacherInput struct {
	FullName    string `json:"fullName"`
	Username    string `json:"username"`
	Email       string `json:"email"`
	PhoneNumber string `json:"phoneNumber"`
	Password    string `json:"password"`
	Subject     string `json:"subject"`
	BranchID    *uint  `json:"branchId"`
}

type CreateSchoolUserInput struct {
	FullName    string `json:"fullName"`
	Username    string `json:"username"`
	Email       string `json:"email"`
	PhoneNumber string `json:"phoneNumber"`
	Password    string `json:"password"`
	Role        string `json:"role"`
	Subject     string `json:"subject"`
	BranchID    *uint  `json:"branchId"`
}

// CreateSchoolUser creates a teacher or an additional school administrator.
// The role, school and quota are all derived server-side; the client cannot
// choose school_owner, a platform role, or another tenant.
func (s *SchoolService) CreateSchoolUser(a Actor, in CreateSchoolUserInput) (*models.User, *models.Teacher, error) {
	if !a.CanManageUsers() {
		return nil, nil, ErrForbidden
	}
	role := strings.ToLower(strings.TrimSpace(in.Role))
	if role == "" {
		role = models.RoleTeacher
	}
	if role != models.RoleTeacher && role != models.RoleSchoolAdministrator {
		return nil, nil, FieldErrors{"role": "role must be teacher or school_administrator"}
	}
	if role == models.RoleSchoolAdministrator && !a.IsOwner {
		return nil, nil, ErrForbidden
	}

	fe := FieldErrors{}
	fullName := strings.TrimSpace(in.FullName)
	username := strings.TrimSpace(in.Username)
	email := strings.ToLower(strings.TrimSpace(in.Email))
	if fullName == "" {
		fe["fullName"] = "required"
	}
	if !utils.ValidUsername(username) {
		fe["username"] = "invalid username"
	}
	if !utils.ValidEmail(email) {
		fe["email"] = "invalid email"
	}
	if ok, msg := utils.ValidPassword(in.Password); !ok {
		fe["password"] = msg
	}
	if s.Users.ExistsUsername(username) {
		fe["username"] = "username already taken"
	}
	if s.Users.ExistsEmail(email) {
		fe["email"] = "email already registered"
	}
	if role == models.RoleTeacher && in.BranchID != nil {
		branch, err := s.Tenant.GetBranch(a.SchoolID, *in.BranchID)
		if err != nil {
			fe["branchId"] = "branch not found in this school"
		} else if !branch.IsActive {
			fe["branchId"] = "branch is inactive"
		}
	}
	if len(fe) > 0 {
		return nil, nil, fe
	}

	kind := "teacher"
	if role == models.RoleSchoolAdministrator {
		kind = "administrator"
	}
	if s.Subscriptions != nil {
		if err := s.Subscriptions.EnsureCapacity(a, kind, 1); err != nil {
			return nil, nil, err
		}
	}

	roleID, err := database.RoleIDByName(s.DB, role)
	if err != nil {
		return nil, nil, err
	}
	hash, err := utils.HashPassword(in.Password)
	if err != nil {
		return nil, nil, err
	}
	var user models.User
	var prof *models.Teacher
	err = s.DB.Transaction(func(tx *gorm.DB) error {
		user = models.User{
			FullName: fullName, Username: username, Email: email,
			PhoneNumber: in.PhoneNumber, PasswordHash: hash, SchoolID: &a.SchoolID,
			RoleID: roleID, AccountStatus: models.AccountActive,
		}
		if role == models.RoleTeacher {
			user.BranchID = in.BranchID
		}
		if err := tx.Create(&user).Error; err != nil {
			return err
		}
		if role == models.RoleTeacher {
			prof = &models.Teacher{
				SchoolID: a.SchoolID, UserID: &user.ID, Name: fullName,
				Phone: in.PhoneNumber, Email: email, Subject: in.Subject, BranchID: in.BranchID,
			}
			return tx.Create(prof).Error
		}
		return nil
	})
	if err != nil {
		return nil, nil, err
	}
	action := "school.user.create"
	if role == models.RoleTeacher {
		action = "teacher.create"
	}
	s.Audit.Log(&a.User.ID, &a.SchoolID, action, "user", fmt.Sprint(user.ID), fullName, "")
	return &user, prof, nil
}

func (s *SchoolService) CreateTeacher(a Actor, in CreateTeacherInput) (*models.Teacher, *models.User, error) {
	u, t, err := s.CreateSchoolUser(a, CreateSchoolUserInput{
		FullName: in.FullName, Username: in.Username, Email: in.Email,
		PhoneNumber: in.PhoneNumber, Password: in.Password, Role: models.RoleTeacher,
		Subject: in.Subject, BranchID: in.BranchID,
	})
	if err != nil {
		return nil, nil, err
	}
	return t, u, nil
}

type UpdateTeacherInput struct {
	FullName    string `json:"fullName"`
	Email       string `json:"email"`
	PhoneNumber string `json:"phoneNumber"`
	Subject     string `json:"subject"`
	BranchID    *uint  `json:"branchId"`
}

func (s *SchoolService) UpdateTeacher(a Actor, id uint, in UpdateTeacherInput) (*models.Teacher, error) {
	if !a.IsAdmin {
		return nil, ErrForbidden
	}
	teacher, err := s.Tenant.GetTeacher(a.SchoolID, id)
	if err != nil {
		return nil, ErrNotFound
	}
	name := strings.TrimSpace(in.FullName)
	email := strings.ToLower(strings.TrimSpace(in.Email))
	fe := FieldErrors{}
	if name == "" {
		fe["fullName"] = "required"
	} else if len([]rune(name)) > 160 {
		fe["fullName"] = "must be 160 characters or fewer"
	}
	if !utils.ValidEmail(email) {
		fe["email"] = "invalid email"
	}
	if teacher.UserID != nil {
		user, userErr := s.Users.ByID(*teacher.UserID)
		if userErr != nil {
			return nil, ErrNotFound
		}
		if email != user.Email && s.Users.ExistsEmail(email) {
			fe["email"] = "email already registered"
		}
	}
	if len(in.PhoneNumber) > 32 {
		fe["phoneNumber"] = "must be 32 characters or fewer"
	}
	if len(in.Subject) > 120 {
		fe["subject"] = "must be 120 characters or fewer"
	}
	if in.BranchID != nil {
		branch, branchErr := s.Tenant.GetBranch(a.SchoolID, *in.BranchID)
		if branchErr != nil {
			fe["branchId"] = "branch not found in this school"
		} else if !branch.IsActive && (teacher.BranchID == nil || *teacher.BranchID != *in.BranchID) {
			fe["branchId"] = "branch is inactive"
		}
	}
	if len(fe) > 0 {
		return nil, fe
	}
	err = s.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.Teacher{}).Where("school_id = ? AND id = ?", a.SchoolID, id).Updates(map[string]interface{}{
			"name": name, "email": email, "phone": strings.TrimSpace(in.PhoneNumber), "subject": strings.TrimSpace(in.Subject), "branch_id": in.BranchID,
		}).Error; err != nil {
			return err
		}
		if teacher.UserID != nil {
			if err := tx.Model(&models.User{}).Where("id = ? AND school_id = ?", *teacher.UserID, a.SchoolID).Updates(map[string]interface{}{
				"full_name": name, "email": email, "phone_number": strings.TrimSpace(in.PhoneNumber), "branch_id": in.BranchID,
			}).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return s.Tenant.GetTeacher(a.SchoolID, id)
}

type UpdateSchoolUserInput struct {
	FullName      string `json:"fullName"`
	Username      string `json:"username"`
	Email         string `json:"email"`
	PhoneNumber   string `json:"phoneNumber"`
	AccountStatus string `json:"accountStatus"`
	Role          string `json:"role"`
}

// UpdateSchoolUser lets the owner (and an additional administrator for their own
// account or a teacher) edit profile data, role (owner only) or account status.
// The school, tenant and protected roles are derived server-side.
func (s *SchoolService) UpdateSchoolUser(a Actor, id uint, in UpdateSchoolUserInput) (*models.User, error) {
	if !a.CanManageUsers() {
		return nil, ErrForbidden
	}
	target, err := s.Users.ByID(id)
	if err != nil {
		return nil, ErrNotFound
	}
	if target.SchoolID == nil || *target.SchoolID != a.SchoolID {
		return nil, ErrNotFound
	}
	if target.Role.Name == models.RoleSchoolOwner && !a.IsOwner {
		return nil, ErrForbidden
	}
	if !a.IsOwner && target.ID != a.User.ID && (target.Role.Name == models.RoleSchoolAdministrator || target.Role.Name == models.RoleSchoolAdmin) {
		return nil, ErrForbidden
	}
	if !a.IsOwner && strings.TrimSpace(in.Role) != "" {
		return nil, ErrForbidden
	}
	if !a.IsOwner && target.ID == a.User.ID && strings.TrimSpace(in.AccountStatus) != "" {
		return nil, ErrForbidden
	}
	if a.IsOwner && target.ID == a.User.ID && (strings.TrimSpace(in.Role) != "" || strings.TrimSpace(in.AccountStatus) != "") {
		return nil, ErrForbidden
	}
	if a.IsOwner && target.Role.Name == models.RoleSchoolOwner && (strings.TrimSpace(in.Role) != "" || strings.ToLower(strings.TrimSpace(in.AccountStatus)) == "suspended") {
		return nil, ErrForbidden
	}

	fe := FieldErrors{}
	fullName := strings.TrimSpace(in.FullName)
	username := strings.TrimSpace(in.Username)
	email := strings.ToLower(strings.TrimSpace(in.Email))
	if fullName != "" {
		target.FullName = fullName
	}
	if username != "" {
		if !utils.ValidUsername(username) {
			fe["username"] = "invalid username"
		} else if username != target.Username && s.Users.ExistsUsername(username) {
			fe["username"] = "username already taken"
		}
		target.Username = username
	}
	if email != "" {
		if !utils.ValidEmail(email) {
			fe["email"] = "invalid email"
		} else if email != target.Email && s.Users.ExistsEmail(email) {
			fe["email"] = "email already registered"
		}
		target.Email = email
	}
	if in.PhoneNumber != "" {
		target.PhoneNumber = strings.TrimSpace(in.PhoneNumber)
	}
	status := strings.ToLower(strings.TrimSpace(in.AccountStatus))
	switch status {
	case "":
	case models.AccountActive, "suspended":
		target.AccountStatus = status
	default:
		fe["accountStatus"] = "account status must be active or suspended"
	}
	newRole := target.Role.Name
	if strings.TrimSpace(in.Role) != "" {
		requested := strings.ToLower(strings.TrimSpace(in.Role))
		if requested != models.RoleTeacher && requested != models.RoleSchoolAdministrator {
			fe["role"] = "role must be teacher or school_administrator"
		} else if roleID, err := database.RoleIDByName(s.DB, requested); err == nil {
			target.RoleID = roleID
			newRole = requested
		} else {
			fe["role"] = "unknown role"
		}
	}
	if len(fe) > 0 {
		return nil, fe
	}

	// Clear the stale role association before Save; otherwise GORM can write
	// the old role_id back when persisting the user.
	target.Role = models.Role{}
	if err := s.DB.Save(target).Error; err != nil {
		return nil, err
	}
	if newRole == models.RoleTeacher {
		_ = s.DB.Model(&models.Teacher{}).Where("user_id = ? AND school_id = ?", target.ID, a.SchoolID).Updates(map[string]interface{}{
			"name": target.FullName, "email": target.Email, "phone": target.PhoneNumber,
		})
	}
	updated, err := s.Users.ByID(target.ID)
	if err != nil {
		return nil, err
	}
	s.Audit.Log(&a.User.ID, &a.SchoolID, "school.user.update", "user", fmt.Sprint(updated.ID), updated.FullName, "")
	return updated, nil
}

// DeactivateSchoolUser suspends a user without deleting records. The owner and
// an additional administrator may deactivate teachers; the owner may deactivate
// any account except themselves. Existing student/teacher records are preserved.
func (s *SchoolService) DeactivateSchoolUser(a Actor, id uint) error {
	if !a.CanManageUsers() {
		return ErrForbidden
	}
	target, err := s.Users.ByID(id)
	if err != nil {
		return ErrNotFound
	}
	if target.SchoolID == nil || *target.SchoolID != a.SchoolID {
		return ErrNotFound
	}
	if target.Role.Name == models.RoleSchoolOwner {
		return ErrForbidden
	}
	if !a.IsOwner && (target.Role.Name == models.RoleSchoolAdministrator || target.Role.Name == models.RoleSchoolAdmin) {
		return ErrForbidden
	}
	if target.ID == a.User.ID && !a.IsOwner {
		return ErrForbidden
	}
	target.AccountStatus = "suspended"
	if err := s.DB.Save(target).Error; err != nil {
		return err
	}
	now := time.Now()
	_ = s.DB.Model(&models.RefreshSession{}).
		Where("user_id = ? AND revoked_at IS NULL", id).
		Update("revoked_at", now).Error
	s.Audit.Log(&a.User.ID, &a.SchoolID, "school.user.deactivate", "user", fmt.Sprint(target.ID), target.FullName, "")
	return nil
}

// ---- students / classes (teacher restricted to assigned classes) -----------
func (s *SchoolService) ListStudents(a Actor, status string) ([]models.Student, error) {
	if a.IsTeacher {
		return s.Tenant.ListStudents(a.SchoolID, s.teacherClassIDs(a), true, status)
	}
	return s.Tenant.ListStudents(a.SchoolID, nil, false, status)
}
func (s *SchoolService) ListStudentsPaginated(a Actor, status string, p pagination.Params) ([]models.Student, pagination.Meta, error) {
	if a.IsTeacher {
		return s.Tenant.ListStudentsPaginated(a.SchoolID, s.teacherClassIDs(a), true, status, p)
	}
	return s.Tenant.ListStudentsPaginated(a.SchoolID, nil, false, status, p)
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
	if s.Subscriptions != nil {
		if err := s.Subscriptions.EnsureCapacity(a, "student", 1); err != nil {
			return nil, err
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

func (s *SchoolService) ListClasses(a Actor, branchID *uint) ([]models.Class, error) {
	if a.IsTeacher {
		if a.TeacherID == nil {
			return []models.Class{}, nil
		}
		return s.Tenant.ListClasses(a.SchoolID, a.TeacherID, branchID)
	}
	return s.Tenant.ListClasses(a.SchoolID, nil, branchID)
}
func (s *SchoolService) ListClassesPaginated(a Actor, branchID *uint, p pagination.Params) ([]models.Class, pagination.Meta, error) {
	if a.IsTeacher {
		if a.TeacherID == nil {
			return []models.Class{}, pagination.BuildMeta(p.Page, p.PageSize, 0), nil
		}
		return s.Tenant.ListClassesPaginated(a.SchoolID, a.TeacherID, branchID, p)
	}
	return s.Tenant.ListClassesPaginated(a.SchoolID, nil, branchID, p)
}
func (s *SchoolService) ListTeachers(a Actor, branchID *uint) ([]models.Teacher, error) {
	var out []models.Teacher
	q := s.DB.Preload("Branch").Where("school_id = ?", a.SchoolID).Order("created_at DESC")
	if branchID != nil {
		q = q.Where("branch_id = ?", *branchID)
	}
	err := q.Find(&out).Error
	return out, err
}
func (s *SchoolService) ListTeachersPaginated(a Actor, branchID *uint, p pagination.Params) ([]models.Teacher, pagination.Meta, error) {
	q := s.DB.Model(&models.Teacher{}).Where("school_id = ?", a.SchoolID)
	if branchID != nil {
		q = q.Where("branch_id = ?", *branchID)
	}
	if p.Search != "" {
		like := "%" + p.Search + "%"
		q = q.Where("name LIKE ? OR email LIKE ? OR phone LIKE ?", like, like, like)
	}
	allowed := map[string]string{"name": "name", "email": "email", "created_at": "created_at"}
	var out []models.Teacher
	meta, err := pagination.PaginateGORM(q, p, allowed, "created_at DESC", &out)
	return out, meta, err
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
	if in.BranchID != nil {
		branch, err := s.Tenant.GetBranch(a.SchoolID, *in.BranchID)
		if err != nil {
			return nil, FieldErrors{"branchId": "branch not found in this school"}
		}
		if !branch.IsActive {
			return nil, FieldErrors{"branchId": "branch is inactive"}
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
	current, err := s.Tenant.GetClass(a.SchoolID, id)
	if err != nil {
		return ErrNotFound
	}
	if in.BranchID != nil {
		branch, err := s.Tenant.GetBranch(a.SchoolID, *in.BranchID)
		if err != nil {
			return FieldErrors{"branchId": "branch not found in this school"}
		}
		if !branch.IsActive && (current.BranchID == nil || *current.BranchID != *in.BranchID) {
			return FieldErrors{"branchId": "branch is inactive"}
		}
	}
	fields := map[string]interface{}{"name": in.Name, "level": in.Level, "is_active": in.IsActive, "shift": in.Shift, "branch_id": in.BranchID}
	if in.TeacherID != nil {
		if _, err := s.Tenant.GetTeacher(a.SchoolID, *in.TeacherID); err != nil {
			return FieldErrors{"teacherId": "teacher not found in this school"}
		}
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
	st, err := s.Tenant.GetStudent(a.SchoolID, rec.StudentID)
	if err != nil {
		return FieldErrors{"studentId": "student not found in this school"}
	}
	if !st.IsActive {
		return ErrStudentInactive
	}
	if a.IsTeacher {
		ok := false
		for _, id := range s.teacherStudentIDs(a) {
			if id == rec.StudentID {
				ok = true
				break
			}
		}
		if !ok {
			return ErrForbidden
		}
	}
	// Snapshot the student's class branch so the record is historical.
	if st.Class != nil && st.Class.BranchID != nil {
		rec.BranchID = st.Class.BranchID
	}
	if rec.Date == "" {
		rec.Date = time.Now().Format("2006-01-02")
	}
	return s.Tenant.UpsertAttendance(&rec)
}
func (s *SchoolService) ListAttendance(a Actor, date string, branchID *uint) ([]models.Attendance, error) {
	if a.IsTeacher {
		return s.Tenant.ListAttendance(a.SchoolID, date, s.teacherStudentIDs(a), true, branchID)
	}
	return s.Tenant.ListAttendance(a.SchoolID, date, nil, false, branchID)
}
func (s *SchoolService) ListAttendancePaginated(a Actor, date string, branchID *uint, p pagination.Params) ([]models.Attendance, pagination.Meta, error) {
	if a.IsTeacher {
		return s.Tenant.ListAttendancePaginated(a.SchoolID, date, s.teacherStudentIDs(a), true, branchID, p)
	}
	return s.Tenant.ListAttendancePaginated(a.SchoolID, date, nil, false, branchID, p)
}
func (s *SchoolService) CreateQuranRecord(a Actor, rec models.QuranRecord) error {
	if s.Subscriptions != nil {
		if err := s.Subscriptions.EnsureFeature(a, "quran_subcis"); err != nil {
			return err
		}
	}
	rec.SchoolID = a.SchoolID
	if rec.TeacherID == nil {
		rec.TeacherID = a.TeacherID
	}
	st, err := s.Tenant.GetStudent(a.SchoolID, rec.StudentID)
	if err != nil {
		return FieldErrors{"studentId": "student not found in this school"}
	}
	if !st.IsActive {
		return ErrStudentInactive
	}
	if a.IsTeacher {
		ok := false
		for _, id := range s.teacherStudentIDs(a) {
			if id == rec.StudentID {
				ok = true
				break
			}
		}
		if !ok {
			return ErrForbidden
		}
	}
	if st.Class != nil && st.Class.BranchID != nil {
		rec.BranchID = st.Class.BranchID
	}
	if rec.Date == "" {
		rec.Date = time.Now().Format("2006-01-02")
	}
	return s.Tenant.CreateQuranRecord(&rec)
}
func (s *SchoolService) ListQuranRecords(a Actor, branchID *uint) ([]models.QuranRecord, error) {
	if a.IsTeacher {
		return s.Tenant.ListQuranRecords(a.SchoolID, s.teacherStudentIDs(a), true, branchID)
	}
	return s.Tenant.ListQuranRecords(a.SchoolID, nil, false, branchID)
}
func (s *SchoolService) ListQuranRecordsPaginated(a Actor, branchID *uint, p pagination.Params) ([]models.QuranRecord, pagination.Meta, error) {
	if a.IsTeacher {
		return s.Tenant.ListQuranRecordsPaginated(a.SchoolID, s.teacherStudentIDs(a), true, branchID, p)
	}
	return s.Tenant.ListQuranRecordsPaginated(a.SchoolID, nil, false, branchID, p)
}

// ---- branches (tenant isolated) ---------------------------------------------
func (s *SchoolService) ListBranches(a Actor) ([]models.Branch, error) {
	return s.Tenant.ListBranches(a.SchoolID)
}
func (s *SchoolService) ListBranchesPaginated(a Actor, p pagination.Params) ([]models.Branch, pagination.Meta, error) {
	return s.Tenant.ListBranchesPaginated(a.SchoolID, p)
}
func (s *SchoolService) GetBranch(a Actor, id uint) (*models.Branch, error) {
	if !a.IsAdmin {
		return nil, ErrForbidden
	}
	b, err := s.Tenant.GetBranch(a.SchoolID, id)
	if err != nil {
		return nil, ErrNotFound
	}
	return b, nil
}
func (s *SchoolService) CreateBranch(a Actor, in models.Branch) (*models.Branch, error) {
	if !a.IsAdmin {
		return nil, ErrForbidden
	}
	in.SchoolID = a.SchoolID
	if err := validateBranch(&in); err != nil {
		return nil, err
	}
	exists, err := s.Tenant.BranchCodeExists(a.SchoolID, in.Code, 0)
	if err != nil {
		return nil, err
	}
	if exists {
		return nil, FieldErrors{"code": "code already taken"}
	}
	if err := s.Tenant.CreateBranch(&in); err != nil {
		if isUniqueConstraintError(err) {
			return nil, FieldErrors{"code": "code already taken"}
		}
		return nil, err
	}
	return &in, nil
}
func (s *SchoolService) UpdateBranch(a Actor, id uint, in models.Branch) error {
	if !a.IsAdmin {
		return ErrForbidden
	}
	if _, err := s.Tenant.GetBranch(a.SchoolID, id); err != nil {
		return ErrNotFound
	}
	in.SchoolID = a.SchoolID
	if err := validateBranch(&in); err != nil {
		return err
	}
	exists, err := s.Tenant.BranchCodeExists(a.SchoolID, in.Code, id)
	if err != nil {
		return err
	}
	if exists {
		return FieldErrors{"code": "code already taken"}
	}
	fields := map[string]interface{}{"name": in.Name, "code": in.Code, "address": in.Address, "phone": in.Phone, "description": in.Description, "is_active": in.IsActive}
	if err := s.Tenant.UpdateBranch(a.SchoolID, id, fields); err != nil {
		if isUniqueConstraintError(err) {
			return FieldErrors{"code": "code already taken"}
		}
		return err
	}
	return nil
}
func (s *SchoolService) DeleteBranch(a Actor, id uint) error {
	if !a.IsAdmin {
		return ErrForbidden
	}
	refs, err := s.Tenant.CountBranchReferences(id)
	if err != nil {
		return err
	}
	if len(refs) > 0 {
		return FieldErrors{"id": "branch has assigned records; reassign or delete them first"}
	}
	if err := s.Tenant.DeleteBranch(a.SchoolID, id); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return ErrNotFound
		}
		return err
	}
	return nil
}

func validateBranch(in *models.Branch) error {
	fe := FieldErrors{}
	in.Name = strings.TrimSpace(in.Name)
	in.Code = strings.ToUpper(strings.TrimSpace(in.Code))
	in.Address = strings.TrimSpace(in.Address)
	in.Phone = strings.TrimSpace(in.Phone)
	in.Description = strings.TrimSpace(in.Description)
	if in.Name == "" {
		fe["name"] = "required"
	} else if len([]rune(in.Name)) > 160 {
		fe["name"] = "must be 160 characters or fewer"
	}
	if in.Code == "" {
		fe["code"] = "required"
	} else if len(in.Code) > 64 {
		fe["code"] = "must be 64 characters or fewer"
	} else {
		for _, r := range in.Code {
			if !(r >= 'A' && r <= 'Z' || r >= '0' && r <= '9' || r == '-' || r == '_') {
				fe["code"] = "use letters, numbers, hyphens or underscores"
				break
			}
		}
	}
	if len([]rune(in.Address)) > 300 {
		fe["address"] = "must be 300 characters or fewer"
	}
	if len([]rune(in.Phone)) > 32 {
		fe["phone"] = "must be 32 characters or fewer"
	}
	if len([]rune(in.Description)) > 500 {
		fe["description"] = "must be 500 characters or fewer"
	}
	if len(fe) > 0 {
		return fe
	}
	return nil
}

func isUniqueConstraintError(err error) bool {
	if err == nil {
		return false
	}
	msg := strings.ToLower(err.Error())
	return strings.Contains(msg, "unique constraint") || strings.Contains(msg, "duplicate key") || strings.Contains(msg, "unique violation")
}
func (s *SchoolService) ToggleBranch(a Actor, id uint) (*models.Branch, error) {
	if !a.IsAdmin {
		return nil, ErrForbidden
	}
	b, err := s.Tenant.GetBranch(a.SchoolID, id)
	if err != nil {
		return nil, ErrNotFound
	}
	if err := s.Tenant.UpdateBranch(a.SchoolID, id, map[string]interface{}{"is_active": !b.IsActive}); err != nil {
		return nil, err
	}
	b.IsActive = !b.IsActive
	return b, nil
}
func (s *SchoolService) Reports(a Actor) (map[string]interface{}, error) {
	return s.Dashboard(a)
}
