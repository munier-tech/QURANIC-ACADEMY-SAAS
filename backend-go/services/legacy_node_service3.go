package services

import (
	"encoding/json"
	"errors"
	"fmt"
	"mime/multipart"
	"strconv"
	"strings"
	"time"

	"quranic-academy/models"
	"quranic-academy/utils"

	"gorm.io/gorm"
)

// ---- Students (Node contract) ------------------------------------------------

func lnGender(v interface{}, def string) string {
	g := strings.ToLower(strings.TrimSpace(lnStr(v)))
	switch g {
	case "":
		return def
	case "f", "female", "dumarka", "dhedig":
		return "female"
	case "m", "male", "ragga":
		return "male"
	default:
		return g
	}
}

func lnAgePtr(v interface{}) (*int, error) {
	if v == nil {
		return nil, nil
	}
	f := lnFloat(v)
	if f < 0 {
		return nil, fmt.Errorf("invalid age")
	}
	if f == 0 {
		return nil, nil
	}
	i := int(f)
	return &i, nil
}

// generateStudentCode creates a unique, school-scoped student code.
// Format: SCH{schoolID:04d}-{seq:06d} (e.g., SCH0006-000001).
// Concurrency-safe: retries with incremented sequence on unique violation.
func (s *LegacyNodeService) generateStudentCode(schoolID uint) (string, error) {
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
		// Format: SCH{schoolID}-{seq}
		parts := strings.SplitN(maxCode, "-", 2)
		if len(parts) == 2 {
			if n, err := strconv.Atoi(parts[1]); err == nil {
				nextSeq = n + 1
			}
		}
	}

	code := fmt.Sprintf("SCH%04d-%06d", schoolID, nextSeq)

	// Retry on unique violation (concurrent creation)
	for attempt := 0; attempt < 10; attempt++ {
		var existing models.Student
		err := s.DB.Where("school_id = ? AND student_code = ?", schoolID, code).First(&existing).Error
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return code, nil
			}
			return "", err
		}
		// Code exists, increment and retry
		nextSeq++
		code = fmt.Sprintf("SCH%04d-%06d", schoolID, nextSeq)
	}
	return "", fmt.Errorf("unable to generate unique student code after 10 attempts")
}

func (s *LegacyNodeService) studentNameExists(schoolID uint, name string, classID *uint, excludeID uint) bool {
	q := s.DB.Model(&models.Student{}).Where("school_id = ? AND full_name = ?", schoolID, name)
	if classID != nil {
		q = q.Where("class_id = ?", *classID)
	}
	if excludeID != 0 {
		q = q.Where("id <> ?", excludeID)
	}
	var n int64
	q.Count(&n)
	return n > 0
}

func (s *LegacyNodeService) NodeListStudents(actor LegacyActor, status string) ([]models.Student, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	switch status {
	case "inactive":
		q = q.Where("is_active = ?", false)
	case "all":
		// no status filter
	default:
		q = q.Where("is_active = ?", true)
	}
	if isTeacherActor(actor) {
		_, ids := s.teacherProfileForActor(actor)
		if len(ids) == 0 {
			return []models.Student{}, nil
		}
		q = q.Where("class_id IN ?", ids)
	}
	var out []models.Student
	if err := q.Order("full_name").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeGetStudent(actor LegacyActor, id uint) (*models.Student, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	st, err := s.studentInSchool(actor.SchoolID, id)
	if err != nil {
		return nil, err
	}
	if isTeacherActor(actor) {
		if st.ClassID == nil {
			return nil, ErrForbidden
		}
		if err := s.requireTeacherClass(actor, *st.ClassID); err != nil {
			return nil, err
		}
	}
	return &st, nil
}

// NodeStudentDetailView builds the populated detail document Node returned
// from getStudentById (examRecords/disciplineReports/healthRecords populated).
func (s *LegacyNodeService) NodeStudentDetailView(st models.Student) map[string]interface{} {
	out := s.StudentView(st, nil)
	var exams []models.Exam
	s.DB.Where("school_id = ? AND student_id = ?", st.SchoolID, st.ID).Order("date DESC").Find(&exams)
	examViews := make([]map[string]interface{}, 0, len(exams))
	for _, e := range exams {
		examViews = append(examViews, s.ExamView(e))
	}
	out["examRecords"] = examViews
	var discs []models.DisciplineRecord
	s.DB.Where("school_id = ? AND student_id = ?", st.SchoolID, st.ID).Order("date DESC").Find(&discs)
	discViews := make([]map[string]interface{}, 0, len(discs))
	for _, d := range discs {
		discViews = append(discViews, s.DisciplineView(d))
	}
	out["disciplineReports"] = discViews
	var healths []models.HealthRecord
	s.DB.Where("school_id = ? AND student_id = ?", st.SchoolID, st.ID).Order("date DESC").Find(&healths)
	healthViews := make([]map[string]interface{}, 0, len(healths))
	for _, h := range healths {
		healthViews = append(healthViews, s.HealthView(h))
	}
	out["healthRecords"] = healthViews
	return out
}

func (s *LegacyNodeService) NodeStudentsByClass(actor LegacyActor, classID uint, educationCategory string) ([]models.Student, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return nil, err
	}
	q := s.DB.Where("school_id = ? AND class_id = ? AND is_active = ?", actor.SchoolID, classID, true)
	if educationCategory != "" && educationCategory != "ALL" {
		q = q.Where("education_category = ?", educationCategory)
	}
	var out []models.Student
	if err := q.Order("full_name").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeCreateStudent(actor LegacyActor, fields map[string]interface{}) (*models.Student, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}

	// ---- Required field validation ----
	fullname := strings.TrimSpace(lnStrField(fields, "fullname", "fullName", "name"))
	if fullname == "" {
		return nil, fmt.Errorf("Fadlan geli magaca ardayga.")
	}
	gender := lnGender(fields["gender"], "")
	if gender == "" {
		return nil, fmt.Errorf("Fadlan dooro jinsiga ardayga.")
	}
	classID := lnID(fields, "classId", "class", "classID")
	if classID == 0 {
		return nil, fmt.Errorf("Fadlan dooro fasalka ardayga.")
	}
	guardianName := strings.TrimSpace(lnStrField(fields, "guardianName"))
	if guardianName == "" {
		return nil, fmt.Errorf("Fadlan geli magaca waalidka ama masuulka.")
	}
	guardianType := strings.TrimSpace(lnStrField(fields, "guardianType"))
	if guardianType == "" {
		return nil, fmt.Errorf("Fadlan dooro xiriirka waalidka/masuulka.")
	}
	guardianPhone := strings.TrimSpace(lnStrField(fields, "guardianPhone"))
	if guardianPhone == "" {
		return nil, fmt.Errorf("Fadlan geli telefoonka waalidka/masuulka.")
	}
	registrationDateStr := lnStrField(fields, "registrationDate")
	if registrationDateStr == "" {
		return nil, fmt.Errorf("Fadlan geli taariikhda diiwaan gelinta.")
	}

	// ---- Fee validation ----
	var monthlyFeeAmount *float64
	var monthlyFeeExempt bool
	feeTypeSpecified := false

	if feeObj, ok := fields["monthlyFee"].(map[string]interface{}); ok {
		feeTypeSpecified = true
		monthlyFeeExempt = lnBool(feeObj["exempt"])
		if !monthlyFeeExempt {
			amt := lnFloat(feeObj["amount"])
			if amt <= 0 {
				return nil, fmt.Errorf("Fadlan geli lacag sax ah.")
			}
			r := utils.RoundMoney(amt)
			monthlyFeeAmount = &r
		}
	} else if v, ok := fields["monthlyFeeExempt"]; ok {
		feeTypeSpecified = true
		monthlyFeeExempt = lnBool(v)
		if !monthlyFeeExempt {
			amt := lnFloat(fields["monthlyFeeAmount"])
			if amt <= 0 {
				return nil, fmt.Errorf("Fadlan geli lacag sax ah.")
			}
			r := utils.RoundMoney(amt)
			monthlyFeeAmount = &r
		}
	}

	if !feeTypeSpecified {
		return nil, fmt.Errorf("Fadlan dooro qaabka khidmadda bishii (Khidmadda Bishii ama Ka Dhaaf).")
	}

	// ---- Class + duplicate checks ----
	if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
		return nil, ErrNotFound
	}
	if s.studentNameExists(actor.SchoolID, fullname, nil, 0) {
		return nil, ErrStudentAlreadyExists
	}

	if s.Subscriptions != nil {
		if err := s.Subscriptions.EnsureCapacity(Actor{User: actor.User, SchoolID: actor.SchoolID}, "student", 1); err != nil {
			return nil, err
		}
	}

	// ---- Age ----
	age, err := lnAgePtr(fields["age"])
	if err != nil {
		return nil, fmt.Errorf("Da'da khasad ah.")
	}

	// ---- Registration date ----
	var regDate *time.Time
	if registrationDateStr != "" {
		if t, err := time.Parse("2006-01-02", registrationDateStr); err == nil {
			regDate = &t
		}
	}

	// ---- Quran start (nested object) ----
	var quranStartSurah *int
	var quranStartAyah *int
	if qs, ok := fields["quranStart"].(map[string]interface{}); ok {
		if su := lnFloat(qs["surah"]); su > 0 {
			n := int(su)
			quranStartSurah = &n
		}
		if ay := lnFloat(qs["ayah"]); ay > 0 {
			n := int(ay)
			quranStartAyah = &n
		}
	}

	// ---- Assessments JSON ----
	var assessmentsJSON string
	if assessments, ok := fields["assessments"].([]interface{}); ok && len(assessments) > 0 {
		b, _ := json.Marshal(assessments)
		assessmentsJSON = string(b)
	}

	// ---- Student code generation ----
	studentCode, err := s.generateStudentCode(actor.SchoolID)
	if err != nil {
		return nil, err
	}

	st := models.Student{
		SchoolID:          actor.SchoolID,
		FullName:          fullname,
		Age:               age,
		Gender:            gender,
		ClassID:           &classID,
		EducationCategory: lnStrField(fields, "educationCategory"),
		GuardianName:      guardianName,
		GuardianType:      guardianType,
		GuardianPhone:     guardianPhone,
		MotherNumber:      strings.TrimSpace(lnStrField(fields, "motherNumber")),
		FatherNumber:      strings.TrimSpace(lnStrField(fields, "fatherNumber")),
		RegistrationDate:  regDate,
		Address:           lnStrField(fields, "address"),
		PreviousMadrasah:  lnStrField(fields, "previousMadrasah"),
		Notes:             lnStrField(fields, "notes"),
		ProfileImage:      lnStrField(fields, "profileImage"),
		MonthlyFeeAmount:  monthlyFeeAmount,
		MonthlyFeeExempt:  monthlyFeeExempt,
		QuranStartSurah:   quranStartSurah,
		QuranStartAyah:    quranStartAyah,
		HigaadStart:       lnStrField(fields, "higaadStart"),
		AssessmentActive:  lnBool(fields["assessmentActive"]),
		AssessmentsJSON:   assessmentsJSON,
		Status:            "active",
		IsActive:          true,
		StudentCode:       studentCode,
	}

	if err := s.DB.Create(&st).Error; err != nil {
		return nil, err
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.student.create", "student", idStr(st.ID), fullname, "")
	}
	return &st, nil
}

type bulkStudentInput struct {
	FullName     string
	Age          *int
	AgeInvalid   bool
	Gender       string
	MotherNumber string
	FatherNumber string
	FeeTotal     float64
	FeePaid      float64
}

func (s *LegacyNodeService) NodeCreateMultipleStudents(actor LegacyActor, classID uint, manual []map[string]interface{}, file *multipart.FileHeader) ([]models.Student, []string, error) {
	if !isAdminActor(actor) {
		return nil, nil, ErrForbidden
	}
	if err := s.requireSchool(actor); err != nil {
		return nil, nil, err
	}
	if classID == 0 {
		return nil, nil, fmt.Errorf("classId is required")
	}
	if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
		return nil, nil, ErrNotFound
	}

	var inputs []bulkStudentInput
	if file != nil {
		f, err := file.Open()
		if err != nil {
			return nil, nil, fmt.Errorf("invalid excel file")
		}
		defer f.Close()
		rows, err := utils.ParseStudentXLSX(f)
		if err != nil {
			return nil, nil, fmt.Errorf("invalid excel file")
		}
		for _, r := range rows {
			inputs = append(inputs, bulkStudentInput{
				FullName:     strings.TrimSpace(r.FullName),
				Age:          r.Age,
				Gender:       lnGender(r.Gender, "male"),
				MotherNumber: r.MotherNumber,
				FatherNumber: r.FatherNumber,
				FeeTotal:     r.FeeTotal,
				FeePaid:      r.FeePaid,
			})
		}
	} else {
		for _, stu := range manual {
			age, aerr := lnAgePtr(stu["age"])
			inp := bulkStudentInput{
				FullName:     strings.TrimSpace(lnStrField(stu, "fullname", "fullName", "name")),
				Age:          age,
				AgeInvalid:   aerr != nil,
				Gender:       lnGender(stu["gender"], "male"),
				MotherNumber: strings.TrimSpace(lnStr(stu["motherNumber"])),
				FatherNumber: strings.TrimSpace(lnStr(stu["fatherNumber"])),
			}
			if feeObj, ok := stu["fee"].(map[string]interface{}); ok {
				inp.FeeTotal = lnFloat(feeObj["total"])
				inp.FeePaid = lnFloat(feeObj["paid"])
			}
			inputs = append(inputs, inp)
		}
	}
	if len(inputs) == 0 {
		return nil, nil, fmt.Errorf("no students provided")
	}

	if s.Subscriptions != nil {
		if err := s.Subscriptions.EnsureCapacity(Actor{User: actor.User, SchoolID: actor.SchoolID}, "student", len(inputs)); err != nil {
			return nil, nil, err
		}
	}

	var created []models.Student
	var errs []string
	for _, inp := range inputs {
		label := inp.FullName
		if label == "" {
			label = "mid ka mid ah"
		}
		if inp.FullName == "" || inp.MotherNumber == "" || inp.FatherNumber == "" {
			errs = append(errs, fmt.Sprintf("Xogta ardayga \"%s\" waa ka maqan tahay", label))
			continue
		}
		if inp.AgeInvalid {
			errs = append(errs, fmt.Sprintf("Da'da ardayga \"%s\" waa khaldan tahay", inp.FullName))
			continue
		}
		if s.studentNameExists(actor.SchoolID, inp.FullName, &classID, 0) {
			errs = append(errs, fmt.Sprintf("Ardayga \"%s\" hore ayuu u diiwaangashanaa fasalkaan", inp.FullName))
			continue
		}
		st := models.Student{
			SchoolID:     actor.SchoolID,
			FullName:     inp.FullName,
			Age:          inp.Age,
			Gender:       inp.Gender,
			ClassID:      &classID,
			MotherNumber: inp.MotherNumber,
			FatherNumber: inp.FatherNumber,
			FeeTotal:     utils.RoundMoney(inp.FeeTotal),
			FeePaid:      utils.RoundMoney(inp.FeePaid),
			Status:       "active",
		}
		if err := s.DB.Create(&st).Error; err != nil {
			errs = append(errs, fmt.Sprintf("Qalad ku dhacay ardayga \"%s\": %v", inp.FullName, err))
			continue
		}
		created = append(created, st)
	}
	if s.Audit != nil && len(created) > 0 {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.student.create-multiple", "class", idStr(classID), fmt.Sprintf("%d students", len(created)), "")
	}
	return created, errs, nil
}

func (s *LegacyNodeService) NodeUpdateStudent(actor LegacyActor, id uint, fields map[string]interface{}) (*models.Student, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	st, err := s.NodeGetStudent(actor, id)
	if err != nil {
		return nil, err
	}
	if lnHas(fields, "fullname") || lnHas(fields, "fullName") || lnHas(fields, "name") {
		if v := strings.TrimSpace(lnStrField(fields, "fullname", "fullName", "name")); v != "" {
			st.FullName = v
		}
	}
	if lnHas(fields, "age") {
		age, aerr := lnAgePtr(fields["age"])
		if aerr != nil {
			return nil, fmt.Errorf("invalid age")
		}
		st.Age = age
	}
	if lnHas(fields, "gender") {
		st.Gender = lnGender(fields["gender"], st.Gender)
	}
	if lnHas(fields, "motherNumber") {
		st.MotherNumber = strings.TrimSpace(lnStr(fields["motherNumber"]))
	}
	if lnHas(fields, "fatherNumber") {
		st.FatherNumber = strings.TrimSpace(lnStr(fields["fatherNumber"]))
	}
	if lnHas(fields, "classId") || lnHas(fields, "class") || lnHas(fields, "classID") {
		classID := lnID(fields, "classId", "class", "classID")
		if classID == 0 {
			st.ClassID = nil
		} else {
			if !st.IsActive {
				return nil, ErrStudentInactive
			}
			if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
				return nil, ErrNotFound
			}
			st.ClassID = &classID
		}
	}
	if err := s.DB.Save(st).Error; err != nil {
		return nil, err
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.student.update", "student", idStr(st.ID), st.FullName, "")
	}
	return st, nil
}

func (s *LegacyNodeService) NodeDeleteStudent(actor LegacyActor, id uint) error {
	if !isAdminActor(actor) {
		return ErrForbidden
	}
	st, err := s.studentInSchool(actor.SchoolID, id)
	if err != nil {
		return err
	}
	if err := s.DB.Delete(&st).Error; err != nil {
		return err
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.student.delete", "student", idStr(st.ID), st.FullName, "")
	}
	return nil
}

// NodeAssignStudentToClass assigns a student to a class. already=true when the
// student is already in that class (Node's classController rejected that with
// 400; the studentsController version accepted it idempotently — the handler
// decides which behaviour to surface).
func (s *LegacyNodeService) NodeAssignStudentToClass(actor LegacyActor, studentID, classID uint) (*models.Student, *models.Class, bool, error) {
	if !isAdminActor(actor) {
		return nil, nil, false, ErrForbidden
	}
	if err := s.requireSchool(actor); err != nil {
		return nil, nil, false, err
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, nil, false, err
	}
	if !st.IsActive {
		return nil, nil, false, ErrStudentInactive
	}
	cls, err := s.classInSchool(actor.SchoolID, classID)
	if err != nil {
		return nil, nil, false, err
	}
	if st.ClassID != nil && *st.ClassID == classID {
		return &st, &cls, true, nil
	}
	st.ClassID = &classID
	if err := s.DB.Save(&st).Error; err != nil {
		return nil, nil, false, err
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.student.assign-class", "student", idStr(st.ID), st.FullName, "")
	}
	return &st, &cls, false, nil
}

func (s *LegacyNodeService) NodeRemoveStudentFromClass(actor LegacyActor, studentID, classID uint) error {
	if !isAdminActor(actor) {
		return ErrForbidden
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return err
	}
	if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
		return err
	}
	st.ClassID = nil
	if err := s.DB.Save(&st).Error; err != nil {
		return err
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.student.remove-class", "student", idStr(st.ID), st.FullName, "")
	}
	return nil
}

func (s *LegacyNodeService) NodeTrackStudentFee(actor LegacyActor, id uint, fields map[string]interface{}) (*models.Student, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	st, err := s.studentInSchool(actor.SchoolID, id)
	if err != nil {
		return nil, err
	}
	if !st.IsActive {
		return nil, ErrStudentInactive
	}
	if lnHas(fields, "total") {
		st.FeeTotal = utils.RoundMoney(lnFloat(fields["total"]))
	}
	if lnHas(fields, "paid") {
		st.FeePaid = utils.RoundMoney(st.FeePaid + lnFloat(fields["paid"]))
	}
	if err := s.DB.Save(&st).Error; err != nil {
		return nil, err
	}
	return &st, nil
}

func (s *LegacyNodeService) NodeUpdateStudentFee(actor LegacyActor, id uint, fields map[string]interface{}) (*models.Student, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	st, err := s.studentInSchool(actor.SchoolID, id)
	if err != nil {
		return nil, err
	}
	if !st.IsActive {
		return nil, ErrStudentInactive
	}
	if lnHas(fields, "total") {
		st.FeeTotal = utils.RoundMoney(lnFloat(fields["total"]))
	}
	if lnHas(fields, "paid") {
		st.FeePaid = utils.RoundMoney(lnFloat(fields["paid"]))
	}
	if err := s.DB.Save(&st).Error; err != nil {
		return nil, err
	}
	return &st, nil
}

func (s *LegacyNodeService) NodeResetStudentFee(actor LegacyActor, id uint) (*models.Student, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	st, err := s.studentInSchool(actor.SchoolID, id)
	if err != nil {
		return nil, err
	}
	if !st.IsActive {
		return nil, ErrStudentInactive
	}
	st.FeeTotal = 0
	st.FeePaid = 0
	if err := s.DB.Save(&st).Error; err != nil {
		return nil, err
	}
	return &st, nil
}

func (s *LegacyNodeService) NodeStudentFeeStatus(actor LegacyActor, id uint) (map[string]interface{}, error) {
	st, err := s.NodeGetStudent(actor, id)
	if err != nil {
		return nil, err
	}
	balance := utils.RoundMoney(st.FeeTotal - st.FeePaid)
	status := "Lacag harsan"
	if balance == 0 {
		status = "La bixiyay"
	} else if balance < 0 {
		status = "Lacag dheeri ah ayaa la bixiyay"
	}
	return map[string]interface{}{
		"total":   st.FeeTotal,
		"paid":    st.FeePaid,
		"balance": balance,
		"status":  status,
	}, nil
}

// ---- Classes (Node contract) -------------------------------------------------

func (s *LegacyNodeService) NodeListClasses(actor LegacyActor) ([]models.Class, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	q := s.DB.Where("school_id = ? AND is_active = ?", actor.SchoolID, true)
	if isTeacherActor(actor) {
		_, ids := s.teacherProfileForActor(actor)
		if len(ids) == 0 {
			return []models.Class{}, nil
		}
		q = q.Where("id IN ?", ids)
	}
	var out []models.Class
	if err := q.Order("name").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeGetClass(actor LegacyActor, id uint) (*models.Class, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	cls, err := s.classInSchool(actor.SchoolID, id)
	if err != nil {
		return nil, err
	}
	if err := s.requireTeacherClass(actor, id); err != nil {
		return nil, err
	}
	return &cls, nil
}

func (s *LegacyNodeService) classNameExists(schoolID uint, name string, excludeID uint) bool {
	q := s.DB.Model(&models.Class{}).Where("school_id = ? AND name = ?", schoolID, name)
	if excludeID != 0 {
		q = q.Where("id <> ?", excludeID)
	}
	var n int64
	q.Count(&n)
	return n > 0
}

func (s *LegacyNodeService) applyClassTeacher(cls *models.Class, fields map[string]interface{}) {
	tid := lnID(fields, "teacherId", "teacher")
	if tid == 0 {
		return
	}
	var t models.Teacher
	if err := s.DB.Where("school_id = ? AND id = ?", cls.SchoolID, tid).First(&t).Error; err == nil {
		cls.TeacherID = &tid
	}
}

func (s *LegacyNodeService) applyClassBranch(cls *models.Class, fields map[string]interface{}) error {
	bid := lnID(fields, "branchId", "branch_id")
	clear := false
	if _, ok := fields["branch_id"]; ok && bid == 0 {
		clear = true
	}
	if _, ok := fields["branchId"]; ok && bid == 0 {
		clear = true
	}
	if clear {
		cls.BranchID = nil
		return nil
	}
	if bid == 0 {
		return nil
	}
	var b models.Branch
	if err := s.DB.Where("school_id = ? AND id = ?", cls.SchoolID, bid).First(&b).Error; err != nil {
		return fmt.Errorf("branch not found in this school")
	}
	cls.BranchID = &bid
	return nil
}

func (s *LegacyNodeService) NodeCreateClass(actor LegacyActor, fields map[string]interface{}) (*models.Class, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	name := strings.TrimSpace(lnStrField(fields, "name"))
	level := strings.TrimSpace(lnStrField(fields, "level"))
	if name == "" || level == "" {
		return nil, fmt.Errorf("name and level are required")
	}
	if s.classNameExists(actor.SchoolID, name, 0) {
		return nil, ErrConflict
	}
	cls := models.Class{SchoolID: actor.SchoolID, Name: name, Level: level, IsActive: true}
	s.applyClassTeacher(&cls, fields)
	if err := s.applyClassBranch(&cls, fields); err != nil {
		return nil, err
	}
	if v := strings.TrimSpace(lnStrField(fields, "shift")); v != "" {
		cls.Shift = v
	}
	if err := s.DB.Create(&cls).Error; err != nil {
		return nil, err
	}
	if cls.TeacherID != nil {
		s.DB.FirstOrCreate(&models.TeacherClass{TeacherID: *cls.TeacherID, ClassID: cls.ID})
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.class.create", "class", idStr(cls.ID), name, "")
	}
	return &cls, nil
}

func (s *LegacyNodeService) NodeUpdateClass(actor LegacyActor, id uint, fields map[string]interface{}) (*models.Class, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	cls, err := s.classInSchool(actor.SchoolID, id)
	if err != nil {
		return nil, err
	}
	if v := strings.TrimSpace(lnStrField(fields, "name")); v != "" {
		if v != cls.Name && s.classNameExists(actor.SchoolID, v, cls.ID) {
			return nil, ErrConflict
		}
		cls.Name = v
	}
	if v := strings.TrimSpace(lnStrField(fields, "level")); v != "" {
		cls.Level = v
	}
	if v, ok := fields["shift"]; ok {
		cls.Shift = strings.TrimSpace(lnStrField(map[string]interface{}{"shift": v}, "shift"))
	}
	s.applyClassTeacher(&cls, fields)
	if err := s.applyClassBranch(&cls, fields); err != nil {
		return nil, err
	}
	if err := s.DB.Save(&cls).Error; err != nil {
		return nil, err
	}
	if cls.TeacherID != nil {
		s.DB.FirstOrCreate(&models.TeacherClass{TeacherID: *cls.TeacherID, ClassID: cls.ID})
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.class.update", "class", idStr(cls.ID), cls.Name, "")
	}
	return &cls, nil
}

func (s *LegacyNodeService) NodeDeleteClass(actor LegacyActor, id uint) error {
	if !isAdminActor(actor) {
		return ErrForbidden
	}
	cls, err := s.classInSchool(actor.SchoolID, id)
	if err != nil {
		return err
	}
	// Detach roster + teacher links first so the delete does not trip FKs;
	// mirrors Node pulling the class id off its student lists.
	s.DB.Model(&models.Student{}).Where("school_id = ? AND class_id = ?", actor.SchoolID, id).Update("class_id", nil)
	s.DB.Where("class_id = ?", id).Delete(&models.TeacherClass{})
	if err := s.DB.Delete(&cls).Error; err != nil {
		return err
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.class.delete", "class", idStr(cls.ID), cls.Name, "")
	}
	return nil
}

func (s *LegacyNodeService) NodeAssignClassTeacher(actor LegacyActor, classID, teacherID uint) (*models.Class, *models.Teacher, error) {
	if !isAdminActor(actor) {
		return nil, nil, ErrForbidden
	}
	cls, err := s.classInSchool(actor.SchoolID, classID)
	if err != nil {
		return nil, nil, err
	}
	var t models.Teacher
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, teacherID).First(&t).Error; err != nil {
		return nil, nil, ErrNotFound
	}
	cls.TeacherID = &teacherID
	if err := s.DB.Save(&cls).Error; err != nil {
		return nil, nil, err
	}
	s.DB.FirstOrCreate(&models.TeacherClass{TeacherID: teacherID, ClassID: classID})
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.class.assign-teacher", "class", idStr(cls.ID), cls.Name, "")
	}
	return &cls, &t, nil
}

// ---- Subjects (Node contract) ------------------------------------------------

func (s *LegacyNodeService) NodeListSubjects(actor LegacyActor) ([]models.Subject, error) {
	var out []models.Subject
	if err := s.DB.Where("school_id = ?", actor.SchoolID).Order("name").Find(&out).Error; err != nil {
		return nil, err
	}
	if out == nil {
		out = []models.Subject{}
	}
	return out, nil
}

func (s *LegacyNodeService) NodeGetSubject(actor LegacyActor, id uint) (*models.Subject, error) {
	var sub models.Subject
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&sub).Error; err != nil {
		return nil, ErrNotFound
	}
	return &sub, nil
}

func (s *LegacyNodeService) subjectNameExists(schoolID uint, name string, excludeID uint) bool {
	q := s.DB.Model(&models.Subject{}).Where("school_id = ? AND name = ?", schoolID, name)
	if excludeID != 0 {
		q = q.Where("id <> ?", excludeID)
	}
	var n int64
	q.Count(&n)
	return n > 0
}

func (s *LegacyNodeService) NodeCreateSubject(actor LegacyActor, fields map[string]interface{}) (*models.Subject, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	name := strings.TrimSpace(lnStrField(fields, "name"))
	if name == "" {
		return nil, fmt.Errorf("Name are required")
	}
	if s.subjectNameExists(actor.SchoolID, name, 0) {
		return nil, ErrConflict
	}
	sub := models.Subject{
		SchoolID: actor.SchoolID,
		Name:     name,
		Code:     strings.TrimSpace(lnStrField(fields, "code")),
	}
	if tid := lnID(fields, "teacherId", "teacher"); tid != 0 {
		var t models.Teacher
		if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, tid).First(&t).Error; err == nil {
			sub.TeacherID = &tid
		}
	}
	if err := s.DB.Create(&sub).Error; err != nil {
		return nil, err
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.subject.create", "subject", idStr(sub.ID), name, "")
	}
	return &sub, nil
}

func (s *LegacyNodeService) NodeUpdateSubject(actor LegacyActor, id uint, fields map[string]interface{}) (*models.Subject, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	sub, err := s.NodeGetSubject(actor, id)
	if err != nil {
		return nil, err
	}
	if v := strings.TrimSpace(lnStrField(fields, "name")); v != "" && v != sub.Name {
		if s.subjectNameExists(actor.SchoolID, v, sub.ID) {
			return nil, ErrConflict
		}
		sub.Name = v
	}
	if v := strings.TrimSpace(lnStrField(fields, "code")); v != "" {
		sub.Code = v
	}
	if tid := lnID(fields, "teacherId", "teacher"); tid != 0 {
		var t models.Teacher
		if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, tid).First(&t).Error; err == nil {
			sub.TeacherID = &tid
		}
	}
	if err := s.DB.Save(sub).Error; err != nil {
		return nil, err
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.subject.update", "subject", idStr(sub.ID), sub.Name, "")
	}
	return sub, nil
}

func (s *LegacyNodeService) NodeDeleteSubject(actor LegacyActor, id uint) error {
	if !isAdminActor(actor) {
		return ErrForbidden
	}
	sub, err := s.NodeGetSubject(actor, id)
	if err != nil {
		return err
	}
	if err := s.DB.Delete(sub).Error; err != nil {
		return err
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.subject.delete", "subject", idStr(sub.ID), sub.Name, "")
	}
	return nil
}

// ---- Daily Quran by class (frontend store alias GET /dailyQuran/class/:id) --

func (s *LegacyNodeService) NodeDailyQuranByClass(actor LegacyActor, classID uint, dateStr, startStr, endStr string) ([]models.DailyQuranRecord, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
		return nil, ErrNotFound
	}
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return nil, err
	}
	q := s.DB.Where("school_id = ? AND class_id = ?", actor.SchoolID, classID)
	if dateStr != "" {
		d, ok := parseFlexibleDate(dateStr)
		if !ok {
			return nil, fmt.Errorf("invalid date")
		}
		q = q.Where("date >= ? AND date < ?", d, d.AddDate(0, 0, 1))
	} else if startStr != "" && endStr != "" {
		startD, ok1 := parseFlexibleDate(startStr)
		endD, ok2 := parseFlexibleDate(endStr)
		if !ok1 || !ok2 {
			return nil, fmt.Errorf("invalid date range")
		}
		q = q.Where("date >= ? AND date < ?", startD, endD.AddDate(0, 0, 1))
	} else if startStr != "" || endStr != "" {
		return nil, fmt.Errorf("startDate and endDate must be provided together")
	}
	var out []models.DailyQuranRecord
	if err := q.Order("date DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	if out == nil {
		out = []models.DailyQuranRecord{}
	}
	return out, nil
}

// ---- Class attendance days + student exam report (frontend-only paths) ------

func (s *LegacyNodeService) NodeClassAttendance(actor LegacyActor, classID uint) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
		return nil, ErrNotFound
	}
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return nil, err
	}
	var rows []models.Attendance
	if err := s.DB.Where("school_id = ? AND class_id = ?", actor.SchoolID, classID).Order("date DESC").Find(&rows).Error; err != nil {
		return nil, err
	}
	return s.groupAttendanceDays(classID, rows, true), nil
}

func (s *LegacyNodeService) NodeStudentExamReport(actor LegacyActor, studentID uint, startStr, endStr string) (*models.Student, []models.Exam, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, nil, err
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, nil, ErrNotFound
	}
	if st.ClassID != nil {
		if err := s.requireTeacherClass(actor, *st.ClassID); err != nil {
			return nil, nil, err
		}
	}
	q := s.examQuery(actor).Where("student_id = ?", studentID)
	if startStr != "" {
		d, ok := parseFlexibleDate(startStr)
		if !ok {
			return nil, nil, fmt.Errorf("invalid startDate")
		}
		q = q.Where("date >= ?", d)
	}
	if endStr != "" {
		d, ok := parseFlexibleDate(endStr)
		if !ok {
			return nil, nil, fmt.Errorf("invalid endDate")
		}
		q = q.Where("date < ?", d.AddDate(0, 0, 1))
	}
	var out []models.Exam
	if err := q.Order("date DESC").Find(&out).Error; err != nil {
		return nil, nil, err
	}
	if out == nil {
		out = []models.Exam{}
	}
	return &st, out, nil
}
