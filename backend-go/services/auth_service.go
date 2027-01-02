package services

import (
	"errors"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"

	"quranic-academy/config"
	"quranic-academy/database"
	"quranic-academy/locations"
	"quranic-academy/models"
	"quranic-academy/repositories"
	"quranic-academy/utils"
)

var (
	ErrValidation           = errors.New("validation_error")
	ErrConflict             = errors.New("conflict")
	ErrNotFound             = errors.New("not_found")
	ErrForbidden            = errors.New("forbidden")
	ErrStudentAlreadyExists = errors.New("student_already_exists")
	ErrStudentInactive      = errors.New("student_inactive")
)

type FieldErrors map[string]string

func (f FieldErrors) Error() string { return "validation_error" }

type AuthService struct {
	DB    *gorm.DB
	Users *repositories.UserRepo
	Apps  *repositories.ApplicationRepo
	Audit *repositories.AuditRepo
	Cfg   config.Config
	Notif *NotificationService
}

type RegisterInput struct {
	FullName           string `json:"fullName"`
	Username           string `json:"username"`
	PhoneNumber        string `json:"phoneNumber"`
	Email              string `json:"email"`
	Password           string `json:"password"`
	SchoolName         string `json:"schoolName"`
	SchoolAddress      string `json:"schoolAddress"`
	Country            string `json:"countryOrRegion"`
	AdministrativeArea string `json:"administrativeArea"`
	City               string `json:"city"`
	SchoolPhoneNumber  string `json:"schoolPhoneNumber"`
	SchoolEmail        string `json:"schoolEmail"`
}

func validateRegister(in RegisterInput, users *repositories.UserRepo) FieldErrors {
	f := FieldErrors{}
	req := map[string]string{
		"fullName": in.FullName, "username": in.Username, "phoneNumber": in.PhoneNumber,
		"email": in.Email, "password": in.Password, "schoolName": in.SchoolName,
		"schoolAddress": in.SchoolAddress, "countryOrRegion": in.Country, "city": in.City,
	}
	for k, v := range req {
		if strings.TrimSpace(v) == "" {
			f[k] = "required"
		}
	}
	if _, bad := f["email"]; !bad && !utils.ValidEmail(in.Email) {
		f["email"] = "invalid email format"
	}
	if _, bad := f["username"]; !bad && !utils.ValidUsername(in.Username) {
		f["username"] = "username must be 3-32 chars: letters, numbers, underscore"
	}
	if _, bad := f["phoneNumber"]; !bad && !utils.ValidPhone(in.PhoneNumber) {
		f["phoneNumber"] = "invalid phone number"
	}
	if in.SchoolPhoneNumber != "" && !utils.ValidPhone(in.SchoolPhoneNumber) {
		f["schoolPhoneNumber"] = "invalid phone number"
	}
	if in.SchoolEmail != "" && !utils.ValidEmail(in.SchoolEmail) {
		f["schoolEmail"] = "invalid email format"
	}
	if _, bad := f["password"]; !bad {
		if ok, msg := utils.ValidPassword(in.Password); !ok {
			f["password"] = msg
		}
	}
	if _, bad := f["countryOrRegion"]; !bad && !locations.ValidCountry(in.Country) {
		f["countryOrRegion"] = "unsupported country/region"
	}
	if _, bad := f["city"]; !bad && in.City != locations.OtherCity && !locations.ValidCity(in.Country, in.AdministrativeArea, in.City) {
		f["city"] = "city is not available for the selected region — choose Other / Not Listed"
	}
	if len(f) == 0 {
		if users.ExistsUsername(in.Username) {
			f["username"] = "username already taken"
		}
		if users.ExistsEmail(strings.ToLower(in.Email)) {
			f["email"] = "email already registered"
		}
	}
	return f
}

// Register creates a PENDING owner + PENDING application in one transaction.
// The school is NOT activated and no tenant exists until platform approval.
func (s *AuthService) Register(in RegisterInput, ip string) (*models.User, *models.SchoolApplication, error) {
	if fe := validateRegister(in, s.Users); len(fe) > 0 {
		return nil, nil, fe
	}
	hash, err := utils.HashPassword(in.Password)
	if err != nil {
		return nil, nil, err
	}
	ownerRoleID, err := database.RoleIDByName(s.DB, models.RoleSchoolOwner)
	if err != nil {
		return nil, nil, err
	}
	var user models.User
	var app models.SchoolApplication
	err = s.DB.Transaction(func(tx *gorm.DB) error {
		user = models.User{
			FullName: strings.TrimSpace(in.FullName), Username: in.Username,
			Email: strings.ToLower(strings.TrimSpace(in.Email)), PhoneNumber: in.PhoneNumber,
			PasswordHash: hash, RoleID: ownerRoleID, AccountStatus: models.AccountPending,
		}
		if err := tx.Create(&user).Error; err != nil {
			return err
		}
		app = models.SchoolApplication{
			Reference: utils.NewApplicationRef(), ApplicantUserID: user.ID,
			SchoolName: strings.TrimSpace(in.SchoolName), SchoolAddress: strings.TrimSpace(in.SchoolAddress),
			Country: in.Country, AdministrativeArea: in.AdministrativeArea, City: in.City,
			SchoolPhoneNumber: in.SchoolPhoneNumber, SchoolEmail: strings.ToLower(strings.TrimSpace(in.SchoolEmail)),
			Status: models.AppPending,
		}
		if err := tx.Create(&app).Error; err != nil {
			return err
		}
		// Transactional outbox: queued in the same tx, delivered async.
		if s.Notif != nil {
			subj, body := RegistrationReceivedEmail(user.FullName, app.SchoolName, app.Reference)
			if err := s.Notif.EnqueueOn(tx, user.Email, "application_received", subj, body, &user.ID, nil); err != nil {
				return err
			}
		}
		// Outbound WhatsApp notification to the super admin contact (best effort, outbox row).
		if s.Cfg.WhatsAppEnabled && s.Cfg.WhatsAppSupportPhoneNumber != "" && s.Cfg.WhatsAppPhoneNumberID != "" {
			msg := models.WhatsAppMessage{
				RecipientPhone:   s.Cfg.WhatsAppSupportPhoneNumber,
				NotificationType: "new_registration",
				RelatedID:        app.Reference,
				Content:          fmt.Sprintf("New school registration requires approval.\nSchool: %s\nOwner: %s\nPhone: %s\n\nPlease log in to Quranic Academy to review this registration.", app.SchoolName, user.FullName, user.PhoneNumber),
				Status:           "pending",
			}
			if err := tx.Create(&msg).Error; err != nil {
				// Notification failures must not reverse registration.
				_ = err
			}
		}
		return nil
	})
	if err != nil {
		return nil, nil, err
	}
	s.Audit.Log(&user.ID, nil, "application.submitted", "school_application", app.Reference, in.SchoolName, ip)
	// Reload with role for response
	u, err := s.Users.ByID(user.ID)
	if err != nil {
		return &user, &app, nil
	}
	a, _ := s.Apps.ByID(app.ID)
	return u, a, nil
}

func (s *AuthService) Login(login, password string) (*models.User, string, error) {
	u, err := s.Users.ByLogin(strings.TrimSpace(login))
	if err != nil {
		return nil, "", ErrForbidden
	}
	if !utils.CheckPassword(u.PasswordHash, password) {
		return nil, "", ErrForbidden
	}
	if !u.LoginEnabled {
		return nil, "", ErrForbidden
	}
	if u.AccountStatus == models.AccountSuspended || u.AccountStatus == models.AccountRejected {
		return nil, "", ErrForbidden
	}
	token, err := s.IssueToken(u)
	if err != nil {
		return nil, "", err
	}
	return u, token, nil
}

func (s *AuthService) accessTTL() time.Duration {
	if s.Cfg.AccessTokenMinutes > 0 {
		return time.Duration(s.Cfg.AccessTokenMinutes) * time.Minute
	}
	return time.Duration(s.Cfg.JWTExpiryHours) * time.Hour
}

func (s *AuthService) IssueToken(u *models.User) (string, error) {
	return utils.SignTokenWithDuration(s.Cfg.JWTSecret, u.ID, u.Role.Name, u.SchoolID, s.accessTTL())
}

func (s *AuthService) refreshDays() int {
	if s.Cfg.RefreshTokenDays > 0 {
		return s.Cfg.RefreshTokenDays
	}
	return 30
}

// createSessionOn inserts one refresh session (hash only) on the given handle.
func (s *AuthService) createSessionOn(db *gorm.DB, userID uint, family, ip, ua string) (string, *models.RefreshSession, error) {
	raw, err := utils.NewRefreshToken()
	if err != nil {
		return "", nil, err
	}
	sess := models.RefreshSession{
		UserID: userID, FamilyID: family, TokenHash: utils.HashToken(raw),
		ExpiresAt: time.Now().Add(time.Duration(s.refreshDays()) * 24 * time.Hour),
		IP:        ip, UserAgent: ua,
	}
	if err := db.Create(&sess).Error; err != nil {
		return "", nil, err
	}
	return raw, &sess, nil
}

func revokeSessionsOn(db *gorm.DB, where string, arg interface{}) error {
	now := time.Now()
	return db.Model(&models.RefreshSession{}).
		Where(where+" AND revoked_at IS NULL", arg).
		Update("revoked_at", now).Error
}

// LoginSession authenticates and starts a new refresh-token family.
// Returns the user, a short-lived access token, and the raw refresh token
// (which the handler sends only as an HttpOnly cookie — never in JSON).
func (s *AuthService) LoginSession(login, password, ip, ua string) (*models.User, string, string, error) {
	u, err := s.Users.ByLogin(strings.TrimSpace(login))
	if err != nil {
		return nil, "", "", ErrForbidden
	}
	if !utils.CheckPassword(u.PasswordHash, password) {
		return nil, "", "", ErrForbidden
	}
	if !u.LoginEnabled {
		return nil, "", "", ErrForbidden
	}
	if u.AccountStatus == models.AccountSuspended || u.AccountStatus == models.AccountRejected {
		return nil, "", "", ErrForbidden
	}
	family, err := utils.NewFamilyID()
	if err != nil {
		return nil, "", "", err
	}
	raw, _, err := s.createSessionOn(s.DB, u.ID, family, ip, ua)
	if err != nil {
		return nil, "", "", err
	}
	access, err := s.IssueToken(u)
	if err != nil {
		return nil, "", "", err
	}
	return u, access, raw, nil
}

// Refresh rotates a refresh token: the presented token is revoked and a
// successor in the same family is issued. Presenting an already-revoked
// token is treated as reuse (possible theft): the whole family is revoked.
// Account status and school status are re-verified on every refresh;
// suspended accounts/schools lose all sessions.
func (s *AuthService) Refresh(raw, ip, ua string) (*models.User, string, string, error) {
	if strings.TrimSpace(raw) == "" {
		return nil, "", "", ErrForbidden
	}
	var sess models.RefreshSession
	if err := s.DB.Where("token_hash = ?", utils.HashToken(raw)).First(&sess).Error; err != nil {
		return nil, "", "", ErrForbidden
	}
	if sess.RevokedAt != nil {
		// Reuse of a rotated/revoked token: kill the entire family.
		_ = revokeSessionsOn(s.DB, "family_id = ?", sess.FamilyID)
		uid := sess.UserID
		s.Audit.Log(&uid, nil, "auth.refresh_reuse_detected", "refresh_session", sess.FamilyID, "", ip)
		return nil, "", "", ErrForbidden
	}
	if time.Now().After(sess.ExpiresAt) {
		return nil, "", "", ErrForbidden
	}
	u, err := s.Users.ByID(sess.UserID)
	if err != nil {
		return nil, "", "", ErrForbidden
	}
	if u.AccountStatus == models.AccountSuspended || u.AccountStatus == models.AccountRejected || (u.School != nil && u.School.Status != models.SchoolActive) {
		_ = revokeSessionsOn(s.DB, "user_id = ?", u.ID)
		return nil, "", "", ErrForbidden
	}
	var newRaw string
	var newSess *models.RefreshSession
	err = s.DB.Transaction(func(tx *gorm.DB) error {
		var r string
		var ns *models.RefreshSession
		var cerr error
		r, ns, cerr = s.createSessionOn(tx, u.ID, sess.FamilyID, ip, ua)
		if cerr != nil {
			return cerr
		}
		now := time.Now()
		if err := tx.Model(&models.RefreshSession{}).Where("id = ?", sess.ID).
			Updates(map[string]interface{}{"revoked_at": now, "replaced_by": ns.ID}).Error; err != nil {
			return err
		}
		newRaw, newSess = r, ns
		return nil
	})
	if err != nil {
		return nil, "", "", err
	}
	_ = newSess
	access, err := s.IssueToken(u)
	if err != nil {
		return nil, "", "", err
	}
	return u, access, newRaw, nil
}

// Logout revokes the session behind the presented refresh token (if valid).
func (s *AuthService) Logout(raw string) {
	if strings.TrimSpace(raw) == "" {
		return
	}
	now := time.Now()
	_ = s.DB.Model(&models.RefreshSession{}).
		Where("token_hash = ? AND revoked_at IS NULL", utils.HashToken(raw)).
		Update("revoked_at", now).Error
}

// RevokeAllUserSessionsOn revokes every active session for a user on the
// given handle (used inside suspension transactions).
func (s *AuthService) RevokeAllUserSessionsOn(db *gorm.DB, userID uint) error {
	return revokeSessionsOn(db, "user_id = ?", userID)
}

var _ = time.Now
