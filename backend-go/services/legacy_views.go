package services

import (
	"encoding/json"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"

	"quranic-academy/config"
	"quranic-academy/models"
	"quranic-academy/repositories"
)

// LegacyNodeService implements the original Luqmaan (Node) HTTP contract on
// top of the Go/PostgreSQL schema: Node paths, Node response shapes, string
// "_id" values and legacy role names (super_admin/admin/teacher) in DTOs.
// Canonical Go roles stay in the database; the mapping to legacy names lives
// only in these views so the original frontend works unchanged.
type LegacyNodeService struct {
	DB            *gorm.DB
	Users         *repositories.UserRepo
	Audit         *repositories.AuditRepo
	Cfg           config.Config
	UploadDir     string
	Subscriptions *SubscriptionService
}

// idStr renders a numeric id the way Mongo rendered ObjectIds: a string.
func idStr(id uint) string { return strconv.FormatUint(uint64(id), 10) }

func idStrPtr(p *uint) interface{} {
	if p == nil {
		return nil
	}
	return idStr(*p)
}

// legacyRoleName maps a canonical Go role to the name the original frontend
// expects: school_owner renders as "school_owner" (distinct from Super Admin),
// school_admin like Node's admin. platform_super_admin stays canonical so the
// legacy guards never confuse a platform administrator with a school super admin.
func legacyRoleName(goRole string) string {
	switch goRole {
	case models.RoleSchoolOwner:
		return "school_owner"
	case models.RoleSchoolAdmin:
		return "admin"
	case models.RoleTeacher:
		return "teacher"
	default:
		return goRole
	}
}

// isAdminActor gates school-scoped mutations. Platform Super Admin is
// deliberately excluded: platform administration (/schools, applications,
// audit) is separate from school operations, and being a platform admin must
// never grant school-level access — financial endpoints included.
func isAdminActor(actor LegacyActor) bool {
	r := actor.User.Role.Name
	return r == models.RoleSchoolOwner || r == models.RoleSchoolAdmin
}

func isOwnerActor(actor LegacyActor) bool {
	return actor.User.Role.Name == models.RoleSchoolOwner
}
func isTeacherActor(actor LegacyActor) bool {
	return actor.User.Role.Name == models.RoleTeacher
}

// teacherProfileForActor resolves the Teacher profile + assigned class ids
// for a teacher actor (matched by email inside the actor's school, like Node).
func (s *LegacyNodeService) teacherProfileForActor(actor LegacyActor) (*models.Teacher, []uint) {
	if !isTeacherActor(actor) {
		return nil, nil
	}
	var t models.Teacher
	if err := s.DB.Where("school_id = ? AND email = ?", actor.SchoolID, strings.ToLower(actor.User.Email)).First(&t).Error; err != nil {
		return nil, nil
	}
	var links []models.TeacherClass
	s.DB.Where("teacher_id = ?", t.ID).Find(&links)
	ids := make([]uint, 0, len(links))
	for _, l := range links {
		ids = append(ids, l.ClassID)
	}
	return &t, ids
}

func containsID(ids []uint, id uint) bool {
	for _, v := range ids {
		if v == id {
			return true
		}
	}
	return false
}

// requireTeacherClass enforces teacher->assigned-class scoping (403).
// Admins bypass. Returns ErrForbidden when a teacher touches a class that is
// not assigned to them.
func (s *LegacyNodeService) requireTeacherClass(actor LegacyActor, classID uint) error {
	if !isTeacherActor(actor) {
		return nil
	}
	_, ids := s.teacherProfileForActor(actor)
	if !containsID(ids, classID) {
		return ErrForbidden
	}
	return nil
}

// ---- Views -----------------------------------------------------------------

func (s *LegacyNodeService) UserView(u *models.User) map[string]interface{} {
	out := map[string]interface{}{
		"_id":               idStr(u.ID),
		"username":          u.Username,
		"fullName":          u.FullName,
		"fullname":          u.FullName,
		"name":              u.FullName,
		"email":             u.Email,
		"phone":             u.PhoneNumber,
		"phoneNumber":       u.PhoneNumber,
		"gender":            u.Gender,
		"role":              legacyRoleName(u.Role.Name),
		"profilePicture":    u.ProfilePicture,
		"preferredLanguage": u.PreferredLanguage,
		"isLoginEnabled":    u.LoginEnabled,
		"schoolId":          u.SchoolID,
		"accountStatus":     u.AccountStatus,
		"createdAt":         u.CreatedAt,
		"updatedAt":         u.UpdatedAt,
	}
	if u.Role.Name == models.RoleTeacher {
		if t, ids := s.teacherProfileForActor(LegacyActor{User: u, SchoolID: schoolIDOf(u)}); t != nil {
			classes := make([]map[string]interface{}, 0, len(ids))
			for _, cid := range ids {
				var c models.Class
				if err := s.DB.First(&c, cid).Error; err == nil {
					classes = append(classes, map[string]interface{}{"_id": idStr(c.ID), "name": c.Name, "level": c.Level})
				}
			}
			out["assignedClasses"] = classes
		}
	}
	return out
}

func schoolIDOf(u *models.User) uint {
	if u != nil && u.SchoolID != nil {
		return *u.SchoolID
	}
	return 0
}

func (s *LegacyNodeService) TeacherView(t models.Teacher) map[string]interface{} {
	classes := []map[string]interface{}{}
	var links []models.TeacherClass
	s.DB.Where("teacher_id = ?", t.ID).Find(&links)
	for _, l := range links {
		var c models.Class
		if err := s.DB.First(&c, l.ClassID).Error; err == nil {
			classes = append(classes, map[string]interface{}{"_id": idStr(c.ID), "name": c.Name, "level": c.Level})
		}
	}
	return map[string]interface{}{
		"_id": idStr(t.ID), "name": t.Name, "number": t.Phone, "email": t.Email,
		"subject": t.Subject, "profilePicture": t.ProfilePicture, "certificate": t.Certificate,
		"branch": func() interface{} {
			if t.BranchID == nil {
				return nil
			}
			var b models.Branch
			if err := s.DB.First(&b, *t.BranchID).Error; err == nil {
				return map[string]interface{}{"_id": idStr(b.ID), "name": b.Name, "code": b.Code}
			}
			return idStr(*t.BranchID)
		}(),
		"assignedClasses": classes, "createdAt": t.CreatedAt, "updatedAt": t.UpdatedAt,
	}
}

func (s *LegacyNodeService) TeacherSketch(t *models.Teacher) map[string]interface{} {
	if t == nil {
		return nil
	}
	return map[string]interface{}{"_id": idStr(t.ID), "name": t.Name, "fullname": t.Name, "email": t.Email, "subject": t.Subject}
}

func (s *LegacyNodeService) ClassSketch(c *models.Class) map[string]interface{} {
	if c == nil {
		return nil
	}
	return map[string]interface{}{"_id": idStr(c.ID), "name": c.Name, "level": c.Level}
}

// StudentView renders a student; cls may be preloaded (nil means look it up).
func (s *LegacyNodeService) StudentView(st models.Student, cls *models.Class) map[string]interface{} {
	if cls == nil && st.ClassID != nil {
		var c models.Class
		if err := s.DB.First(&c, *st.ClassID).Error; err == nil {
			cls = &c
		}
	}
	var classVal interface{}
	if cls != nil {
		classVal = map[string]interface{}{"_id": idStr(cls.ID), "name": cls.Name, "level": cls.Level}
	} else if st.ClassID != nil {
		classVal = idStr(*st.ClassID)
	}
	var age interface{}
	if st.Age != nil {
		age = *st.Age
	}
	return map[string]interface{}{
		"_id": idStr(st.ID), "fullname": st.FullName, "age": age, "gender": st.Gender,
		"class": classVal, "motherNumber": st.MotherNumber, "fatherNumber": st.FatherNumber,
		"studentId": st.StudentCode,
		"educationCategory": func() string {
			if st.EducationCategory == "" {
				return "QURAN"
			}
			return st.EducationCategory
		}(),
		"registrationDate": st.RegistrationDate,
		"guardianName":     st.GuardianName, "guardianType": st.GuardianType, "guardianPhone": st.GuardianPhone,
		"address": st.Address, "previousMadrasah": st.PreviousMadrasah, "notes": st.Notes,
		"profileImage":  st.ProfileImage,
		"monthlyFee":    map[string]interface{}{"amount": st.MonthlyFeeAmount, "exempt": st.MonthlyFeeExempt, "effectiveFrom": st.MonthlyFeeEffectiveFrom},
		"isActive":      st.IsActive && st.Status != "inactive",
		"deactivatedAt": st.DeactivatedAt,
		"quranStatus": func() string {
			if st.QuranStatus == "" {
				return "wada"
			}
			return st.QuranStatus
		}(),
		"quranStart":       map[string]interface{}{"surah": st.QuranStartSurah, "ayah": st.QuranStartAyah},
		"higaadStart":      st.HigaadStart,
		"assessmentActive": st.AssessmentActive,
		"assessments": func() interface{} {
			var a []interface{}
			if st.AssessmentsJSON != "" {
				_ = json.Unmarshal([]byte(st.AssessmentsJSON), &a)
			}
			if a == nil {
				a = []interface{}{}
			}
			return a
		}(),
		"fee":               map[string]interface{}{"total": st.FeeTotal, "paid": st.FeePaid},
		"examRecords":       []interface{}{},
		"disciplineReports": []interface{}{},
		"healthRecords":     []interface{}{},
		"createdAt":         st.CreatedAt, "updatedAt": st.UpdatedAt,
	}
}

func (s *LegacyNodeService) ClassView(c models.Class) map[string]interface{} {
	var teacher interface{}
	if c.TeacherID != nil {
		var t models.Teacher
		if err := s.DB.First(&t, *c.TeacherID).Error; err == nil {
			teacher = s.TeacherSketch(&t)
		} else {
			teacher = idStr(*c.TeacherID)
		}
	}
	// Student ids (Node getAll/getId deduped the roster to ID strings).
	var students []models.Student
	s.DB.Where("school_id = ? AND class_id = ?", c.SchoolID, c.ID).Find(&students)
	studentIDs := make([]interface{}, 0, len(students))
	for _, st := range students {
		studentIDs = append(studentIDs, idStr(st.ID))
	}
	// Attendance: grouped class-day docs (raw student ids, like Node populate).
	var rows []models.Attendance
	s.DB.Where("school_id = ? AND class_id = ?", c.SchoolID, c.ID).Order("date").Find(&rows)
	attendance := s.groupAttendanceDays(c.ID, rows, false)
	return map[string]interface{}{
		"_id": idStr(c.ID), "name": c.Name, "level": c.Level,
		"shift": func() interface{} {
			if c.Shift == "" {
				return nil
			}
			return c.Shift
		}(),
		"branch": func() interface{} {
			if c.BranchID == nil {
				return nil
			}
			var b models.Branch
			if err := s.DB.First(&b, *c.BranchID).Error; err == nil {
				return map[string]interface{}{"_id": idStr(b.ID), "name": b.Name, "code": b.Code}
			}
			return idStr(*c.BranchID)
		}(),
		"teacher": teacher, "students": studentIDs, "attendance": attendance,
		"createdAt": c.CreatedAt, "updatedAt": c.UpdatedAt,
	}
}

func (s *LegacyNodeService) SubjectView(sub models.Subject) map[string]interface{} {
	return map[string]interface{}{
		"_id": idStr(sub.ID), "name": sub.Name, "code": sub.Code,
		"teacher": idStrPtr(sub.TeacherID), "createdAt": sub.CreatedAt, "updatedAt": sub.UpdatedAt,
	}
}

func (s *LegacyNodeService) studentSketch(id uint) map[string]interface{} {
	var st models.Student
	if err := s.DB.First(&st, id).Error; err != nil {
		return map[string]interface{}{"_id": idStr(id)}
	}
	return map[string]interface{}{"_id": idStr(st.ID), "fullname": st.FullName, "studentId": idStr(st.ID), "age": st.Age, "gender": st.Gender}
}

func (s *LegacyNodeService) ExamView(e models.Exam) map[string]interface{} {
	var student interface{} = idStr(e.StudentID)
	if sk := s.studentSketch(e.StudentID); sk != nil {
		student = map[string]interface{}{"_id": sk["_id"], "fullname": sk["fullname"]}
	}
	var classVal interface{}
	if e.ClassID != nil {
		var c models.Class
		if err := s.DB.First(&c, *e.ClassID).Error; err == nil {
			classVal = map[string]interface{}{"_id": idStr(c.ID), "name": c.Name}
		} else {
			classVal = idStr(*e.ClassID)
		}
	}
	var teacher interface{}
	if e.TeacherUserID != nil {
		var u models.User
		if err := s.DB.First(&u, *e.TeacherUserID).Error; err == nil {
			teacher = map[string]interface{}{"_id": idStr(u.ID), "name": u.FullName, "email": u.Email}
		}
	}
	if teacher == nil && e.TeacherID != nil {
		var t models.Teacher
		if err := s.DB.First(&t, *e.TeacherID).Error; err == nil {
			teacher = map[string]interface{}{"_id": idStr(t.ID), "name": t.Name, "email": t.Email}
		} else {
			teacher = idStr(*e.TeacherID)
		}
	}
	var subject interface{}
	if e.SubjectID != nil {
		var sub models.Subject
		if err := s.DB.First(&sub, *e.SubjectID).Error; err == nil {
			subject = map[string]interface{}{"_id": idStr(sub.ID), "name": sub.Name, "code": sub.Code}
		} else {
			subject = idStr(*e.SubjectID)
		}
	}
	return map[string]interface{}{
		"_id": idStr(e.ID), "student": student, "class": classVal, "teacher": teacher,
		"subjectId": subject, "examType": e.ExamType, "date": e.Date,
		"totalMarks": e.TotalMarks, "obtainedMarks": e.ObtainedMarks,
		"academicYear": e.AcademicYear, "createdAt": e.CreatedAt, "updatedAt": e.UpdatedAt,
	}
}

func (s *LegacyNodeService) userSketch(id uint) map[string]interface{} {
	var u models.User
	if err := s.DB.First(&u, id).Error; err != nil {
		return map[string]interface{}{"_id": idStr(id)}
	}
	return map[string]interface{}{"_id": idStr(u.ID), "username": u.Username, "fullname": u.FullName, "fullName": u.FullName, "email": u.Email}
}

func (s *LegacyNodeService) FeeView(f models.FeeRecord) map[string]interface{} {
	var student interface{} = idStr(f.StudentID)
	if sk := s.studentSketch(f.StudentID); sk != nil {
		student = map[string]interface{}{"_id": sk["_id"], "fullname": sk["fullname"]}
	}
	var classVal interface{}
	if f.ClassID != nil {
		var c models.Class
		if err := s.DB.First(&c, *f.ClassID).Error; err == nil {
			classVal = map[string]interface{}{"_id": idStr(c.ID), "name": c.Name}
		} else {
			classVal = idStr(*f.ClassID)
		}
	}
	var createdBy interface{}
	if f.CreatedBy != nil {
		createdBy = s.userSketch(*f.CreatedBy)
	}
	return map[string]interface{}{
		"_id": idStr(f.ID), "student": student, "class": classVal,
		"month": f.Month, "year": f.Year, "amount": f.Amount, "paidAmount": f.PaidAmount,
		"currency": f.Currency, "exchangeRate": f.ExchangeRate, "isVoided": f.IsVoided,
		"paid":   f.Paid,
		"status": f.Status, "dueDate": f.DueDate, "paidDate": f.PaidDate,
		"note": f.Note, "createdBy": createdBy, "createdAt": f.CreatedAt, "updatedAt": f.UpdatedAt,
	}
}

func (s *LegacyNodeService) FamilyFeeView(ff models.FamilyFee) map[string]interface{} {
	var links []models.FamilyFeeStudent
	s.DB.Where("family_fee_id = ?", ff.ID).Find(&links)
	students := make([]map[string]interface{}, 0, len(links))
	for _, l := range links {
		var st models.Student
		if err := s.DB.First(&st, l.StudentID).Error; err != nil {
			continue
		}
		stu := map[string]interface{}{
			"_id": idStr(st.ID), "fullname": st.FullName, "studentId": idStr(st.ID),
			"class": idStrPtr(st.ClassID),
		}
		students = append(students, map[string]interface{}{"student": stu})
	}
	var createdBy interface{}
	if ff.CreatedBy != nil {
		createdBy = s.userSketch(*ff.CreatedBy)
	}
	return map[string]interface{}{
		"_id": idStr(ff.ID), "familyName": ff.FamilyName, "students": students,
		"totalAmount": ff.TotalAmount, "paidAmount": ff.PaidAmount, "paid": ff.Paid,
		"status": ff.Status, "month": ff.Month, "year": ff.Year,
		"dueDate": ff.DueDate, "paidDate": ff.PaidDate, "note": ff.Note,
		"paymentMethod": ff.PaymentMethod, "createdBy": createdBy,
		"createdAt": ff.CreatedAt, "updatedAt": ff.UpdatedAt,
	}
}

func (s *LegacyNodeService) SalaryView(sal models.Salary) map[string]interface{} {
	var teacher interface{} = idStr(sal.TeacherID)
	var t models.Teacher
	if err := s.DB.First(&t, sal.TeacherID).Error; err == nil {
		teacher = map[string]interface{}{"_id": idStr(t.ID), "name": t.Name, "email": t.Email, "subject": t.Subject}
	}
	var createdBy interface{}
	if sal.CreatedBy != nil {
		createdBy = s.userSketch(*sal.CreatedBy)
	}
	return map[string]interface{}{
		"_id": idStr(sal.ID), "teacher": teacher, "amount": sal.Amount,
		"bonus": sal.Bonus, "deductions": sal.Deductions, "totalAmount": sal.TotalAmount,
		"month": sal.Month, "year": sal.Year, "paid": sal.Paid, "paidDate": sal.PaidDate,
		"note": sal.Note, "createdBy": createdBy, "createdAt": sal.CreatedAt, "updatedAt": sal.UpdatedAt,
	}
}

func (s *LegacyNodeService) FinanceView(fr models.FinanceRecord) map[string]interface{} {
	return map[string]interface{}{
		"_id": idStr(fr.ID), "date": fr.Date, "income": fr.Income, "expenses": fr.Expenses,
		"debt": fr.Debt, "month": fr.Month, "year": fr.Year,
		"isAutoGenerated": fr.IsAutoGenerated, "paidFeesCount": fr.PaidFeesCount,
		"paidSalariesCount": fr.PaidSalariesCount, "unpaidFeesCount": fr.UnpaidFeesCount,
		"lastUpdated": fr.LastUpdated, "createdAt": fr.CreatedAt, "updatedAt": fr.UpdatedAt,
	}
}

func (s *LegacyNodeService) HalaqaView(h models.Halaqa) map[string]interface{} {
	var teacher interface{}
	if h.TeacherID != nil {
		var t models.Teacher
		if err := s.DB.First(&t, *h.TeacherID).Error; err == nil {
			teacher = map[string]interface{}{"_id": idStr(t.ID), "name": t.Name}
		} else {
			teacher = idStr(*h.TeacherID)
		}
	}
	var links []models.HalaqaStudent
	s.DB.Where("halaqa_id = ?", h.ID).Find(&links)
	students := make([]map[string]interface{}, 0, len(links))
	for _, l := range links {
		if sk := s.studentSketch(l.StudentID); sk != nil {
			students = append(students, map[string]interface{}{"_id": sk["_id"], "fullname": sk["fullname"], "studentId": sk["studentId"]})
		}
	}
	return map[string]interface{}{
		"_id": idStr(h.ID), "name": h.Name, "class": idStrPtr(h.ClassID),
		"teacher": teacher, "owner": idStrPtr(h.OwnerID), "students": students,
		"createdAt": h.CreatedAt, "updatedAt": h.UpdatedAt,
	}
}

// AttendanceRowView is the flattened per-student record the Go-added
// attendance list endpoints return (the store stats/slices read this shape).
func (s *LegacyNodeService) AttendanceRowView(r models.Attendance) map[string]interface{} {
	var student interface{} = idStr(r.StudentID)
	if sk := s.studentSketch(r.StudentID); sk != nil {
		student = map[string]interface{}{"_id": sk["_id"], "fullname": sk["fullname"]}
	}
	return map[string]interface{}{
		"_id": idStr(r.ID), "student": student, "class": idStrPtr(r.ClassID),
		"date": r.Date, "status": r.Status, "note": r.Note,
		"createdAt": r.CreatedAt, "updatedAt": r.UpdatedAt,
	}
}

// groupAttendanceDays builds Node class-day documents from per-student rows.
// populated=true resolves students.student to {_id,fullname,age,gender}.
func (s *LegacyNodeService) groupAttendanceDays(classID uint, rows []models.Attendance, populated bool) []map[string]interface{} {
	byDate := map[string][]models.Attendance{}
	order := []string{}
	for _, r := range rows {
		if _, ok := byDate[r.Date]; !ok {
			order = append(order, r.Date)
		}
		byDate[r.Date] = append(byDate[r.Date], r)
	}
	out := make([]map[string]interface{}, 0, len(order))
	for _, d := range order {
		out = append(out, s.attendanceDayView(classID, d, byDate[d], populated))
	}
	return out
}

func (s *LegacyNodeService) attendanceDayView(classID uint, date string, rows []models.Attendance, populated bool) map[string]interface{} {
	entries := make([]map[string]interface{}, 0, len(rows))
	docID := uint(0)
	for _, r := range rows {
		if docID == 0 {
			docID = r.ID
		}
		var stu interface{} = idStr(r.StudentID)
		if populated {
			var st models.Student
			if err := s.DB.First(&st, r.StudentID).Error; err == nil {
				stu = map[string]interface{}{"_id": idStr(st.ID), "fullname": st.FullName, "age": st.Age, "gender": st.Gender}
			}
		}
		entries = append(entries, map[string]interface{}{
			"_id": idStr(r.ID), "student": stu, "status": r.Status, "note": r.Note,
		})
	}
	return map[string]interface{}{
		"_id": idStr(docID), "class": idStr(classID), "date": date, "students": entries,
	}
}

func (s *LegacyNodeService) DailyQuranView(d models.DailyQuranRecord) map[string]interface{} {
	var student interface{} = idStr(d.StudentID)
	if sk := s.studentSketch(d.StudentID); sk != nil {
		student = map[string]interface{}{"_id": sk["_id"], "fullname": sk["fullname"]}
	}
	var classVal interface{}
	if d.ClassID != nil {
		var c models.Class
		if err := s.DB.First(&c, *d.ClassID).Error; err == nil {
			classVal = map[string]interface{}{"_id": idStr(c.ID), "name": c.Name, "level": c.Level}
		} else {
			classVal = idStr(*d.ClassID)
		}
	}
	return map[string]interface{}{
		"_id": idStr(d.ID), "class": classVal, "student": student, "status": d.Status,
		"date": d.Date, "surah": d.Surah, "fromVerse": d.FromVerse, "toVerse": d.ToVerse,
		"notes": d.Notes, "createdAt": d.CreatedAt, "updatedAt": d.UpdatedAt,
	}
}

func (s *LegacyNodeService) LessonView(lr models.LessonRecord) map[string]interface{} {
	out := map[string]interface{}{
		"_id": idStr(lr.ID), "type": lr.Type, "date": lr.Date,
		"student": idStrPtr(lr.StudentID), "class": nil, "halaqa": nil,
		"teacher": idStrPtr(lr.TeacherID), "notes": lr.Notes,
		"createdAt": lr.CreatedAt, "updatedAt": lr.UpdatedAt,
	}
	if lr.ClassID != nil {
		var c models.Class
		if err := s.DB.First(&c, *lr.ClassID).Error; err == nil {
			out["class"] = map[string]interface{}{"_id": idStr(c.ID), "name": c.Name, "level": c.Level}
		} else {
			out["class"] = idStr(*lr.ClassID)
		}
	}
	if lr.HalaqaID != nil {
		var h models.Halaqa
		if err := s.DB.First(&h, *lr.HalaqaID).Error; err == nil {
			out["halaqa"] = map[string]interface{}{"_id": idStr(h.ID), "name": h.Name}
		} else {
			out["halaqa"] = idStr(*lr.HalaqaID)
		}
	}
	// studentPerformances: resolve student refs to {_id, fullname} like Node populate.
	perfs := []interface{}{}
	if lr.PerformancesJSON != "" {
		var raw []map[string]interface{}
		if err := json.Unmarshal([]byte(lr.PerformancesJSON), &raw); err == nil {
			for _, p := range raw {
				if sid := parseIDValue(p["student"]); sid != 0 {
					var st models.Student
					if err := s.DB.First(&st, sid).Error; err == nil {
						p["student"] = map[string]interface{}{"_id": idStr(st.ID), "fullname": st.FullName, "studentId": idStr(st.ID)}
					}
				}
				perfs = append(perfs, p)
			}
		}
	}
	out["studentPerformances"] = perfs
	topics := []interface{}{}
	if lr.TopicsJSON != "" {
		_ = json.Unmarshal([]byte(lr.TopicsJSON), &topics)
	}
	out["topics"] = topics
	if lr.Type == "quran" {
		out["quran"] = map[string]interface{}{
			"dailyLessonHint": lr.DailyLessonHint, "currentSurah": lr.CurrentSurah,
			"taxdiid": lr.Taxdiid, "studentStatus": lr.StudentStatus, "notes": lr.Notes,
		}
	}
	if lr.Type == "subcis" {
		out["subci"] = map[string]interface{}{
			"startingSurah": lr.StartingSurah, "taxdiid": lr.Taxdiid, "notes": lr.Notes,
		}
	}
	return out
}

func (s *LegacyNodeService) DisciplineView(d models.DisciplineRecord) map[string]interface{} {
	var student interface{} = idStr(d.StudentID)
	if sk := s.studentSketch(d.StudentID); sk != nil {
		student = map[string]interface{}{"_id": sk["_id"], "fullname": sk["fullname"], "studentId": sk["studentId"]}
	}
	return map[string]interface{}{
		"_id": idStr(d.ID), "student": student, "date": d.Date, "issue": d.Issue,
		"reason": d.Reason, "type": d.Type, "note": d.Note,
		"createdAt": d.CreatedAt, "updatedAt": d.UpdatedAt,
	}
}

func (s *LegacyNodeService) HealthView(hr models.HealthRecord) map[string]interface{} {
	var student interface{} = idStr(hr.StudentID)
	if sk := s.studentSketch(hr.StudentID); sk != nil {
		student = map[string]interface{}{"_id": sk["_id"], "fullname": sk["fullname"], "studentId": sk["studentId"]}
	}
	return map[string]interface{}{
		"_id": idStr(hr.ID), "student": student, "date": hr.Date,
		"condition": hr.Condition, "treated": hr.Treated,
		"note": hr.Notes, "notes": hr.Notes, "healthStatus": hr.HealthStatus,
		"createdAt": hr.CreatedAt, "updatedAt": hr.UpdatedAt,
	}
}

func (s *LegacyNodeService) TeacherAttendanceView(ta models.TeacherAttendance) map[string]interface{} {
	var teacher interface{} = idStr(ta.TeacherID)
	var t models.Teacher
	if err := s.DB.First(&t, ta.TeacherID).Error; err == nil {
		teacher = map[string]interface{}{"_id": idStr(t.ID), "name": t.Name, "email": t.Email}
	}
	return map[string]interface{}{
		"_id": idStr(ta.ID), "teacher": teacher, "date": ta.Date, "status": ta.Status,
		"note": ta.Note, "createdAt": ta.CreatedAt, "updatedAt": ta.UpdatedAt,
	}
}

// parseIDValue extracts a numeric id from a JSON value that may be a number,
// a numeric string, or an object with _id/id.
func parseIDValue(v interface{}) uint {
	switch x := v.(type) {
	case float64:
		return uint(x)
	case string:
		n, _ := strconv.ParseUint(strings.TrimSpace(x), 10, 64)
		return uint(n)
	case map[string]interface{}:
		if id := parseIDValue(x["_id"]); id != 0 {
			return id
		}
		return parseIDValue(x["id"])
	}
	return 0
}

func dayString(t time.Time) string { return t.Format("2006-01-02") }
