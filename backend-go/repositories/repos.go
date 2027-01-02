package repositories

import (
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"quranic-academy/models"
	"quranic-academy/pkg/pagination"
)

// Concrete repositories. Every tenant-owned query is scoped by school_id.

func NewUserRepo(db *gorm.DB) *UserRepo               { return &UserRepo{DB: db} }
func NewTeacherRepo(db *gorm.DB) *TeacherRepo         { return &TeacherRepo{DB: db} }
func NewStudentRepo(db *gorm.DB) *StudentRepo         { return &StudentRepo{DB: db} }
func NewClassRepo(db *gorm.DB) *ClassRepo             { return &ClassRepo{DB: db} }
func NewSubjectRepo(db *gorm.DB) *SubjectRepo         { return &SubjectRepo{DB: db} }
func NewApplicationRepo(db *gorm.DB) *ApplicationRepo { return &ApplicationRepo{DB: db} }
func NewAuditRepo(db *gorm.DB) *AuditRepo             { return &AuditRepo{DB: db} }

type UserRepo struct{ DB *gorm.DB }

func (r *UserRepo) WithRole() *gorm.DB { return r.DB.Preload("Role").Preload("School") }
func (r *UserRepo) ByID(id uint) (*models.User, error) {
	var u models.User
	err := r.WithRole().First(&u, id).Error
	return &u, err
}
func (r *UserRepo) ByLogin(login string) (*models.User, error) {
	var u models.User
	err := r.WithRole().Where("username = ? OR email = ?", login, login).First(&u).Error
	return &u, err
}
func (r *UserRepo) ExistsUsername(username string) bool {
	var n int64
	r.DB.Model(&models.User{}).Where("username = ?", username).Count(&n)
	return n > 0
}
func (r *UserRepo) ExistsEmail(email string) bool {
	var n int64
	r.DB.Model(&models.User{}).Where("email = ?", email).Count(&n)
	return n > 0
}
func (r *UserRepo) ByEmail(email string) (*models.User, error) {
	var u models.User
	err := r.WithRole().Where("email = ?", email).First(&u).Error
	return &u, err
}
func (r *UserRepo) ListBySchool(schoolID uint) ([]models.User, error) {
	var us []models.User
	err := r.WithRole().Where("school_id = ?", schoolID).Order("created_at DESC").Find(&us).Error
	return us, err
}
func (r *UserRepo) ListBySchoolPaginated(schoolID uint, p pagination.Params) ([]models.User, pagination.Meta, error) {
	q := r.DB.Model(&models.User{}).Preload("Role").Preload("School").Where("school_id = ?", schoolID)
	if p.Search != "" {
		like := "%" + p.Search + "%"
		q = q.Where("username LIKE ? OR email LIKE ? OR full_name LIKE ?", like, like, like)
	}
	allowed := map[string]string{"username": "username", "email": "email", "created_at": "created_at"}
	var out []models.User
	meta, err := pagination.PaginateGORM(q, p, allowed, "created_at DESC", &out)
	return out, meta, err
}
func (r *UserRepo) CountBySchool(schoolID uint) int64 {
	var n int64
	r.DB.Model(&models.User{}).Where("school_id = ?", schoolID).Count(&n)
	return n
}

type SchoolRepo struct{ DB *gorm.DB }

func (r *SchoolRepo) ByID(id uint) (*models.School, error) {
	var s models.School
	err := r.DB.First(&s, id).Error
	return &s, err
}
func (r *SchoolRepo) SlugTaken(slug string) bool {
	var n int64
	r.DB.Model(&models.School{}).Where("school_slug = ?", slug).Count(&n)
	return n > 0
}
func (r *SchoolRepo) List(search, status string) ([]models.School, error) {
	q := r.DB.Order("created_at DESC")
	if search != "" {
		q = q.Where("school_name ILIKE ? OR city ILIKE ? OR school_slug ILIKE ?", "%"+search+"%", "%"+search+"%", "%"+search+"%")
		// ILIKE is postgres-only; fall back handled by caller on sqlite via LIKE below if needed.
	}
	if status != "" {
		q = q.Where("status = ?", status)
	}
	var out []models.School
	err := q.Find(&out).Error
	if err != nil {
		// sqlite fallback (no ILIKE)
		q2 := r.DB.Order("created_at DESC")
		if search != "" {
			q2 = q2.Where("school_name LIKE ? OR city LIKE ?", "%"+search+"%", "%"+search+"%")
		}
		if status != "" {
			q2 = q2.Where("status = ?", status)
		}
		err = q2.Find(&out).Error
	}
	return out, err
}
func (r *SchoolRepo) ListPaginated(p pagination.Params, status string) ([]models.School, pagination.Meta, error) {
	buildQ := func(useILIKE bool) *gorm.DB {
		q := r.DB.Model(&models.School{})
		if p.Search != "" {
			like := "%" + p.Search + "%"
			if useILIKE {
				q = q.Where("school_name ILIKE ? OR city ILIKE ? OR school_slug ILIKE ?", like, like, like)
			} else {
				q = q.Where("school_name LIKE ? OR city LIKE ? OR school_slug LIKE ?", like, like, like)
			}
		}
		if status != "" {
			q = q.Where("status = ?", status)
		}
		return q
	}
	allowed := map[string]string{"school_name": "school_name", "status": "status", "created_at": "created_at"}
	var out []models.School
	meta, err := pagination.PaginateGORM(buildQ(true), p, allowed, "created_at DESC", &out)
	if err != nil {
		out = nil
		meta, err = pagination.PaginateGORM(buildQ(false), p, allowed, "created_at DESC", &out)
	}
	return out, meta, err
}
func (r *SchoolRepo) Count(status string) int64 {
	var n int64
	q := r.DB.Model(&models.School{})
	if status != "" {
		q = q.Where("status = ?", status)
	}
	q.Count(&n)
	return n
}

type ApplicationRepo struct{ DB *gorm.DB }

func (r *ApplicationRepo) ByID(id uint) (*models.SchoolApplication, error) {
	var a models.SchoolApplication
	err := r.DB.Preload("Applicant").First(&a, id).Error
	return &a, err
}
func (r *ApplicationRepo) ByReference(ref string) (*models.SchoolApplication, error) {
	var a models.SchoolApplication
	err := r.DB.Preload("Applicant").Where("reference = ?", ref).First(&a).Error
	return &a, err
}
func (r *ApplicationRepo) ByApplicant(userID uint) (*models.SchoolApplication, error) {
	var a models.SchoolApplication
	err := r.DB.Preload("Applicant").Where("applicant_user_id = ?", userID).Order("created_at DESC").First(&a).Error
	return &a, err
}
func (r *ApplicationRepo) List(status, search string) ([]models.SchoolApplication, error) {
	q := r.DB.Preload("Applicant").Order("created_at DESC")
	if status != "" {
		q = q.Where("status = ?", status)
	}
	if search != "" {
		q = q.Where("school_name LIKE ? OR city LIKE ? OR reference LIKE ?", "%"+search+"%", "%"+search+"%", "%"+search+"%")
	}
	var out []models.SchoolApplication
	err := q.Find(&out).Error
	return out, err
}
func (r *ApplicationRepo) ListPaginated(status string, p pagination.Params) ([]models.SchoolApplication, pagination.Meta, error) {
	q := r.DB.Model(&models.SchoolApplication{}).Preload("Applicant")
	if status != "" {
		q = q.Where("status = ?", status)
	}
	if p.Search != "" {
		like := "%" + p.Search + "%"
		q = q.Where("school_name LIKE ? OR city LIKE ? OR reference LIKE ?", like, like, like)
	}
	allowed := map[string]string{"school_name": "school_name", "status": "status", "created_at": "created_at"}
	var out []models.SchoolApplication
	meta, err := pagination.PaginateGORM(q, p, allowed, "created_at DESC", &out)
	return out, meta, err
}
func (r *ApplicationRepo) Count(status string) int64 {
	var n int64
	q := r.DB.Model(&models.SchoolApplication{})
	if status != "" {
		q = q.Where("status = ?", status)
	}
	q.Count(&n)
	return n
}

type AuditRepo struct{ DB *gorm.DB }

func (r *AuditRepo) Log(actor *uint, schoolID *uint, action, entityType, entityID, details, ip string) {
	row := models.AuditLog{ActorUserID: actor, SchoolID: schoolID, Action: action, EntityType: entityType, EntityID: entityID, Details: details, IP: ip}
	_ = r.DB.Create(&row).Error
}
func (r *AuditRepo) List(limit int) ([]models.AuditLog, error) {
	var out []models.AuditLog
	err := r.DB.Order("created_at DESC").Limit(limit).Find(&out).Error
	return out, err
}
func (r *AuditRepo) ListPaginated(p pagination.Params) ([]models.AuditLog, pagination.Meta, error) {
	q := r.DB.Model(&models.AuditLog{})
	if p.Search != "" {
		like := "%" + p.Search + "%"
		q = q.Where("action LIKE ? OR entity_type LIKE ? OR details LIKE ?", like, like, like)
	}
	allowed := map[string]string{"action": "action", "entity_type": "entity_type", "created_at": "created_at"}
	var out []models.AuditLog
	meta, err := pagination.PaginateGORM(q, p, allowed, "created_at DESC", &out)
	return out, meta, err
}

// TeacherRepo provides teacher lookups scoped by school.
type TeacherRepo struct{ DB *gorm.DB }

func (r *TeacherRepo) ByID(schoolID uint, id uint) (*models.Teacher, error) {
	var t models.Teacher
	err := r.DB.Where("school_id = ? AND id = ?", schoolID, id).First(&t).Error
	return &t, err
}

func (r *TeacherRepo) ByEmail(schoolID uint, email string) (*models.Teacher, error) {
	var t models.Teacher
	err := r.DB.Where("school_id = ? AND email = ?", schoolID, email).First(&t).Error
	return &t, err
}

func (r *TeacherRepo) List(schoolID uint) ([]models.Teacher, error) {
	var out []models.Teacher
	err := r.DB.Where("school_id = ?", schoolID).Order("name").Find(&out).Error
	return out, err
}

func (r *TeacherRepo) ExistsByEmail(schoolID uint, email string) bool {
	var n int64
	r.DB.Model(&models.Teacher{}).Where("school_id = ? AND email = ?", schoolID, email).Count(&n)
	return n > 0
}

// StudentRepo provides student lookups scoped by school.
type StudentRepo struct{ DB *gorm.DB }

func (r *StudentRepo) ByID(schoolID uint, id uint) (*models.Student, error) {
	var s models.Student
	err := r.DB.Where("school_id = ? AND id = ?", schoolID, id).Preload("Class").First(&s).Error
	return &s, err
}

func (r *StudentRepo) List(schoolID uint, classID *uint) ([]models.Student, error) {
	q := r.DB.Where("school_id = ?", schoolID)
	if classID != nil {
		q = q.Where("class_id = ?", *classID)
	}
	var out []models.Student
	err := q.Order("full_name").Find(&out).Error
	return out, err
}

func (r *StudentRepo) ExistsByFullNameAndClass(schoolID uint, name string, classID *uint) bool {
	var n int64
	q := r.DB.Model(&models.Student{}).Where("school_id = ? AND full_name = ?", schoolID, name)
	if classID != nil {
		q = q.Where("class_id = ?", *classID)
	}
	q.Count(&n)
	return n > 0
}

// ClassRepo provides class lookups scoped by school.
type ClassRepo struct{ DB *gorm.DB }

func (r *ClassRepo) ByID(schoolID uint, id uint) (*models.Class, error) {
	var c models.Class
	err := r.DB.Where("school_id = ? AND id = ?", schoolID, id).First(&c).Error
	return &c, err
}

func (r *ClassRepo) List(schoolID uint) ([]models.Class, error) {
	var out []models.Class
	err := r.DB.Where("school_id = ?", schoolID).Order("name").Find(&out).Error
	return out, err
}

func (r *ClassRepo) ExistsByName(schoolID uint, name string) bool {
	var n int64
	r.DB.Model(&models.Class{}).Where("school_id = ? AND name = ?", schoolID, name).Count(&n)
	return n > 0
}

// SubjectRepo provides subject lookups scoped by school.
type SubjectRepo struct{ DB *gorm.DB }

func (r *SubjectRepo) ByID(schoolID uint, id uint) (*models.Subject, error) {
	var s models.Subject
	err := r.DB.Where("school_id = ? AND id = ?", schoolID, id).First(&s).Error
	return &s, err
}

func (r *SubjectRepo) List(schoolID uint) ([]models.Subject, error) {
	var out []models.Subject
	err := r.DB.Where("school_id = ?", schoolID).Order("name").Find(&out).Error
	return out, err
}

func (r *SubjectRepo) ExistsByName(schoolID uint, name string) bool {
	var n int64
	r.DB.Model(&models.Subject{}).Where("school_id = ? AND name = ?", schoolID, name).Count(&n)
	return n > 0
}

// SessionRepo manages refresh sessions and revoked access tokens.
type SessionRepo struct{ DB *gorm.DB }

func NewSessionRepo(db *gorm.DB) *SessionRepo { return &SessionRepo{DB: db} }

// IsAccessTokenRevoked reports whether the JTI has been revoked and is not yet expired.
func (r *SessionRepo) IsAccessTokenRevoked(jti string) bool {
	var n int64
	r.DB.Model(&models.RevokedAccessToken{}).Where("jti = ? AND expires_at > ?", jti, time.Now()).Count(&n)
	return n > 0
}

// RevokeAccessToken records an access-token JTI as revoked before its expiry.
func (r *SessionRepo) RevokeAccessToken(jti string, userID uint, expiresAt time.Time) error {
	row := models.RevokedAccessToken{
		JTI:       jti,
		UserID:    userID,
		RevokedAt: time.Now(),
		ExpiresAt: expiresAt,
		CreatedAt: time.Now(),
	}
	return r.DB.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "jti"}},
		DoUpdates: clause.AssignmentColumns([]string{"revoked_at", "expires_at", "created_at"}),
	}).Create(&row).Error
}

// CleanupExpiredAccessTokens removes revoked tokens whose expiry has passed.
func (r *SessionRepo) CleanupExpiredAccessTokens() int64 {
	res := r.DB.Where("expires_at <= ?", time.Now()).Delete(&models.RevokedAccessToken{})
	return res.RowsAffected
}
