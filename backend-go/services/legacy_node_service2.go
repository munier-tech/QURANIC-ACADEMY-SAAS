package services

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"

	"quranic-academy/models"
	"quranic-academy/utils"
)

// ---- Fees (monthly student fees) -------------------------------------------

func (s *LegacyNodeService) NodeCreateFee(actor LegacyActor, fields map[string]interface{}) (*models.FeeRecord, bool, error) {
	if !isAdminActor(actor) {
		return nil, false, ErrForbidden
	}
	if err := s.requireSchool(actor); err != nil {
		return nil, false, err
	}
	studentID := lnID(fields, "student", "studentId")
	amount := utils.RoundMoney(lnFloat(fields["amount"]))
	month := int(lnFloat(fields["month"]))
	year := int(lnFloat(fields["year"]))
	if studentID == 0 || amount == 0 || month == 0 || year == 0 {
		return nil, false, fmt.Errorf("student, amount, month and year are required")
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, false, ErrNotFound
	}
	if !st.IsActive {
		return nil, false, ErrStudentInactive
	}
	if st.ClassID == nil {
		return nil, false, fmt.Errorf("student has no class assigned")
	}
	var existing models.FeeRecord
	qerr := s.DB.Where("school_id = ? AND student_id = ? AND month = ? AND year = ?", actor.SchoolID, studentID, month, year).First(&existing).Error
	if qerr == nil {
		return &existing, false, nil // already exists: Node returns it untouched, 200
	}
	paid := lnBool(fields["paid"])
	var dueDate, paidDate *time.Time
	if lnHas(fields, "dueDate") {
		if d, ok := parseFlexibleDate(lnStr(fields["dueDate"])); ok {
			dueDate = &d
		}
	}
	if paid {
		if lnHas(fields, "paidDate") {
			if d, ok := parseFlexibleDate(lnStr(fields["paidDate"])); ok {
				paidDate = &d
			}
		}
		if paidDate == nil {
			now := time.Now()
			paidDate = &now
		}
	}
	uid := actor.User.ID
	fee := models.FeeRecord{
		SchoolID: actor.SchoolID, StudentID: studentID, ClassID: st.ClassID,
		Month: month, Year: year, Amount: amount, Paid: paid, Status: "pending",
		DueDate: dueDate, PaidDate: paidDate, Note: lnStrField(fields, "note"), CreatedBy: &uid,
	}
	if err := s.DB.Create(&fee).Error; err != nil {
		return nil, false, err
	}
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.fee.create", "fee", idStr(fee.ID), "", "")
	return &fee, true, nil
}

func (s *LegacyNodeService) NodeCreateClassFees(actor LegacyActor, fields map[string]interface{}) ([]models.FeeRecord, int, int, error) {
	if !isAdminActor(actor) {
		return nil, 0, 0, ErrForbidden
	}
	classID := lnID(fields, "classId", "class")
	amount := utils.RoundMoney(lnFloat(fields["amount"]))
	month := int(lnFloat(fields["month"]))
	year := int(lnFloat(fields["year"]))
	if classID == 0 || amount == 0 || month == 0 || year == 0 {
		return nil, 0, 0, fmt.Errorf("classId, amount, month and year are required")
	}
	if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
		return nil, 0, 0, ErrNotFound
	}
	var students []models.Student
	s.DB.Where("school_id = ? AND class_id = ?", actor.SchoolID, classID).Find(&students)
	if len(students) == 0 {
		return nil, 0, 0, fmt.Errorf("class has no students")
	}
	paid := lnBool(fields["paid"])
	var dueDate *time.Time
	if lnHas(fields, "dueDate") {
		if d, ok := parseFlexibleDate(lnStr(fields["dueDate"])); ok {
			dueDate = &d
		}
	}
	var paidDate *time.Time
	if paid {
		now := time.Now()
		paidDate = &now
	}
	uid := actor.User.ID
	created := []models.FeeRecord{}
	existing := 0
	for _, st := range students {
		if !st.IsActive {
			continue
		}
		var ex models.FeeRecord
		if err := s.DB.Where("school_id = ? AND student_id = ? AND month = ? AND year = ?", actor.SchoolID, st.ID, month, year).First(&ex).Error; err == nil {
			existing++
			continue
		}
		cid := classID
		fee := models.FeeRecord{
			SchoolID: actor.SchoolID, StudentID: st.ID, ClassID: &cid,
			Month: month, Year: year, Amount: amount, Paid: paid, Status: "pending",
			DueDate: dueDate, PaidDate: paidDate, Note: lnStrField(fields, "note"), CreatedBy: &uid,
		}
		if err := s.DB.Create(&fee).Error; err == nil {
			created = append(created, fee)
		}
	}
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.fee.createClass", "class", idStr(classID), "", "")
	return created, len(created), existing, nil
}

func (s *LegacyNodeService) NodeListFees(actor LegacyActor, month, year, classID int, paid *bool) ([]models.FeeRecord, error) {
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if month != 0 {
		q = q.Where("month = ?", month)
	}
	if year != 0 {
		q = q.Where("year = ?", year)
	}
	if classID != 0 {
		q = q.Where("class_id = ?", classID)
	}
	if paid != nil {
		q = q.Where("paid = ?", *paid)
	}
	var out []models.FeeRecord
	if err := q.Order("created_at DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeStudentFees(actor LegacyActor, studentID uint, year int) ([]models.FeeRecord, error) {
	q := s.DB.Where("school_id = ? AND student_id = ?", actor.SchoolID, studentID)
	if year != 0 {
		q = q.Where("year = ?", year)
	}
	var out []models.FeeRecord
	if err := q.Order("year DESC, month DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeUpdateFee(actor LegacyActor, id uint, fields map[string]interface{}) (*models.FeeRecord, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	var fee models.FeeRecord
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&fee).Error; err != nil {
		return nil, ErrNotFound
	}
	if lnHas(fields, "amount") {
		fee.Amount = utils.RoundMoney(lnFloat(fields["amount"]))
	}
	if lnHas(fields, "note") {
		fee.Note = lnStr(fields["note"])
	}
	if lnHas(fields, "dueDate") {
		if d, ok := parseFlexibleDate(lnStr(fields["dueDate"])); ok {
			fee.DueDate = &d
		}
	}
	if lnHas(fields, "paid") {
		fee.Paid = lnBool(fields["paid"])
		if fee.Paid {
			if lnHas(fields, "paidDate") {
				if d, ok := parseFlexibleDate(lnStr(fields["paidDate"])); ok {
					fee.PaidDate = &d
				}
			}
			if fee.PaidDate == nil {
				now := time.Now()
				fee.PaidDate = &now
			}
		} else {
			fee.PaidDate = nil
		}
	} else if lnHas(fields, "paidDate") && fee.Paid {
		if d, ok := parseFlexibleDate(lnStr(fields["paidDate"])); ok {
			fee.PaidDate = &d
		}
	}
	if err := s.DB.Save(&fee).Error; err != nil {
		return nil, err
	}
	return &fee, nil
}

func (s *LegacyNodeService) NodeDeleteFee(actor LegacyActor, id uint) error {
	if !isAdminActor(actor) {
		return ErrForbidden
	}
	var fee models.FeeRecord
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&fee).Error; err != nil {
		return ErrNotFound
	}
	return s.DB.Delete(&fee).Error
}

type FeeStats struct {
	TotalFees    int64   `json:"totalFees"`
	PaidFees     int64   `json:"paidFees"`
	UnpaidFees   int64   `json:"unpaidFees"`
	TotalAmount  float64 `json:"totalAmount"`
	PaidAmount   float64 `json:"paidAmount"`
	UnpaidAmount float64 `json:"unpaidAmount"`
}

func (s *LegacyNodeService) NodeFeeStatistics(actor LegacyActor, month, year int) (FeeStats, error) {
	q := s.DB.Model(&models.FeeRecord{}).Where("school_id = ?", actor.SchoolID)
	if month != 0 {
		q = q.Where("month = ?", month)
	}
	if year != 0 {
		q = q.Where("year = ?", year)
	}
	var st FeeStats
	var rows []struct {
		Amount float64
		Paid   bool
	}
	q.Select("amount, paid").Find(&rows)
	st.TotalFees = int64(len(rows))
	for _, r := range rows {
		st.TotalAmount += r.Amount
		if r.Paid {
			st.PaidFees++
			st.PaidAmount += r.Amount
		} else {
			st.UnpaidFees++
			st.UnpaidAmount += r.Amount
		}
	}
	st.TotalAmount = utils.RoundMoney(st.TotalAmount)
	st.PaidAmount = utils.RoundMoney(st.PaidAmount)
	st.UnpaidAmount = utils.RoundMoney(st.UnpaidAmount)
	return st, nil
}

// ---- Family fees -----------------------------------------------------------

func (s *LegacyNodeService) NodeCreateFamilyFee(actor LegacyActor, fields map[string]interface{}, studentIDs []uint) (*models.FamilyFee, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	familyName := strings.TrimSpace(lnStrField(fields, "familyName"))
	total := utils.RoundMoney(lnFloat(fields["totalAmount"]))
	month := int(lnFloat(fields["month"]))
	year := int(lnFloat(fields["year"]))
	if familyName == "" || total == 0 || month == 0 || year == 0 || len(studentIDs) == 0 {
		return nil, fmt.Errorf("familyName, students, totalAmount, month and year are required")
	}
	if len(studentIDs) > 15 {
		return nil, fmt.Errorf("a family fee can cover at most 15 students")
	}
	for _, sid := range studentIDs {
		st, err := s.studentInSchool(actor.SchoolID, sid)
		if err != nil {
			return nil, fmt.Errorf("student not found: %d", sid)
		}
		if !st.IsActive {
			return nil, ErrStudentInactive
		}
	}
	var dup int64
	s.DB.Model(&models.FamilyFee{}).Where("school_id = ? AND family_name = ? AND month = ? AND year = ?", actor.SchoolID, familyName, month, year).Count(&dup)
	if dup > 0 {
		return nil, ErrConflict
	}
	paidAmt := utils.RoundMoney(lnFloat(fields["paidAmount"]))
	if paidAmt < 0 {
		paidAmt = 0
	}
	if paidAmt > total {
		paidAmt = total
	}
	paid := paidAmt >= total && total > 0
	status := "pending"
	if paid {
		status = "paid"
	} else if paidAmt > 0 {
		status = "partial"
	}
	var dueDate, paidDate *time.Time
	if lnHas(fields, "dueDate") {
		if d, ok := parseFlexibleDate(lnStr(fields["dueDate"])); ok {
			dueDate = &d
		}
	}
	if paidAmt > 0 {
		now := time.Now()
		paidDate = &now
	}
	pm := lnStrField(fields, "paymentMethod")
	if pm == "" {
		pm = "cash"
	}
	uid := actor.User.ID
	ff := models.FamilyFee{
		SchoolID: actor.SchoolID, FamilyName: familyName, Month: month, Year: year,
		TotalAmount: total, PaidAmount: paidAmt, Paid: paid, Status: status,
		DueDate: dueDate, PaidDate: paidDate, Note: lnStrField(fields, "note"),
		PaymentMethod: pm, CreatedBy: &uid,
	}
	if err := s.DB.Create(&ff).Error; err != nil {
		return nil, err
	}
	for _, sid := range studentIDs {
		s.DB.Create(&models.FamilyFeeStudent{FamilyFeeID: ff.ID, StudentID: sid})
	}
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.familyFee.create", "familyFee", idStr(ff.ID), familyName, "")
	return &ff, nil
}

func (s *LegacyNodeService) NodeListFamilyFees(actor LegacyActor, month, year int, paid *bool, familyName string) ([]models.FamilyFee, error) {
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if month != 0 {
		q = q.Where("month = ?", month)
	}
	if year != 0 {
		q = q.Where("year = ?", year)
	}
	if paid != nil {
		q = q.Where("paid = ?", *paid)
	}
	if familyName != "" {
		q = q.Where("LOWER(family_name) LIKE LOWER(?)", "%"+familyName+"%")
	}
	var out []models.FamilyFee
	if err := q.Order("created_at DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeGetFamilyFee(actor LegacyActor, id uint) (*models.FamilyFee, error) {
	var ff models.FamilyFee
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&ff).Error; err != nil {
		return nil, ErrNotFound
	}
	return &ff, nil
}

func (s *LegacyNodeService) NodeUpdateFamilyFee(actor LegacyActor, id uint, fields map[string]interface{}, studentIDs []uint, replaceStudents bool) (*models.FamilyFee, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	ff, err := s.NodeGetFamilyFee(actor, id)
	if err != nil {
		return nil, err
	}
	if lnHas(fields, "familyName") {
		ff.FamilyName = lnStr(fields["familyName"])
	}
	if lnHas(fields, "totalAmount") {
		ff.TotalAmount = utils.RoundMoney(lnFloat(fields["totalAmount"]))
	}
	if lnHas(fields, "paidAmount") {
		ff.PaidAmount = utils.RoundMoney(lnFloat(fields["paidAmount"]))
	}
	if lnHas(fields, "month") {
		ff.Month = int(lnFloat(fields["month"]))
	}
	if lnHas(fields, "year") {
		ff.Year = int(lnFloat(fields["year"]))
	}
	if lnHas(fields, "note") {
		ff.Note = lnStr(fields["note"])
	}
	if lnHas(fields, "paymentMethod") {
		ff.PaymentMethod = lnStr(fields["paymentMethod"])
	}
	if lnHas(fields, "dueDate") {
		if d, ok := parseFlexibleDate(lnStr(fields["dueDate"])); ok {
			ff.DueDate = &d
		}
	}
	if err := s.DB.Save(ff).Error; err != nil {
		return nil, err
	}
	if replaceStudents {
		for _, sid := range studentIDs {
			st, err := s.studentInSchool(actor.SchoolID, sid)
			if err != nil {
				return nil, fmt.Errorf("student not found: %d", sid)
			}
			if !st.IsActive {
				return nil, ErrStudentInactive
			}
		}
		s.DB.Where("family_fee_id = ?", ff.ID).Delete(&models.FamilyFeeStudent{})
		for _, sid := range studentIDs {
			s.DB.Create(&models.FamilyFeeStudent{FamilyFeeID: ff.ID, StudentID: sid})
		}
	}
	return ff, nil
}

func (s *LegacyNodeService) NodeFamilyFeePayment(actor LegacyActor, id uint, fields map[string]interface{}) (*models.FamilyFee, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	ff, err := s.NodeGetFamilyFee(actor, id)
	if err != nil {
		return nil, err
	}
	if lnHas(fields, "paidAmount") {
		ff.PaidAmount = utils.RoundMoney(lnFloat(fields["paidAmount"])) // absolute set, like Node
	}
	ff.Paid = ff.TotalAmount > 0 && ff.PaidAmount >= ff.TotalAmount
	if ff.Paid {
		ff.Status = "paid"
	} else if ff.PaidAmount > 0 {
		ff.Status = "partial"
	} else {
		ff.Status = "pending"
	}
	now := time.Now() // Node sets paidDate on every payment call
	ff.PaidDate = &now
	if lnHas(fields, "paymentMethod") && lnStr(fields["paymentMethod"]) != "" {
		ff.PaymentMethod = lnStr(fields["paymentMethod"])
	}
	if v := lnStrField(fields, "note"); v != "" {
		ff.Note = v
	}
	if err := s.DB.Save(ff).Error; err != nil {
		return nil, err
	}
	return ff, nil
}

func (s *LegacyNodeService) NodeDeleteFamilyFee(actor LegacyActor, id uint) error {
	if !isAdminActor(actor) {
		return ErrForbidden
	}
	ff, err := s.NodeGetFamilyFee(actor, id)
	if err != nil {
		return err
	}
	s.DB.Where("family_fee_id = ?", ff.ID).Delete(&models.FamilyFeeStudent{})
	return s.DB.Delete(ff).Error
}

func (s *LegacyNodeService) NodeFamilyFeeStatistics(actor LegacyActor, month, year int) (map[string]interface{}, error) {
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if month != 0 {
		q = q.Where("month = ?", month)
	}
	if year != 0 {
		q = q.Where("year = ?", year)
	}
	var fees []models.FamilyFee
	if err := q.Find(&fees).Error; err != nil {
		return nil, err
	}
	stats := map[string]interface{}{
		"totalFamilies": 0, "paidFamilies": 0, "unpaidFamilies": 0,
		"totalAmount": 0.0, "paidAmount": 0.0, "unpaidAmount": 0.0,
		"totalStudentsInFamilies": 0, "paymentRate": 0,
	}
	var totalAmt, paidAmt float64
	paidFam, unpaidFam, totalStudents := 0, 0, 0
	for _, f := range fees {
		totalAmt += f.TotalAmount
		if f.PaidAmount > 0 {
			paidAmt += f.PaidAmount
		}
		if f.Paid {
			paidFam++
		} else {
			unpaidFam++
		}
		var n int64
		s.DB.Model(&models.FamilyFeeStudent{}).Where("family_fee_id = ?", f.ID).Count(&n)
		totalStudents += int(n)
	}
	stats["totalFamilies"] = len(fees)
	stats["paidFamilies"] = paidFam
	stats["unpaidFamilies"] = unpaidFam
	stats["totalAmount"] = utils.RoundMoney(totalAmt)
	stats["paidAmount"] = utils.RoundMoney(paidAmt)
	stats["unpaidAmount"] = utils.RoundMoney(totalAmt - paidAmt)
	stats["totalStudentsInFamilies"] = totalStudents
	if totalAmt > 0 {
		stats["paymentRate"] = fmt.Sprintf("%.2f", paidAmt/totalAmt*100)
	}
	return stats, nil
}

func (s *LegacyNodeService) NodeAddFamilyFeeStudent(actor LegacyActor, feeID, studentID uint) (*models.FamilyFee, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	ff, err := s.NodeGetFamilyFee(actor, feeID)
	if err != nil {
		return nil, err
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, ErrNotFound
	}
	if !st.IsActive {
		return nil, ErrStudentInactive
	}
	var n int64
	s.DB.Model(&models.FamilyFeeStudent{}).Where("family_fee_id = ? AND student_id = ?", feeID, studentID).Count(&n)
	if n == 0 {
		s.DB.Create(&models.FamilyFeeStudent{FamilyFeeID: ff.ID, StudentID: studentID})
	}
	return ff, nil
}

func (s *LegacyNodeService) NodeUpdateFamilyFeeStudent(actor LegacyActor, feeID, oldStudentID, newStudentID uint) (*models.FamilyFee, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	ff, err := s.NodeGetFamilyFee(actor, feeID)
	if err != nil {
		return nil, err
	}
	nst, err := s.studentInSchool(actor.SchoolID, newStudentID)
	if err != nil {
		return nil, ErrNotFound
	}
	if !nst.IsActive {
		return nil, ErrStudentInactive
	}
	s.DB.Where("family_fee_id = ? AND student_id = ?", feeID, oldStudentID).Delete(&models.FamilyFeeStudent{})
	s.DB.Where("family_fee_id = ? AND student_id = ?", feeID, newStudentID).FirstOrCreate(&models.FamilyFeeStudent{FamilyFeeID: ff.ID, StudentID: newStudentID})
	return ff, nil
}

func (s *LegacyNodeService) NodeDeleteFamilyFeeStudent(actor LegacyActor, feeID, studentID uint) (*models.FamilyFee, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	ff, err := s.NodeGetFamilyFee(actor, feeID)
	if err != nil {
		return nil, err
	}
	s.DB.Where("family_fee_id = ? AND student_id = ?", feeID, studentID).Delete(&models.FamilyFeeStudent{})
	return ff, nil
}

// ---- Salaries ---------------------------------------------------------------

func computeSalaryTotal(amount, bonus, deductions float64) float64 {
	return utils.RoundMoney(utils.RoundMoney(amount) + utils.RoundMoney(bonus) - utils.RoundMoney(deductions))
}

func (s *LegacyNodeService) NodeCreateSalary(actor LegacyActor, fields map[string]interface{}) (*models.Salary, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	teacherID := lnID(fields, "teacher", "teacherId")
	amount := lnFloat(fields["amount"])
	month := int(lnFloat(fields["month"]))
	year := int(lnFloat(fields["year"]))
	if teacherID == 0 || amount == 0 || month == 0 || year == 0 {
		return nil, fmt.Errorf("teacher, amount, month and year are required")
	}
	var t models.Teacher
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, teacherID).First(&t).Error; err != nil {
		return nil, ErrNotFound
	}
	var dup int64
	s.DB.Model(&models.Salary{}).Where("school_id = ? AND teacher_id = ? AND month = ? AND year = ?", actor.SchoolID, teacherID, month, year).Count(&dup)
	if dup > 0 {
		return nil, ErrConflict
	}
	bonus := lnFloat(fields["bonus"])
	deductions := lnFloat(fields["deductions"])
	uid := actor.User.ID
	sal := models.Salary{
		SchoolID: actor.SchoolID, TeacherID: teacherID,
		Amount: utils.RoundMoney(amount), Bonus: utils.RoundMoney(bonus), Deductions: utils.RoundMoney(deductions),
		TotalAmount: computeSalaryTotal(amount, bonus, deductions),
		Month:       month, Year: year, Paid: false, Note: lnStrField(fields, "note"), CreatedBy: &uid,
	}
	if err := s.DB.Create(&sal).Error; err != nil {
		return nil, err
	}
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.salary.create", "salary", idStr(sal.ID), t.Name, "")
	return &sal, nil
}

func (s *LegacyNodeService) NodeCreateAllSalaries(actor LegacyActor, fields map[string]interface{}) ([]models.Salary, int, int, error) {
	if !isAdminActor(actor) {
		return nil, 0, 0, ErrForbidden
	}
	amount := lnFloat(fields["amount"])
	month := int(lnFloat(fields["month"]))
	year := int(lnFloat(fields["year"]))
	if amount == 0 || month == 0 || year == 0 {
		return nil, 0, 0, fmt.Errorf("amount, month and year are required")
	}
	var teachers []models.Teacher
	s.DB.Where("school_id = ?", actor.SchoolID).Find(&teachers)
	if len(teachers) == 0 {
		return nil, 0, 0, fmt.Errorf("no teachers found")
	}
	bonus := lnFloat(fields["bonus"])
	deductions := lnFloat(fields["deductions"])
	uid := actor.User.ID
	created := []models.Salary{}
	existing := 0
	for _, t := range teachers {
		var dup int64
		s.DB.Model(&models.Salary{}).Where("school_id = ? AND teacher_id = ? AND month = ? AND year = ?", actor.SchoolID, t.ID, month, year).Count(&dup)
		if dup > 0 {
			existing++
			continue
		}
		sal := models.Salary{
			SchoolID: actor.SchoolID, TeacherID: t.ID,
			Amount: utils.RoundMoney(amount), Bonus: utils.RoundMoney(bonus), Deductions: utils.RoundMoney(deductions),
			TotalAmount: computeSalaryTotal(amount, bonus, deductions),
			Month:       month, Year: year, Paid: false, Note: lnStrField(fields, "note"), CreatedBy: &uid,
		}
		if err := s.DB.Create(&sal).Error; err == nil {
			created = append(created, sal)
		}
	}
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.salary.createAll", "salary", "", "", "")
	return created, len(created), existing, nil
}

func (s *LegacyNodeService) NodeListSalaries(actor LegacyActor, month, year int, paid *bool) ([]models.Salary, error) {
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if month != 0 {
		q = q.Where("month = ?", month)
	}
	if year != 0 {
		q = q.Where("year = ?", year)
	}
	if paid != nil {
		q = q.Where("paid = ?", *paid)
	}
	var out []models.Salary
	if err := q.Order("created_at DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeTeacherSalaries(actor LegacyActor, teacherID uint, year int) ([]models.Salary, error) {
	q := s.DB.Where("school_id = ? AND teacher_id = ?", actor.SchoolID, teacherID)
	if year != 0 {
		q = q.Where("year = ?", year)
	}
	var out []models.Salary
	if err := q.Order("year DESC, month DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeTeachersWithSalary(actor LegacyActor, month, year int) ([]map[string]interface{}, error) {
	teachers, err := s.NodeListTeachers(actor)
	if err != nil {
		return nil, err
	}
	out := make([]map[string]interface{}, 0, len(teachers))
	withMonth := month != 0 && year != 0
	for _, t := range teachers {
		v := s.TeacherView(t)
		if withMonth {
			var sal *models.Salary
			var row models.Salary
			if err := s.DB.Where("school_id = ? AND teacher_id = ? AND month = ? AND year = ?", actor.SchoolID, t.ID, month, year).First(&row).Error; err == nil {
				sal = &row
			}
			if sal != nil {
				v["salaryRecord"] = s.SalaryView(*sal)
			} else {
				v["salaryRecord"] = nil
			}
		}
		out = append(out, v)
	}
	return out, nil
}

func (s *LegacyNodeService) NodeUpdateSalary(actor LegacyActor, id uint, fields map[string]interface{}) (*models.Salary, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	var sal models.Salary
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&sal).Error; err != nil {
		return nil, ErrNotFound
	}
	if lnHas(fields, "amount") {
		sal.Amount = utils.RoundMoney(lnFloat(fields["amount"]))
	}
	if lnHas(fields, "bonus") {
		sal.Bonus = utils.RoundMoney(lnFloat(fields["bonus"]))
	}
	if lnHas(fields, "deductions") {
		sal.Deductions = utils.RoundMoney(lnFloat(fields["deductions"]))
	}
	// Always recompute: totalAmount = amount + bonus - deductions.
	sal.TotalAmount = computeSalaryTotal(sal.Amount, sal.Bonus, sal.Deductions)
	if lnHas(fields, "paid") {
		sal.Paid = lnBool(fields["paid"])
		if sal.Paid {
			if lnHas(fields, "paidDate") {
				if d, ok := parseFlexibleDate(lnStr(fields["paidDate"])); ok {
					sal.PaidDate = &d
				}
			}
			if sal.PaidDate == nil {
				now := time.Now()
				sal.PaidDate = &now
			}
		} else {
			sal.PaidDate = nil
		}
	} else if lnHas(fields, "paidDate") && sal.Paid {
		if d, ok := parseFlexibleDate(lnStr(fields["paidDate"])); ok {
			sal.PaidDate = &d
		}
	}
	if lnHas(fields, "note") {
		sal.Note = lnStr(fields["note"])
	}
	if err := s.DB.Save(&sal).Error; err != nil {
		return nil, err
	}
	return &sal, nil
}

func (s *LegacyNodeService) NodeDeleteSalary(actor LegacyActor, id uint) error {
	if !isAdminActor(actor) {
		return ErrForbidden
	}
	var sal models.Salary
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&sal).Error; err != nil {
		return ErrNotFound
	}
	return s.DB.Delete(&sal).Error
}

type SalaryStats struct {
	TotalSalaries  int64   `json:"totalSalaries"`
	PaidSalaries   int64   `json:"paidSalaries"`
	UnpaidSalaries int64   `json:"unpaidSalaries"`
	TotalAmount    float64 `json:"totalAmount"`
	PaidAmount     float64 `json:"paidAmount"`
	UnpaidAmount   float64 `json:"unpaidAmount"`
}

func (s *LegacyNodeService) NodeSalaryStatistics(actor LegacyActor, month, year int) (SalaryStats, error) {
	q := s.DB.Model(&models.Salary{}).Where("school_id = ?", actor.SchoolID)
	if month != 0 {
		q = q.Where("month = ?", month)
	}
	if year != 0 {
		q = q.Where("year = ?", year)
	}
	var st SalaryStats
	var rows []struct {
		TotalAmount float64
		Paid        bool
	}
	q.Select("total_amount, paid").Find(&rows)
	st.TotalSalaries = int64(len(rows))
	for _, r := range rows {
		st.TotalAmount += r.TotalAmount
		if r.Paid {
			st.PaidSalaries++
			st.PaidAmount += r.TotalAmount
		} else {
			st.UnpaidSalaries++
			st.UnpaidAmount += r.TotalAmount
		}
	}
	st.TotalAmount = utils.RoundMoney(st.TotalAmount)
	st.PaidAmount = utils.RoundMoney(st.PaidAmount)
	st.UnpaidAmount = utils.RoundMoney(st.UnpaidAmount)
	return st, nil
}

// ---- Finance ----------------------------------------------------------------

type financeAgg struct {
	Income            float64
	Expenses          float64
	Debt              float64
	PaidFeesCount     int64
	PaidSalariesCount int64
	UnpaidFeesCount   int64
}

// financeAggregates recomputes a month from source rows (fees + salaries),
// mirroring Node's generate-monthly/summary aggregation. Family fees are not
// part of the Node finance aggregates.
func (s *LegacyNodeService) financeAggregates(schoolID uint, month, year int) financeAgg {
	var agg financeAgg
	var fees []models.FeeRecord
	s.DB.Where("school_id = ? AND month = ? AND year = ?", schoolID, month, year).Find(&fees)
	for _, f := range fees {
		if f.Paid {
			agg.Income += f.Amount
			agg.PaidFeesCount++
		} else {
			agg.Debt += f.Amount
			agg.UnpaidFeesCount++
		}
	}
	var sals []models.Salary
	s.DB.Where("school_id = ? AND month = ? AND year = ?", schoolID, month, year).Find(&sals)
	for _, sal := range sals {
		agg.Expenses += sal.TotalAmount
		if sal.Paid {
			agg.PaidSalariesCount++
		}
	}
	agg.Income = utils.RoundMoney(agg.Income)
	agg.Expenses = utils.RoundMoney(agg.Expenses)
	agg.Debt = utils.RoundMoney(agg.Debt)
	return agg
}

func (s *LegacyNodeService) NodeCreateFinance(actor LegacyActor, fields map[string]interface{}) (*models.FinanceRecord, error) {
	if !isOwnerActor(actor) {
		return nil, ErrForbidden
	}
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	d, ok := parseFlexibleDate(lnStrField(fields, "date"))
	if !ok {
		return nil, fmt.Errorf("date is required")
	}
	now := time.Now()
	fr := models.FinanceRecord{
		SchoolID: actor.SchoolID, Date: d,
		Income:   utils.RoundMoney(lnFloat(fields["income"])),
		Expenses: utils.RoundMoney(lnFloat(fields["expenses"])),
		Debt:     utils.RoundMoney(lnFloat(fields["debt"])),
		Month:    int(d.Month()), Year: d.Year(),
		IsAutoGenerated: false, LastUpdated: now,
	}
	if err := s.DB.Create(&fr).Error; err != nil {
		return nil, err
	}
	return &fr, nil
}

func (s *LegacyNodeService) NodeGenerateMonthly(actor LegacyActor, month, year int) (*models.FinanceRecord, bool, error) {
	if !isOwnerActor(actor) {
		return nil, false, ErrForbidden
	}
	if err := s.requireSchool(actor); err != nil {
		return nil, false, err
	}
	if month == 0 || year == 0 {
		return nil, false, fmt.Errorf("month and year are required")
	}
	agg := s.financeAggregates(actor.SchoolID, month, year)
	var existing models.FinanceRecord
	err := s.DB.Where("school_id = ? AND month = ? AND year = ? AND is_auto_generated = ?", actor.SchoolID, month, year, true).First(&existing).Error
	now := time.Now()
	if err == nil {
		existing.Income, existing.Expenses, existing.Debt = agg.Income, agg.Expenses, agg.Debt
		existing.PaidFeesCount = int(agg.PaidFeesCount)
		existing.PaidSalariesCount = int(agg.PaidSalariesCount)
		existing.UnpaidFeesCount = int(agg.UnpaidFeesCount)
		existing.LastUpdated = now
		if err := s.DB.Save(&existing).Error; err != nil {
			return nil, false, err
		}
		return &existing, false, nil
	}
	fr := models.FinanceRecord{
		SchoolID: actor.SchoolID, Date: time.Date(year, time.Month(month), 1, 0, 0, 0, 0, time.UTC),
		Income: agg.Income, Expenses: agg.Expenses, Debt: agg.Debt,
		Month: month, Year: year, IsAutoGenerated: true,
		PaidFeesCount: int(agg.PaidFeesCount), PaidSalariesCount: int(agg.PaidSalariesCount),
		UnpaidFeesCount: int(agg.UnpaidFeesCount), LastUpdated: now,
	}
	if err := s.DB.Create(&fr).Error; err != nil {
		return nil, false, err
	}
	return &fr, true, nil
}

func (s *LegacyNodeService) NodeListFinance(actor LegacyActor) ([]models.FinanceRecord, error) {
	var out []models.FinanceRecord
	if err := s.DB.Where("school_id = ?", actor.SchoolID).Order("created_at DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeGetFinance(actor LegacyActor, id uint) (*models.FinanceRecord, error) {
	var fr models.FinanceRecord
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&fr).Error; err != nil {
		return nil, ErrNotFound
	}
	return &fr, nil
}

func (s *LegacyNodeService) NodeFinanceSummary(actor LegacyActor, month, year int) (map[string]interface{}, error) {
	if month == 0 || year == 0 {
		return nil, fmt.Errorf("month and year are required")
	}
	agg := s.financeAggregates(actor.SchoolID, month, year)
	var manual []models.FinanceRecord
	s.DB.Where("school_id = ? AND month = ? AND year = ? AND is_auto_generated = ?", actor.SchoolID, month, year, false).Order("created_at DESC").Find(&manual)
	manualViews := make([]map[string]interface{}, 0, len(manual))
	for _, m := range manual {
		manualViews = append(manualViews, s.FinanceView(m))
	}
	var auto interface{}
	var autoRow models.FinanceRecord
	if err := s.DB.Where("school_id = ? AND month = ? AND year = ? AND is_auto_generated = ?", actor.SchoolID, month, year, true).First(&autoRow).Error; err == nil {
		auto = s.FinanceView(autoRow)
	}
	return map[string]interface{}{
		"month": month, "year": year,
		"income": agg.Income, "expenses": agg.Expenses, "debt": agg.Debt,
		"paidFeesCount": agg.PaidFeesCount, "paidSalariesCount": agg.PaidSalariesCount,
		"unpaidFeesCount": agg.UnpaidFeesCount,
		"manualFinance":   manualViews, "autoFinance": auto,
		"netProfit": utils.RoundMoney(agg.Income - agg.Expenses),
	}, nil
}

func (s *LegacyNodeService) NodeFinanceYearly(actor LegacyActor, year int) (map[string]interface{}, error) {
	if year == 0 {
		return nil, fmt.Errorf("year is required")
	}
	monthly := make([]map[string]interface{}, 0, 12)
	var totalIncome, totalExpenses, totalDebt float64
	var totalPaidFees, totalPaidSalaries, totalUnpaidFees int64
	for m := 1; m <= 12; m++ {
		agg := s.financeAggregates(actor.SchoolID, m, year)
		monthly = append(monthly, map[string]interface{}{
			"month": m, "income": agg.Income, "expenses": agg.Expenses, "debt": agg.Debt,
			"paidFeesCount": agg.PaidFeesCount, "paidSalariesCount": agg.PaidSalariesCount,
			"unpaidFeesCount": agg.UnpaidFeesCount,
			"netProfit":       utils.RoundMoney(agg.Income - agg.Expenses),
		})
		totalIncome += agg.Income
		totalExpenses += agg.Expenses
		totalDebt += agg.Debt
		totalPaidFees += agg.PaidFeesCount
		totalPaidSalaries += agg.PaidSalariesCount
		totalUnpaidFees += agg.UnpaidFeesCount
	}
	return map[string]interface{}{
		"year": year, "monthlyBreakdown": monthly,
		"totalIncome": utils.RoundMoney(totalIncome), "totalExpenses": utils.RoundMoney(totalExpenses),
		"totalDebt": utils.RoundMoney(totalDebt), "totalPaidFees": totalPaidFees,
		"totalPaidSalaries": totalPaidSalaries, "totalUnpaidFees": totalUnpaidFees,
	}, nil
}

// ---- Halaqas ------------------------------------------------------------------

func (s *LegacyNodeService) halaqaVisible(actor LegacyActor, h models.Halaqa) bool {
	if !isTeacherActor(actor) {
		return true
	}
	return h.OwnerID != nil && *h.OwnerID == actor.User.ID
}

func (s *LegacyNodeService) NodeCreateHalaqa(actor LegacyActor, fields map[string]interface{}) (*models.Halaqa, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	name := strings.TrimSpace(lnStrField(fields, "name"))
	if name == "" {
		return nil, fmt.Errorf("name is required")
	}
	var dup int64
	s.DB.Model(&models.Halaqa{}).Where("school_id = ? AND name = ?", actor.SchoolID, name).Count(&dup)
	if dup > 0 {
		return nil, fmt.Errorf("halaqa with this name already exists")
	}
	var teacherID, classID *uint
	if tid := lnID(fields, "teacher", "teacherId"); tid != 0 {
		teacherID = &tid
	}
	if cid := lnID(fields, "class", "classId"); cid != 0 {
		classID = &cid
	}
	ownerID := actor.User.ID
	if isTeacherActor(actor) {
		prof, _ := s.teacherProfileForActor(actor)
		if prof == nil {
			return nil, ErrForbidden
		}
		teacherID = &prof.ID
	}
	if teacherID != nil {
		var t models.Teacher
		if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, *teacherID).First(&t).Error; err != nil {
			return nil, fmt.Errorf("teacher not found")
		}
	}
	if classID != nil {
		if _, err := s.classInSchool(actor.SchoolID, *classID); err != nil {
			return nil, fmt.Errorf("class not found")
		}
	}
	h := models.Halaqa{SchoolID: actor.SchoolID, Name: name, ClassID: classID, TeacherID: teacherID, OwnerID: &ownerID}
	if err := s.DB.Create(&h).Error; err != nil {
		return nil, err
	}
	s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.halaqa.create", "halaqa", idStr(h.ID), name, "")
	return &h, nil
}

func (s *LegacyNodeService) NodeListHalaqas(actor LegacyActor) ([]models.Halaqa, error) {
	if isTeacherActor(actor) {
		prof, _ := s.teacherProfileForActor(actor)
		if prof == nil {
			return nil, ErrForbidden
		}
	}
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if isTeacherActor(actor) {
		q = q.Where("owner_id = ?", actor.User.ID)
	}
	var out []models.Halaqa
	if err := q.Order("created_at DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeGetHalaqa(actor LegacyActor, id uint) (*models.Halaqa, error) {
	var h models.Halaqa
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&h).Error; err != nil {
		return nil, ErrNotFound
	}
	if !s.halaqaVisible(actor, h) {
		return nil, ErrForbidden
	}
	return &h, nil
}

func (s *LegacyNodeService) NodeSearchHalaqa(actor LegacyActor, name string) (*models.Halaqa, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return nil, fmt.Errorf("name query parameter is required")
	}
	q := s.DB.Where("school_id = ? AND LOWER(name) = LOWER(?)", actor.SchoolID, name)
	if isTeacherActor(actor) {
		q = q.Where("owner_id = ?", actor.User.ID)
	}
	var h models.Halaqa
	if err := q.First(&h).Error; err != nil {
		return nil, ErrNotFound
	}
	return &h, nil
}

func (s *LegacyNodeService) NodeUpdateHalaqa(actor LegacyActor, id uint, fields map[string]interface{}) (*models.Halaqa, error) {
	h, err := s.NodeGetHalaqa(actor, id)
	if err != nil {
		return nil, err
	}
	if v := strings.TrimSpace(lnStrField(fields, "name")); v != "" {
		h.Name = v
	}
	if lnHas(fields, "class") || lnHas(fields, "classId") {
		if cid := lnID(fields, "class", "classId"); cid != 0 {
			h.ClassID = &cid
		}
	}
	if !isTeacherActor(actor) && lnHas(fields, "teacher") || lnHas(fields, "teacherId") {
		if !isTeacherActor(actor) {
			if tid := lnID(fields, "teacher", "teacherId"); tid != 0 {
				h.TeacherID = &tid
			}
		}
	}
	if err := s.DB.Save(h).Error; err != nil {
		return nil, err
	}
	return h, nil
}

func (s *LegacyNodeService) NodeDeleteHalaqa(actor LegacyActor, id uint) error {
	var h models.Halaqa
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&h).Error; err != nil {
		return ErrNotFound
	}
	if isTeacherActor(actor) {
		prof, _ := s.teacherProfileForActor(actor)
		if prof == nil || h.TeacherID == nil || *h.TeacherID != prof.ID {
			return ErrNotFound // Node masks ownership failures as 404 here
		}
	}
	s.DB.Where("halaqa_id = ?", h.ID).Delete(&models.HalaqaStudent{})
	return s.DB.Delete(&h).Error
}

func (s *LegacyNodeService) NodeAddHalaqaStudents(actor LegacyActor, id uint, studentIDs []uint) (*models.Halaqa, error) {
	h, err := s.NodeGetHalaqa(actor, id)
	if err != nil {
		// Teacher non-owner is masked as 404 in Node for student ops.
		if isTeacherActor(actor) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	seen := map[uint]bool{}
	for _, sid := range studentIDs {
		if seen[sid] {
			continue
		}
		seen[sid] = true
		st, err := s.studentInSchool(actor.SchoolID, sid)
		if err != nil {
			continue // silently filtered, like Node
		}
		if !st.IsActive {
			continue
		}
		s.DB.Where("halaqa_id = ? AND student_id = ?", h.ID, sid).FirstOrCreate(&models.HalaqaStudent{HalaqaID: h.ID, StudentID: sid})
	}
	return h, nil
}

func (s *LegacyNodeService) NodeRemoveHalaqaStudent(actor LegacyActor, id, studentID uint) (*models.Halaqa, error) {
	h, err := s.NodeGetHalaqa(actor, id)
	if err != nil {
		if isTeacherActor(actor) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	s.DB.Where("halaqa_id = ? AND student_id = ?", h.ID, studentID).Delete(&models.HalaqaStudent{})
	return h, nil
}

// ---- Daily Quran --------------------------------------------------------------

func (s *LegacyNodeService) dailyQuranDup(schoolID, studentID uint, day time.Time) *models.DailyQuranRecord {
	var d models.DailyQuranRecord
	end := day.Add(24 * time.Hour)
	if err := s.DB.Where("school_id = ? AND student_id = ? AND date >= ? AND date < ?", schoolID, studentID, day, end).First(&d).Error; err != nil {
		return nil
	}
	return &d
}

func (s *LegacyNodeService) NodeCreateDailyQuran(actor LegacyActor, fields map[string]interface{}) (*models.DailyQuranRecord, bool, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, false, err
	}
	studentID := lnID(fields, "student", "studentId")
	status := lnStrField(fields, "status")
	if studentID == 0 || status == "" {
		return nil, false, fmt.Errorf("student and status are required")
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, false, ErrNotFound
	}
	if !st.IsActive {
		return nil, false, ErrStudentInactive
	}
	classID := lnID(fields, "class", "classId")
	if classID == 0 && st.ClassID != nil {
		classID = *st.ClassID
	}
	if classID == 0 {
		return nil, false, fmt.Errorf("class is required (student has no class)")
	}
	if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
		return nil, false, ErrNotFound
	}
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return nil, false, err
	}
	day := time.Now()
	if lnHas(fields, "date") {
		if d, ok := parseFlexibleDate(lnStr(fields["date"])); ok {
			day = d
		}
	}
	dayStart := time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, day.Location())
	if existing := s.dailyQuranDup(actor.SchoolID, studentID, dayStart); existing != nil {
		return existing, true, nil
	}
	cid := classID
	rec := models.DailyQuranRecord{
		SchoolID: actor.SchoolID, StudentID: studentID, ClassID: &cid, Date: dayStart,
		Status: status, Surah: lnStrField(fields, "surah"), FromVerse: lnStrField(fields, "fromVerse"),
		ToVerse: lnStrField(fields, "toVerse"), Notes: lnStrField(fields, "notes"),
	}
	if lnHas(fields, "pages") {
		rec.Pages = lnFloat(fields["pages"])
	}
	if err := s.DB.Create(&rec).Error; err != nil {
		return nil, false, err
	}
	return &rec, false, nil
}

type DailyBulkResult struct {
	Data            []models.DailyQuranRecord
	Summary         map[string]interface{}
	Skipped         []map[string]interface{}
	Errors          []string
	NewSessions     int
	UpdatedSessions int
}

func (s *LegacyNodeService) NodeBulkDailyQuran(actor LegacyActor, fields map[string]interface{}) (*DailyBulkResult, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	classID := lnID(fields, "classId", "class")
	if classID == 0 {
		return nil, fmt.Errorf("classId is required")
	}
	// Node checks teacher assignment before class existence.
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return nil, err
	}
	cls, err := s.classInSchool(actor.SchoolID, classID)
	if err != nil {
		return nil, ErrNotFound
	}
	day := time.Now()
	if lnHas(fields, "date") {
		if d, ok := parseFlexibleDate(lnStr(fields["date"])); ok {
			day = d
		}
	}
	dayStart := time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, day.Location())
	defSurah := lnStrField(fields, "surah")
	defFrom := lnStrField(fields, "fromVerse")
	defTo := lnStrField(fields, "toVerse")
	defNotes := lnStrField(fields, "notes")

	rawStudents, _ := fields["students"].([]interface{})
	res := &DailyBulkResult{Skipped: []map[string]interface{}{}, Errors: []string{}}
	for _, item := range rawStudents {
		m, _ := item.(map[string]interface{})
		if m == nil {
			res.Errors = append(res.Errors, "invalid student entry")
			continue
		}
		sid := lnID(m, "studentId", "student")
		status := lnStrField(m, "status")
		if sid == 0 || status == "" {
			res.Errors = append(res.Errors, "student entry missing studentId/status")
			continue
		}
		st, err := s.studentInSchool(actor.SchoolID, sid)
		if err != nil {
			res.Errors = append(res.Errors, fmt.Sprintf("student not found: %d", sid))
			continue
		}
		if st.ClassID == nil || *st.ClassID != classID {
			res.Errors = append(res.Errors, fmt.Sprintf("student %d is not in this class", sid))
			continue
		}
		if !st.IsActive {
			res.Errors = append(res.Errors, fmt.Sprintf("student %d is deactivated", sid))
			continue
		}
		surah := lnStrField(m, "surah")
		if surah == "" {
			surah = defSurah
		}
		fromV := lnStrField(m, "fromVerse")
		if fromV == "" {
			fromV = defFrom
		}
		toV := lnStrField(m, "toVerse")
		if toV == "" {
			toV = defTo
		}
		notes := lnStrField(m, "notes")
		if notes == "" {
			notes = defNotes
		}
		existing := s.dailyQuranDup(actor.SchoolID, sid, dayStart)
		if existing != nil {
			if existing.Status == status && existing.Surah == surah && existing.FromVerse == fromV && existing.ToVerse == toV && existing.Notes == notes {
				res.Skipped = append(res.Skipped, map[string]interface{}{"student": s.studentSketch(sid), "reason": "Casharka hore u diiwaan gashan yahay"})
				continue
			}
			existing.Status, existing.Surah, existing.FromVerse, existing.ToVerse, existing.Notes = status, surah, fromV, toV, notes
			if err := s.DB.Save(existing).Error; err == nil {
				res.Data = append(res.Data, *existing)
				res.UpdatedSessions++
			}
			continue
		}
		cid := classID
		rec := models.DailyQuranRecord{
			SchoolID: actor.SchoolID, StudentID: sid, ClassID: &cid, Date: dayStart,
			Status: status, Surah: surah, FromVerse: fromV, ToVerse: toV, Notes: notes,
		}
		if err := s.DB.Create(&rec).Error; err == nil {
			res.Data = append(res.Data, rec)
			res.NewSessions++
		}
	}
	res.Summary = map[string]interface{}{
		"date": dayString(dayStart), "class": cls.Name,
		"totalStudents": len(rawStudents), "newSessions": res.NewSessions,
		"updatedSessions": res.UpdatedSessions, "skipped": len(res.Skipped),
		"errors": len(res.Errors),
	}
	return res, nil
}

var somaliWeekdays = []string{"Axad", "Isniin", "Talaado", "Arbaco", "Khamiis", "Jimco", "Sabti"} // Sun..Sat
var somaliMonths = []string{"Janaayo", "Febraayo", "Maarso", "Abriil", "Maayo", "Juun", "Luulyo", "Agoosto", "Sebteembar", "Oktoobar", "Noofembar", "Diseembar"}

func somaliLongDate(t time.Time) string {
	return fmt.Sprintf("%s, %d %s %d", somaliWeekdays[int(t.Weekday())], t.Day(), somaliMonths[int(t.Month())-1], t.Year())
}

func (s *LegacyNodeService) NodeDailyQuranToday(actor LegacyActor, classID uint) ([]models.DailyQuranRecord, string, error) {
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return nil, "", err
	}
	now := time.Now()
	dayStart := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	var out []models.DailyQuranRecord
	if err := s.DB.Where("school_id = ? AND class_id = ? AND date >= ? AND date < ?", actor.SchoolID, classID, dayStart, dayStart.Add(24*time.Hour)).Order("created_at DESC").Find(&out).Error; err != nil {
		return nil, "", err
	}
	return out, dayString(dayStart), nil
}

func (s *LegacyNodeService) NodeDailyQuranClassDate(actor LegacyActor, classID uint, dateStr string) (map[string]interface{}, error) {
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return nil, err
	}
	cls, err := s.classInSchool(actor.SchoolID, classID)
	if err != nil {
		return nil, ErrNotFound
	}
	d, ok := parseFlexibleDate(dateStr)
	if !ok {
		return nil, fmt.Errorf("invalid date")
	}
	dayStart := time.Date(d.Year(), d.Month(), d.Day(), 0, 0, 0, 0, d.Location())
	var sessions []models.DailyQuranRecord
	s.DB.Where("school_id = ? AND class_id = ? AND date >= ? AND date < ?", actor.SchoolID, classID, dayStart, dayStart.Add(24*time.Hour)).Order("created_at DESC").Find(&sessions)
	byStudent := map[uint]models.DailyQuranRecord{}
	sessionViews := make([]map[string]interface{}, 0, len(sessions))
	for _, rec := range sessions {
		byStudent[rec.StudentID] = rec
		sessionViews = append(sessionViews, s.DailyQuranView(rec))
	}
	var roster []models.Student
	s.DB.Where("school_id = ? AND class_id = ?", actor.SchoolID, classID).Order("full_name").Find(&roster)
	attendanceList := make([]map[string]interface{}, 0, len(roster))
	stats := map[string]int{"present": 0, "absent": 0, "gartay": 0, "garanWaayay": 0, "majoogo": 0}
	presentCount := 0
	for _, st := range roster {
		rec, has := byStudent[st.ID]
		entry := map[string]interface{}{
			"student": map[string]interface{}{
				"_id": idStr(st.ID), "fullname": st.FullName, "studentId": idStr(st.ID),
				"fatherNumber": st.FatherNumber, "motherNumber": st.MotherNumber,
			},
			"date": fmt.Sprintf("%sT00:00:00Z", dayString(dayStart)),
		}
		if has {
			entry["_id"] = idStr(rec.ID)
			entry["session"] = s.DailyQuranView(rec)
			entry["status"] = rec.Status
			entry["surah"] = rec.Surah
			entry["fromVerse"] = rec.FromVerse
			entry["toVerse"] = rec.ToVerse
			entry["notes"] = rec.Notes
			entry["createdAt"] = rec.CreatedAt
			entry["updatedAt"] = rec.UpdatedAt
		} else {
			entry["_id"] = fmt.Sprintf("%d-%s", st.ID, dayString(dayStart))
			entry["session"] = nil
			entry["status"] = "majoogo"
			entry["surah"] = ""
			entry["fromVerse"] = ""
			entry["toVerse"] = ""
			entry["notes"] = ""
			entry["createdAt"] = dayStart
			entry["updatedAt"] = dayStart
		}
		entry["present"] = has
		if has {
			presentCount++
		}
		switch entry["status"].(string) {
		case "present":
			stats["present"]++
		case "absent":
			stats["absent"]++
		case "gartay":
			stats["gartay"]++
		case "garan waayay":
			stats["garanWaayay"]++
		case "majoogo":
			stats["majoogo"]++
		}
		attendanceList = append(attendanceList, entry)
	}
	total := float64(len(roster))
	attRate, sucRate := 0.0, 0.0
	if total > 0 {
		attRate = float64(presentCount) / total * 100
	}
	if presentCount > 0 {
		sucRate = float64(stats["gartay"]) / float64(presentCount) * 100
	}
	statistics := map[string]interface{}{
		"total": len(roster), "present": presentCount, "absent": len(roster) - presentCount,
		"gartay": stats["gartay"], "garanWaayay": stats["garanWaayay"], "majoogo": stats["majoogo"],
		"attendanceRate": utils.RoundMoney(attRate), "successRate": utils.RoundMoney(sucRate),
	}
	return map[string]interface{}{
		"class": s.ClassView(cls), "date": dayStart, "formattedDate": somaliLongDate(dayStart),
		"totalStudents": len(roster), "sessions": sessionViews,
		"attendanceList": attendanceList, "statistics": statistics,
	}, nil
}

func (s *LegacyNodeService) NodeDailyQuranStudent(actor LegacyActor, studentID uint, startStr, endStr string) (map[string]interface{}, error) {
	if (startStr == "") != (endStr == "") {
		return nil, fmt.Errorf("startDate and endDate must be provided together")
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, ErrNotFound
	}
	if st.ClassID != nil {
		if err := s.requireTeacherClass(actor, *st.ClassID); err != nil {
			return nil, err
		}
	}
	q := s.DB.Where("school_id = ? AND student_id = ?", actor.SchoolID, studentID)
	rangeApplied := false
	var startD, endD time.Time
	if startStr != "" {
		var ok1, ok2 bool
		startD, ok1 = parseFlexibleDate(startStr)
		endD, ok2 = parseFlexibleDate(endStr)
		if !ok1 || !ok2 {
			return nil, fmt.Errorf("invalid date range")
		}
		rangeApplied = true
		q = q.Where("date >= ? AND date < ?", startD, endD.Add(24*time.Hour))
	}
	var rows []models.DailyQuranRecord
	if err := q.Order("date DESC").Find(&rows).Error; err != nil {
		return nil, err
	}
	data := make([]map[string]interface{}, 0, len(rows))
	passed, failed, absent := 0, 0, 0
	for _, r := range rows {
		switch r.Status {
		case "gartay":
			passed++
		case "garan waayay":
			failed++
		case "majoogo":
			absent++
		}
		v := s.DailyQuranView(r)
		v["date"] = dayString(r.Date)
		v["formattedDate"] = somaliLongDate(r.Date)
		data = append(data, v)
	}
	pct := 0.0
	if len(rows) > 0 {
		pct = utils.RoundMoney(float64(passed) / float64(len(rows)) * 100)
	}
	startOut, endOut := "All", "All"
	if rangeApplied {
		startOut, endOut = dayString(startD), dayString(endD)
	}
	return map[string]interface{}{
		"data":       data,
		"statistics": map[string]interface{}{"total": len(rows), "passed": passed, "failed": failed, "absent": absent, "percentage": pct},
		"filters": map[string]interface{}{
			"studentId": idStr(studentID), "startDate": startOut, "endDate": endOut, "dateRangeApplied": rangeApplied,
		},
	}, nil
}

func (s *LegacyNodeService) NodeUpdateDailyQuran(actor LegacyActor, id uint, fields map[string]interface{}) (*models.DailyQuranRecord, error) {
	var rec models.DailyQuranRecord
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&rec).Error; err != nil {
		return nil, ErrNotFound
	}
	if rec.ClassID != nil {
		if err := s.requireTeacherClass(actor, *rec.ClassID); err != nil {
			return nil, err
		}
	}
	if lnHas(fields, "status") {
		rec.Status = lnStr(fields["status"])
	}
	if lnHas(fields, "date") {
		if d, ok := parseFlexibleDate(lnStr(fields["date"])); ok {
			rec.Date = d
		}
	}
	if lnHas(fields, "surah") {
		rec.Surah = lnStr(fields["surah"])
	}
	if lnHas(fields, "fromVerse") {
		rec.FromVerse = lnStr(fields["fromVerse"])
	}
	if lnHas(fields, "toVerse") {
		rec.ToVerse = lnStr(fields["toVerse"])
	}
	if lnHas(fields, "notes") {
		rec.Notes = lnStr(fields["notes"])
	}
	if err := s.DB.Save(&rec).Error; err != nil {
		return nil, err
	}
	return &rec, nil
}

func (s *LegacyNodeService) NodeDeleteDailyQuran(actor LegacyActor, id uint) error {
	var rec models.DailyQuranRecord
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&rec).Error; err != nil {
		return ErrNotFound
	}
	return s.DB.Delete(&rec).Error
}

func (s *LegacyNodeService) NodeBulkDeleteDailyQuran(actor LegacyActor, ids []uint) (int, int, error) {
	if len(ids) == 0 {
		return 0, 0, fmt.Errorf("ids array is required")
	}
	valid := ids[:0]
	for _, id := range ids {
		if id != 0 {
			valid = append(valid, id)
		}
	}
	if len(valid) == 0 {
		return 0, len(ids), fmt.Errorf("no valid ids provided")
	}
	if isTeacherActor(actor) {
		var rows []models.DailyQuranRecord
		s.DB.Where("school_id = ? AND id IN ?", actor.SchoolID, valid).Find(&rows)
		_, classIDs := s.teacherProfileForActor(actor)
		for _, r := range rows {
			if r.ClassID == nil || !containsID(classIDs, *r.ClassID) {
				return 0, len(ids), ErrForbidden
			}
		}
		if len(rows) != len(valid) {
			return 0, len(ids), ErrForbidden
		}
	}
	res := s.DB.Where("school_id = ? AND id IN ?", actor.SchoolID, valid).Delete(&models.DailyQuranRecord{})
	return int(res.RowsAffected), len(ids), res.Error
}

// ---- Lesson records -----------------------------------------------------------

func marshalJSONValue(v interface{}) string {
	if v == nil {
		return ""
	}
	b, err := json.Marshal(v)
	if err != nil {
		return ""
	}
	return string(b)
}

func (s *LegacyNodeService) NodeCreateQuranLesson(actor LegacyActor, fields map[string]interface{}) (*models.LessonRecord, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	classID := lnID(fields, "classId", "class")
	if classID == 0 {
		return nil, fmt.Errorf("classId is required")
	}
	if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
		return nil, ErrNotFound
	}
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return nil, err
	}
	date := time.Now()
	if lnHas(fields, "date") {
		if d, ok := parseFlexibleDate(lnStr(fields["date"])); ok {
			date = d
		}
	}
	lr := models.LessonRecord{
		SchoolID: actor.SchoolID, Type: "quran", Date: date, ClassID: &classID,
		DailyLessonHint: lnStrField(fields, "dailyLessonHint"), CurrentSurah: lnStrField(fields, "currentSurah"),
		Taxdiid: lnStrField(fields, "taxdiid"), StudentStatus: lnStrField(fields, "studentStatus"),
		Notes:            lnStrField(fields, "notes"),
		TopicsJSON:       marshalJSONValue(fields["topics"]),
		PerformancesJSON: marshalJSONValue(fields["studentPerformances"]),
	}
	if err := s.DB.Create(&lr).Error; err != nil {
		return nil, err
	}
	return &lr, nil
}

func (s *LegacyNodeService) NodeListQuranLessons(actor LegacyActor, classID uint, monthStr, yearStr string) ([]models.LessonRecord, error) {
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return nil, err
	}
	month, err1 := strconv.Atoi(monthStr)
	year, err2 := strconv.Atoi(yearStr)
	if err1 != nil || err2 != nil || month < 1 || month > 12 {
		return []models.LessonRecord{}, nil // Node parity: invalid window yields empty
	}
	start := time.Date(year, time.Month(month), 1, 0, 0, 0, 0, time.UTC)
	end := start.AddDate(0, 1, 0)
	var out []models.LessonRecord
	if err := s.DB.Where("school_id = ? AND type = ? AND class_id = ? AND date >= ? AND date < ?", actor.SchoolID, "quran", classID, start, end).Order("date DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeCreateSubciLesson(actor LegacyActor, fields map[string]interface{}) (*models.LessonRecord, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	halaqaID := lnID(fields, "halaqaId", "halaqa")
	if halaqaID == 0 {
		return nil, fmt.Errorf("halaqaId is required")
	}
	var h models.Halaqa
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, halaqaID).First(&h).Error; err != nil {
		return nil, ErrNotFound
	}
	if isTeacherActor(actor) && (h.OwnerID == nil || *h.OwnerID != actor.User.ID) {
		return nil, ErrForbidden
	}
	// Validate that all students in studentPerformances are active.
	if rawPerfs, ok := fields["studentPerformances"].([]interface{}); ok {
		for _, raw := range rawPerfs {
			perf, _ := raw.(map[string]interface{})
			if perf == nil {
				continue
			}
			sid := lnID(perf, "student", "studentId")
			if sid == 0 {
				continue
			}
			st, err := s.studentInSchool(actor.SchoolID, sid)
			if err != nil {
				return nil, ErrNotFound
			}
			if !st.IsActive {
				return nil, ErrStudentInactive
			}
		}
	}
	date := time.Now()
	if lnHas(fields, "date") {
		d, ok := parseFlexibleDate(lnStr(fields["date"]))
		if !ok {
			return nil, fmt.Errorf("invalid date")
		}
		date = d
	}
	lr := models.LessonRecord{
		SchoolID: actor.SchoolID, Type: "subcis", Date: date, HalaqaID: &halaqaID,
		StartingSurah: lnStrField(fields, "startingSurah"), Taxdiid: lnStrField(fields, "taxdiid"),
		Notes:            lnStrField(fields, "notes"),
		TopicsJSON:       marshalJSONValue(fields["topics"]),
		PerformancesJSON: marshalJSONValue(fields["studentPerformances"]),
	}
	if err := s.DB.Create(&lr).Error; err != nil {
		return nil, err
	}
	return &lr, nil
}

func (s *LegacyNodeService) NodeListHalaqaLessons(actor LegacyActor, halaqaID uint) ([]models.LessonRecord, error) {
	var h models.Halaqa
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, halaqaID).First(&h).Error; err != nil {
		return nil, ErrNotFound
	}
	if isTeacherActor(actor) && (h.OwnerID == nil || *h.OwnerID != actor.User.ID) {
		return nil, ErrForbidden
	}
	var out []models.LessonRecord
	if err := s.DB.Where("school_id = ? AND type = ? AND halaqa_id = ?", actor.SchoolID, "subcis", halaqaID).Order("date DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeUpdateLesson(actor LegacyActor, id uint, fields map[string]interface{}) (*models.LessonRecord, error) {
	var lr models.LessonRecord
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&lr).Error; err != nil {
		return nil, ErrNotFound
	}
	if q, ok := fields["quran"].(map[string]interface{}); ok {
		if lnHas(q, "dailyLessonHint") {
			lr.DailyLessonHint = lnStr(q["dailyLessonHint"])
		}
		if lnHas(q, "currentSurah") {
			lr.CurrentSurah = lnStr(q["currentSurah"])
		}
		if lnHas(q, "taxdiid") {
			lr.Taxdiid = lnStr(q["taxdiid"])
		}
		if lnHas(q, "studentStatus") {
			lr.StudentStatus = lnStr(q["studentStatus"])
		}
		if lnHas(q, "notes") {
			lr.Notes = lnStr(q["notes"])
		}
	}
	if sc, ok := fields["subci"].(map[string]interface{}); ok {
		if lnHas(sc, "startingSurah") {
			lr.StartingSurah = lnStr(sc["startingSurah"])
		}
		if lnHas(sc, "taxdiid") {
			lr.Taxdiid = lnStr(sc["taxdiid"])
		}
		if lnHas(sc, "notes") {
			lr.Notes = lnStr(sc["notes"])
		}
	}
	if lnHas(fields, "dailyLessonHint") {
		lr.DailyLessonHint = lnStr(fields["dailyLessonHint"])
	}
	if lnHas(fields, "currentSurah") {
		lr.CurrentSurah = lnStr(fields["currentSurah"])
	}
	if lnHas(fields, "startingSurah") {
		lr.StartingSurah = lnStr(fields["startingSurah"])
	}
	if lnHas(fields, "taxdiid") {
		lr.Taxdiid = lnStr(fields["taxdiid"])
	}
	if lnHas(fields, "studentStatus") {
		lr.StudentStatus = lnStr(fields["studentStatus"])
	}
	if lnHas(fields, "notes") {
		lr.Notes = lnStr(fields["notes"])
	}
	if lnHas(fields, "date") {
		d, ok := parseFlexibleDate(lnStr(fields["date"]))
		if !ok {
			return nil, fmt.Errorf("invalid date")
		}
		lr.Date = d
	}
	if lnHas(fields, "studentPerformances") {
		lr.PerformancesJSON = marshalJSONValue(fields["studentPerformances"])
	}
	if lnHas(fields, "topics") {
		lr.TopicsJSON = marshalJSONValue(fields["topics"])
	}
	if err := s.DB.Save(&lr).Error; err != nil {
		return nil, err
	}
	return &lr, nil
}

func (s *LegacyNodeService) NodeDeleteLesson(actor LegacyActor, id uint) error {
	var lr models.LessonRecord
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&lr).Error; err != nil {
		return ErrNotFound
	}
	return s.DB.Delete(&lr).Error
}

// ---- Discipline ----------------------------------------------------------------

func (s *LegacyNodeService) NodeCreateDiscipline(actor LegacyActor, fields map[string]interface{}) (*models.DisciplineRecord, error) {
	studentID := lnID(fields, "student", "studentId")
	if studentID == 0 {
		return nil, fmt.Errorf("student is required")
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, ErrNotFound
	}
	if !st.IsActive {
		return nil, ErrStudentInactive
	}
	if st.ClassID != nil {
		if err := s.requireTeacherClass(actor, *st.ClassID); err != nil {
			return nil, err
		}
	}
	date := time.Now()
	if lnHas(fields, "date") {
		if d, ok := parseFlexibleDate(lnStr(fields["date"])); ok {
			date = d
		}
	}
	rec := models.DisciplineRecord{
		SchoolID: actor.SchoolID, StudentID: studentID, Date: date,
		Issue: lnStrField(fields, "issue"), Reason: lnStrField(fields, "reason"),
		Type: lnStrField(fields, "type"), Note: lnStrField(fields, "note"),
	}
	if err := s.DB.Create(&rec).Error; err != nil {
		return nil, err
	}
	return &rec, nil
}

func (s *LegacyNodeService) disciplineQuery(actor LegacyActor) *gorm.DB {
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if isTeacherActor(actor) {
		_, ids := s.teacherProfileForActor(actor)
		q = q.Where("student_id IN (?)", s.DB.Model(&models.Student{}).Select("id").Where("school_id = ? AND class_id IN ?", actor.SchoolID, ids))
	}
	return q
}

func (s *LegacyNodeService) NodeListDiscipline(actor LegacyActor, studentID uint) ([]models.DisciplineRecord, error) {
	q := s.disciplineQuery(actor)
	if studentID != 0 {
		q = q.Where("student_id = ?", studentID)
	}
	var out []models.DisciplineRecord
	if err := q.Order("date DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeGetDiscipline(actor LegacyActor, id uint) (*models.DisciplineRecord, error) {
	var rec models.DisciplineRecord
	if err := s.disciplineQuery(actor).Where("id = ?", id).First(&rec).Error; err != nil {
		return nil, ErrNotFound
	}
	return &rec, nil
}

func (s *LegacyNodeService) NodeUpdateDiscipline(actor LegacyActor, id uint, fields map[string]interface{}) (*models.DisciplineRecord, error) {
	rec, err := s.NodeGetDiscipline(actor, id)
	if err != nil {
		return nil, err
	}
	if lnHas(fields, "student") || lnHas(fields, "studentId") {
		if sid := lnID(fields, "student", "studentId"); sid != 0 {
			nst, err := s.studentInSchool(actor.SchoolID, sid)
			if err != nil {
				return nil, ErrNotFound
			}
			if !nst.IsActive {
				return nil, ErrStudentInactive
			}
			rec.StudentID = sid
		}
	}
	if lnHas(fields, "date") {
		if d, ok := parseFlexibleDate(lnStr(fields["date"])); ok {
			rec.Date = d
		}
	}
	if lnHas(fields, "issue") {
		rec.Issue = lnStr(fields["issue"])
	}
	if lnHas(fields, "reason") {
		rec.Reason = lnStr(fields["reason"])
	}
	if lnHas(fields, "type") {
		rec.Type = lnStr(fields["type"])
	}
	if lnHas(fields, "note") {
		rec.Note = lnStr(fields["note"])
	}
	if err := s.DB.Save(rec).Error; err != nil {
		return nil, err
	}
	return rec, nil
}

func (s *LegacyNodeService) NodeDeleteDiscipline(actor LegacyActor, id uint) error {
	rec, err := s.NodeGetDiscipline(actor, id)
	if err != nil {
		return err
	}
	return s.DB.Delete(rec).Error
}

// ---- Health ---------------------------------------------------------------------

func (s *LegacyNodeService) healthQuery(actor LegacyActor) *gorm.DB {
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if isTeacherActor(actor) {
		_, ids := s.teacherProfileForActor(actor)
		q = q.Where("student_id IN (?)", s.DB.Model(&models.Student{}).Select("id").Where("school_id = ? AND class_id IN ?", actor.SchoolID, ids))
	}
	return q
}

func (s *LegacyNodeService) NodeCreateHealth(actor LegacyActor, fields map[string]interface{}) (*models.HealthRecord, error) {
	studentID := lnID(fields, "student", "studentId")
	if studentID == 0 || !lnHas(fields, "condition") || !lnHas(fields, "treated") {
		return nil, fmt.Errorf("student, date, condition and treated are required")
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, ErrNotFound
	}
	if !st.IsActive {
		return nil, ErrStudentInactive
	}
	if st.ClassID != nil {
		if err := s.requireTeacherClass(actor, *st.ClassID); err != nil {
			return nil, err
		}
	}
	date := time.Now()
	if lnHas(fields, "date") {
		if d, ok := parseFlexibleDate(lnStr(fields["date"])); ok {
			date = d
		}
	}
	notes := lnStrField(fields, "note", "notes")
	rec := models.HealthRecord{
		SchoolID: actor.SchoolID, StudentID: studentID, Date: date,
		Condition: lnStrField(fields, "condition"), Treated: lnBool(fields["treated"]),
		Notes: notes, HealthStatus: "normal",
	}
	if err := s.DB.Create(&rec).Error; err != nil {
		return nil, err
	}
	return &rec, nil
}

func (s *LegacyNodeService) NodeListHealth(actor LegacyActor) ([]models.HealthRecord, error) {
	var out []models.HealthRecord
	if err := s.healthQuery(actor).Order("created_at DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeStudentHealth(actor LegacyActor, studentID uint) ([]models.HealthRecord, error) {
	if _, err := s.studentInSchool(actor.SchoolID, studentID); err != nil {
		return nil, ErrNotFound
	}
	var out []models.HealthRecord
	if err := s.healthQuery(actor).Where("student_id = ?", studentID).Order("created_at DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeUpdateHealth(actor LegacyActor, id uint, fields map[string]interface{}) (*models.HealthRecord, error) {
	var rec models.HealthRecord
	if err := s.healthQuery(actor).Where("id = ?", id).First(&rec).Error; err != nil {
		return nil, ErrNotFound
	}
	if v := lnStrField(fields, "date"); v != "" {
		if d, ok := parseFlexibleDate(v); ok {
			rec.Date = d
		}
	}
	if v := lnStrField(fields, "condition"); v != "" {
		rec.Condition = v
	}
	if lnHas(fields, "treated") {
		rec.Treated = lnBool(fields["treated"])
	}
	if v := lnStrField(fields, "note", "notes"); v != "" {
		rec.Notes = v
	}
	if err := s.DB.Save(&rec).Error; err != nil {
		return nil, err
	}
	return &rec, nil
}

func (s *LegacyNodeService) NodeDeleteHealth(actor LegacyActor, id uint) error {
	var rec models.HealthRecord
	if err := s.healthQuery(actor).Where("id = ?", id).First(&rec).Error; err != nil {
		return ErrNotFound
	}
	return s.DB.Delete(&rec).Error
}

// ---- Teacher attendance ------------------------------------------------------------

func (s *LegacyNodeService) NodeCreateTeacherAttendance(actor LegacyActor, fields map[string]interface{}) (*models.TeacherAttendance, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	teacherID := lnID(fields, "teacher", "teacherId")
	status := lnStrField(fields, "status")
	if teacherID == 0 || status == "" {
		return nil, fmt.Errorf("teacherId and status are required")
	}
	var t models.Teacher
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, teacherID).First(&t).Error; err != nil {
		return nil, ErrNotFound
	}
	date := time.Now()
	if lnHas(fields, "date") {
		if d, ok := parseFlexibleDate(lnStr(fields["date"])); ok {
			date = d
		}
	}
	var dup int64
	s.DB.Model(&models.TeacherAttendance{}).Where("school_id = ? AND teacher_id = ? AND date = ?", actor.SchoolID, teacherID, date).Count(&dup)
	if dup > 0 {
		return nil, ErrConflict
	}
	rec := models.TeacherAttendance{
		SchoolID: actor.SchoolID, TeacherID: teacherID, Date: date, Status: status,
		Note: lnStrField(fields, "note", "notes"),
	}
	if err := s.DB.Create(&rec).Error; err != nil {
		return nil, err
	}
	return &rec, nil
}

func (s *LegacyNodeService) NodeListTeacherAttendance(actor LegacyActor, fromStr, toStr string, teacherID uint) ([]models.TeacherAttendance, error) {
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if teacherID != 0 {
		q = q.Where("teacher_id = ?", teacherID)
	}
	if fromStr != "" {
		if d, ok := parseFlexibleDate(fromStr); ok {
			q = q.Where("date >= ?", d)
		}
	}
	if toStr != "" {
		if d, ok := parseFlexibleDate(toStr); ok {
			q = q.Where("date < ?", d.Add(24*time.Hour))
		}
	}
	var out []models.TeacherAttendance
	if err := q.Order("date DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeTeacherAttendanceByDate(actor LegacyActor, dateStr string, teacherID uint) ([]models.TeacherAttendance, error) {
	d, ok := parseFlexibleDate(dateStr)
	if !ok {
		return nil, fmt.Errorf("date query parameter is required (YYYY-MM-DD)")
	}
	q := s.DB.Where("school_id = ? AND date >= ? AND date < ?", actor.SchoolID, d, d.Add(24*time.Hour))
	if teacherID != 0 {
		q = q.Where("teacher_id = ?", teacherID)
	}
	var out []models.TeacherAttendance
	if err := q.Order("date DESC").Find(&out).Error; err != nil {
		return nil, err
	}
	return out, nil
}

func (s *LegacyNodeService) NodeUpdateTeacherAttendance(actor LegacyActor, id uint, fields map[string]interface{}) (*models.TeacherAttendance, error) {
	if !isAdminActor(actor) {
		return nil, ErrForbidden
	}
	var rec models.TeacherAttendance
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&rec).Error; err != nil {
		return nil, ErrNotFound
	}
	if lnHas(fields, "status") {
		rec.Status = lnStr(fields["status"])
	}
	if v := lnStrField(fields, "note", "notes"); v != "" {
		rec.Note = v
	}
	if err := s.DB.Save(&rec).Error; err != nil {
		return nil, err
	}
	return &rec, nil
}

func (s *LegacyNodeService) NodeDeleteTeacherAttendance(actor LegacyActor, id uint) error {
	if !isAdminActor(actor) {
		return ErrForbidden
	}
	var rec models.TeacherAttendance
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&rec).Error; err != nil {
		return ErrNotFound
	}
	return s.DB.Delete(&rec).Error
}
