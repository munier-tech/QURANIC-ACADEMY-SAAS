package services

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"regexp"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"

	"quranic-academy/models"
	"quranic-academy/utils"
)

// ---- shared helpers for the Node-compat service ----------------------------

func lnStr(v interface{}) string {
	switch x := v.(type) {
	case string:
		return x
	case float64:
		if x == float64(int64(x)) {
			return strconv.FormatInt(int64(x), 10)
		}
		return strconv.FormatFloat(x, 'f', -1, 64)
	case bool:
		return strconv.FormatBool(x)
	case nil:
		return ""
	default:
		return fmt.Sprint(x)
	}
}

func lnFloat(v interface{}) float64 {
	switch x := v.(type) {
	case float64:
		return x
	case string:
		f, _ := strconv.ParseFloat(strings.TrimSpace(x), 64)
		return f
	case bool:
		if x {
			return 1
		}
	}
	return 0
}

func lnBool(v interface{}) bool {
	switch x := v.(type) {
	case bool:
		return x
	case float64:
		return x != 0
	case string:
		s := strings.ToLower(strings.TrimSpace(x))
		return s == "true" || s == "1" || s == "yes"
	}
	return false
}

func lnHas(m map[string]interface{}, key string) bool {
	_, ok := m[key]
	return ok
}

// lnID finds the first present key among keys and parses it as an id.
func lnID(m map[string]interface{}, keys ...string) uint {
	for _, k := range keys {
		if v, ok := m[k]; ok {
			if id := parseIDValue(v); id != 0 {
				return id
			}
		}
	}
	return 0
}

func lnStrField(m map[string]interface{}, keys ...string) string {
	for _, k := range keys {
		if v, ok := m[k]; ok && v != nil {
			if s := lnStr(v); s != "" {
				return s
			}
		}
	}
	return ""
}

func parseIDList(v interface{}) []uint {
	var out []uint
	switch x := v.(type) {
	case []interface{}:
		for _, e := range x {
			if id := parseIDValue(e); id != 0 {
				out = append(out, id)
			}
		}
	case string:
		s := strings.TrimSpace(x)
		if strings.HasPrefix(s, "[") {
			var arr []interface{}
			if err := json.Unmarshal([]byte(s), &arr); err == nil {
				return parseIDList(arr)
			}
		}
		for _, part := range strings.Split(s, ",") {
			part = strings.TrimSpace(part)
			if part == "" || part == "[]" {
				continue
			}
			n, _ := strconv.ParseUint(part, 10, 64)
			if n > 0 {
				out = append(out, uint(n))
			}
		}
	case float64:
		if x > 0 {
			out = append(out, uint(x))
		}
	}
	return out
}

func parseFlexibleDate(s string) (time.Time, bool) {
	s = strings.TrimSpace(s)
	if s == "" {
		return time.Time{}, false
	}
	for _, layout := range []string{"2006-01-02", time.RFC3339Nano, time.RFC3339, "2006-01-02T15:04:05.000Z", "2006-01-02 15:04:05"} {
		if t, err := time.Parse(layout, s); err == nil {
			return t, true
		}
	}
	return time.Time{}, false
}

func academicYearForDate(t time.Time) string {
	y := t.Year()
	if t.Month() >= time.August {
		return fmt.Sprintf("%d/%d", y, y+1)
	}
	return fmt.Sprintf("%d/%d", y-1, y)
}

var academicYearRe = regexp.MustCompile(`^\d{4}/\d{4}$`)

func isPlatformSuperAdmin(actor LegacyActor) bool {
	return actor.User != nil && actor.User.Role.Name == models.RolePlatformSuperAdmin
}

func (s *LegacyNodeService) requireSchool(actor LegacyActor) error {
	if actor.SchoolID == 0 && !isPlatformSuperAdmin(actor) {
		return ErrForbidden
	}
	return nil
}

func (s *LegacyNodeService) classInSchool(schoolID, classID uint) (models.Class, error) {
	var c models.Class
	if err := s.DB.Where("school_id = ? AND id = ?", schoolID, classID).First(&c).Error; err != nil {
		return c, ErrNotFound
	}
	return c, nil
}

func (s *LegacyNodeService) studentInSchool(schoolID, studentID uint) (models.Student, error) {
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", schoolID, studentID).First(&st).Error; err != nil {
		return st, ErrNotFound
	}
	return st, nil
}

// ---- Teachers (Node contract) ----------------------------------------------

func (s *LegacyNodeService) NodeListTeachers(actor LegacyActor) ([]models.Teacher, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var out []models.Teacher
	if err := s.DB.Where("school_id = ?", actor.SchoolID).Order("created_at DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeGetTeacher(actor LegacyActor, id uint) (*models.Teacher, error) {
	var t models.Teacher
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&t).Error; err != nil {
		return nil, ErrNotFound
	}
	return &t, nil
}

func (s *LegacyNodeService) saveTeacherFile(f *multipart.FileHeader, subdir string) (string, error) {
	if f == nil {
		return "", nil
	}
	if f.Size > lqMaxUploadBytes {
		return "", fmt.Errorf("file is too large (max 10 MB)")
	}
	src, err := f.Open()
	if err != nil {
		return "", err
	}
	defer src.Close()
	// Verify content by magic bytes; never trust the client filename or
	// declared Content-Type. The stored extension comes from the sniffed
	// content and the filename is generated server-side.
	ext, err := lqSniffExt(src)
	if err != nil {
		return "", err
	}
	return utils.SaveUploadedFile(s.Cfg, src, subdir, "upload"+ext)
}

const lqMaxUploadBytes = 10 << 20

// lqSniffExt reads the leading bytes of r (and seeks back to the start)
// and returns the extension implied by the file magic. Only JPEG, PNG,
// GIF, WebP and PDF pass; executables (MZ), SVG/script text, HTML and any
// other content are rejected regardless of filename or declared type.
func lqSniffExt(r io.ReadSeeker) (string, error) {
	buf := make([]byte, 512)
	n, _ := io.ReadFull(r, buf)
	if _, err := r.Seek(0, io.SeekStart); err != nil {
		return "", err
	}
	return lqExtFromMagic(buf[:n])
}

func lqExtFromMagic(b []byte) (string, error) {
	switch {
	case len(b) >= 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF:
		return ".jpg", nil
	case len(b) >= 8 && b[0] == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G' && b[4] == 0x0D && b[5] == 0x0A && b[6] == 0x1A && b[7] == 0x0A:
		return ".png", nil
	case len(b) >= 6 && string(b[:6]) == "GIF87a" || len(b) >= 6 && string(b[:6]) == "GIF89a":
		return ".gif", nil
	case len(b) >= 12 && string(b[:4]) == "RIFF" && string(b[8:12]) == "WEBP":
		return ".webp", nil
	case len(b) >= 5 && string(b[:5]) == "%PDF-":
		return ".pdf", nil
	}
	return "", fmt.Errorf("file type is not supported")
}

// lqFileValue resolves a file field that may arrive as a multipart upload
// or as a base64 data URL (the genuine frontend reads files with
// FileReader.readAsDataURL). Data URLs are written under uploads/ and
// replaced by their served path so embedded payloads never reach the
// database columns; plain short paths/URLs pass through unchanged, and any
// other oversized value is rejected with a clear validation error.
func (s *LegacyNodeService) lqFileValue(fields map[string]interface{}, files map[string]*multipart.FileHeader, key, subdir string) (string, error) {
	if files != nil && files[key] != nil {
		return s.saveTeacherFile(files[key], subdir)
	}
	v := strings.TrimSpace(lnStrField(fields, key))
	if v == "" || v == "no profile picture" || v == "no certificate" || v == "lama keenin sawir" {
		return "", nil
	}
	if strings.HasPrefix(v, "data:") {
		meta, payload, found := strings.Cut(v, ",")
		if !found {
			return "", fmt.Errorf("%s has an unreadable data format", key)
		}
		mime := strings.TrimSuffix(strings.TrimPrefix(meta, "data:"), ";base64")
		ext := map[string]string{
			"image/jpeg":      ".jpg",
			"image/png":       ".png",
			"image/webp":      ".webp",
			"image/gif":       ".gif",
			"application/pdf": ".pdf",
		}[mime]
		if ext == "" {
			return "", fmt.Errorf("%s file type is not supported", key)
		}
		raw, err := base64.StdEncoding.DecodeString(strings.TrimSpace(payload))
		if err != nil {
			return "", fmt.Errorf("%s file data is invalid", key)
		}
		if len(raw) == 0 || len(raw) > lqMaxUploadBytes {
			return "", fmt.Errorf("%s file is empty or too large", key)
		}
		// Declared MIME is client-controlled: verify the actual content
		// magic matches it (rejects renamed executables, SVG, scripts).
		if sniffed, serr := lqExtFromMagic(raw); serr != nil || sniffed != ext {
			return "", fmt.Errorf("%s file content does not match its declared type", key)
		}
		return utils.SaveUploadedFile(s.Cfg, bytes.NewReader(raw), subdir, "upload"+ext)
	}
	if len(v) > 500 {
		return "", fmt.Errorf("%s is too long: send a file upload instead of embedded file data", key)
	}
	return v, nil
}

func (s *LegacyNodeService) NodeCreateTeacher(actor LegacyActor, fields map[string]interface{}, files map[string]*multipart.FileHeader) (*models.Teacher, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	name := strings.TrimSpace(lnStrField(fields, "name"))
	number := strings.TrimSpace(lnStrField(fields, "number"))
	email := strings.ToLower(strings.TrimSpace(lnStrField(fields, "email")))
	subject := strings.TrimSpace(lnStrField(fields, "subject"))
	if name == "" || number == "" || email == "" || subject == "" {
		return nil, fmt.Errorf("name, number, email and subject are required")
	}
	var n int64
	s.DB.Model(&models.Teacher{}).Where("school_id = ? AND email = ?", actor.SchoolID, email).Count(&n)
	if n > 0 {
		return nil, ErrConflict
	}

	if s.Subscriptions != nil {
		if err := s.Subscriptions.EnsureCapacity(Actor{User: actor.User, SchoolID: actor.SchoolID}, "teacher", 1); err != nil {
			return nil, err
		}
	}

	classIDs := parseIDList(fields["assignedClasses"])
	for _, cid := range classIDs {
		if _, err := s.classInSchool(actor.SchoolID, cid); err != nil {
			return nil, fmt.Errorf("assigned class not found: %d", cid)
		}
	}
	profileURL, err := s.lqFileValue(fields, files, "profilePicture", "teachers/profiles")
	if err != nil {
		return nil, err
	}
	if profileURL == "" {
		profileURL = "no profile picture"
	}
	certURL, err := s.lqFileValue(fields, files, "certificate", "teachers/certificates")
	if err != nil {
		return nil, err
	}
	if certURL == "" {
		certURL = "no certificate"
	}
	t := models.Teacher{
		SchoolID: actor.SchoolID, Name: name, Phone: number, Email: email,
		Subject: subject, ProfilePicture: profileURL, Certificate: certURL,
	}
	if bid := lnID(fields, "branchId", "branch_id"); bid != 0 {
		var b models.Branch
		if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, bid).First(&b).Error; err != nil {
			return nil, fmt.Errorf("branch not found in this school")
		}
		t.BranchID = &bid
	}
	if err := s.DB.Create(&t).Error; err != nil {
		return nil, err
	}
	for _, cid := range classIDs {
		s.DB.Create(&models.TeacherClass{TeacherID: t.ID, ClassID: cid})
	}
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.teacher.create", "teacher", idStr(t.ID), name, "")
	return &t, nil
}

func (s *LegacyNodeService) NodeUpdateTeacher(actor LegacyActor, id uint, fields map[string]interface{}, files map[string]*multipart.FileHeader) (*models.Teacher, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	t, err := s.NodeGetTeacher(actor, id)
	if err != nil {
		return nil, err
	}
	if v := strings.TrimSpace(lnStrField(fields, "name")); v != "" {
		t.Name = v
	}
	if v := strings.TrimSpace(lnStrField(fields, "number")); v != "" {
		t.Phone = v
	}
	if v := strings.ToLower(strings.TrimSpace(lnStrField(fields, "email"))); v != "" && v != t.Email {
		var n int64
		s.DB.Model(&models.Teacher{}).Where("school_id = ? AND email = ? AND id <> ?", actor.SchoolID, v, t.ID).Count(&n)
		if n > 0 {
			return nil, ErrConflict
		}
		t.Email = v
	}
	if v := strings.TrimSpace(lnStrField(fields, "subject")); v != "" {
		t.Subject = v
	}
	if lnHas(fields, "branchId") || lnHas(fields, "branch_id") {
		bid := lnID(fields, "branchId", "branch_id")
		if bid == 0 {
			t.BranchID = nil
		} else {
			var b models.Branch
			if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, bid).First(&b).Error; err != nil {
				return nil, fmt.Errorf("branch not found in this school")
			}
			t.BranchID = &bid
		}
	}
	newPP, err := s.lqFileValue(fields, files, "profilePicture", "teachers/profiles")
	if err != nil {
		return nil, err
	}
	if newPP != "" && newPP != t.ProfilePicture {
		_ = utils.DeleteFileIfExists(s.Cfg, t.ProfilePicture)
		t.ProfilePicture = newPP
	}
	newCert, err := s.lqFileValue(fields, files, "certificate", "teachers/certificates")
	if err != nil {
		return nil, err
	}
	if newCert != "" && newCert != t.Certificate {
		_ = utils.DeleteFileIfExists(s.Cfg, t.Certificate)
		t.Certificate = newCert
	}
	if lnHas(fields, "assignedClasses") {
		classIDs := parseIDList(fields["assignedClasses"])
		for _, cid := range classIDs {
			if _, err := s.classInSchool(actor.SchoolID, cid); err != nil {
				return nil, fmt.Errorf("assigned class not found: %d", cid)
			}
		}
		s.DB.Where("teacher_id = ?", t.ID).Delete(&models.TeacherClass{})
		for _, cid := range classIDs {
			s.DB.Create(&models.TeacherClass{TeacherID: t.ID, ClassID: cid})
		}
	}
	if err := s.DB.Save(t).Error; err != nil {
		return nil, err
	}
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.teacher.update", "teacher", idStr(t.ID), t.Name, "")
	return t, nil
}

func (s *LegacyNodeService) NodeDeleteTeacher(actor LegacyActor, id uint) error {
	if !isAdminActor(actor) {
		return ErrForbidden
	}
	t, err := s.NodeGetTeacher(actor, id)
	if err != nil {
		return err
	}
	_ = utils.DeleteFileIfExists(s.Cfg, t.ProfilePicture)
	_ = utils.DeleteFileIfExists(s.Cfg, t.Certificate)
	s.DB.Where("teacher_id = ?", t.ID).Delete(&models.TeacherClass{})
	if err := s.DB.Delete(t).Error; err != nil {
		return err
	}
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.teacher.delete", "teacher", idStr(id), t.Name, "")
	return nil
}

// ---- Attendance ------------------------------------------------------------

type AttEntry struct {
	StudentID uint
	Status    string
	Note      string
}

var attStatuses = map[string]bool{"present": true, "absent": true, "late": true}

func (s *LegacyNodeService) upsertAttendanceRows(schoolID, classID uint, date string, entries []AttEntry) error {
	for _, e := range entries {
		if !attStatuses[e.Status] {
			return fmt.Errorf("invalid attendance status: %s", e.Status)
		}
		st, err := s.studentInSchool(schoolID, e.StudentID)
		if err != nil {
			return fmt.Errorf("student not found: %d", e.StudentID)
		}
		if !st.IsActive {
			return ErrStudentInactive
		}
		var row models.Attendance
		err = s.DB.Where("school_id = ? AND class_id = ? AND date = ? AND student_id = ?", schoolID, classID, date, e.StudentID).First(&row).Error
		if err != nil {
			row = models.Attendance{SchoolID: schoolID, ClassID: &classID, Date: date, StudentID: e.StudentID, Status: e.Status, Note: e.Note}
			if err := s.DB.Create(&row).Error; err != nil {
				return err
			}
		} else {
			row.Status = e.Status
			row.Note = e.Note
			if err := s.DB.Save(&row).Error; err != nil {
				return err
			}
		}
	}
	return nil
}

func (s *LegacyNodeService) NodeCreateAttendance(actor LegacyActor, classID uint, dateStr string, entries []AttEntry) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
		return nil, ErrNotFound
	}
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return nil, err
	}
	d, ok := parseFlexibleDate(dateStr)
	if !ok {
		return nil, fmt.Errorf("invalid date")
	}
	if len(entries) == 0 {
		return nil, fmt.Errorf("students array is required")
	}
	day := dayString(d)
	if err := s.upsertAttendanceRows(actor.SchoolID, classID, day, entries); err != nil {
		return nil, err
	}
	var rows []models.Attendance
	s.DB.Where("school_id = ? AND class_id = ? AND date = ?", actor.SchoolID, classID, day).Find(&rows)
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.attendance.create", "class", idStr(classID), day, "")
	return s.attendanceDayView(classID, day, rows, false), nil
}

func (s *LegacyNodeService) NodeGetAttendanceDay(actor LegacyActor, classID uint, dateStr string) (map[string]interface{}, error) {
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return nil, err
	}
	d, ok := parseFlexibleDate(dateStr)
	if !ok {
		return nil, fmt.Errorf("date must be in YYYY-MM-DD format")
	}
	day := dayString(d)
	var rows []models.Attendance
	s.DB.Where("school_id = ? AND class_id = ? AND date = ?", actor.SchoolID, classID, day).Find(&rows)
	if len(rows) == 0 {
		return nil, ErrNotFound
	}
	return s.attendanceDayView(classID, day, rows, true), nil
}

func (s *LegacyNodeService) NodeUpdateAttendance(actor LegacyActor, id uint, newDateStr string, entries []AttEntry, hasEntries bool) (map[string]interface{}, error) {
	var row models.Attendance
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&row).Error; err != nil {
		return nil, ErrNotFound
	}
	classID := uint(0)
	if row.ClassID != nil {
		classID = *row.ClassID
	}
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return nil, err
	}
	day := row.Date
	if strings.TrimSpace(newDateStr) != "" {
		d, ok := parseFlexibleDate(newDateStr)
		if !ok {
			return nil, fmt.Errorf("invalid date")
		}
		day = dayString(d)
	}
	if !hasEntries && day == row.Date {
		return nil, fmt.Errorf("at least one field (date or students) is required")
	}
	if day != row.Date {
		s.DB.Model(&models.Attendance{}).
			Where("school_id = ? AND class_id = ? AND date = ?", actor.SchoolID, classID, row.Date).
			Update("date", day)
	}
	if hasEntries {
		if err := s.upsertAttendanceRows(actor.SchoolID, classID, day, entries); err != nil {
			return nil, err
		}
	}
	var rows []models.Attendance
	s.DB.Where("school_id = ? AND class_id = ? AND date = ?", actor.SchoolID, classID, day).Find(&rows)
	if len(rows) == 0 {
		return nil, ErrNotFound
	}
	view := s.attendanceDayView(classID, day, rows, false)
	view["_id"] = idStr(id) // store replaces by the id it sent
	return view, nil
}

func (s *LegacyNodeService) NodeDeleteAttendance(actor LegacyActor, id uint) error {
	var row models.Attendance
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&row).Error; err != nil {
		return ErrNotFound
	}
	classID := uint(0)
	if row.ClassID != nil {
		classID = *row.ClassID
	}
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return err
	}
	return s.DB.Where("school_id = ? AND class_id = ? AND date = ?", actor.SchoolID, classID, row.Date).Delete(&models.Attendance{}).Error
}

func (s *LegacyNodeService) attendanceQuery(actor LegacyActor) *gorm.DB {
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if isTeacherActor(actor) {
		_, ids := s.teacherProfileForActor(actor)
		q = q.Where("class_id IN ?", ids)
	}
	return q
}

func (s *LegacyNodeService) NodeListAttendanceFlat(actor LegacyActor, from, to string, classID, studentID uint) ([]map[string]interface{}, error) {
	q := s.attendanceQuery(actor)
	if classID != 0 {
		q = q.Where("class_id = ?", classID)
	}
	if studentID != 0 {
		q = q.Where("student_id = ?", studentID)
	}
	if from != "" {
		q = q.Where("date >= ?", from)
	}
	if to != "" {
		q = q.Where("date <= ?", to)
	}
	var rows []models.Attendance
	if err := q.Order("date DESC").Find(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]map[string]interface{}, 0, len(rows))
	for _, r := range rows {
		out = append(out, s.AttendanceRowView(r))
	}
	return out, nil
}

func (s *LegacyNodeService) NodeGetAttendanceRow(actor LegacyActor, id uint) (map[string]interface{}, error) {
	var row models.Attendance
	q := s.attendanceQuery(actor).Where("id = ?", id)
	if err := q.First(&row).Error; err != nil {
		return nil, ErrNotFound
	}
	return s.AttendanceRowView(row), nil
}

type BulkAttRecord struct {
	StudentID uint
	ClassID   uint
	Date      string
	Status    string
	Note      string
}

func (s *LegacyNodeService) NodeBulkAttendance(actor LegacyActor, records []BulkAttRecord) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	groups := map[string][]AttEntry{}
	meta := map[string][2]uint{} // key -> {classID}
	order := []string{}
	for _, r := range records {
		if r.StudentID == 0 || r.ClassID == 0 {
			return nil, fmt.Errorf("each record needs student and class")
		}
		if _, err := s.classInSchool(actor.SchoolID, r.ClassID); err != nil {
			return nil, fmt.Errorf("class not found: %d", r.ClassID)
		}
		if err := s.requireTeacherClass(actor, r.ClassID); err != nil {
			return nil, err
		}
		d, ok := parseFlexibleDate(r.Date)
		if !ok {
			return nil, fmt.Errorf("invalid date: %s", r.Date)
		}
		day := dayString(d)
		key := fmt.Sprintf("%d|%s", r.ClassID, day)
		if _, seen := groups[key]; !seen {
			order = append(order, key)
			meta[key] = [2]uint{r.ClassID, 0}
		}
		groups[key] = append(groups[key], AttEntry{StudentID: r.StudentID, Status: r.Status, Note: r.Note})
	}
	out := []map[string]interface{}{}
	for _, key := range order {
		classID := meta[key][0]
		var day string
		fmt.Sscanf(key[strings.Index(key, "|")+1:], "%s", &day)
		if err := s.upsertAttendanceRows(actor.SchoolID, classID, day, groups[key]); err != nil {
			return nil, err
		}
		var rows []models.Attendance
		s.DB.Where("school_id = ? AND class_id = ? AND date = ?", actor.SchoolID, classID, day).Find(&rows)
		for _, r := range rows {
			out = append(out, s.AttendanceRowView(r))
		}
	}
	return out, nil
}

// ---- Exams -----------------------------------------------------------------

type ExamInput struct {
	StudentID     uint
	ClassID       uint
	TeacherRaw    uint
	SubjectID     uint
	ExamType      string
	DateStr       string
	TotalMarks    float64
	ObtainedMarks float64
	HasObtained   bool
	AcademicYear  string
}

func (s *LegacyNodeService) resolveExamTeacher(schoolID, raw uint) (teacherID, teacherUserID *uint) {
	if raw == 0 {
		return nil, nil
	}
	var t models.Teacher
	if err := s.DB.Where("school_id = ? AND id = ?", schoolID, raw).First(&t).Error; err == nil {
		return &raw, nil
	}
	var u models.User
	if err := s.DB.Where("school_id = ? AND id = ?", schoolID, raw).First(&u).Error; err == nil {
		return nil, &raw
	}
	return nil, &raw // keep acting-user semantics (class exams store user id)
}

func (s *LegacyNodeService) NodeCreateExam(actor LegacyActor, in ExamInput) (*models.Exam, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if in.StudentID == 0 || in.ClassID == 0 || in.TeacherRaw == 0 || in.SubjectID == 0 || in.ExamType == "" || in.DateStr == "" || !in.HasObtained || in.TotalMarks == 0 {
		return nil, fmt.Errorf("student, class, teacher, subjectId, examType, date, obtainedMarks and totalMarks are required")
	}
	d, ok := parseFlexibleDate(in.DateStr)
	if !ok {
		return nil, fmt.Errorf("invalid date")
	}
	if d.After(time.Now().Add(24 * time.Hour)) {
		return nil, fmt.Errorf("exam date cannot be in the future")
	}
	if in.ObtainedMarks < 0 || in.TotalMarks < 1 || in.ObtainedMarks > in.TotalMarks {
		return nil, fmt.Errorf("invalid marks: obtained must be between 0 and total")
	}
	ay := strings.TrimSpace(in.AcademicYear)
	if ay != "" && !academicYearRe.MatchString(ay) {
		return nil, fmt.Errorf("academicYear must be in YYYY/YYYY format")
	}
	if ay == "" {
		ay = academicYearForDate(d)
	}
	var class models.Class
	var schoolID uint
	if isPlatformSuperAdmin(actor) {
		if err := s.DB.First(&class, in.ClassID).Error; err != nil {
			return nil, fmt.Errorf("class not found")
		}
		schoolID = class.SchoolID
	} else {
		if _, err := s.classInSchool(actor.SchoolID, in.ClassID); err != nil {
			return nil, fmt.Errorf("class not found")
		}
		schoolID = actor.SchoolID
		if err := s.requireTeacherClass(actor, in.ClassID); err != nil {
			return nil, err
		}
	}
	st, err := s.studentInSchool(schoolID, in.StudentID)
	if err != nil {
		return nil, fmt.Errorf("student not found")
	}
	if !st.IsActive {
		return nil, ErrStudentInactive
	}
	_ = st
	var sub models.Subject
	if err := s.DB.Where("school_id = ? AND id = ?", schoolID, in.SubjectID).First(&sub).Error; err != nil {
		return nil, fmt.Errorf("subject not found")
	}
	// Duplicate: same student+subject+type+day+academic year.
	var dup int64
	q := s.DB.Model(&models.Exam{}).Where("student_id = ? AND subject_id = ? AND exam_type = ? AND academic_year = ? AND date >= ? AND date < ?",
		in.StudentID, in.SubjectID, in.ExamType, ay, d, d.Add(24*time.Hour))
	if !isPlatformSuperAdmin(actor) {
		q = q.Where("school_id = ?", schoolID)
	}
	q.Count(&dup)
	if dup > 0 {
		return nil, ErrConflict
	}
	tID, tuID := s.resolveExamTeacher(schoolID, in.TeacherRaw)
	classID := in.ClassID
	subID := in.SubjectID
	ex := models.Exam{
		SchoolID: schoolID, StudentID: in.StudentID, ClassID: &classID,
		TeacherID: tID, TeacherUserID: tuID, SubjectID: &subID,
		ExamType: in.ExamType, Date: d, TotalMarks: in.TotalMarks,
		ObtainedMarks: in.ObtainedMarks, AcademicYear: ay,
	}
	if err := s.DB.Create(&ex).Error; err != nil {
		return nil, err
	}
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.exam.create", "exam", idStr(ex.ID), in.ExamType, "")
	return &ex, nil
}

func (s *LegacyNodeService) NodeCreateClassExam(actor LegacyActor, classID, subjectID uint, examType, dateStr string, totalMarks float64, marks []struct {
	StudentID     uint
	ObtainedMarks float64
}) ([]models.Exam, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if classID == 0 || subjectID == 0 || examType == "" || dateStr == "" || totalMarks == 0 || len(marks) == 0 {
		return nil, fmt.Errorf("examType, date, classId, subjectId, totalMarks and marksList are required")
	}
	d, ok := parseFlexibleDate(dateStr)
	if !ok {
		return nil, fmt.Errorf("invalid date")
	}
	var class models.Class
	var schoolID uint
	if isPlatformSuperAdmin(actor) {
		if err := s.DB.First(&class, classID).Error; err != nil {
			return nil, ErrNotFound
		}
		schoolID = class.SchoolID
	} else {
		if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
			return nil, ErrNotFound
		}
		schoolID = actor.SchoolID
		if err := s.requireTeacherClass(actor, classID); err != nil {
			return nil, err
		}
	}
	var sub models.Subject
	if err := s.DB.Where("school_id = ? AND id = ?", schoolID, subjectID).First(&sub).Error; err != nil {
		return nil, ErrNotFound
	}
	ay := academicYearForDate(d)
	created := []models.Exam{}
	for _, m := range marks {
		st, err := s.studentInSchool(schoolID, m.StudentID)
		if err != nil {
			return nil, fmt.Errorf("student not found: %d", m.StudentID)
		}
		if st.ClassID == nil || *st.ClassID != classID {
			return nil, fmt.Errorf("student %d does not belong to class %d", m.StudentID, classID)
		}
		if !st.IsActive {
			return nil, ErrStudentInactive
		}
		cid, sid := classID, subjectID
		uid := actor.User.ID
		ex := models.Exam{
			SchoolID: schoolID, StudentID: m.StudentID, ClassID: &cid,
			TeacherUserID: &uid, SubjectID: &sid, ExamType: examType, Date: d,
			TotalMarks: totalMarks, ObtainedMarks: m.ObtainedMarks, AcademicYear: ay,
		}
		if err := s.DB.Create(&ex).Error; err != nil {
			return nil, err
		}
		created = append(created, ex)
	}
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.exam.createClass", "class", idStr(classID), examType, "")
	return created, nil
}

func (s *LegacyNodeService) examQuery(actor LegacyActor) *gorm.DB {
	q := s.DB
	if !isPlatformSuperAdmin(actor) {
		q = q.Where("school_id = ?", actor.SchoolID)
		if isTeacherActor(actor) {
			_, ids := s.teacherProfileForActor(actor)
			q = q.Where("class_id IN ?", ids)
		}
	}
	return q
}

func (s *LegacyNodeService) NodeStudentExams(actor LegacyActor, studentID uint, ay string) ([]models.Exam, error) {
	ay = strings.TrimSpace(ay)
	if studentID == 0 || ay == "" {
		return nil, fmt.Errorf("studentId and academicYear are required")
	}
	if !academicYearRe.MatchString(ay) {
		return nil, fmt.Errorf("academicYear must be in YYYY/YYYY format")
	}
	var st models.Student
	if isPlatformSuperAdmin(actor) {
		if err := s.DB.First(&st, studentID).Error; err != nil {
			return nil, fmt.Errorf("student not found")
		}
	} else {
		var err error
		st, err = s.studentInSchool(actor.SchoolID, studentID)
		if err != nil {
			return nil, fmt.Errorf("student not found")
		}
	}
	if st.ClassID != nil && !isPlatformSuperAdmin(actor) {
		if err := s.requireTeacherClass(actor, *st.ClassID); err != nil {
			return nil, err
		}
	}
	var out []models.Exam
	if err := s.examQuery(actor).Where("student_id = ? AND academic_year = ?", studentID, ay).Order("date").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeClassExams(actor LegacyActor, classID uint, ay, examType string, subjectID uint) ([]models.Exam, error) {
	if classID == 0 || ay == "" || examType == "" || subjectID == 0 {
		return nil, fmt.Errorf("classId, academicYear, examType and subjectId are required")
	}
	if !isPlatformSuperAdmin(actor) {
		if err := s.requireTeacherClass(actor, classID); err != nil {
			return nil, err
		}
	}
	var anyCount int64
	q := s.DB.Model(&models.Exam{}).Where("class_id = ?", classID)
	if !isPlatformSuperAdmin(actor) {
		q = q.Where("school_id = ?", actor.SchoolID)
	}
	q.Count(&anyCount)
	if anyCount == 0 {
		return nil, ErrNotFound
	}
	var out []models.Exam
	err := s.examQuery(actor).
		Where("class_id = ? AND academic_year = ? AND exam_type = ? AND subject_id = ?", classID, ay, examType, subjectID).
		Order("date DESC").Find(&out).Error
	if err != nil {
		return nil, err
	}
	if len(out) == 0 {
		return nil, ErrNotFound
	}
	return out, nil
}

func (s *LegacyNodeService) NodeUpdateExam(actor LegacyActor, id uint, fields map[string]interface{}) (*models.Exam, error) {
	var ex models.Exam
	if err := s.examQuery(actor).Where("id = ?", id).First(&ex).Error; err != nil {
		return nil, ErrNotFound
	}
	if lnHas(fields, "subjectId") {
		if sid := lnID(fields, "subjectId"); sid != 0 {
			ex.SubjectID = &sid
		}
	}
	if lnHas(fields, "obtainedMarks") {
		ex.ObtainedMarks = lnFloat(fields["obtainedMarks"])
	}
	if lnHas(fields, "totalMarks") {
		ex.TotalMarks = lnFloat(fields["totalMarks"])
	}
	if lnHas(fields, "examType") {
		et := lnStrField(fields, "examType")
		switch et {
		case "mid-term", "final", "quiz", "assignment":
			ex.ExamType = et
		default:
			return nil, fmt.Errorf("invalid examType")
		}
	}
	if lnHas(fields, "date") {
		if d, ok := parseFlexibleDate(lnStrField(fields, "date")); ok {
			ex.Date = d
			ex.AcademicYear = academicYearForDate(d)
		}
	}
	if err := s.DB.Save(&ex).Error; err != nil {
		return nil, err
	}
	return &ex, nil
}

func (s *LegacyNodeService) NodeDeleteExam(actor LegacyActor, id uint) error {
	var ex models.Exam
	if err := s.examQuery(actor).Where("id = ?", id).First(&ex).Error; err != nil {
		return ErrNotFound
	}
	return s.DB.Delete(&ex).Error
}
