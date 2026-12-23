package services

import (
	"encoding/json"
	"mime/multipart"
	"regexp"
	"strings"
	"time"

	"gorm.io/gorm"

	"quranic-academy/models"
	"quranic-academy/utils"
)

// ---- Own profile / password --------------------------------------------------

func (s *LegacyNodeService) SaveProfileUploadPublic(file *multipart.FileHeader, subdir string) (string, error) {
	return s.lqSaveProfileUpload(file, subdir)
}

func (s *LegacyNodeService) BumpUserSessionVersion(userID uint) error {
	return s.DB.Model(&models.User{}).Where("id = ?", userID).
		UpdateColumn("session_version", gorm.Expr("session_version + 1")).Error
}

func (s *LegacyNodeService) lqSaveProfileUpload(file *multipart.FileHeader, subdir string) (string, error) {
	// Same hardened path as teacher files: size cap, magic-byte sniffing,
	// server-generated filename/extension (client filename never trusted).
	return s.saveTeacherFile(file, subdir)
}

// NodeUpdateOwnProfile mirrors PUT /api/auth/profile (LUQMAAN authController).
func (s *LegacyNodeService) NodeUpdateOwnProfile(actor LegacyActor, fields map[string]interface{}, files map[string]*multipart.FileHeader) (map[string]interface{}, error) {
	var user models.User
	if err := s.DB.Preload("Role").First(&user, actor.User.ID).Error; err != nil {
		return nil, ErrNotFound
	}
	username := strings.TrimSpace(lnStrField(fields, "username"))
	email := strings.ToLower(strings.TrimSpace(lnStrField(fields, "email")))
	phone := strings.TrimSpace(lnStrField(fields, "phone", "phoneNumber"))
	fullName := strings.TrimSpace(lnStrField(fields, "fullName", "name"))
	gender := strings.TrimSpace(lnStrField(fields, "gender"))
	lang := lnStr(fields["preferredLanguage"])
	if _, hasLang := fields["preferredLanguage"]; !hasLang {
		lang = user.PreferredLanguage
		if lang == "" {
			lang = "so"
		}
	}
	if username == "" || email == "" {
		return nil, ErrValidation
	}
	// Validate the phone format when a value is supplied. Empty phone is
	// permitted so a teacher can still update their profile picture or
	// unrelated fields; the number itself must be a valid international
	// format (incl. +252) when present.
	if phone != "" && !utils.ValidPhone(phone) {
		return nil, ErrValidation
	}
	if lang != "en" && lang != "ar" && lang != "so" {
		return nil, ErrValidation
	}
	var emailTaken int64
	s.DB.Model(&models.User{}).Where("email = ? AND id <> ?", email, user.ID).Count(&emailTaken)
	if emailTaken > 0 {
		return nil, ErrConflict
	}
	var teacher *models.Teacher
	if user.Role.Name == models.RoleTeacher {
		var t models.Teacher
		if err := s.DB.Where("school_id = ? AND email = ?", actor.SchoolID, strings.ToLower(user.Email)).First(&t).Error; err == nil {
			teacher = &t
			var tTaken int64
			s.DB.Model(&models.Teacher{}).Where("email = ? AND id <> ?", email, t.ID).Count(&tTaken)
			if tTaken > 0 {
				return nil, ErrConflict
			}
		}
	}
	pic := user.ProfilePicture
	if f, ok := files["profilePicture"]; ok && f != nil {
		if url, err := s.lqSaveProfileUpload(f, "profiles"); err == nil {
			pic = url
		}
	} else if _, ok := fields["profilePicture"]; ok {
		url, err := s.lqFileValue(fields, nil, "profilePicture", "profiles")
		if err != nil {
			return nil, err
		}
		if url != "" {
			pic = url
		}
	}
	user.Username = username
	user.Email = email
	user.PhoneNumber = phone
	if fullName != "" {
		user.FullName = fullName
	}
	user.Gender = gender
	user.PreferredLanguage = lang
	user.ProfilePicture = pic
	if err := s.DB.Save(&user).Error; err != nil {
		return nil, err
	}
	if teacher != nil {
		teacher.Email = email
		teacher.Phone = phone
		teacher.ProfilePicture = pic
		if fullName != "" {
			teacher.Name = fullName
		}
		_ = s.DB.Save(teacher).Error
	}
	// Keep the language setting in sync.
	if actor.SchoolID > 0 {
		_, _ = s.NodeUpdateLanguage(actor, lang)
	}
	return map[string]interface{}{
		"_id": idStr(user.ID), "username": user.Username, "email": user.Email,
		"phone": user.PhoneNumber, "fullName": user.FullName, "gender": user.Gender,
		"role": legacyRoleName(user.Role.Name), "branch": "",
		"isLoginEnabled": user.LoginEnabled, "profilePicture": user.ProfilePicture,
		"preferredLanguage": user.PreferredLanguage,
	}, nil
}

// NodeChangeOwnPassword mirrors PUT /api/auth/change-password: verifies the
// old password, then revokes every session/device (as Node does).
func (s *LegacyNodeService) NodeChangeOwnPassword(actor LegacyActor, fields map[string]interface{}) error {
	oldPw := lnStr(fields["oldPassword"])
	newPw := lnStr(fields["newPassword"])
	if oldPw == "" || newPw == "" {
		return ErrValidation
	}
	if len(newPw) < 8 {
		return ErrValidation
	}
	if oldPw == newPw {
		return ErrValidation
	}
	var user models.User
	if err := s.DB.First(&user, actor.User.ID).Error; err != nil {
		return ErrNotFound
	}
	if !utils.CheckPassword(user.PasswordHash, oldPw) {
		return ErrValidation
	}
	hash, err := utils.HashPassword(newPw)
	if err != nil {
		return err
	}
	user.PasswordHash = hash
	user.SessionVersion++
	if err := s.DB.Save(&user).Error; err != nil {
		return err
	}
	s.NodeRevokeAllUserSessions(user.ID)
	return nil
}

// NodeSetLoginEnabled mirrors PUT /api/auth/users/:id/login-enabled.
func (s *LegacyNodeService) NodeSetLoginEnabled(actor LegacyActor, targetID uint, enabled bool) (*models.User, error) {
	var user models.User
	if err := s.DB.Preload("Role").Where("id = ? AND school_id = ?", targetID, actor.SchoolID).First(&user).Error; err != nil {
		// Platform admins manage no school users here; fall back to any-match
		// only when the actor has no school (keeps the endpoint safe).
		if actor.SchoolID != 0 {
			return nil, ErrNotFound
		}
		if err := s.DB.Preload("Role").First(&user, targetID).Error; err != nil {
			return nil, ErrNotFound
		}
	}
	user.LoginEnabled = enabled
	if !enabled {
		user.SessionVersion++
	}
	if err := s.DB.Save(&user).Error; err != nil {
		return nil, err
	}
	if !enabled {
		s.NodeRevokeAllUserSessions(user.ID)
	}
	return &user, nil
}

// NodeAdminResetUserPassword mirrors PUT /api/auth/users/:id/password.
func (s *LegacyNodeService) NodeAdminResetUserPassword(actor LegacyActor, targetID uint, newPassword string) error {
	if len(newPassword) < 8 || len(newPassword) > 128 {
		return ErrValidation
	}
	var user models.User
	if err := s.DB.Where("id = ? AND school_id = ?", targetID, actor.SchoolID).First(&user).Error; err != nil {
		if actor.SchoolID != 0 {
			return ErrNotFound
		}
		if err := s.DB.First(&user, targetID).Error; err != nil {
			return ErrNotFound
		}
	}
	hash, err := utils.HashPassword(newPassword)
	if err != nil {
		return err
	}
	user.PasswordHash = hash
	user.ResetPasswordTokenHash = ""
	user.ResetPasswordExpiresAt = nil
	user.SessionVersion++
	if err := s.DB.Save(&user).Error; err != nil {
		return err
	}
	s.NodeRevokeAllUserSessions(user.ID)
	return nil
}

// ---- Login devices -------------------------------------------------------------

var lqUAVersionRe = regexp.MustCompile(`(\d+\.\d+(?:\.\d+){0,2})`)

func lqUAVersion(ua, marker string) string {
	i := strings.Index(ua, marker)
	if i < 0 {
		return ""
	}
	m := lqUAVersionRe.FindString(ua[i+len(marker):])
	return m
}

type lqUAInfo struct {
	DeviceKey      string
	DeviceType     string
	Browser        string
	BrowserVersion string
	OS             string
	OSVersion      string
	Platform       string
}

func lqParseUA(ua string) lqUAInfo {
	info := lqUAInfo{DeviceType: "desktop", Browser: "Unknown", OS: "Unknown"}
	lower := strings.ToLower(ua)
	switch {
	case strings.Contains(lower, "ipad") || strings.Contains(lower, "tablet"):
		info.DeviceType = "tablet"
	case strings.Contains(lower, "mobile") || strings.Contains(lower, "android") || strings.Contains(lower, "iphone"):
		info.DeviceType = "mobile"
	}
	switch {
	case strings.Contains(ua, "Edg/"):
		info.Browser, info.BrowserVersion = "Microsoft Edge", lqUAVersion(ua, "Edg/")
	case strings.Contains(ua, "OPR/"):
		info.Browser, info.BrowserVersion = "Opera", lqUAVersion(ua, "OPR/")
	case strings.Contains(ua, "Chrome/"):
		info.Browser, info.BrowserVersion = "Google Chrome", lqUAVersion(ua, "Chrome/")
	case strings.Contains(ua, "Firefox/"):
		info.Browser, info.BrowserVersion = "Mozilla Firefox", lqUAVersion(ua, "Firefox/")
	case strings.Contains(ua, "Version/") && strings.Contains(ua, "Safari/"):
		info.Browser, info.BrowserVersion = "Apple Safari", lqUAVersion(ua, "Version/")
	case strings.Contains(ua, "Safari/"):
		info.Browser, info.BrowserVersion = "Apple Safari", lqUAVersion(ua, "Version/")
	}
	switch {
	case strings.Contains(ua, "Windows NT 10"):
		info.OS, info.OSVersion = "Windows", "10"
	case strings.Contains(ua, "Windows NT 6.3"):
		info.OS, info.OSVersion = "Windows", "8.1"
	case strings.Contains(ua, "Windows NT 6.2"):
		info.OS, info.OSVersion = "Windows", "8"
	case strings.Contains(ua, "Windows NT 6.1"):
		info.OS, info.OSVersion = "Windows", "7"
	case strings.Contains(ua, "Windows"):
		info.OS = "Windows"
	}
	if info.OS == "Unknown" {
		switch {
		case strings.Contains(ua, "iPhone"):
			info.OS, info.OSVersion = "iOS", lqUAVersion(ua, "OS ")
		case strings.Contains(ua, "iPad"):
			info.OS, info.OSVersion = "iOS", lqUAVersion(ua, "OS ")
		case strings.Contains(ua, "Android"):
			info.OS, info.OSVersion = "Android", lqUAVersion(ua, "Android ")
		case strings.Contains(ua, "Mac OS X"):
			info.OS, info.OSVersion = "macOS", lqUAVersion(ua, "Mac OS X ")
		case strings.Contains(lower, "linux"):
			info.OS = "Linux"
		}
	}
	info.Platform = info.OS
	info.DeviceKey = strings.Join([]string{info.DeviceType, info.Browser, info.BrowserVersion, info.OS, info.OSVersion}, "|")
	if ua == "" {
		info.DeviceKey = "unknown|Unknown|||"
	}
	return info
}

// RecordLoginDevice upserts the device + appends a login event. Called from
// both login paths (legacy + v1) so the LUQMAAN devices screens work with
// Quranic Academy's single login.
func (s *LegacyNodeService) RecordLoginDevice(userID uint, userAgent, ip string, success bool, failureReason string) {
	if userID == 0 {
		return
	}
	info := lqParseUA(userAgent)
	now := time.Now()
	var dev models.LoginDevice
	err := s.DB.Where("user_id = ? AND device_key = ?", userID, info.DeviceKey).First(&dev).Error
	isNew := false
	if err == gorm.ErrRecordNotFound {
		dev = models.LoginDevice{
			UserID: userID, DeviceKey: info.DeviceKey, DeviceType: info.DeviceType,
			Browser: info.Browser, BrowserVersion: info.BrowserVersion,
			OS: info.OS, OSVersion: info.OSVersion, Platform: info.Platform,
			FirstSeen: now, LastSeen: now,
		}
		isNew = true
	} else if err != nil {
		return
	}
	dev.LastSeen = now
	dev.DeviceType, dev.Browser, dev.BrowserVersion = info.DeviceType, info.Browser, info.BrowserVersion
	dev.OS, dev.OSVersion, dev.Platform = info.OS, info.OSVersion, info.Platform
	var ips []string
	if dev.RecentIPs != "" {
		_ = json.Unmarshal([]byte(dev.RecentIPs), &ips)
	}
	if ip != "" {
		filtered := []string{ip}
		for _, x := range ips {
			if x != ip {
				filtered = append(filtered, x)
			}
		}
		if len(filtered) > 5 {
			filtered = filtered[:5]
		}
		ips = filtered
	}
	b, _ := json.Marshal(ips)
	dev.RecentIPs = string(b)
	if success {
		dev.SuccessCount++
		dev.LastResult = "success"
		dev.SessionRevoked = false
	} else {
		dev.FailureCount++
		dev.LastResult = "failure"
		dev.LastFailureReason = failureReason
	}
	if isNew {
		_ = s.DB.Create(&dev).Error
	} else {
		_ = s.DB.Save(&dev).Error
	}
	ev := models.LoginEvent{
		UserID: &userID, DeviceID: &dev.ID, DeviceKey: info.DeviceKey,
		IP: ip, UserAgent: userAgent, DeviceType: info.DeviceType,
		Browser: info.Browser, BrowserVersion: info.BrowserVersion,
		OS: info.OS, OSVersion: info.OSVersion,
		Success: success, FailureReason: failureReason, Timestamp: now,
	}
	_ = s.DB.Create(&ev).Error
}

// NodeBackfillDevicesFromSessions derives device rows from refresh sessions
// created before device recording existed (seeded/legacy users).
func (s *LegacyNodeService) NodeBackfillDevicesFromSessions(userID uint) {
	var sessions []models.RefreshSession
	s.DB.Where("user_id = ?", userID).Order("created_at asc").Find(&sessions)
	for _, sess := range sessions {
		info := lqParseUA(sess.UserAgent)
		var n int64
		s.DB.Model(&models.LoginDevice{}).Where("user_id = ? AND device_key = ?", userID, info.DeviceKey).Count(&n)
		if n > 0 {
			continue
		}
		ips := []string{}
		if sess.IP != "" {
			ips = []string{sess.IP}
		}
		b, _ := json.Marshal(ips)
		dev := models.LoginDevice{
			UserID: userID, DeviceKey: info.DeviceKey, DeviceType: info.DeviceType,
			Browser: info.Browser, BrowserVersion: info.BrowserVersion,
			OS: info.OS, OSVersion: info.OSVersion, Platform: info.Platform,
			FirstSeen: sess.CreatedAt, LastSeen: sess.CreatedAt, RecentIPs: string(b),
			SuccessCount: 1, LastResult: "success", SessionRevoked: sess.RevokedAt != nil,
		}
		if err := s.DB.Create(&dev).Error; err != nil {
			continue
		}
		ev := models.LoginEvent{
			UserID: &userID, DeviceID: &dev.ID, DeviceKey: info.DeviceKey,
			IP: sess.IP, UserAgent: sess.UserAgent, DeviceType: info.DeviceType,
			Browser: info.Browser, BrowserVersion: info.BrowserVersion,
			OS: info.OS, OSVersion: info.OSVersion, Success: true, Timestamp: sess.CreatedAt,
		}
		_ = s.DB.Create(&ev).Error
	}
}

func (s *LegacyNodeService) LoginDeviceView(d models.LoginDevice) map[string]interface{} {
	var ips []string
	if d.RecentIPs != "" {
		_ = json.Unmarshal([]byte(d.RecentIPs), &ips)
	}
	if ips == nil {
		ips = []string{}
	}
	ipAddr := ""
	if len(ips) > 0 {
		ipAddr = ips[0]
	}
	name := strings.TrimSpace(d.Browser + " " + d.BrowserVersion)
	return map[string]interface{}{
		"_id": idStr(d.ID), "deviceKey": d.DeviceKey, "deviceType": d.DeviceType,
		"browser": d.Browser, "browserVersion": d.BrowserVersion,
		"os": d.OS, "osVersion": d.OSVersion, "platform": d.Platform,
		"firstSeen": d.FirstSeen, "lastSeen": d.LastSeen, "recentIps": ips,
		"successCount": d.SuccessCount, "failureCount": d.FailureCount,
		"lastResult": d.LastResult, "sessionRevoked": d.SessionRevoked,
		"deviceName": name, "ipAddress": ipAddr, "lastActive": d.LastSeen,
		"lastFailureReason": d.LastFailureReason,
	}
}

func (s *LegacyNodeService) NodeListUserDevices(userID uint) ([]models.LoginDevice, error) {
	s.NodeBackfillDevicesFromSessions(userID)
	var list []models.LoginDevice
	err := s.DB.Where("user_id = ?", userID).Order("last_seen DESC").Find(&list).Error
	return list, err
}

func (s *LegacyNodeService) NodeDeviceHistory(userID, deviceID uint) (*models.LoginDevice, []map[string]interface{}, error) {
	var dev models.LoginDevice
	if err := s.DB.Where("user_id = ? AND id = ?", userID, deviceID).First(&dev).Error; err != nil {
		return nil, nil, ErrNotFound
	}
	// Events may be keyed by device id or only by deviceKey (backfilled rows).
	var events []models.LoginEvent
	s.DB.Where("device_id = ? OR (user_id = ? AND device_key = ?)", deviceID, userID, dev.DeviceKey).
		Order("timestamp DESC").Limit(100).Find(&events)
	out := make([]map[string]interface{}, 0, len(events))
	for _, e := range events {
		out = append(out, map[string]interface{}{
			"_id": idStr(e.ID), "timestamp": e.Timestamp, "ip": e.IP,
			"success": e.Success, "failureReason": e.FailureReason,
			"browser": e.Browser, "browserVersion": e.BrowserVersion,
			"os": e.OS, "osVersion": e.OSVersion, "deviceType": e.DeviceType,
		})
	}
	return &dev, out, nil
}

// NodeRevokeAllUserSessions revokes every refresh session + device flag.
func (s *LegacyNodeService) NodeRevokeAllUserSessions(userID uint) {
	now := time.Now()
	s.DB.Model(&models.RefreshSession{}).
		Where("user_id = ? AND revoked_at IS NULL", userID).Update("revoked_at", now)
	s.DB.Model(&models.LoginDevice{}).
		Where("user_id = ?", userID).Update("session_revoked", true)
}

// NodeRevokeDevice revokes the device flag + all refresh sessions whose
// user-agent parses to the same device key.
func (s *LegacyNodeService) NodeRevokeDevice(userID, deviceID uint) (*models.LoginDevice, error) {
	var dev models.LoginDevice
	if err := s.DB.Where("user_id = ? AND id = ?", userID, deviceID).First(&dev).Error; err != nil {
		return nil, ErrNotFound
	}
	dev.SessionRevoked = true
	dev.LastSeen = time.Now()
	if err := s.DB.Save(&dev).Error; err != nil {
		return nil, err
	}
	var sessions []models.RefreshSession
	s.DB.Where("user_id = ? AND revoked_at IS NULL", userID).Find(&sessions)
	now := time.Now()
	for _, sess := range sessions {
		if lqParseUA(sess.UserAgent).DeviceKey == dev.DeviceKey {
			s.DB.Model(&sess).Update("revoked_at", now)
		}
	}
	return &dev, nil
}

func lqCanAccessDevice(actor LegacyActor, targetUserID uint) bool {
	return isAdminActor(actor) || actor.User.ID == targetUserID
}

func (s *LegacyNodeService) NodeGetTargetUser(actor LegacyActor, targetUserID uint) (*models.User, error) {
	var user models.User
	q := s.DB.Preload("Role").Where("id = ?", targetUserID)
	if actor.SchoolID > 0 && !lqCanAccessDevice(actor, targetUserID) {
		return nil, ErrForbidden
	}
	if actor.SchoolID > 0 && isAdminActor(actor) {
		q = q.Where("school_id = ?", actor.SchoolID)
	}
	if err := q.First(&user).Error; err != nil {
		return nil, ErrNotFound
	}
	return &user, nil
}
