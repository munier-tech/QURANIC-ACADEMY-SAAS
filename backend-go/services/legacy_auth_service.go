package services

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"

	"quranic-academy/config"
	"quranic-academy/database"
	"quranic-academy/models"
	"quranic-academy/repositories"
	"quranic-academy/utils"
)

// mapLegacyRole maps Node role strings to Go role names.
//
// Only explicitly supported legacy roles are recognized. Unknown or invalid
// roles return ok=false and must be REJECTED by the caller — never silently
// defaulted to a real role (an unknown role must never gain permissions).
//
// Mapping (legacy Node -> Go):
//   - "super_admin", "superadmin" -> school_owner (Finance gating compatibility;
//     legacy Finance checks required the school-level super_admin role, which is
//     now school_owner — this NEVER grants platform_super_admin)
//   - "admin"                  -> school_admin (school-scoped admin, see models)
//   - "teacher"                -> teacher
//   - "platform_super_admin"   -> platform_super_admin (Go-native accounts only)
func mapLegacyRole(legacy string) (goRole string, ok bool) {
	l := strings.ToLower(strings.TrimSpace(legacy))
	switch l {
	case "super_admin", "superadmin":
		return models.RoleSchoolOwner, true
	case "admin":
		return models.RoleSchoolAdmin, true
	case "teacher":
		return models.RoleTeacher, true
	case "platform_super_admin":
		return models.RolePlatformSuperAdmin, true
	case "school_owner":
		return models.RoleSchoolOwner, true
	case "school_admin":
		return models.RoleSchoolAdmin, true
	case "school_administrator":
		return models.RoleSchoolAdministrator, true
	default:
		return "", false
	}
}

// LegacyAuthService handles the Node-shaped /api/auth endpoints:
// signUp, login, WhoAmI, logout, forgot-password, reset-password,
// list users, update user, delete user.
type LegacyAuthService struct {
	DB            *gorm.DB
	Users         *repositories.UserRepo
	Teachers      *repositories.TeacherRepo
	Apps          *repositories.ApplicationRepo
	Audit         *repositories.AuditRepo
	Cfg           config.Config
	Subscriptions *SubscriptionService
}

// LegacyRegisterInput mirrors the Node signUp body (email/username/password/role
// plus optional profilePicture as a base64 data URL).
type LegacyRegisterInput struct {
	Username       string `json:"username"`
	Password       string `json:"password"`
	Email          string `json:"email"`
	FullName       string `json:"fullName"`
	ProfilePicture string `json:"profilePicture"`
	Role           string `json:"role"`
}

func (s *LegacyAuthService) validateRegister(in LegacyRegisterInput) FieldErrors {
	f := FieldErrors{}
	req := map[string]string{
		"username": in.Username, "password": in.Password,
		"email": in.Email, "role": in.Role,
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
	if _, bad := f["password"]; !bad {
		if ok, msg := utils.ValidPassword(in.Password); !ok {
			f["password"] = msg
		}
	}
	// Unknown roles are rejected outright — never defaulted to a real role.
	if _, bad := f["role"]; !bad {
		if _, ok := mapLegacyRole(in.Role); !ok {
			f["role"] = "unsupported role"
		}
	}
	if len(f) == 0 {
		if s.Users.ExistsUsername(in.Username) {
			f["username"] = "username already taken"
		}
		if s.Users.ExistsEmail(strings.ToLower(in.Email)) {
			f["email"] = "email already registered"
		}
	}
	return f
}

// LegacySignUp is the unauthenticated registration path. Public signup is
// disabled: it must never create admin or teacher accounts. School owners
// are established only through the platform-approved registration flow, and
// teachers are created by the school owner via LegacySignUpAs.
func (s *LegacyAuthService) LegacySignUp(in LegacyRegisterInput, ip string) (*models.User, error) {
	return nil, ErrForbidden
}

// IssueLegacySession creates a fresh refresh session + access token for a
// user (used after public signUp, mirroring Node setting the auth cookie).
func (s *LegacyAuthService) IssueLegacySession(user *models.User, ip, ua string) (string, string, error) {
	family, _ := utils.NewFamilyID()
	rawRefresh, _, err := s.createSessionOn(s.DB, user.ID, family, ip, ua)
	if err != nil {
		return "", "", err
	}
	accessToken, err := utils.SignTokenWithDuration(s.Cfg.JWTSecret, user.ID, user.Role.Name, user.SchoolID, time.Duration(s.Cfg.AccessTokenMinutes)*time.Minute)
	return accessToken, rawRefresh, err
}

// LegacySignUpAs creates a teacher or additional school administrator account
// on behalf of the school owner. The school is derived from the authenticated
// actor's record; the API forces the school and never creates another owner.
// Teacher and administrator quotas are enforced by the active subscription.
func (s *LegacyAuthService) LegacySignUpAs(actor *models.User, in LegacyRegisterInput, ip string) (*models.User, error) {
	if actor == nil {
		return s.LegacySignUp(in, ip)
	}
	if actor.Role.Name != models.RoleSchoolOwner && actor.Role.Name != models.RoleSchoolAdministrator {
		return nil, ErrForbidden
	}
	if actor.SchoolID == nil {
		return nil, ErrForbidden
	}
	if strings.TrimSpace(in.Role) == "" {
		in.Role = "teacher"
	}
	goRole, roleOK := mapLegacyRole(in.Role)
	if !roleOK {
		return nil, FieldErrors{"role": "unsupported role"}
	}
	if goRole != models.RoleTeacher && goRole != models.RoleSchoolAdministrator {
		return nil, FieldErrors{"role": "only teacher or school_administrator accounts can be created here"}
	}
	if goRole == models.RoleSchoolAdministrator && actor.Role.Name != models.RoleSchoolOwner {
		return nil, ErrForbidden
	}
	if fe := s.validateRegister(in); len(fe) > 0 {
		return nil, fe
	}
	kind := "teacher"
	if goRole == models.RoleSchoolAdministrator {
		kind = "administrator"
	}
	if s.Subscriptions != nil {
		act := Actor{
			User:     actor,
			SchoolID: *actor.SchoolID,
			IsAdmin:  actor.Role.Name == models.RoleSchoolOwner || actor.Role.Name == models.RoleSchoolAdministrator,
			IsOwner:  actor.Role.Name == models.RoleSchoolOwner,
		}
		if err := s.Subscriptions.EnsureCapacity(act, kind, 1); err != nil {
			return nil, err
		}
	}
	roleID, err := database.RoleIDByName(s.DB, goRole)
	if err != nil {
		return nil, err
	}
	hash, err := utils.HashPassword(in.Password)
	if err != nil {
		return nil, err
	}
	fullName := strings.TrimSpace(in.FullName)
	if fullName == "" {
		fullName = in.Username
	}
	email := strings.ToLower(strings.TrimSpace(in.Email))
	var user models.User
	err = s.DB.Transaction(func(tx *gorm.DB) error {
		user = models.User{
			FullName: fullName, Username: in.Username, PasswordHash: hash,
			Email:  email,
			RoleID: roleID, AccountStatus: models.AccountActive,
			ProfilePicture: in.ProfilePicture, SchoolID: actor.SchoolID,
		}
		if err := tx.Create(&user).Error; err != nil {
			return err
		}
		if goRole != models.RoleTeacher {
			return nil
		}
		var prof models.Teacher
		err := tx.Where("school_id = ? AND email = ?", *actor.SchoolID, email).First(&prof).Error
		if err == gorm.ErrRecordNotFound {
			prof = models.Teacher{
				SchoolID: *actor.SchoolID, UserID: &user.ID,
				Name: fullName, Email: email,
			}
			return tx.Create(&prof).Error
		}
		if prof.UserID == nil {
			prof.UserID = &user.ID
			return tx.Save(&prof).Error
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	u, _ := s.Users.ByID(user.ID)
	s.Audit.Log(&actor.ID, actor.SchoolID, "legacy.signup.admin", "user", strconv.Itoa(int(user.ID)), in.Role, ip)
	return u, nil
}

// LegacyLogin authenticates by email or username (case-insensitive email).
// It accepts bcrypt hashes AND plaintext passwords (legacy fallback).
// On successful plaintext match, it re-hashes the password in-place.
func (s *LegacyAuthService) LegacyLogin(login, password, ip, ua string) (*models.User, string, string, error) {
	login = strings.TrimSpace(login)
	// Try by email (case-insensitive) then username
	var user models.User
	err := s.DB.Where("email = ?", strings.ToLower(login)).Preload("Role").First(&user).Error
	if err != nil {
		err = s.DB.Where("username = ?", login).Preload("Role").First(&user).Error
	}
	if err != nil {
		return nil, "", "", ErrForbidden
	}

	match := utils.CheckPassword(user.PasswordHash, password)
	if !match && user.PasswordHash == password {
		// Plaintext legacy password — upgrade to bcrypt
		newhash, _ := utils.HashPassword(password)
		user.PasswordHash = newhash
		s.DB.Save(&user)
		match = true
	}
	if !match {
		return nil, "", "", ErrForbidden
	}
	if !user.LoginEnabled {
		return nil, "", "", ErrForbidden
	}
	if user.AccountStatus == models.AccountSuspended || user.AccountStatus == models.AccountRejected {
		return nil, "", "", ErrForbidden
	}

	// Issue tokens (short access + refresh cookie)
	family, _ := utils.NewFamilyID()
	rawRefresh, _, _ := s.createSessionOn(s.DB, user.ID, family, ip, ua)
	accessToken, _ := utils.SignTokenWithDuration(s.Cfg.JWTSecret, user.ID, user.Role.Name, user.SchoolID, time.Duration(s.Cfg.AccessTokenMinutes)*time.Minute)

	s.Audit.Log(&user.ID, user.SchoolID, "legacy.login", "user", strconv.Itoa(int(user.ID)), "", ip)
	return &user, accessToken, rawRefresh, nil
}

// LegacyWhoAmI returns the current user from the access token.
// Used by the frontend auth store to verify the session.
func (s *LegacyAuthService) LegacyWhoAmI(userID uint) (*models.User, error) {
	return s.Users.ByID(userID)
}

// LegacyLogout revokes the refresh session behind the cookie.
func (s *LegacyAuthService) LegacyLogout(rawRefresh string) {
	if strings.TrimSpace(rawRefresh) == "" {
		return
	}
	now := time.Now()
	s.DB.Model(&models.RefreshSession{}).
		Where("token_hash = ? AND revoked_at IS NULL", utils.HashToken(rawRefresh)).
		Update("revoked_at", now)
}

// ValidateRefreshToken validates a refresh token and returns the associated user.
// Used by legacy auth middleware to authenticate via HttpOnly cookie.
func (s *LegacyAuthService) ValidateRefreshToken(rawRefresh string) (*models.User, *models.RefreshSession, error) {
	if strings.TrimSpace(rawRefresh) == "" {
		return nil, nil, errors.New("empty refresh token")
	}
	var sess models.RefreshSession
	if err := s.DB.Where("token_hash = ? AND revoked_at IS NULL AND expires_at > ?", utils.HashToken(rawRefresh), time.Now()).First(&sess).Error; err != nil {
		return nil, nil, errors.New("invalid or expired refresh token")
	}
	user, err := s.Users.ByID(sess.UserID)
	if err != nil {
		return nil, nil, err
	}
	return user, &sess, nil
}

// LegacyForgotPassword generates a reset token (SHA-256 stored, 1h expiry)
// and returns the reset link in the JSON (Node behavior).
func (s *LegacyAuthService) LegacyForgotPassword(email string) (string, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	user, err := s.Users.ByEmail(email)
	if err != nil {
		// Node always returned success to avoid enumeration
		return "", nil
	}
	raw := make([]byte, 32)
	_, _ = rand.Read(raw)
	rawToken := hex.EncodeToString(raw)
	hashed := sha256.Sum256([]byte(rawToken))
	user.ResetPasswordTokenHash = hex.EncodeToString(hashed[:])
	exp := time.Now().Add(1 * time.Hour)
	user.ResetPasswordExpiresAt = &exp
	s.DB.Save(user)

	frontend := s.Cfg.CORSOrigins
	if i := strings.Index(frontend, ","); i >= 0 {
		frontend = frontend[:i]
	}
	resetLink := strings.TrimRight(frontend, "/") + "/reset-password?token=" + rawToken
	return resetLink, nil
}

// LegacyResetPassword verifies the token and sets the new password.
// Min length 6 (Node rule).
func (s *LegacyAuthService) LegacyResetPassword(token, newPassword string) error {
	if len(newPassword) < 6 {
		return errors.New("password must be at least 6 characters")
	}
	hashed := sha256.Sum256([]byte(token))
	tokenHash := hex.EncodeToString(hashed[:])
	var user models.User
	if err := s.DB.Where("reset_password_token_hash = ? AND reset_password_expires_at > ?", tokenHash, time.Now()).First(&user).Error; err != nil {
		return errors.New("invalid or expired token")
	}
	hash, _ := utils.HashPassword(newPassword)
	user.PasswordHash = hash
	user.ResetPasswordTokenHash = ""
	user.ResetPasswordExpiresAt = nil
	return s.DB.Save(&user).Error
}

// LegacyListUsers returns all users (Node had no pagination, no school scope).
// In Go we scope to the authenticated user's school unless platform super admin.
func (s *LegacyAuthService) LegacyListUsers(actor *models.User) ([]models.User, error) {
	if actor.Role.Name == models.RolePlatformSuperAdmin {
		var all []models.User
		s.DB.Preload("Role").Find(&all)
		return all, nil
	}
	if actor.SchoolID == nil {
		return nil, ErrForbidden
	}
	return s.Users.ListBySchool(*actor.SchoolID)
}

// LegacyUpdateUser updates basic fields. Teachers can only update their own
// profile fields (never role). Only the school owner (or platform super
// admin) may update other users, and roles can never be escalated through
// this endpoint: the only assignable role is teacher, and an existing
// owner/admin account's role cannot be changed here.
func (s *LegacyAuthService) LegacyUpdateUser(actor *models.User, targetID uint, username, email, profilePicture, role string) (*models.User, error) {
	var target models.User
	if err := s.DB.Preload("Role").First(&target, targetID).Error; err != nil {
		return nil, ErrNotFound
	}
	// Cross-school check
	if actor.Role.Name != models.RolePlatformSuperAdmin {
		if actor.SchoolID == nil || target.SchoolID == nil || *actor.SchoolID != *target.SchoolID {
			return nil, ErrForbidden
		}
	}
	// Teachers can only update their own profile fields (never their role).
	if actor.Role.Name == models.RoleTeacher {
		if targetID != actor.ID {
			return nil, ErrForbidden
		}
		if username != "" {
			target.Username = username
		}
		if email != "" {
			target.Email = strings.ToLower(strings.TrimSpace(email))
		}
		if profilePicture != "" {
			target.ProfilePicture = profilePicture
		}
		return &target, s.DB.Save(&target).Error
	}
	if actor.Role.Name != models.RoleSchoolOwner && actor.Role.Name != models.RolePlatformSuperAdmin {
		return nil, ErrForbidden
	}
	// Owner/platform can update username, email, profile picture. Role
	// changes are restricted to assigning the teacher role to a current
	// teacher account; privileged roles can never be granted here.
	if username != "" {
		target.Username = username
	}
	if email != "" {
		target.Email = strings.ToLower(strings.TrimSpace(email))
	}
	if profilePicture != "" {
		target.ProfilePicture = profilePicture
	}
	if role != "" {
		goRole, roleOK := mapLegacyRole(role)
		if !roleOK {
			// Unknown role: reject and leave the user's role unchanged.
			return nil, FieldErrors{"role": "unsupported role"}
		}
		if goRole != models.RoleTeacher {
			return nil, FieldErrors{"role": "only the teacher role can be assigned"}
		}
		if target.Role.Name != models.RoleTeacher {
			return nil, ErrForbidden
		}
		if rid, err := database.RoleIDByName(s.DB, goRole); err == nil {
			target.RoleID = rid
		}
	}
	return &target, s.DB.Save(&target).Error
}

// LegacyDeleteUser deletes a user (soft-delete not implemented; hard delete).
// Only the school owner or platform super admin may delete users.
func (s *LegacyAuthService) LegacyDeleteUser(actor *models.User, targetID uint) error {
	if actor.Role.Name != models.RoleSchoolOwner && actor.Role.Name != models.RolePlatformSuperAdmin {
		return ErrForbidden
	}
	var target models.User
	if err := s.DB.First(&target, targetID).Error; err != nil {
		return ErrNotFound
	}
	if actor.Role.Name != models.RolePlatformSuperAdmin {
		if actor.SchoolID == nil || target.SchoolID == nil || *actor.SchoolID != *target.SchoolID {
			return ErrForbidden
		}
	}
	// Revoke all sessions
	s.DB.Where("user_id = ?", targetID).Delete(&models.RefreshSession{})
	return s.DB.Delete(&target).Error
}

// createSessionOn mirrors AuthService's private method (kept simple here).
func (s *LegacyAuthService) createSessionOn(db *gorm.DB, userID uint, family, ip, ua string) (string, *models.RefreshSession, error) {
	raw, _ := utils.NewRefreshToken()
	sess := models.RefreshSession{
		UserID: userID, FamilyID: family, TokenHash: utils.HashToken(raw),
		ExpiresAt: time.Now().Add(time.Duration(s.Cfg.RefreshTokenDays) * 24 * time.Hour),
		IP:        ip, UserAgent: ua,
	}
	if err := db.Create(&sess).Error; err != nil {
		return "", nil, err
	}
	return raw, &sess, nil
}
