package services

import (
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"

	"quranic-academy/models"
)

// ---- teacher class access (LUQMAAN assignedClasses equivalent) ----------------

// lqTeacherClassIDs returns the classes taught by a teacher actor.
// Returns nil for non-teachers (unrestricted), empty slice for teachers
// without classes.
func (s *LegacyNodeService) lqTeacherClassIDs(actor LegacyActor) []uint {
	if actor.User.Role.Name != models.RoleTeacher {
		return nil
	}
	var t models.Teacher
	if err := s.DB.Where("user_id = ?", actor.User.ID).First(&t).Error; err != nil {
		return []uint{}
	}
	var ids []uint
	s.DB.Model(&models.Class{}).Where("school_id = ? AND teacher_id = ?", actor.SchoolID, t.ID).Pluck("id", &ids)
	if ids == nil {
		ids = []uint{}
	}
	return ids
}

func (s *LegacyNodeService) lqCanManageClass(actor LegacyActor, classID uint) bool {
	ids := s.lqTeacherClassIDs(actor)
	if ids == nil {
		return true
	}
	if classID == 0 {
		return false
	}
	for _, id := range ids {
		if id == classID {
			return true
		}
	}
	return false
}

func (s *LegacyNodeService) lqClassSketch(classID uint) interface{} {
	if classID == 0 {
		return nil
	}
	var c models.Class
	if err := s.DB.First(&c, classID).Error; err != nil {
		return idStr(classID)
	}
	return map[string]interface{}{"_id": idStr(c.ID), "name": c.Name, "level": c.Level}
}

func (s *LegacyNodeService) lqStudentSketch(studentID uint) interface{} {
	if studentID == 0 {
		return nil
	}
	var st models.Student
	if err := s.DB.First(&st, studentID).Error; err != nil {
		return idStr(studentID)
	}
	return map[string]interface{}{
		"_id": idStr(st.ID), "fullname": st.FullName, "studentId": st.StudentCode,
		"profileImage": st.ProfileImage, "educationCategory": st.EducationCategory,
		"class": idStrPtr(st.ClassID),
	}
}

func (s *LegacyNodeService) lqSubjectSketch(subjectID uint) interface{} {
	if subjectID == 0 {
		return nil
	}
	var sub models.Subject
	if err := s.DB.First(&sub, subjectID).Error; err != nil {
		return idStr(subjectID)
	}
	return map[string]interface{}{"_id": idStr(sub.ID), "name": sub.Name}
}

func (s *LegacyNodeService) lqUserSketch(userID uint) interface{} {
	if userID == 0 {
		return nil
	}
	var u models.User
	if err := s.DB.Preload("Role").First(&u, userID).Error; err != nil {
		return idStr(userID)
	}
	name := u.FullName
	if name == "" {
		name = u.Username
	}
	return map[string]interface{}{
		"_id": idStr(u.ID), "username": u.Username, "fullName": u.FullName, "name": name,
		"email": u.Email, "role": legacyRoleName(u.Role.Name),
	}
}

func (s *LegacyNodeService) lqYearSketch(yearID uint) interface{} {
	if yearID == 0 {
		return nil
	}
	var y models.AcademicYear
	if err := s.DB.First(&y, yearID).Error; err != nil {
		return idStr(yearID)
	}
	return map[string]interface{}{"_id": idStr(y.ID), "name": y.Name, "isActive": y.IsActive}
}

// ---- Terms ------------------------------------------------------------------------

func (s *LegacyNodeService) TermView(t models.Term) map[string]interface{} {
	var year interface{}
	if t.AcademicYearID != nil {
		year = s.lqYearSketch(*t.AcademicYearID)
	}
	return map[string]interface{}{
		"_id": idStr(t.ID), "name": t.Name, "academicYear": year,
		"academicYearName": t.AcademicYearName, "isActive": t.IsActive, "order": t.Order,
		"createdAt": t.CreatedAt, "updatedAt": t.UpdatedAt,
	}
}

func (s *LegacyNodeService) NodeListTerms(actor LegacyActor, yearID uint, yearName string, activeOnly bool) ([]models.Term, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if yearID != 0 {
		q = q.Where("academic_year_id = ?", yearID)
	}
	if yearName != "" {
		q = q.Where("academic_year_name = ?", yearName)
	}
	if activeOnly {
		q = q.Where("is_active = ?", true)
	}
	var list []models.Term
	err := q.Order(`"order" asc, created_at asc`).Find(&list).Error
	return list, err
}

func (s *LegacyNodeService) NodeGetTerm(actor LegacyActor, id uint) (*models.Term, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var t models.Term
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&t).Error; err != nil {
		return nil, ErrNotFound
	}
	return &t, nil
}

func (s *LegacyNodeService) NodeCreateTerm(actor LegacyActor, fields map[string]interface{}) (*models.Term, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	name := strings.TrimSpace(lnStrField(fields, "name"))
	if name == "" {
		return nil, ErrValidation
	}
	var yearID *uint
	var yearName *string
	if fields["academicYearName"] != nil && lnStr(fields["academicYearName"]) != "" {
		yearName = lqStrPtr(lnStr(fields["academicYearName"]))
	}
	if v := lnID(fields, "academicYearId", "academicYear"); v != 0 {
		y, err := s.NodeGetAcademicYear(actor, v)
		if err != nil {
			return nil, ErrNotFound
		}
		yearID = &y.ID
		yearName = &y.Name
	}
	var exists int64
	q := s.DB.Model(&models.Term{}).Where("school_id = ? AND name = ?", actor.SchoolID, name)
	if yearName == nil {
		q = q.Where("academic_year_name IS NULL")
	} else {
		q = q.Where("academic_year_name = ?", *yearName)
	}
	q.Count(&exists)
	if exists > 0 {
		return nil, ErrConflict
	}
	t := models.Term{
		SchoolID: actor.SchoolID, Name: name, AcademicYearID: yearID, AcademicYearName: yearName,
		IsActive: true, Order: int(lnFloat(fields["order"])),
	}
	if v, ok := fields["isActive"]; ok {
		t.IsActive = lnBool(v)
	}
	if err := s.DB.Create(&t).Error; err != nil {
		return nil, err
	}
	return &t, nil
}

func (s *LegacyNodeService) NodeUpdateTerm(actor LegacyActor, id uint, fields map[string]interface{}) (*models.Term, error) {
	t, err := s.NodeGetTerm(actor, id)
	if err != nil {
		return nil, err
	}
	if v, ok := fields["name"]; ok {
		name := strings.TrimSpace(lnStr(v))
		if name == "" {
			return nil, ErrValidation
		}
		t.Name = name
	}
	if v, ok := fields["academicYearId"]; ok {
		yi := lnID(map[string]interface{}{"academicYearId": v})
		if yi == 0 {
			t.AcademicYearID = nil
			t.AcademicYearName = nil
		} else {
			y, err := s.NodeGetAcademicYear(actor, yi)
			if err != nil {
				return nil, ErrNotFound
			}
			t.AcademicYearID = &y.ID
			t.AcademicYearName = &y.Name
		}
	}
	if v, ok := fields["academicYearName"]; ok && lnStr(v) != "" {
		t.AcademicYearName = lqStrPtr(lnStr(v))
	}
	if v, ok := fields["isActive"]; ok {
		t.IsActive = lnBool(v)
	}
	if v, ok := fields["order"]; ok {
		t.Order = int(lnFloat(v))
	}
	if err := s.DB.Save(t).Error; err != nil {
		return nil, err
	}
	return t, nil
}

func (s *LegacyNodeService) NodeDeleteTerm(actor LegacyActor, id uint) (bool, error) {
	t, err := s.NodeGetTerm(actor, id)
	if err != nil {
		return false, err
	}
	var used int64
	s.DB.Model(&models.ModuleExam{}).Where("school_id = ? AND term_id = ?", actor.SchoolID, id).Count(&used)
	if used > 0 {
		t.IsActive = false
		if err := s.DB.Save(t).Error; err != nil {
			return false, err
		}
		return true, nil
	}
	return false, s.DB.Delete(t).Error
}

// ---- Exam formats ---------------------------------------------------------------------

func (s *LegacyNodeService) ExamFormatView(f models.ExamFormat) map[string]interface{} {
	var year, term interface{}
	if f.AcademicYearID != nil {
		year = s.lqYearSketch(*f.AcademicYearID)
	}
	if f.TermID != nil {
		term = map[string]interface{}{"_id": idStr(*f.TermID), "name": strVal(f.TermName)}
	}
	return map[string]interface{}{
		"_id": idStr(f.ID), "subject": s.lqSubjectSketch(f.SubjectID), "subjectName": f.SubjectName,
		"academicYear": year, "academicYearName": f.AcademicYearName, "maxMarks": f.MaxMarks,
		"term": term, "termName": f.TermName, "isActive": f.IsActive,
		"createdAt": f.CreatedAt, "updatedAt": f.UpdatedAt,
	}
}

func strVal(p *string) string {
	if p == nil {
		return ""
	}
	return *p
}

func (s *LegacyNodeService) NodeListExamFormats(actor LegacyActor, subjectID, yearID uint, yearName string) ([]models.ExamFormat, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if subjectID != 0 {
		q = q.Where("subject_id = ?", subjectID)
	}
	if yearID != 0 {
		q = q.Where("academic_year_id = ?", yearID)
	}
	if yearName != "" {
		q = q.Where("academic_year_name = ?", yearName)
	}
	var list []models.ExamFormat
	err := q.Order("created_at asc").Find(&list).Error
	return list, err
}

func (s *LegacyNodeService) NodeGetExamFormat(actor LegacyActor, id uint) (*models.ExamFormat, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var f models.ExamFormat
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&f).Error; err != nil {
		return nil, ErrNotFound
	}
	return &f, nil
}

func (s *LegacyNodeService) NodeSaveExamFormat(actor LegacyActor, fields map[string]interface{}) (*models.ExamFormat, bool, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, false, err
	}
	subjectID := lnID(fields, "subject", "subjectId")
	maxMarks := lnFloat(fields["maxMarks"])
	if subjectID == 0 || maxMarks < 1 {
		return nil, false, ErrValidation
	}
	var sub models.Subject
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, subjectID).First(&sub).Error; err != nil {
		return nil, false, ErrNotFound
	}
	var yearID *uint
	yearName := ""
	if lnStrField(fields, "academicYearName") != "" {
		yearName = lnStrField(fields, "academicYearName")
	}
	if v := lnID(fields, "academicYearId", "academicYear"); v != 0 {
		y, err := s.NodeGetAcademicYear(actor, v)
		if err != nil {
			return nil, false, ErrNotFound
		}
		yearID = &y.ID
		yearName = y.Name
	}
	var termID *uint
	var termName *string
	if lnStrField(fields, "termName") != "" {
		termName = lqStrPtr(lnStrField(fields, "termName"))
	}
	if v := lnID(fields, "term"); v != 0 {
		termID = &v
	}
	var existing models.ExamFormat
	err := s.DB.Where("school_id = ? AND subject_id = ? AND academic_year_name = ?", actor.SchoolID, subjectID, yearName).First(&existing).Error
	if err == nil {
		existing.MaxMarks = maxMarks
		if termID != nil {
			existing.TermID = termID
		}
		if termName != nil {
			existing.TermName = termName
		}
		if err := s.DB.Save(&existing).Error; err != nil {
			return nil, false, err
		}
		return &existing, false, nil
	}
	f := models.ExamFormat{
		SchoolID: actor.SchoolID, SubjectID: subjectID, SubjectName: sub.Name,
		AcademicYearID: yearID, AcademicYearName: lqStrPtr(yearName), MaxMarks: maxMarks,
		TermID: termID, TermName: termName, IsActive: true,
	}
	if err := s.DB.Create(&f).Error; err != nil {
		return nil, false, err
	}
	return &f, true, nil
}

func (s *LegacyNodeService) NodeUpdateExamFormat(actor LegacyActor, id uint, fields map[string]interface{}) (*models.ExamFormat, error) {
	f, err := s.NodeGetExamFormat(actor, id)
	if err != nil {
		return nil, err
	}
	if v, ok := fields["maxMarks"]; ok {
		m := lnFloat(v)
		if m < 1 {
			return nil, ErrValidation
		}
		f.MaxMarks = m
	}
	if v, ok := fields["term"]; ok {
		tid := lnID(map[string]interface{}{"term": v})
		if tid == 0 {
			f.TermID = nil
		} else {
			f.TermID = &tid
		}
	}
	if v, ok := fields["termName"]; ok {
		f.TermName = lqStrPtr(lnStr(v))
	}
	if v, ok := fields["isActive"]; ok {
		f.IsActive = lnBool(v)
	}
	if err := s.DB.Save(f).Error; err != nil {
		return nil, err
	}
	return f, nil
}

func (s *LegacyNodeService) NodeDeleteExamFormat(actor LegacyActor, id uint) error {
	f, err := s.NodeGetExamFormat(actor, id)
	if err != nil {
		return err
	}
	return s.DB.Delete(f).Error
}

func (s *LegacyNodeService) lqMaxMarksFor(actor LegacyActor, subjectID uint, yearID uint, yearName string) *float64 {
	q := s.DB.Where("school_id = ? AND subject_id = ?", actor.SchoolID, subjectID)
	if yearID != 0 {
		q = q.Where("academic_year_id = ?", yearID)
	} else if yearName != "" {
		q = q.Where("academic_year_name = ?", yearName)
	}
	var f models.ExamFormat
	if err := q.First(&f).Error; err != nil {
		return nil
	}
	return &f.MaxMarks
}

// ---- Module exams (standard exams) --------------------------------------------------------

var lqExamTypes = map[string]bool{"written": true, "oral": true, "practical": true, "project": true, "other": true}
var lqExamStatuses = map[string]bool{"draft": true, "scheduled": true, "in-progress": true, "completed": true}

func (s *LegacyNodeService) ModuleExamView(e models.ModuleExam) map[string]interface{} {
	out := map[string]interface{}{}
	if e.PayloadJSON != "" {
		var p map[string]interface{}
		if err := json.Unmarshal([]byte(e.PayloadJSON), &p); err == nil {
			out = p
		}
	}
	var subject interface{}
	if e.SubjectID != nil {
		subject = s.lqSubjectSketch(*e.SubjectID)
	}
	var classVal interface{}
	if e.ClassID != nil {
		classVal = s.lqClassSketch(*e.ClassID)
	}
	var classes []interface{}
	if e.ClassesJSON != "" {
		var ids []uint
		if err := json.Unmarshal([]byte(e.ClassesJSON), &ids); err == nil {
			for _, id := range ids {
				classes = append(classes, s.lqClassSketch(id))
			}
		}
	}
	if classes == nil {
		classes = []interface{}{}
	}
	var teacher interface{}
	if e.TeacherID != nil {
		teacher = s.lqUserSketch(*e.TeacherID)
	}
	var student interface{}
	if e.StudentID != nil {
		student = s.lqStudentSketch(*e.StudentID)
	}
	var term interface{}
	if e.TermID != nil {
		term = map[string]interface{}{"_id": idStr(*e.TermID), "name": strVal(e.TermName)}
	}
	out["_id"] = idStr(e.ID)
	out["name"] = e.Name
	out["displayName"] = e.DisplayName
	out["subjectId"] = subject
	out["class"] = classVal
	out["classes"] = classes
	out["teacher"] = teacher
	out["student"] = student
	out["date"] = e.Date
	out["type"] = e.Type
	out["examType"] = e.ExamType
	out["totalMarks"] = e.TotalMarks
	out["obtainedMarks"] = e.ObtainedMarks
	out["blank"] = e.Blank
	out["academicYear"] = e.AcademicYear
	out["academicYearId"] = idStrPtr(e.AcademicYearID)
	out["term"] = term
	out["termName"] = e.TermName
	out["status"] = e.Status
	out["published"] = e.Published
	out["createdAt"] = e.CreatedAt
	out["updatedAt"] = e.UpdatedAt
	return out
}

func (s *LegacyNodeService) NodeListModuleExams(actor LegacyActor, q map[string]string) ([]models.ModuleExam, *string, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, nil, err
	}
	query := s.DB
	if !isPlatformSuperAdmin(actor) {
		query = query.Where("school_id = ?", actor.SchoolID)
	}
	if v := q["academicYear"]; v != "" {
		query = query.Where("academic_year = ?", v)
	}
	if v := parseIDValue(q["term"]); v != 0 {
		query = query.Where("term_id = ?", v)
	}
	if v := parseIDValue(q["subjectId"]); v != 0 {
		query = query.Where("subject_id = ?", v)
	}
	if v := parseIDValue(q["classId"]); v != 0 {
		query = query.Where("class_id = ?", v)
	}
	if v := q["status"]; v != "" && lqExamStatuses[v] {
		query = query.Where("status = ?", v)
	}
	if v := q["type"]; v != "" && lqExamTypes[v] {
		query = query.Where("type = ?", v)
	}
	var list []models.ModuleExam
	if err := query.Order("date DESC, id DESC").Find(&list).Error; err != nil {
		return nil, nil, err
	}
	if actor.User.Role.Name == models.RoleTeacher {
		ids := s.lqTeacherClassIDs(actor)
		idSet := map[uint]bool{}
		for _, id := range ids {
			idSet[id] = true
		}
		filtered := []models.ModuleExam{}
		for _, e := range list {
			match := false
			if e.ClassID != nil && idSet[*e.ClassID] {
				match = true
			}
			if !match && e.ClassesJSON != "" {
				var cids []uint
				_ = json.Unmarshal([]byte(e.ClassesJSON), &cids)
				for _, cid := range cids {
					if idSet[cid] {
						match = true
					}
				}
			}
			if match {
				filtered = append(filtered, e)
			}
		}
		list = filtered
	}
	return list, nil, nil
}

func (s *LegacyNodeService) NodeGetModuleExam(actor LegacyActor, id uint) (*models.ModuleExam, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var e models.ModuleExam
	q := s.DB.Where("id = ?", id)
	if !isPlatformSuperAdmin(actor) {
		q = q.Where("school_id = ?", actor.SchoolID)
	}
	if err := q.First(&e).Error; err != nil {
		return nil, ErrNotFound
	}
	return &e, nil
}

func (s *LegacyNodeService) NodeCreateExamDraft(actor LegacyActor, fields map[string]interface{}) (*models.ModuleExam, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	subjectID := lnID(fields, "subjectId", "subject")
	date, ok := lqTimeField(fields, "date")
	examType := lnStrField(fields, "type")
	if subjectID == 0 || !ok {
		return nil, ErrValidation
	}
	if examType != "" && !lqExamTypes[examType] {
		return nil, ErrValidation
	}
	var sub models.Subject
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, subjectID).First(&sub).Error; err != nil {
		// Node only requires an ObjectId-shaped id; keep same behaviour by
		// accepting the id without a subject row (sketch falls back to id).
		_ = sub
	}
	var yearID *uint
	yearName := lnStrField(fields, "academicYear")
	if v := lnID(fields, "academicYearId"); v != 0 {
		y, err := s.NodeGetAcademicYear(actor, v)
		if err != nil {
			return nil, ErrNotFound
		}
		yearID = &y.ID
		yearName = y.Name
	}
	var termID *uint
	var termName *string
	if v := lnID(fields, "term"); v != 0 {
		t, err := s.NodeGetTerm(actor, v)
		if err != nil {
			return nil, ErrNotFound
		}
		if !t.IsActive {
			return nil, ErrValidation
		}
		termID = &t.ID
		termName = &t.Name
	}
	classIDs := []uint{}
	rawClasses := parseIDList(fields["classes"])
	if len(rawClasses) > 0 {
		classIDs = rawClasses
	} else if v := lnID(fields, "classId", "class"); v != 0 {
		classIDs = []uint{v}
	}
	for _, cid := range classIDs {
		if !s.lqCanManageClass(actor, cid) {
			return nil, ErrForbidden
		}
	}
	var maxMarks *float64
	if lnFloat(fields["totalMarks"]) > 0 {
		m := lnFloat(fields["totalMarks"])
		maxMarks = &m
	}
	if fm := s.lqMaxMarksFor(actor, subjectID, uintVal(yearID), yearName); fm != nil {
		maxMarks = fm
	}
	if maxMarks != nil && *maxMarks < 1 {
		return nil, ErrValidation
	}
	classesJSON, _ := json.Marshal(classIDs)
	payload, _ := json.Marshal(fields)
	name := lnStrField(fields, "name", "displayName")
	examTypeVal := lnStrField(fields, "examType")
	if examTypeVal != "mid-term" && examTypeVal != "final" && examTypeVal != "quiz" && examTypeVal != "assignment" {
		examTypeVal = "mid-term"
	}
	e := models.ModuleExam{
		SchoolID: actor.SchoolID, Name: name, DisplayName: lnStrField(fields, "displayName", "name"),
		SubjectID: &subjectID, Date: date, Type: examType, ExamType: examTypeVal,
		TotalMarks: maxMarks, TeacherID: &actor.User.ID,
		AcademicYear: lqStrPtr(yearName), AcademicYearID: yearID,
		TermID: termID, TermName: termName, Status: "draft", Published: false,
		ClassesJSON: string(classesJSON), PayloadJSON: string(payload),
	}
	if len(classIDs) > 0 {
		e.ClassID = &classIDs[0]
	}
	if v := lnID(fields, "student", "studentId"); v != 0 {
		e.StudentID = &v
	}
	if err := s.DB.Create(&e).Error; err != nil {
		return nil, err
	}
	return &e, nil
}

func uintVal(p *uint) uint {
	if p == nil {
		return 0
	}
	return *p
}

func (s *LegacyNodeService) NodeSetExamPublished(actor LegacyActor, id uint, published bool) (*models.ModuleExam, error) {
	e, err := s.NodeGetModuleExam(actor, id)
	if err != nil {
		return nil, err
	}
	if actor.User.Role.Name == models.RoleTeacher && e.ClassID != nil && !s.lqCanManageClass(actor, *e.ClassID) {
		return nil, ErrForbidden
	}
	if published {
		ok, err := s.lqExamHasAllResults(actor, e)
		if err != nil {
			return nil, err
		}
		if !ok {
			return nil, ErrValidation
		}
	}
	e.Published = published
	if published && e.Status == "draft" {
		e.Status = "completed"
	}
	if err := s.DB.Save(e).Error; err != nil {
		return nil, err
	}
	return e, nil
}

func (s *LegacyNodeService) NodeSetExamStatus(actor LegacyActor, id uint, status string) (*models.ModuleExam, error) {
	if !lqExamStatuses[status] {
		return nil, ErrValidation
	}
	e, err := s.NodeGetModuleExam(actor, id)
	if err != nil {
		return nil, err
	}
	e.Status = status
	if err := s.DB.Save(e).Error; err != nil {
		return nil, err
	}
	return e, nil
}

func (s *LegacyNodeService) lqExamHasAllResults(actor LegacyActor, e *models.ModuleExam) (bool, error) {
	classIDs := []uint{}
	if e.ClassesJSON != "" {
		_ = json.Unmarshal([]byte(e.ClassesJSON), &classIDs)
	}
	if len(classIDs) == 0 && e.ClassID != nil {
		classIDs = []uint{*e.ClassID}
	}
	if len(classIDs) == 0 {
		return false, nil
	}
	var students []models.Student
	s.DB.Where("school_id = ? AND class_id IN ? AND is_active = ?", actor.SchoolID, classIDs, true).Find(&students)
	if len(students) == 0 {
		return false, nil
	}
	var results []models.ModuleExamResult
	s.DB.Where("school_id = ? AND exam_id = ?", actor.SchoolID, e.ID).Find(&results)
	done := map[uint]bool{}
	for _, r := range results {
		done[r.StudentID] = true
	}
	for _, st := range students {
		if !done[st.ID] {
			return false, nil
		}
	}
	return true, nil
}

func (s *LegacyNodeService) ModuleExamResultView(r models.ModuleExamResult) map[string]interface{} {
	return map[string]interface{}{
		"_id": idStr(r.ID), "exam": idStr(r.ExamID),
		"student": s.lqStudentSketch(r.StudentID),
		"class":   idStr(r.ClassID),
		"marks":   r.Marks, "status": r.Status, "notes": r.Notes,
		"published": r.Published, "createdAt": r.CreatedAt, "updatedAt": r.UpdatedAt,
	}
}

func (s *LegacyNodeService) NodeGetExamResults(actor LegacyActor, examID, classID uint) (*models.ModuleExam, []models.ModuleExamResult, *float64, error) {
	e, err := s.NodeGetModuleExam(actor, examID)
	if err != nil {
		return nil, nil, nil, err
	}
	if actor.User.Role.Name == models.RoleTeacher {
		if classID == 0 {
			return nil, nil, nil, ErrValidation
		}
		if !s.lqCanManageClass(actor, classID) {
			return nil, nil, nil, ErrForbidden
		}
	}
	q := s.DB.Where("school_id = ? AND exam_id = ?", actor.SchoolID, examID)
	if classID != 0 {
		q = q.Where("class_id = ?", classID)
	}
	var results []models.ModuleExamResult
	if err := q.Order("id asc").Find(&results).Error; err != nil {
		return nil, nil, nil, err
	}
	maxMarks := e.TotalMarks
	if maxMarks == nil && e.SubjectID != nil {
		maxMarks = s.lqMaxMarksFor(actor, *e.SubjectID, uintVal(e.AcademicYearID), strVal(e.AcademicYear))
	}
	return e, results, maxMarks, nil
}

func (s *LegacyNodeService) NodeSaveExamResults(actor LegacyActor, examID uint, fields map[string]interface{}) ([]models.ModuleExamResult, *float64, error) {
	e, err := s.NodeGetModuleExam(actor, examID)
	if err != nil {
		return nil, nil, err
	}
	classID := lnID(fields, "classId", "class")
	if classID == 0 {
		return nil, nil, ErrValidation
	}
	assigned := []uint{}
	if e.ClassesJSON != "" {
		_ = json.Unmarshal([]byte(e.ClassesJSON), &assigned)
	}
	if len(assigned) > 0 {
		found := false
		for _, id := range assigned {
			if id == classID {
				found = true
			}
		}
		if !found {
			return nil, nil, ErrValidation
		}
	} else {
		cb, _ := json.Marshal([]uint{classID})
		e.ClassesJSON = string(cb)
		cid := classID
		e.ClassID = &cid
		if err := s.DB.Save(e).Error; err != nil {
			return nil, nil, err
		}
	}
	if !s.lqCanManageClass(actor, classID) {
		return nil, nil, ErrForbidden
	}
	rowsRaw, _ := fields["results"].([]interface{})
	maxMarks := e.TotalMarks
	if maxMarks == nil && e.SubjectID != nil {
		maxMarks = s.lqMaxMarksFor(actor, *e.SubjectID, uintVal(e.AcademicYearID), strVal(e.AcademicYear))
	}
	var classStudents []models.Student
	s.DB.Where("school_id = ? AND class_id = ?", actor.SchoolID, classID).Find(&classStudents)
	valid := map[uint]bool{}
	for _, st := range classStudents {
		valid[st.ID] = true
	}
	err = s.DB.Transaction(func(tx *gorm.DB) error {
		for _, raw := range rowsRaw {
			row, _ := raw.(map[string]interface{})
			studentID := lnID(row, "student", "studentId")
			if studentID == 0 || !valid[studentID] {
				return ErrValidation
			}
			var st models.Student
			if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, studentID).First(&st).Error; err != nil {
				return ErrValidation
			}
			if !st.IsActive {
				return ErrStudentInactive
			}
			status := lnStr(row["status"])
			if status != "present" && status != "absent" && status != "excused" {
				status = "present"
			}
			var marks *float64
			if status == "present" {
				m, ok := row["marks"]
				if !ok || m == nil {
					return ErrValidation
				}
				mv := lnFloat(m)
				if mv < 0 || (maxMarks != nil && mv > *maxMarks) {
					return ErrValidation
				}
				marks = &mv
			}
			var existing models.ModuleExamResult
			res := tx.Where("school_id = ? AND exam_id = ? AND student_id = ?", actor.SchoolID, examID, studentID).First(&existing)
			if res.Error == gorm.ErrRecordNotFound {
				nr := models.ModuleExamResult{
					SchoolID: actor.SchoolID, ExamID: examID, StudentID: studentID, ClassID: classID,
					Marks: marks, Status: status, Notes: lnStr(row["notes"]), Published: false,
				}
				if err := tx.Create(&nr).Error; err != nil {
					return err
				}
			} else if res.Error != nil {
				return res.Error
			} else {
				existing.ClassID = classID
				existing.Marks = marks
				existing.Status = status
				existing.Notes = lnStr(row["notes"])
				existing.Published = false
				if err := tx.Save(&existing).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
	if err != nil {
		return nil, nil, err
	}
	if e.Published {
		e.Published = false
		_ = s.DB.Save(e).Error
	}
	var saved []models.ModuleExamResult
	s.DB.Where("school_id = ? AND exam_id = ? AND class_id = ?", actor.SchoolID, examID, classID).Find(&saved)
	return saved, maxMarks, nil
}

func (s *LegacyNodeService) NodeClassExamReport(actor LegacyActor, q map[string]string) ([]map[string]interface{}, error) {
	classID := parseIDValue(q["classId"])
	if classID == 0 {
		return nil, ErrValidation
	}
	if actor.User.Role.Name == models.RoleTeacher && !s.lqCanManageClass(actor, classID) {
		return nil, ErrForbidden
	}
	query := s.DB.Where("school_id = ? AND class_id = ?", actor.SchoolID, classID)
	if v := q["academicYear"]; v != "" {
		query = query.Where("academic_year = ?", v)
	}
	if v := parseIDValue(q["term"]); v != 0 {
		query = query.Where("term_id = ?", v)
	}
	if v := parseIDValue(q["subjectId"]); v != 0 {
		query = query.Where("subject_id = ?", v)
	}
	if v := parseIDValue(q["examId"]); v != 0 {
		query = query.Where("id = ?", v)
	}
	if q["startDate"] != "" || q["endDate"] != "" {
		if t, ok := parseFlexibleDate(q["startDate"]); ok && q["startDate"] != "" {
			query = query.Where("date >= ?", t)
		}
		if t, ok := parseFlexibleDate(q["endDate"]); ok && q["endDate"] != "" {
			query = query.Where("date <= ?", t.Add(24*time.Hour-time.Second))
		}
	}
	var exams []models.ModuleExam
	if err := query.Order("date DESC").Find(&exams).Error; err != nil {
		return nil, err
	}
	out := []map[string]interface{}{}
	for _, e := range exams {
		v := s.ModuleExamView(e)
		var results []models.ModuleExamResult
		s.DB.Where("school_id = ? AND exam_id = ?", actor.SchoolID, e.ID).Find(&results)
		rv := make([]map[string]interface{}, 0, len(results))
		for _, r := range results {
			rv = append(rv, s.ModuleExamResultView(r))
		}
		v["results"] = rv
		out = append(out, v)
	}
	return out, nil
}

func (s *LegacyNodeService) NodeModuleStudentExamReport(actor LegacyActor, q map[string]string) (map[string]interface{}, []map[string]interface{}, error) {
	studentID := parseIDValue(q["studentId"])
	if studentID == 0 {
		return nil, nil, ErrValidation
	}
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, studentID).First(&st).Error; err != nil {
		return nil, nil, ErrNotFound
	}
	studentClass := uintVal(st.ClassID)
	if actor.User.Role.Name == models.RoleTeacher && !s.lqCanManageClass(actor, studentClass) {
		return nil, nil, ErrForbidden
	}
	query := s.DB.Where("school_id = ?", actor.SchoolID)
	orClause := s.DB.Where("student_id = ?", studentID)
	if studentClass != 0 {
		orClause = orClause.Or("class_id = ?", studentClass)
	}
	query = query.Where(orClause)
	if v := q["academicYear"]; v != "" {
		query = query.Where("academic_year = ?", v)
	}
	if v := parseIDValue(q["term"]); v != 0 {
		query = query.Where("term_id = ?", v)
	}
	if v := parseIDValue(q["subjectId"]); v != 0 {
		query = query.Where("subject_id = ?", v)
	}
	if v := parseIDValue(q["examId"]); v != 0 {
		query = query.Where("id = ?", v)
	}
	var exams []models.ModuleExam
	if err := query.Order("date asc").Find(&exams).Error; err != nil {
		return nil, nil, err
	}
	out := []map[string]interface{}{}
	for _, e := range exams {
		v := s.ModuleExamView(e)
		var r *models.ModuleExamResult
		var res models.ModuleExamResult
		if err := s.DB.Where("school_id = ? AND exam_id = ? AND student_id = ?", actor.SchoolID, e.ID, studentID).First(&res).Error; err == nil {
			r = &res
		}
		if r == nil {
			v["result"] = nil
		} else {
			v["result"] = s.ModuleExamResultView(*r)
		}
		out = append(out, v)
	}
	studentView := s.StudentView(st, nil)
	return studentView, out, nil
}

// ---- Monthly exams ------------------------------------------------------------------------

var lqMonthlySessions = map[string]bool{"all": true, "subax": true, "galab": true, "fiid": true}
var lqMonthlyAttendance = map[string]bool{"Xaadir": true, "Maqan": true, "Fasax": true}

const lqGradingKey = "monthly-exam-grading"

func lqPickTawq(m map[string]interface{}) interface{} {
	for k, v := range m {
		if strings.HasPrefix(k, "taw") {
			return v
		}
	}
	if v, ok := m["tawaqquf"]; ok {
		return v
	}
	return nil
}

func (s *LegacyNodeService) NodeGetMonthlyGrading(actor LegacyActor) (map[string]interface{}, error) {
	row, err := s.lqSettingRow(actor.SchoolID, lqGradingKey)
	if err != nil {
		return nil, err
	}
	if row.SettingsJSON == "" {
		return nil, nil
	}
	var out map[string]interface{}
	if err := json.Unmarshal([]byte(row.SettingsJSON), &out); err != nil {
		return nil, nil
	}
	return out, nil
}

func (s *LegacyNodeService) NodeSaveMonthlyGrading(actor LegacyActor, fields map[string]interface{}) (map[string]interface{}, error) {
	field := func(v interface{}) map[string]interface{} {
		m, _ := v.(map[string]interface{})
		max := lnFloat(m["max"])
		if max == 0 {
			max = 100
		}
		return map[string]interface{}{"max": max, "weight": lnFloat(m["weight"])}
	}
	settings := map[string]interface{}{
		"change":            field(fields["change"]),
		"tajweed":           field(fields["tajweed"]),
		"tawaqquf":          field(lqPickTawq(fields)),
		"passPercent":       lnFloat(fields["passPercent"]),
		"requireAttendance": lnBool(fields["requireAttendance"]),
	}
	row, err := s.lqSettingRow(actor.SchoolID, lqGradingKey)
	if err != nil {
		return nil, err
	}
	b, _ := json.Marshal(settings)
	row.SettingsJSON = string(b)
	if err := s.lqSaveSetting(row); err != nil {
		return nil, err
	}
	return settings, nil
}

func lqMonthlyStatus(e models.MonthlyExam) string {
	now := time.Now()
	if now.After(e.EndDate) {
		return "Dhammaaday"
	}
	if now.Before(e.StartDate) {
		return "Aan Bilaaban"
	}
	return "Socda"
}

func (s *LegacyNodeService) MonthlyExamView(actor LegacyActor, e models.MonthlyExam) map[string]interface{} {
	out := map[string]interface{}{}
	if e.PayloadJSON != "" {
		var p map[string]interface{}
		if err := json.Unmarshal([]byte(e.PayloadJSON), &p); err == nil {
			out = p
		}
	}
	var classes []models.MonthlyExamClass
	s.DB.Where("school_id = ? AND exam_id = ?", actor.SchoolID, e.ID).Find(&classes)
	classViews := []map[string]interface{}{}
	classIDs := []string{}
	eligibleIDs := []uint{}
	for _, c := range classes {
		classIDs = append(classIDs, idStr(c.ClassID))
		eligibleIDs = append(eligibleIDs, c.ClassID)
		var cls models.Class
		name, level := "", ""
		if err := s.DB.First(&cls, c.ClassID).Error; err == nil {
			name, level = cls.Name, cls.Level
		}
		classViews = append(classViews, map[string]interface{}{"name": name, "level": level})
	}
	eligible := 0
	if len(eligibleIDs) > 0 {
		var n int64
		s.DB.Model(&models.Student{}).Where("school_id = ? AND class_id IN ?", actor.SchoolID, eligibleIDs).Count(&n)
		eligible = int(n)
	}
	var registered, completed int64
	s.DB.Model(&models.MonthlyExamRecord{}).Where("school_id = ? AND exam_id = ?", actor.SchoolID, e.ID).Count(&registered)
	s.DB.Model(&models.MonthlyExamRecord{}).Where("school_id = ? AND exam_id = ? AND completed = ?", actor.SchoolID, e.ID, true).Count(&completed)
	out["_id"] = idStr(e.ID)
	out["name"] = e.Name
	out["academicYear"] = s.lqYearSketch(e.AcademicYearID)
	out["startDate"] = e.StartDate
	out["endDate"] = e.EndDate
	out["session"] = e.Session
	out["isActive"] = e.IsActive
	out["createdBy"] = idStrPtr(e.CreatedBy)
	out["status"] = lqMonthlyStatus(e)
	out["classes"] = classViews
	out["classIds"] = classIDs
	out["assignedStudents"] = eligible
	out["registered"] = int(registered)
	out["completed"] = int(completed)
	out["createdAt"] = e.CreatedAt
	out["updatedAt"] = e.UpdatedAt
	return out
}

func (s *LegacyNodeService) NodeListMonthlyExams(actor LegacyActor) ([]models.MonthlyExam, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if actor.User.Role.Name == models.RoleTeacher {
		ids := s.lqTeacherClassIDs(actor)
		if len(ids) == 0 {
			return []models.MonthlyExam{}, nil
		}
		var examIDs []uint
		s.DB.Model(&models.MonthlyExamClass{}).Where("school_id = ? AND class_id IN ?", actor.SchoolID, ids).Pluck("exam_id", &examIDs)
		q = q.Where("id IN ?", examIDs)
	}
	var list []models.MonthlyExam
	err := q.Order("created_at DESC").Find(&list).Error
	return list, err
}

func (s *LegacyNodeService) NodeGetMonthlyExamRaw(actor LegacyActor, id uint) (*models.MonthlyExam, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var e models.MonthlyExam
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&e).Error; err != nil {
		return nil, ErrNotFound
	}
	return &e, nil
}

func (s *LegacyNodeService) NodeCreateMonthlyExam(actor LegacyActor, fields map[string]interface{}) (*models.MonthlyExam, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	name := strings.TrimSpace(lnStrField(fields, "name"))
	yearID := lnID(fields, "academicYear", "academicYearId")
	start, ok1 := lqTimeField(fields, "startDate")
	end, ok2 := lqTimeField(fields, "endDate")
	sess := lnStrField(fields, "session")
	if sess == "" {
		sess = "all"
	}
	if name == "" || yearID == 0 || !ok1 || !ok2 || end.Before(start) || !lqMonthlySessions[sess] {
		return nil, ErrValidation
	}
	if _, err := s.NodeGetAcademicYear(actor, yearID); err != nil {
		return nil, ErrNotFound
	}
	classIDs := parseIDList(fields["classes"])
	payload, _ := json.Marshal(fields)
	e := models.MonthlyExam{
		SchoolID: actor.SchoolID, Name: name, AcademicYearID: yearID,
		StartDate: start, EndDate: end, Session: sess, IsActive: true,
		CreatedBy: &actor.User.ID, PayloadJSON: string(payload),
	}
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&e).Error; err != nil {
			return err
		}
		for _, cid := range classIDs {
			var n int64
			tx.Model(&models.Class{}).Where("school_id = ? AND id = ?", actor.SchoolID, cid).Count(&n)
			if n == 0 {
				return ErrNotFound
			}
			if err := tx.Create(&models.MonthlyExamClass{SchoolID: actor.SchoolID, ExamID: e.ID, ClassID: cid, AssignedAt: time.Now()}).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &e, nil
}

func (s *LegacyNodeService) NodeUpdateMonthlyExam(actor LegacyActor, id uint, fields map[string]interface{}) (*models.MonthlyExam, error) {
	e, err := s.NodeGetMonthlyExamRaw(actor, id)
	if err != nil {
		return nil, err
	}
	if v, ok := fields["name"]; ok {
		e.Name = strings.TrimSpace(lnStr(v))
	}
	if t, ok := lqTimeField(fields, "startDate"); ok {
		e.StartDate = t
	}
	if t, ok := lqTimeField(fields, "endDate"); ok {
		e.EndDate = t
	}
	if v, ok := fields["session"]; ok && lqMonthlySessions[lnStr(v)] {
		e.Session = lnStr(v)
	}
	if v := lnID(fields, "academicYear", "academicYearId"); v != 0 {
		if _, err := s.NodeGetAcademicYear(actor, v); err != nil {
			return nil, ErrNotFound
		}
		e.AcademicYearID = v
	}
	if e.EndDate.Before(e.StartDate) {
		return nil, ErrValidation
	}
	var classIDs []uint
	hasClasses := false
	if _, ok := fields["classes"]; ok {
		hasClasses = true
		classIDs = parseIDList(fields["classes"])
	}
	err = s.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(e).Error; err != nil {
			return err
		}
		if hasClasses {
			if err := tx.Where("school_id = ? AND exam_id = ?", actor.SchoolID, e.ID).Delete(&models.MonthlyExamClass{}).Error; err != nil {
				return err
			}
			for _, cid := range classIDs {
				if err := tx.Create(&models.MonthlyExamClass{SchoolID: actor.SchoolID, ExamID: e.ID, ClassID: cid, AssignedAt: time.Now()}).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return e, nil
}

func (s *LegacyNodeService) NodeDeactivateMonthlyExam(actor LegacyActor, id uint) error {
	e, err := s.NodeGetMonthlyExamRaw(actor, id)
	if err != nil {
		return err
	}
	e.IsActive = false
	return s.DB.Save(e).Error
}

func (s *LegacyNodeService) MonthlyExamRecordView(r models.MonthlyExamRecord) map[string]interface{} {
	return map[string]interface{}{
		"_id": idStr(r.ID), "exam": idStr(r.ExamID),
		"student": s.lqStudentSketch(r.StudentID), "class": s.lqClassSketch(uintVal(r.ClassID)),
		"date": r.Date, "attendance": r.Attendance, "change": r.Change,
		"tajweed": r.Tajweed, "tawaqquf": r.Tawaqquf, "grade": r.Grade,
		"completed": r.Completed, "createdBy": idStrPtr(r.CreatedBy),
		"updatedBy": idStrPtr(r.UpdatedBy), "createdAt": r.CreatedAt, "updatedAt": r.UpdatedAt,
	}
}

func (s *LegacyNodeService) NodeMonthlyExamDetail(actor LegacyActor, id uint) (map[string]interface{}, []map[string]interface{}, int, int, error) {
	e, err := s.NodeGetMonthlyExamRaw(actor, id)
	if err != nil {
		return nil, nil, 0, 0, err
	}
	var assignments []models.MonthlyExamClass
	s.DB.Where("school_id = ? AND exam_id = ?", actor.SchoolID, id).Find(&assignments)
	visible := assignments
	if actor.User.Role.Name == models.RoleTeacher {
		visible = []models.MonthlyExamClass{}
		for _, a := range assignments {
			if s.lqCanManageClass(actor, a.ClassID) {
				visible = append(visible, a)
			}
		}
		if len(visible) == 0 {
			return nil, nil, 0, 0, ErrForbidden
		}
	}
	classes := []map[string]interface{}{}
	for _, a := range visible {
		var students []models.Student
		s.DB.Where("school_id = ? AND class_id = ? AND is_active = ?", actor.SchoolID, a.ClassID, true).Find(&students)
		var records []models.MonthlyExamRecord
		s.DB.Where("school_id = ? AND exam_id = ? AND class_id = ?", actor.SchoolID, id, a.ClassID).Find(&records)
		byStudent := map[uint]models.MonthlyExamRecord{}
		for _, r := range records {
			byStudent[r.StudentID] = r
		}
		stuViews := []map[string]interface{}{}
		for _, st := range students {
			var rec interface{}
			if r, ok := byStudent[st.ID]; ok {
				rec = s.MonthlyExamRecordView(r)
			}
			stuViews = append(stuViews, map[string]interface{}{
				"student": map[string]interface{}{"_id": idStr(st.ID), "fullname": st.FullName, "studentId": st.StudentCode},
				"record":  rec,
			})
		}
		classes = append(classes, map[string]interface{}{
			"class":    s.lqClassSketch(a.ClassID),
			"students": stuViews,
		})
	}
	var completed, registered int64
	s.DB.Model(&models.MonthlyExamRecord{}).Where("school_id = ? AND exam_id = ? AND completed = ?", actor.SchoolID, id, true).Count(&completed)
	s.DB.Model(&models.MonthlyExamRecord{}).Where("school_id = ? AND exam_id = ?", actor.SchoolID, id).Count(&registered)
	return s.MonthlyExamView(actor, *e), classes, int(completed), int(registered), nil
}

func lqGradeFrom(grading map[string]interface{}, change, tajweed, tawq float64) float64 {
	part := func(m float64, cfg interface{}) float64 {
		cm, _ := cfg.(map[string]interface{})
		max := lnFloat(cm["max"])
		if max == 0 {
			max = 1
		}
		return (m / max) * lnFloat(cm["weight"])
	}
	total := part(change, grading["change"]) + part(tajweed, grading["tajweed"]) + part(tawq, lqPickTawq(grading))
	v := float64(int(total + 0.5))
	if v < 0 {
		v = 0
	}
	if v > 100 {
		v = 100
	}
	return v
}

func (s *LegacyNodeService) NodeSaveMonthlyRecord(actor LegacyActor, examID uint, fields map[string]interface{}) (*models.MonthlyExamRecord, error) {
	e, err := s.NodeGetMonthlyExamRaw(actor, examID)
	if err != nil {
		return nil, err
	}
	grading, err := s.NodeGetMonthlyGrading(actor)
	if err != nil {
		return nil, err
	}
	if grading == nil {
		return nil, ErrValidation
	}
	studentID := lnID(fields, "student", "studentId")
	if studentID == 0 {
		return nil, ErrValidation
	}
	date := time.Now()
	if t, ok := lqTimeField(fields, "date"); ok {
		date = t
	}
	if date.Before(e.StartDate) || date.After(e.EndDate) {
		return nil, ErrValidation
	}
	attendance := lnStrField(fields, "attendance")
	if !lqMonthlyAttendance[attendance] {
		attendance = "Xaadir"
	}
	change := lnFloat(fields["change"])
	tajweed := lnFloat(fields["tajweed"])
	tawq := lnFloat(lqPickTawq(fields))
	limits := []struct {
		v   float64
		cfg interface{}
	}{{change, grading["change"]}, {tajweed, grading["tajweed"]}, {tawq, lqPickTawq(grading)}}
	for _, l := range limits {
		cm, _ := l.cfg.(map[string]interface{})
		max := lnFloat(cm["max"])
		if l.v < 0 || l.v > max {
			return nil, ErrValidation
		}
	}
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, studentID).First(&st).Error; err != nil {
		return nil, ErrNotFound
	}
	if !st.IsActive {
		return nil, ErrStudentInactive
	}
	if st.ClassID == nil || !s.lqCanManageClass(actor, *st.ClassID) {
		return nil, ErrForbidden
	}
	var assigned int64
	s.DB.Model(&models.MonthlyExamClass{}).Where("school_id = ? AND exam_id = ? AND class_id = ?", actor.SchoolID, examID, *st.ClassID).Count(&assigned)
	if assigned == 0 {
		return nil, ErrValidation
	}
	grade := lqGradeFrom(grading, change, tajweed, tawq)
	completed := attendance == "Xaadir"
	var rec models.MonthlyExamRecord
	err = s.DB.Where("school_id = ? AND exam_id = ? AND student_id = ?", actor.SchoolID, examID, studentID).First(&rec).Error
	if err == gorm.ErrRecordNotFound {
		rec = models.MonthlyExamRecord{
			SchoolID: actor.SchoolID, ExamID: examID, StudentID: studentID, ClassID: st.ClassID,
			Date: date, Attendance: attendance, Change: change, Tajweed: tajweed, Tawaqquf: tawq,
			Grade: grade, Completed: completed, CreatedBy: &actor.User.ID, UpdatedBy: &actor.User.ID,
		}
		if err := s.DB.Create(&rec).Error; err != nil {
			return nil, err
		}
		return &rec, nil
	}
	if err != nil {
		return nil, err
	}
	rec.ClassID = st.ClassID
	rec.Date = date
	rec.Attendance = attendance
	rec.Change, rec.Tajweed, rec.Tawaqquf = change, tajweed, tawq
	rec.Grade, rec.Completed = grade, completed
	rec.UpdatedBy = &actor.User.ID
	if err := s.DB.Save(&rec).Error; err != nil {
		return nil, err
	}
	return &rec, nil
}

func (s *LegacyNodeService) NodeMonthlyClassReport(actor LegacyActor, q map[string]string) ([]map[string]interface{}, map[string]interface{}, error) {
	classID := parseIDValue(q["classId"])
	if classID == 0 {
		return nil, nil, ErrValidation
	}
	if !s.lqCanManageClass(actor, classID) {
		return nil, nil, ErrForbidden
	}
	query := s.DB.Where("school_id = ? AND class_id = ?", actor.SchoolID, classID)
	if v := parseIDValue(q["examId"]); v != 0 {
		query = query.Where("exam_id = ?", v)
	}
	if q["startDate"] != "" {
		if t, ok := parseFlexibleDate(q["startDate"]); ok {
			query = query.Where("date >= ?", t)
		}
	}
	if q["endDate"] != "" {
		if t, ok := parseFlexibleDate(q["endDate"]); ok {
			query = query.Where("date <= ?", t.Add(24*time.Hour-time.Second))
		}
	}
	var records []models.MonthlyExamRecord
	if err := query.Order("date desc").Find(&records).Error; err != nil {
		return nil, nil, err
	}
	grading, _ := s.NodeGetMonthlyGrading(actor)
	pass := 0.0
	if grading != nil {
		pass = lnFloat(grading["passPercent"])
	}
	rows := []map[string]interface{}{}
	gradedCount, passedCount, attended, absent := 0, 0, 0, 0
	gradeSum := 0.0
	for _, r := range records {
		var st models.Student
		_ = s.DB.First(&st, r.StudentID).Error
		var ex models.MonthlyExam
		_ = s.DB.First(&ex, r.ExamID).Error
		passed := r.Completed && r.Grade >= pass
		rows = append(rows, map[string]interface{}{
			"student": st.FullName, "code": st.StudentCode, "exam": ex.Name,
			"date": r.Date, "attendance": r.Attendance, "change": r.Change,
			"tajweed": r.Tajweed, "tawaqquf": r.Tawaqquf, "grade": r.Grade,
			"completed": r.Completed, "passed": passed,
		})
		if r.Completed {
			gradedCount++
			gradeSum += r.Grade
			if passed {
				passedCount++
			}
		}
		if r.Attendance == "Xaadir" {
			attended++
		} else {
			absent++
		}
	}
	avg := 0.0
	if gradedCount > 0 {
		avg = lqRound2(gradeSum / float64(gradedCount))
	}
	summary := map[string]interface{}{
		"total": len(rows), "attended": attended, "absent": absent,
		"completed": gradedCount, "average": avg,
		"passed": passedCount, "failed": gradedCount - passedCount,
	}
	return rows, summary, nil
}

func (s *LegacyNodeService) NodeMonthlyStudentReport(actor LegacyActor, q map[string]string) (map[string]interface{}, []map[string]interface{}, float64, error) {
	studentID := parseIDValue(q["studentId"])
	if studentID == 0 {
		return nil, nil, 0, ErrValidation
	}
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, studentID).First(&st).Error; err != nil {
		return nil, nil, 0, ErrNotFound
	}
	if !s.lqCanManageClass(actor, uintVal(st.ClassID)) {
		return nil, nil, 0, ErrForbidden
	}
	query := s.DB.Where("school_id = ? AND student_id = ?", actor.SchoolID, studentID)
	if v := parseIDValue(q["examId"]); v != 0 {
		query = query.Where("exam_id = ?", v)
	}
	if q["startDate"] != "" {
		if t, ok := parseFlexibleDate(q["startDate"]); ok {
			query = query.Where("date >= ?", t)
		}
	}
	if q["endDate"] != "" {
		if t, ok := parseFlexibleDate(q["endDate"]); ok {
			query = query.Where("date <= ?", t.Add(24*time.Hour-time.Second))
		}
	}
	var records []models.MonthlyExamRecord
	if err := query.Order("date asc").Find(&records).Error; err != nil {
		return nil, nil, 0, err
	}
	rows := []map[string]interface{}{}
	gradedSum := 0.0
	gradedCount := 0
	for _, r := range records {
		var ex models.MonthlyExam
		_ = s.DB.First(&ex, r.ExamID).Error
		className := ""
		if r.ClassID != nil {
			var c models.Class
			if err := s.DB.First(&c, *r.ClassID).Error; err == nil {
				className = c.Name
			}
		}
		rows = append(rows, map[string]interface{}{
			"exam": ex.Name, "date": r.Date, "className": className,
			"attendance": r.Attendance, "change": r.Change, "tajweed": r.Tajweed,
			"tawaqquf": r.Tawaqquf, "grade": r.Grade, "completed": r.Completed,
		})
		if r.Completed {
			gradedSum += r.Grade
			gradedCount++
		}
	}
	avg := 0.0
	if gradedCount > 0 {
		avg = lqRound2(gradedSum / float64(gradedCount))
	}
	studentView := map[string]interface{}{
		"_id": idStr(st.ID), "fullname": st.FullName, "studentId": st.StudentCode,
		"class": idStrPtr(st.ClassID),
	}
	return studentView, rows, avg, nil
}

// ---- Holidays --------------------------------------------------------------------------------

var lqHolidayTypes = map[string]bool{
	"Fasax Guud": true, "Fasaxa Ciidda": true, "Fasax Gaar ah": true, "Fasax Toddobaadle": true, "Fasax Kale": true,
}
var lqHolidayDurations = map[string]bool{
	"1 Maalin": true, "2 Maalin": true, "3 Maalin": true, "15 Maalmood": true, "1 Week": true, "2 Week": true, "Bil": true,
}
var lqHolidayScopes = map[string]bool{"madarasa": true, "fasallo": true}

func lqHolidayEndDate(start time.Time, duration string) time.Time {
	switch duration {
	case "Bil":
		next := start.AddDate(0, 1, 0)
		return next.AddDate(0, 0, -1)
	case "1 Maalin":
		return start
	case "2 Maalin":
		return start.AddDate(0, 0, 1)
	case "3 Maalin":
		return start.AddDate(0, 0, 2)
	case "15 Maalmood":
		return start.AddDate(0, 0, 14)
	case "1 Week":
		return start.AddDate(0, 0, 6)
	case "2 Week":
		return start.AddDate(0, 0, 13)
	}
	return start
}

// lqDurationFromDays maps a holiday period (in calendar days, return date
// exclusive) to the canonical duration label. Minimum is 1 day.
func lqDurationFromDays(days int) string {
	if days < 1 {
		days = 1
	}
	switch days {
	case 1:
		return "1 Maalin"
	case 2:
		return "2 Maalin"
	case 3:
		return "3 Maalin"
	case 7:
		return "1 Week"
	case 14:
		return "2 Week"
	case 15:
		return "15 Maalmood"
	default:
		if days > 0 && days < 30 {
			return fmt.Sprintf("%d Maalmood", days)
		}
		return "3 Maalin"
	}
}

func (s *LegacyNodeService) HolidayView(h models.Holiday) map[string]interface{} {
	var classes []interface{}
	if h.ClassesJSON != "" {
		var ids []uint
		if err := json.Unmarshal([]byte(h.ClassesJSON), &ids); err == nil {
			for _, id := range ids {
				classes = append(classes, s.lqClassSketch(id))
			}
		}
	}
	if classes == nil {
		classes = []interface{}{}
	}
	return map[string]interface{}{
		"_id": idStr(h.ID), "name": h.Name, "type": h.Type,
		"academicYear": s.lqYearSketch(h.AcademicYearID), "duration": h.Duration,
		"startDate": h.StartDate, "endDate": h.EndDate, "returnDate": h.ReturnDate,
		"scope": h.Scope, "classes": classes, "isActive": h.IsActive,
		"createdBy": idStrPtr(h.CreatedBy), "registrationDate": h.RegistrationDate,
		"createdAt": h.CreatedAt, "updatedAt": h.UpdatedAt,
	}
}

func (s *LegacyNodeService) NodeListHolidays(actor LegacyActor) ([]models.Holiday, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var list []models.Holiday
	err := s.DB.Where("school_id = ?", actor.SchoolID).Order("registration_date DESC").Find(&list).Error
	return list, err
}

func (s *LegacyNodeService) NodeGetHoliday(actor LegacyActor, id uint) (*models.Holiday, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var h models.Holiday
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&h).Error; err != nil {
		return nil, ErrNotFound
	}
	return &h, nil
}

func (s *LegacyNodeService) lqBuildHoliday(actor LegacyActor, fields map[string]interface{}, existing *models.Holiday) (*models.Holiday, error) {
	get := func(key string, cur string) string {
		if v, ok := fields[key]; ok && lnStr(v) != "" {
			return lnStr(v)
		}
		return cur
	}
	typ := get("type", "")
	duration := get("duration", "")
	scope := get("scope", "madarasa")
	if existing != nil {
		if typ == "" {
			typ = existing.Type
		}
		if duration == "" {
			duration = existing.Duration
		}
		if _, ok := fields["scope"]; !ok {
			scope = existing.Scope
		}
	}
	if !lqHolidayTypes[typ] || !lqHolidayDurations[duration] || !lqHolidayScopes[scope] {
		return nil, ErrValidation
	}
	start, ok := lqTimeField(fields, "startDate")
	if !ok && existing != nil {
		start = existing.StartDate
		ok = true
	}
	if !ok {
		return nil, ErrValidation
	}
	yearID := lnID(fields, "academicYear", "academicYearId")
	if yearID == 0 && existing != nil {
		yearID = existing.AcademicYearID
	}
	if yearID == 0 {
		return nil, ErrValidation
	}
	if _, err := s.NodeGetAcademicYear(actor, yearID); err != nil {
		return nil, ErrNotFound
	}
	end := lqHolidayEndDate(start, duration)
	ret := end.AddDate(0, 0, 1)
	if mr, ok := lqTimeField(fields, "returnDate"); ok && mr.After(end) {
		ret = mr
	}
	if !ret.After(end) {
		return nil, ErrValidation
	}
	// Compute the canonical duration from the actual date range
	// (return date is exclusive boundary).
	startDay := time.Date(start.Year(), start.Month(), start.Day(), 0, 0, 0, 0, time.UTC)
	retDay := time.Date(ret.Year(), ret.Month(), ret.Day(), 0, 0, 0, 0, time.UTC)
	periodDays := int(retDay.Sub(startDay).Hours() / 24)
	if periodDays < 1 {
		periodDays = 1
	}
	duration = lqDurationFromDays(periodDays)
	classIDs := []uint{}
	if scope == "fasallo" {
		classIDs = parseIDList(fields["classes"])
		if len(classIDs) == 0 && existing != nil {
			classIDs = parseIDList(jsonRaw(existing.ClassesJSON))
		}
		if len(classIDs) == 0 {
			return nil, ErrValidation
		}
		for _, cid := range classIDs {
			var n int64
			s.DB.Model(&models.Class{}).Where("school_id = ? AND id = ?", actor.SchoolID, cid).Count(&n)
			if n == 0 {
				return nil, ErrValidation
			}
		}
	}
	classesJSON, _ := json.Marshal(classIDs)
	name := get("name", typ)
	h := models.Holiday{
		SchoolID: actor.SchoolID, Name: strings.TrimSpace(name), Type: typ,
		AcademicYearID: yearID, Duration: duration, StartDate: start, EndDate: end,
		ReturnDate: ret, Scope: scope, ClassesJSON: string(classesJSON), IsActive: true,
		RegistrationDate: time.Now(),
	}
	if existing != nil {
		h.ID = existing.ID
		h.CreatedBy = existing.CreatedBy
		h.RegistrationDate = existing.RegistrationDate
		h.IsActive = existing.IsActive
	}
	return &h, nil
}

func jsonRaw(s string) interface{} {
	var v interface{}
	_ = json.Unmarshal([]byte(s), &v)
	return v
}

func (s *LegacyNodeService) NodeCreateHoliday(actor LegacyActor, fields map[string]interface{}) (*models.Holiday, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	h, err := s.lqBuildHoliday(actor, fields, nil)
	if err != nil {
		return nil, err
	}
	h.CreatedBy = &actor.User.ID
	if err := s.DB.Create(h).Error; err != nil {
		return nil, err
	}
	return h, nil
}

func (s *LegacyNodeService) NodeUpdateHoliday(actor LegacyActor, id uint, fields map[string]interface{}) (*models.Holiday, error) {
	existing, err := s.NodeGetHoliday(actor, id)
	if err != nil {
		return nil, err
	}
	h, err := s.lqBuildHoliday(actor, fields, existing)
	if err != nil {
		return nil, err
	}
	h.ID = existing.ID
	if err := s.DB.Save(h).Error; err != nil {
		return nil, err
	}
	return h, nil
}

func (s *LegacyNodeService) NodeSetHolidayActive(actor LegacyActor, id uint, active bool) error {
	h, err := s.NodeGetHoliday(actor, id)
	if err != nil {
		return err
	}
	h.IsActive = active
	return s.DB.Save(h).Error
}

func (s *LegacyNodeService) NodeDeleteHoliday(actor LegacyActor, id uint) error {
	h, err := s.NodeGetHoliday(actor, id)
	if err != nil {
		return err
	}
	return s.DB.Delete(h).Error
}

func (s *LegacyNodeService) NodeHolidayCheck(actor LegacyActor, dateStr string, classID uint) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		// Platform admin has no school: weekly rule still applies.
		if actor.SchoolID == 0 {
			date := time.Now()
			if t, ok := parseFlexibleDate(dateStr); ok && dateStr != "" {
				date = t
			}
			out := map[string]interface{}{"success": true, "date": date.Format("2006-01-02"), "isHoliday": false, "holidays": []interface{}{}}
			if date.Weekday() == time.Thursday || date.Weekday() == time.Friday {
				name := "Thursday"
				if date.Weekday() == time.Friday {
					name = "Friday"
				}
				out["isHoliday"] = true
				out["scope"] = "weekly"
				out["type"] = "Fasax Toddobaadle"
				out["name"] = name
				out["weekday"] = true
				out["holidays"] = []map[string]interface{}{{
					"scope": "weekly", "type": "Fasax Toddobaadle", "name": name,
					"startDate": date.Format("2006-01-02"), "endDate": date.Format("2006-01-02"),
					"classes": []string{},
				}}
			}
			return out, nil
		}
		return nil, err
	}
	date := time.Now()
	if dateStr != "" {
		t, ok := parseFlexibleDate(dateStr)
		if !ok {
			return nil, ErrValidation
		}
		date = t
	}
	dayStr := date.Format("2006-01-02")
	var list []models.Holiday
	s.DB.Where("school_id = ? AND is_active = ?", actor.SchoolID, true).Find(&list)
	holidays := []map[string]interface{}{}
	var applicable *models.Holiday
	for i := range list {
		h := &list[i]
		if dayStr < h.StartDate.Format("2006-01-02") || dayStr >= h.ReturnDate.Format("2006-01-02") {
			continue
		}
		classNames := []string{}
		if h.ClassesJSON != "" {
			var ids []uint
			_ = json.Unmarshal([]byte(h.ClassesJSON), &ids)
			for _, cid := range ids {
				var c models.Class
				if err := s.DB.First(&c, cid).Error; err == nil {
					classNames = append(classNames, c.Name)
				}
			}
		}
		holidays = append(holidays, map[string]interface{}{
			"scope": h.Scope, "type": h.Type, "name": h.Name,
			"startDate": h.StartDate.Format("2006-01-02"), "endDate": h.EndDate.Format("2006-01-02"),
			"classes": classNames,
		})
		if applicable == nil {
			if h.Scope == "madarasa" {
				applicable = h
			} else if classID != 0 && h.ClassesJSON != "" {
				var ids []uint
				_ = json.Unmarshal([]byte(h.ClassesJSON), &ids)
				for _, cid := range ids {
					if cid == classID {
						applicable = h
					}
				}
			}
		}
	}
	out := map[string]interface{}{"success": true, "date": dayStr, "isHoliday": false}
	if applicable != nil {
		out["isHoliday"] = true
		out["scope"] = applicable.Scope
		out["type"] = applicable.Type
		out["name"] = applicable.Name
		out["weekday"] = false
		out["holidays"] = holidays
		return out, nil
	}
	if len(holidays) > 0 {
		out["holidays"] = holidays
		return out, nil
	}
	if date.Weekday() == time.Thursday || date.Weekday() == time.Friday {
		name := "Thursday"
		if date.Weekday() == time.Friday {
			name = "Friday"
		}
		out["isHoliday"] = true
		out["scope"] = "weekly"
		out["type"] = "Fasax Toddobaadle"
		out["name"] = name
		out["weekday"] = true
		out["holidays"] = []map[string]interface{}{{
			"scope": "weekly", "type": "Fasax Toddobaadle", "name": name,
			"startDate": dayStr, "endDate": dayStr, "classes": []string{},
		}}
		return out, nil
	}
	out["holidays"] = []map[string]interface{}{}
	return out, nil
}
