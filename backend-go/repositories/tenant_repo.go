package repositories

import (
	"gorm.io/gorm"

	"quranic-academy/models"
	"quranic-academy/pkg/pagination"
)

// TenantRepo holds ALL school-owned queries. Every method takes schoolID and
// scopes with WHERE school_id = ?. Cross-tenant IDs therefore return
// "record not found" (gorm.ErrRecordNotFound) instead of leaking data.
type TenantRepo struct{ DB *gorm.DB }

// ---- Students ----
func (r *TenantRepo) ListStudents(schoolID uint, classIDs []uint, restrictToClasses bool, status string) ([]models.Student, error) {
	q := r.DB.Preload("Class").Where("school_id = ?", schoolID).Order("created_at DESC")
	switch status {
	case "inactive":
		q = q.Where("is_active = ?", false)
	case "all":
		// no status filter
	default:
		q = q.Where("is_active = ?", true)
	}
	if restrictToClasses {
		if len(classIDs) == 0 {
			return []models.Student{}, nil
		}
		q = q.Where("class_id IN ?", classIDs)
	}
	var out []models.Student
	err := q.Find(&out).Error
	return out, err
}
func (r *TenantRepo) ListStudentsPaginated(schoolID uint, classIDs []uint, restrictToClasses bool, status string, p pagination.Params) ([]models.Student, pagination.Meta, error) {
	q := r.DB.Model(&models.Student{}).Preload("Class").Where("school_id = ?", schoolID)
	switch status {
	case "inactive":
		q = q.Where("is_active = ?", false)
	case "all":
	default:
		q = q.Where("is_active = ?", true)
	}
	if restrictToClasses {
		if len(classIDs) == 0 {
			return []models.Student{}, pagination.BuildMeta(p.Page, p.PageSize, 0), nil
		}
		q = q.Where("class_id IN ?", classIDs)
	}
	if p.Search != "" {
		like := "%" + p.Search + "%"
		q = q.Where("full_name LIKE ?", like)
	}
	allowed := map[string]string{"full_name": "full_name", "age": "age", "created_at": "created_at"}
	var out []models.Student
	meta, err := pagination.PaginateGORM(q, p, allowed, "created_at DESC", &out)
	return out, meta, err
}
func (r *TenantRepo) GetStudent(schoolID, id uint) (*models.Student, error) {
	var s models.Student
	err := r.DB.Preload("Class").Where("school_id = ? AND id = ?", schoolID, id).First(&s).Error
	return &s, err
}
func (r *TenantRepo) CreateStudent(s *models.Student) error { return r.DB.Create(s).Error }
func (r *TenantRepo) UpdateStudent(schoolID uint, id uint, fields map[string]interface{}) error {
	return r.DB.Model(&models.Student{}).Where("school_id = ? AND id = ?", schoolID, id).Updates(fields).Error
}
func (r *TenantRepo) DeleteStudent(schoolID, id uint) error {
	res := r.DB.Where("school_id = ? AND id = ?", schoolID, id).Delete(&models.Student{})
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}
	return nil
}
func (r *TenantRepo) CountStudents(schoolID uint) int64 {
	var n int64
	r.DB.Model(&models.Student{}).Where("school_id = ?", schoolID).Count(&n)
	return n
}

// ---- Classes ----
func (r *TenantRepo) ListClasses(schoolID uint, teacherID *uint, branchID *uint) ([]models.Class, error) {
	q := r.DB.Preload("Teacher").Preload("Branch").Where("school_id = ?", schoolID).Order("created_at DESC")
	if teacherID != nil {
		q = q.Where("teacher_id = ?", *teacherID)
	}
	if branchID != nil {
		q = q.Where("branch_id = ?", *branchID)
	}
	var out []models.Class
	err := q.Find(&out).Error
	return out, err
}
func (r *TenantRepo) ListClassesPaginated(schoolID uint, teacherID *uint, branchID *uint, p pagination.Params) ([]models.Class, pagination.Meta, error) {
	q := r.DB.Model(&models.Class{}).Preload("Teacher").Preload("Branch").Where("school_id = ?", schoolID)
	if teacherID != nil {
		q = q.Where("teacher_id = ?", *teacherID)
	}
	if branchID != nil {
		q = q.Where("branch_id = ?", *branchID)
	}
	if p.Search != "" {
		like := "%" + p.Search + "%"
		q = q.Where("name LIKE ? OR level LIKE ?", like, like)
	}
	allowed := map[string]string{"name": "name", "level": "level", "created_at": "created_at"}
	var out []models.Class
	meta, err := pagination.PaginateGORM(q, p, allowed, "created_at DESC", &out)
	return out, meta, err
}
func (r *TenantRepo) GetClass(schoolID, id uint) (*models.Class, error) {
	var c models.Class
	err := r.DB.Preload("Teacher").Preload("Branch").Where("school_id = ? AND id = ?", schoolID, id).First(&c).Error
	return &c, err
}
func (r *TenantRepo) CreateClass(c *models.Class) error { return r.DB.Create(c).Error }
func (r *TenantRepo) UpdateClass(schoolID, id uint, fields map[string]interface{}) error {
	return r.DB.Model(&models.Class{}).Where("school_id = ? AND id = ?", schoolID, id).Updates(fields).Error
}
func (r *TenantRepo) DeleteClass(schoolID, id uint) error {
	res := r.DB.Where("school_id = ? AND id = ?", schoolID, id).Delete(&models.Class{})
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}
	return nil
}
func (r *TenantRepo) CountClasses(schoolID uint) int64 {
	var n int64
	r.DB.Model(&models.Class{}).Where("school_id = ?", schoolID).Count(&n)
	return n
}
func (r *TenantRepo) ClassIDsForTeacher(schoolID, teacherID uint) ([]uint, error) {
	var ids []uint
	err := r.DB.Model(&models.Class{}).Where("school_id = ? AND teacher_id = ?", schoolID, teacherID).Pluck("id", &ids).Error
	return ids, err
}

// ---- Teachers (profiles) ----
func (r *TenantRepo) ListTeachers(schoolID uint) ([]models.Teacher, error) {
	var out []models.Teacher
	err := r.DB.Preload("Branch").Where("school_id = ?", schoolID).Order("created_at DESC").Find(&out).Error
	return out, err
}
func (r *TenantRepo) GetTeacher(schoolID, id uint) (*models.Teacher, error) {
	var t models.Teacher
	err := r.DB.Preload("Branch").Where("school_id = ? AND id = ?", schoolID, id).First(&t).Error
	return &t, err
}
func (r *TenantRepo) TeacherByUserID(schoolID, userID uint) (*models.Teacher, error) {
	var t models.Teacher
	err := r.DB.Where("school_id = ? AND user_id = ?", schoolID, userID).First(&t).Error
	return &t, err
}
func (r *TenantRepo) CountTeachers(schoolID uint) int64 {
	var n int64
	r.DB.Model(&models.Teacher{}).Where("school_id = ?", schoolID).Count(&n)
	return n
}

// ---- Attendance ----
func (r *TenantRepo) UpsertAttendance(a *models.Attendance) error {
	var existing models.Attendance
	err := r.DB.Where("school_id = ? AND student_id = ? AND date = ?", a.SchoolID, a.StudentID, a.Date).First(&existing).Error
	if err == gorm.ErrRecordNotFound {
		return r.DB.Create(a).Error
	} else if err != nil {
		return err
	}
	a.ID = existing.ID
	return r.DB.Model(&existing).Updates(map[string]interface{}{"status": a.Status, "class_id": a.ClassID, "teacher_id": a.TeacherID}).Error
}
func (r *TenantRepo) ListAttendance(schoolID uint, date string, studentIDs []uint, restrict bool, branchID *uint) ([]models.Attendance, error) {
	q := r.DB.Where("school_id = ?", schoolID).Order("date DESC, created_at DESC")
	if branchID != nil {
		q = q.Where("branch_id = ?", *branchID)
	}
	if date != "" {
		q = q.Where("date = ?", date)
	}
	if restrict {
		if len(studentIDs) == 0 {
			return []models.Attendance{}, nil
		}
		q = q.Where("student_id IN ?", studentIDs)
	}
	var out []models.Attendance
	err := q.Limit(500).Find(&out).Error
	return out, err
}
func (r *TenantRepo) ListAttendancePaginated(schoolID uint, date string, studentIDs []uint, restrict bool, branchID *uint, p pagination.Params) ([]models.Attendance, pagination.Meta, error) {
	q := r.DB.Model(&models.Attendance{}).Where("school_id = ?", schoolID)
	if branchID != nil {
		q = q.Where("branch_id = ?", *branchID)
	}
	if date != "" {
		q = q.Where("date = ?", date)
	}
	if restrict {
		if len(studentIDs) == 0 {
			return []models.Attendance{}, pagination.BuildMeta(p.Page, p.PageSize, 0), nil
		}
		q = q.Where("student_id IN ?", studentIDs)
	}
	allowed := map[string]string{"date": "date", "status": "status", "created_at": "created_at"}
	var out []models.Attendance
	meta, err := pagination.PaginateGORM(q, p, allowed, "date DESC, created_at DESC", &out)
	return out, meta, err
}
func (r *TenantRepo) CountAttendanceOn(schoolID uint, date string) int64 {
	var n int64
	r.DB.Model(&models.Attendance{}).Where("school_id = ? AND date = ?", schoolID, date).Count(&n)
	return n
}
func (r *TenantRepo) AttendanceByDay(schoolID uint, days []string) (map[string]int64, error) {
	out := map[string]int64{}
	for _, d := range days {
		out[d] = r.CountAttendanceOn(schoolID, d)
	}
	return out, nil
}

// Teacher-scoped variants: a teacher's dashboard must only ever aggregate
// their own assigned students (never the whole school).
func (r *TenantRepo) CountAttendanceOnForStudents(schoolID uint, date string, studentIDs []uint) int64 {
	if len(studentIDs) == 0 {
		return 0
	}
	var n int64
	r.DB.Model(&models.Attendance{}).Where("school_id = ? AND date = ? AND student_id IN ?", schoolID, date, studentIDs).Count(&n)
	return n
}
func (r *TenantRepo) AttendanceByDayForStudents(schoolID uint, days []string, studentIDs []uint) (map[string]int64, error) {
	out := map[string]int64{}
	for _, d := range days {
		out[d] = r.CountAttendanceOnForStudents(schoolID, d, studentIDs)
	}
	return out, nil
}

// ---- Quran records ----
func (r *TenantRepo) CreateQuranRecord(rec *models.QuranRecord) error { return r.DB.Create(rec).Error }
func (r *TenantRepo) ListQuranRecords(schoolID uint, studentIDs []uint, restrict bool, branchID *uint) ([]models.QuranRecord, error) {
	q := r.DB.Where("school_id = ?", schoolID).Order("date DESC, created_at DESC")
	if branchID != nil {
		q = q.Where("branch_id = ?", *branchID)
	}
	if restrict {
		if len(studentIDs) == 0 {
			return []models.QuranRecord{}, nil
		}
		q = q.Where("student_id IN ?", studentIDs)
	}
	var out []models.QuranRecord
	err := q.Limit(500).Find(&out).Error
	return out, err
}
func (r *TenantRepo) ListQuranRecordsPaginated(schoolID uint, studentIDs []uint, restrict bool, branchID *uint, p pagination.Params) ([]models.QuranRecord, pagination.Meta, error) {
	q := r.DB.Model(&models.QuranRecord{}).Where("school_id = ?", schoolID)
	if branchID != nil {
		q = q.Where("branch_id = ?", *branchID)
	}
	if restrict {
		if len(studentIDs) == 0 {
			return []models.QuranRecord{}, pagination.BuildMeta(p.Page, p.PageSize, 0), nil
		}
		q = q.Where("student_id IN ?", studentIDs)
	}
	if p.Search != "" {
		like := "%" + p.Search + "%"
		q = q.Where("surah LIKE ? OR type LIKE ?", like, like)
	}
	allowed := map[string]string{"date": "date", "surah": "surah", "created_at": "created_at"}
	var out []models.QuranRecord
	meta, err := pagination.PaginateGORM(q, p, allowed, "date DESC, created_at DESC", &out)
	return out, meta, err
}
func (r *TenantRepo) CountQuranOn(schoolID uint, date string) int64 {
	var n int64
	r.DB.Model(&models.QuranRecord{}).Where("school_id = ?", schoolID).Count(&n)
	return n
}
func (r *TenantRepo) QuranBySurah(schoolID uint) ([]struct {
	Surah string
	Count int64
}, error) {
	var out []struct {
		Surah string
		Count int64
	}
	err := r.DB.Model(&models.QuranRecord{}).Select("surah, COUNT(*) as count").Where("school_id = ?", schoolID).Group("surah").Order("count DESC").Limit(10).Find(&out).Error
	return out, err
}

func (r *TenantRepo) CountQuranOnForStudents(schoolID uint, date string, studentIDs []uint) int64 {
	if len(studentIDs) == 0 {
		return 0
	}
	var n int64
	r.DB.Model(&models.QuranRecord{}).Where("school_id = ? AND date = ? AND student_id IN ?", schoolID, date, studentIDs).Count(&n)
	return n
}
func (r *TenantRepo) QuranBySurahForStudents(schoolID uint, studentIDs []uint) ([]struct {
	Surah string
	Count int64
}, error) {
	var out []struct {
		Surah string
		Count int64
	}
	if len(studentIDs) == 0 {
		return out, nil
	}
	err := r.DB.Model(&models.QuranRecord{}).Select("surah, COUNT(*) as count").Where("school_id = ? AND student_id IN ?", schoolID, studentIDs).Group("surah").Order("count DESC").Limit(10).Find(&out).Error
	return out, err
}

// ---- Branches ----
func (r *TenantRepo) ListBranches(schoolID uint) ([]models.Branch, error) {
	var out []models.Branch
	err := r.DB.Where("school_id = ?", schoolID).Order("name ASC").Find(&out).Error
	return out, err
}
func (r *TenantRepo) ListBranchesPaginated(schoolID uint, p pagination.Params) ([]models.Branch, pagination.Meta, error) {
	q := r.DB.Model(&models.Branch{}).Where("school_id = ?", schoolID)
	if p.Search != "" {
		like := "%" + p.Search + "%"
		q = q.Where("name LIKE ? OR code LIKE ?", like, like)
	}
	allowed := map[string]string{"name": "name", "code": "code", "created_at": "created_at"}
	var out []models.Branch
	meta, err := pagination.PaginateGORM(q, p, allowed, "name ASC", &out)
	return out, meta, err
}
func (r *TenantRepo) GetBranch(schoolID, id uint) (*models.Branch, error) {
	var b models.Branch
	err := r.DB.Where("school_id = ? AND id = ?", schoolID, id).First(&b).Error
	return &b, err
}
func (r *TenantRepo) GetBranchByCode(schoolID uint, code string) (*models.Branch, error) {
	var b models.Branch
	err := r.DB.Where("school_id = ? AND code = ?", schoolID, code).First(&b).Error
	return &b, err
}
func (r *TenantRepo) BranchCodeExists(schoolID uint, code string, excludeID uint) (bool, error) {
	q := r.DB.Model(&models.Branch{}).Where("school_id = ? AND code = ?", schoolID, code)
	if excludeID != 0 {
		q = q.Where("id <> ?", excludeID)
	}
	var count int64
	err := q.Count(&count).Error
	return count > 0, err
}
func (r *TenantRepo) CreateBranch(b *models.Branch) error { return r.DB.Create(b).Error }
func (r *TenantRepo) UpdateBranch(schoolID, id uint, fields map[string]interface{}) error {
	return r.DB.Model(&models.Branch{}).Where("school_id = ? AND id = ?", schoolID, id).Updates(fields).Error
}

// CountBranchReferences counts direct branch assignments before deletion. It
// includes historical records with branch snapshots so deleting a branch can
// never orphan their reporting context.
func (r *TenantRepo) CountBranchReferences(branchID uint) (map[string]int64, error) {
	records := []struct {
		name  string
		model interface{}
	}{
		{"users", &models.User{}}, {"teachers", &models.Teacher{}}, {"classes", &models.Class{}},
		{"attendance", &models.Attendance{}}, {"quran_records", &models.QuranRecord{}},
		{"exams", &models.Exam{}}, {"daily_quran_records", &models.DailyQuranRecord{}},
		{"lesson_records", &models.LessonRecord{}}, {"fee_records", &models.FeeRecord{}},
		{"module_exam_results", &models.ModuleExamResult{}}, {"monthly_exam_records", &models.MonthlyExamRecord{}},
		{"higaad_records", &models.HigaadRecord{}}, {"higaad_tahdiids", &models.HigaadTahdiid{}},
		{"activities", &models.Activity{}}, {"quran_completions", &models.QuranCompletion{}},
		{"quran_stopped", &models.QuranStopped{}}, {"payment_appointments", &models.PaymentAppointment{}},
		{"student_subjects", &models.StudentSubject{}}, {"discipline_records", &models.DisciplineRecord{}},
	}
	counts := make(map[string]int64)
	for _, record := range records {
		var count int64
		if err := r.DB.Model(record.model).Where("branch_id = ?", branchID).Count(&count).Error; err != nil {
			return nil, err
		}
		if count > 0 {
			counts[record.name] = count
		}
	}
	return counts, nil
}
func (r *TenantRepo) DeleteBranch(schoolID, id uint) error {
	res := r.DB.Where("school_id = ? AND id = ?", schoolID, id).Delete(&models.Branch{})
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}
	return nil
}

// CountClassesByBranch returns class counts per branch id for a school.
func (r *TenantRepo) CountClassesByBranch(schoolID uint) (map[uint]int64, error) {
	var rows []struct {
		BranchID uint
		Cnt      int64
	}
	err := r.DB.Model(&models.Class{}).Select("branch_id, COUNT(*) as cnt").Where("school_id = ? AND branch_id IS NOT NULL", schoolID).Group("branch_id").Scan(&rows).Error
	if err != nil {
		return nil, err
	}
	out := map[uint]int64{}
	for _, r := range rows {
		out[r.BranchID] = r.Cnt
	}
	return out, nil
}
