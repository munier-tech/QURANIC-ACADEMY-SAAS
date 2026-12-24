package services

import (
	"errors"
	"fmt"
	"sort"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"

	"quranic-academy/models"
)

// ---- Batch C shared helpers ---------------------------------------------------

func (s *LegacyNodeService) lq5RequireAdmin(actor LegacyActor) error {
	if err := s.requireSchool(actor); err != nil {
		return err
	}
	if !isAdminActor(actor) {
		return ErrForbidden
	}
	return nil
}

func lq5PayerLabel(st models.Student) map[string]interface{} {
	phone := st.GuardianPhone
	if phone == "" {
		phone = st.FatherNumber
	}
	if phone == "" {
		phone = st.MotherNumber
	}
	return map[string]interface{}{
		"guardianName": st.GuardianName, "guardianType": st.GuardianType, "guardianPhone": phone,
	}
}

func lq5Arrangement(st models.Student) map[string]interface{} {
	if st.MonthlyFeeExempt {
		return map[string]interface{}{"kind": "exempt", "label": "Ka Dhaaf", "amount": 0.0}
	}
	if st.MonthlyFeeAmount != nil && *st.MonthlyFeeAmount > 0 {
		amt := *st.MonthlyFeeAmount
		return map[string]interface{}{
			"kind": "fixed", "label": "$" + strconv.FormatFloat(amt, 'f', -1, 64) + "/bishii", "amount": lqRound2(amt),
		}
	}
	return map[string]interface{}{"kind": "none", "label": "Fee lama qoondeyn", "amount": 0.0}
}

func (s *LegacyNodeService) lq5Username(userID *uint) string {
	if userID == nil || *userID == 0 {
		return ""
	}
	var u models.User
	if err := s.DB.Select("id, username").First(&u, *userID).Error; err != nil {
		return ""
	}
	return u.Username
}

// ---- monthly fee engine (mirrors Node services/feeEngine.js) -------------------

type lq5Period struct {
	Month, Year int
	Amount      float64
}

func lq5BillablePeriods(st models.Student, now time.Time) []lq5Period {
	if !st.IsActive || st.MonthlyFeeExempt || st.MonthlyFeeAmount == nil || *st.MonthlyFeeAmount <= 0 {
		return nil
	}
	// Start month: effectiveFrom || registrationDate || createdAt
	// (helpers/studentFeeBilling.js order; Go legacy students often lack a
	// registrationDate, so createdAt keeps reconcile useful).
	var startSrc time.Time
	switch {
	case st.MonthlyFeeEffectiveFrom != nil:
		startSrc = *st.MonthlyFeeEffectiveFrom
	case st.RegistrationDate != nil:
		startSrc = *st.RegistrationDate
	default:
		startSrc = st.CreatedAt
	}
	if startSrc.IsZero() {
		return nil
	}
	start := time.Date(startSrc.Year(), startSrc.Month(), 1, 0, 0, 0, 0, startSrc.Location())
	end := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	if st.DeactivatedAt != nil {
		stop := time.Date(st.DeactivatedAt.Year(), st.DeactivatedAt.Month(), 1, 0, 0, 0, 0, st.DeactivatedAt.Location())
		if stop.Before(start) {
			return nil
		}
		if stop.Before(end) {
			end = stop
		}
	}
	out := []lq5Period{}
	cursor := start
	for i := 0; !cursor.After(end) && i < 600; i++ {
		out = append(out, lq5Period{Month: int(cursor.Month()), Year: cursor.Year(), Amount: *st.MonthlyFeeAmount})
		cursor = cursor.AddDate(0, 1, 0)
	}
	return out
}

func (s *LegacyNodeService) lq5SyncStudent(actor LegacyActor, st models.Student, now time.Time) (created int, exempt bool, err error) {
	periods := lq5BillablePeriods(st, now)
	if len(periods) == 0 {
		return 0, true, nil
	}
	for _, p := range periods {
		var count int64
		s.DB.Model(&models.FeeRecord{}).
			Where("school_id = ? AND student_id = ? AND month = ? AND year = ?", actor.SchoolID, st.ID, p.Month, p.Year).
			Count(&count)
		if count > 0 {
			continue
		}
		due := time.Date(p.Year, time.Month(p.Month), 28, 0, 0, 0, 0, now.Location())
		uid := actor.User.ID
		fee := models.FeeRecord{
			SchoolID: actor.SchoolID, StudentID: st.ID, ClassID: st.ClassID,
			Month: p.Month, Year: p.Year, Amount: lqRound2(p.Amount),
			Currency: "USD", ExchangeRate: 1, Status: "pending",
			DueDate: &due, CreatedBy: &uid,
		}
		if err := s.DB.Create(&fee).Error; err != nil {
			return created, false, err
		}
		created++
	}
	return created, false, nil
}

// lq5EffectivePaid is the stored paid amount with the legacy manual-paid
// fallback used by NodeDebtReportRecords (paidAmount==0 && paid -> amount).
func lq5EffectivePaid(fee models.FeeRecord) float64 {
	if fee.PaidAmount == 0 && fee.Paid {
		return fee.Amount
	}
	return fee.PaidAmount
}

func lq5PaymentUsd(p models.FeePayment) float64 {
	if p.AmountUsd > 0 {
		return p.AmountUsd
	}
	if p.Currency == "" || strings.EqualFold(p.Currency, "USD") {
		return p.Amount
	}
	return 0
}

func (s *LegacyNodeService) lq5WaivedForFee(feeID uint) float64 {
	var exs []models.FeeExemption
	s.DB.Where("fee_id = ? AND is_active = ?", feeID, true).Find(&exs)
	sum := 0.0
	for _, e := range exs {
		sum += e.AmountWaived
	}
	return lqRound2(sum)
}

func (s *LegacyNodeService) lq5WaivedForStudentMonth(schoolID, studentID uint, month, year int) float64 {
	var exs []models.FeeExemption
	s.DB.Where("school_id = ? AND student_id = ? AND billing_month = ? AND billing_year = ? AND is_active = ?",
		schoolID, studentID, month, year, true).Find(&exs)
	sum := 0.0
	for _, e := range exs {
		sum += e.AmountWaived
	}
	return lqRound2(sum)
}

// lq5RecalcFee recomputes a fee from its payment ledger (+ waivers), like
// Node recalcFeeFromPayments + the studentFees exemption force-paid step.
// Fees with no payment history at all keep their stored manual amounts.
func (s *LegacyNodeService) lq5RecalcFee(feeID uint) error {
	var fee models.FeeRecord
	if err := s.DB.First(&fee, feeID).Error; err != nil {
		return err
	}
	var payments []models.FeePayment
	s.DB.Where("fee_id = ?", feeID).Find(&payments)
	waived := s.lq5WaivedForFee(feeID)
	var paid float64
	if len(payments) == 0 && waived == 0 {
		paid = lq5EffectivePaid(fee)
	} else {
		for _, p := range payments {
			if !p.IsVoided {
				paid += lq5PaymentUsd(p)
			}
		}
		paid += waived
	}
	capped := lqRound2(paid)
	if capped > fee.Amount {
		capped = lqRound2(fee.Amount)
	}
	if capped < 0 {
		capped = 0
	}
	fee.PaidAmount = capped
	fee.Paid = capped >= fee.Amount && capped > 0
	switch {
	case fee.Paid:
		fee.Status = "paid"
	default:
		if capped > 0 {
			fee.Status = "partial"
		} else {
			fee.Status = "pending"
		}
	}
	if fee.Paid {
		if fee.PaidDate == nil {
			now := time.Now()
			fee.PaidDate = &now
		}
	} else {
		fee.PaidDate = nil
	}
	return s.DB.Save(&fee).Error
}

func (s *LegacyNodeService) lq5ForceFeePaid(feeID uint) error {
	var fee models.FeeRecord
	if err := s.DB.First(&fee, feeID).Error; err != nil {
		return err
	}
	fee.PaidAmount = fee.Amount
	fee.Paid = true
	fee.Status = "paid"
	now := time.Now()
	fee.PaidDate = &now
	return s.DB.Save(&fee).Error
}

func (s *LegacyNodeService) FeePaymentView(p models.FeePayment) map[string]interface{} {
	return map[string]interface{}{
		"_id": idStr(p.ID), "fee": idStrPtr(p.FeeID), "student": idStr(p.StudentID),
		"amount": p.Amount, "currency": p.Currency, "exchangeRate": p.ExchangeRate,
		"amountUsd":             p.AmountUsd,
		"amountAccountCurrency": p.AmountAccountCurrency,
		"date":                  p.Date, "method": p.Method, "note": p.Note,
		"recordedBy":       s.lq5Username(p.RecordedBy),
		"receivingAccount": idStrPtr(p.ReceivingAccount),
		"correctionOf":     idStrPtr(p.CorrectionOf),
		"isVoided":         p.IsVoided, "voidedBy": idStrPtr(p.VoidedBy), "voidNote": p.VoidNote,
		"createdAt": p.CreatedAt, "updatedAt": p.UpdatedAt,
	}
}

func (s *LegacyNodeService) lq5EffectiveRate(schoolID uint, currency string, date time.Time) (*float64, bool) {
	currency = strings.ToUpper(strings.TrimSpace(currency))
	if currency == "USD" || currency == "" {
		r := 1.0
		return &r, true
	}
	var row models.ExchangeRate
	if err := s.DB.Where("school_id = ? AND currency = ? AND effective_date <= ?", schoolID, currency, date).
		Order("effective_date DESC, id DESC").First(&row).Error; err != nil {
		return nil, false
	}
	return &row.RatePerUsd, true
}

// lq5StudentFilter mirrors buildStudentFilter: active students narrowed by
// classId / shift / search text. Returns students + class lookup.
func (s *LegacyNodeService) lq5StudentFilter(actor LegacyActor, q map[string]string) ([]models.Student, map[uint]models.Class) {
	query := s.DB.Where("school_id = ? AND is_active = ?", actor.SchoolID, true)
	if cid := parseUint(q["classId"]); cid != 0 {
		query = query.Where("class_id = ?", cid)
	}
	if shift := strings.TrimSpace(q["shift"]); shift != "" {
		var ids []uint
		s.DB.Model(&models.Class{}).Where("school_id = ? AND shift = ?", actor.SchoolID, shift).Pluck("id", &ids)
		if len(ids) == 0 {
			return []models.Student{}, map[uint]models.Class{}
		}
		query = query.Where("class_id IN ?", ids)
	}
	if term := strings.TrimSpace(firstNonEmpty(q["studentSearch"], q["search"], q["student"])); term != "" {
		like := "%" + term + "%"
		query = query.Where("full_name LIKE ? OR student_code LIKE ? OR guardian_name LIKE ?", like, like, like)
	}
	var students []models.Student
	query.Order("full_name ASC").Find(&students)
	if students == nil {
		students = []models.Student{}
	}
	var classes []models.Class
	s.DB.Where("school_id = ?", actor.SchoolID).Find(&classes)
	byClass := map[uint]models.Class{}
	for _, c := range classes {
		byClass[c.ID] = c
	}
	return students, byClass
}

func firstNonEmpty(vals ...string) string {
	for _, v := range vals {
		if strings.TrimSpace(v) != "" {
			return v
		}
	}
	return ""
}

// lq5FeeQuery mirrors buildFeeFilter.
func (s *LegacyNodeService) lq5FeeQuery(schoolID uint, studentIDs []uint, q map[string]string) *gorm.DB {
	query := s.DB.Where("school_id = ? AND is_voided = ? AND student_id IN ?", schoolID, false, studentIDs)
	yearSet := false
	if raw := strings.TrimSpace(q["month"]); raw != "" {
		if strings.Contains(raw, "-") {
			parts := strings.SplitN(raw, "-", 2)
			if y := parseInt(strings.TrimSpace(parts[0])); y != 0 {
				query = query.Where("year = ?", y)
				yearSet = true
			}
			if m := parseInt(strings.TrimSpace(parts[1])); m != 0 {
				query = query.Where("month = ?", m)
			}
		} else if m := parseInt(raw); m != 0 {
			query = query.Where("month = ?", m)
		}
	}
	if !yearSet {
		if ay := strings.TrimSpace(q["academicYear"]); ay != "" {
			if y := parseInt(ay); y != 0 {
				query = query.Where("year = ?", y)
			}
		}
	}
	applyRange := func(from, to time.Time) {
		query = query.Where("(due_date >= ? AND due_date < ?) OR (created_at >= ? AND created_at < ?)", from, to, from, to)
	}
	if dstr := strings.TrimSpace(q["date"]); dstr != "" {
		if d, ok := parseFlexibleDate(dstr); ok {
			applyRange(d, d.AddDate(0, 0, 1))
		}
	}
	fromStr, toStr := strings.TrimSpace(q["dateFrom"]), strings.TrimSpace(q["dateTo"])
	if fromStr != "" || toStr != "" {
		from := time.Date(1970, 1, 1, 0, 0, 0, 0, time.UTC)
		to := time.Date(2200, 1, 1, 0, 0, 0, 0, time.UTC)
		if fromStr != "" {
			if d, ok := parseFlexibleDate(fromStr); ok {
				from = d
			}
		}
		if toStr != "" {
			if d, ok := parseFlexibleDate(toStr); ok {
				to = d.AddDate(0, 0, 1)
			}
		}
		applyRange(from, to)
	}
	return query
}

func lq5PageParams(q map[string]string, defLimit int) (page, limit int) {
	page = parseInt(q["page"])
	if page < 1 {
		page = 1
	}
	limit = parseInt(q["limit"])
	if limit <= 0 {
		limit = defLimit
	}
	return page, limit
}

func lq5PaginateMaps(rows []map[string]interface{}, page, limit int) (paged []map[string]interface{}, total, totalPages int) {
	total = len(rows)
	totalPages = 0
	if total > 0 {
		totalPages = (total + limit - 1) / limit
	}
	start := (page - 1) * limit
	if start > total {
		start = total
	}
	end := start + limit
	if end > total {
		end = total
	}
	paged = rows[start:end]
	if paged == nil {
		paged = []map[string]interface{}{}
	}
	return paged, total, totalPages
}

func lq5FeeStatusFilter(rows []map[string]interface{}, status string) []map[string]interface{} {
	if status == "" || status == "dhammaan" {
		return rows
	}
	out := []map[string]interface{}{}
	for _, r := range rows {
		st, _ := r["status"].(string)
		remaining := lq5MapFloat(r["remaining"])
		totalFee := lq5MapFloat(r["totalFee"])
		totalPaid := lq5MapFloat(r["totalPaid"])
		totalWaived := lq5MapFloat(r["totalWaived"])
		if totalFee == 0 {
			if v, ok := r["originalFee"]; ok {
				totalFee = lq5MapFloat(v)
			}
		}
		if totalWaived == 0 {
			if v, ok := r["waivedAmount"]; ok {
				totalWaived = lq5MapFloat(v)
			}
		}
		if totalPaid == 0 {
			if v, ok := r["paidAmount"]; ok {
				totalPaid = lq5MapFloat(v)
			}
		}
		ok := false
		switch status {
		case "bixiyey":
			ok = remaining <= 0 && totalFee > 0
		case "qayb_bixin":
			ok = remaining > 0 && totalPaid > 0
		case "aan_bixin":
			ok = totalPaid == 0 && totalWaived == 0 && totalFee > 0
		case "ka_dhaaf":
			ok = totalWaived > 0
		default:
			ok = true
		}
		_ = st
		if ok {
			out = append(out, r)
		}
	}
	return out
}

func lq5MapFloat(v interface{}) float64 {
	switch x := v.(type) {
	case float64:
		return x
	case int:
		return float64(x)
	case int64:
		return float64(x)
	case float32:
		return float64(x)
	}
	return 0
}

func lq5SortFeeRows(rows []map[string]interface{}, sortKey, remainingKey string) {
	periodOf := func(r map[string]interface{}) (int, int) {
		y := int(lq5MapFloat(r["year"]))
		m := int(lq5MapFloat(r["month"]))
		if bm, ok := r["billingMonth"].(string); ok && strings.Contains(bm, "/") {
			parts := strings.Split(bm, "/")
			m = parseInt(strings.TrimSpace(parts[0]))
			y = parseInt(strings.TrimSpace(parts[1]))
		}
		return y, m
	}
	nameOf := func(r map[string]interface{}) string {
		if s, ok := r["fullname"].(string); ok {
			return s
		}
		return ""
	}
	switch sortKey {
	case "bisha_hore":
		sort.SliceStable(rows, func(i, j int) bool {
			yi, mi := periodOf(rows[i])
			yj, mj := periodOf(rows[j])
			if yi != yj {
				return yi < yj
			}
			return mi < mj
		})
	case "daynta_ugu_badan":
		sort.SliceStable(rows, func(i, j int) bool {
			return lq5MapFloat(rows[i][remainingKey]) > lq5MapFloat(rows[j][remainingKey])
		})
	case "daynta_ugu_yar":
		sort.SliceStable(rows, func(i, j int) bool {
			return lq5MapFloat(rows[i][remainingKey]) < lq5MapFloat(rows[j][remainingKey])
		})
	case "arday_a_z":
		sort.SliceStable(rows, func(i, j int) bool { return strings.ToLower(nameOf(rows[i])) < strings.ToLower(nameOf(rows[j])) })
	case "arday_z_a":
		sort.SliceStable(rows, func(i, j int) bool { return strings.ToLower(nameOf(rows[i])) > strings.ToLower(nameOf(rows[j])) })
	case "bisha_cusub", "":
		sort.SliceStable(rows, func(i, j int) bool {
			yi, mi := periodOf(rows[i])
			yj, mj := periodOf(rows[j])
			if yi != yj {
				return yi > yj
			}
			return mi > mj
		})
	}
}

func lq5BillingKey(studentID uint, month, year int) string {
	return fmt.Sprintf("%d:%04d-%02d", studentID, year, month)
}

// ---- A. Student extensions -----------------------------------------------------

func (s *LegacyNodeService) NodeSetStudentActive(actor LegacyActor, id uint, isActive bool) (*models.Student, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	st, err := s.studentInSchool(actor.SchoolID, id)
	if err != nil {
		return nil, ErrNotFound
	}
	st.IsActive = isActive
	if isActive {
		st.DeactivatedAt = nil
	} else {
		now := time.Now()
		st.DeactivatedAt = &now
	}
	if err := s.DB.Save(&st).Error; err != nil {
		return nil, err
	}
	if isActive {
		// Mirror Node: restore syncs missing obligations; failures don't fail the request.
		_, _, _ = s.lq5SyncStudent(actor, st, time.Now())
		if s.Audit != nil {
			s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.student.activate", "student", idStr(id), st.FullName, "")
		}
	} else if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.student.deactivate", "student", idStr(id), st.FullName, "")
	}
	return &st, nil
}

func (s *LegacyNodeService) NodePermanentDeleteStudent(actor LegacyActor, id uint) error {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return err
	}
	st, err := s.studentInSchool(actor.SchoolID, id)
	if err != nil {
		return ErrNotFound
	}
	linked := func(model interface{}, where string, args ...interface{}) bool {
		var n int64
		s.DB.Model(model).Where(where, args...).Count(&n)
		return n > 0
	}
	if linked(&models.FeeRecord{}, "school_id = ? AND student_id = ?", actor.SchoolID, id) ||
		linked(&models.FeePayment{}, "school_id = ? AND student_id = ?", actor.SchoolID, id) ||
		linked(&models.FamilyFeeStudent{}, "student_id = ?", id) ||
		linked(&models.Attendance{}, "school_id = ? AND student_id = ?", actor.SchoolID, id) ||
		linked(&models.Exam{}, "school_id = ? AND student_id = ?", actor.SchoolID, id) ||
		linked(&models.HealthRecord{}, "school_id = ? AND student_id = ?", actor.SchoolID, id) ||
		linked(&models.DisciplineRecord{}, "school_id = ? AND student_id = ?", actor.SchoolID, id) {
		return ErrConflict
	}
	s.DB.Where("school_id = ? AND student_id = ?", actor.SchoolID, id).Delete(&models.StudentSubject{})
	s.DB.Where("student_id = ?", id).Delete(&models.HalaqaStudent{})
	if err := s.DB.Delete(&st).Error; err != nil {
		return err
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.student.permanent_delete", "student", idStr(id), st.FullName, "")
	}
	return nil
}

func (s *LegacyNodeService) NodeTransferStudents(actor LegacyActor, fromClassID, toClassID uint, studentIDs []uint) (int, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return 0, err
	}
	if fromClassID == 0 || toClassID == 0 {
		return 0, fmt.Errorf("Fadlan dooro fasalka hadda iyo fasalka cusub")
	}
	if fromClassID == toClassID {
		return 0, fmt.Errorf("Fasalka cusub ma noqon karo kii hore")
	}
	if len(studentIDs) == 0 {
		return 0, fmt.Errorf("Weli arday lama dooran")
	}
	if _, err := s.classInSchool(actor.SchoolID, fromClassID); err != nil {
		return 0, ErrNotFound
	}
	toCls, err := s.classInSchool(actor.SchoolID, toClassID)
	if err != nil {
		return 0, ErrNotFound
	}
	seen := map[uint]bool{}
	uniq := []uint{}
	for _, sid := range studentIDs {
		if sid != 0 && !seen[sid] {
			seen[sid] = true
			uniq = append(uniq, sid)
		}
	}
	var matched []models.Student
	s.DB.Where("school_id = ? AND class_id = ? AND id IN ?", actor.SchoolID, fromClassID, uniq).Find(&matched)
	if len(matched) == 0 {
		return 0, fmt.Errorf("Ardayda la doortay kuma aha fasalka hadda")
	}
	ids := make([]uint, 0, len(matched))
	for _, st := range matched {
		ids = append(ids, st.ID)
	}
	if err := s.DB.Model(&models.Student{}).Where("school_id = ? AND id IN ?", actor.SchoolID, ids).
		Update("class_id", toClassID).Error; err != nil {
		return 0, err
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.student.transfer", "class", idStr(toClassID), toCls.Name, fmt.Sprint(len(ids)))
	}
	return len(ids), nil
}

func (s *LegacyNodeService) StudentSubjectView(r models.StudentSubject) map[string]interface{} {
	return map[string]interface{}{
		"_id": idStr(r.ID), "student": idStr(r.StudentID), "subject": idStr(r.SubjectID),
		"class": idStrPtr(r.ClassID), "assignedAt": r.AssignedAt, "isActive": r.IsActive,
		"removedAt": r.RemovedAt, "assignedBy": idStrPtr(r.AssignedBy), "note": r.Note,
		"createdAt": r.CreatedAt, "updatedAt": r.UpdatedAt,
	}
}

func (s *LegacyNodeService) NodeReplaceStudentSubjects(actor LegacyActor, studentID uint, subjectIDs []uint) (map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, ErrNotFound
	}
	seen := map[uint]bool{}
	uniq := []uint{}
	for _, sid := range subjectIDs {
		if sid != 0 && !seen[sid] {
			seen[sid] = true
			uniq = append(uniq, sid)
		}
	}
	subjects := []models.Subject{}
	if len(uniq) > 0 {
		s.DB.Where("school_id = ? AND id IN ?", actor.SchoolID, uniq).Find(&subjects)
		if len(subjects) != len(uniq) {
			return nil, ErrValidation
		}
	}
	now := time.Now()
	uid := actor.User.ID
	err = s.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("school_id = ? AND student_id = ?", actor.SchoolID, studentID).Delete(&models.StudentSubject{}).Error; err != nil {
			return err
		}
		for _, sid := range uniq {
			row := models.StudentSubject{
				SchoolID: actor.SchoolID, StudentID: studentID, SubjectID: sid, ClassID: st.ClassID,
				AssignedAt: now, IsActive: true, AssignedBy: &uid,
			}
			if err := tx.Create(&row).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	subViews := make([]map[string]interface{}, 0, len(subjects))
	byID := map[uint]models.Subject{}
	for _, sub := range subjects {
		byID[sub.ID] = sub
	}
	for _, sid := range uniq {
		subViews = append(subViews, s.SubjectView(byID[sid]))
	}
	return map[string]interface{}{
		"student":  s.StudentView(st, nil),
		"subjects": subViews,
	}, nil
}

func (s *LegacyNodeService) lq5SubjectStudentRow(r models.StudentSubject, st models.Student, cls *models.Class, no int, via string) map[string]interface{} {
	className, classLevel := "", ""
	if cls != nil {
		className, classLevel = cls.Name, cls.Level
	} else if r.ClassID != nil {
		var c models.Class
		if err := s.DB.First(&c, *r.ClassID).Error; err == nil {
			className, classLevel = c.Name, c.Level
		}
	}
	var assignedAt interface{}
	if !r.AssignedAt.IsZero() {
		assignedAt = r.AssignedAt
	}
	return map[string]interface{}{
		"no": no, "_id": idStr(r.ID), "studentId": idStr(st.ID), "code": st.StudentCode,
		"fullname": st.FullName, "className": className, "classLevel": classLevel,
		"assignedAt": assignedAt, "isActive": r.IsActive, "studentIsActive": st.IsActive,
		"educationCategory": st.EducationCategory, "via": via,
	}
}

func (s *LegacyNodeService) NodeSubjectStudents(actor LegacyActor, subjectID uint) ([]map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, subjectID).First(&models.Subject{}).Error; err != nil {
		return nil, ErrNotFound
	}
	var regs []models.StudentSubject
	s.DB.Where("school_id = ? AND subject_id = ?", actor.SchoolID, subjectID).
		Order("assigned_at DESC, id DESC").Find(&regs)
	rows := []map[string]interface{}{}
	for _, r := range regs {
		var st models.Student
		if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, r.StudentID).First(&st).Error; err != nil {
			continue
		}
		var cls *models.Class
		if st.ClassID != nil {
			var c models.Class
			if err := s.DB.First(&c, *st.ClassID).Error; err == nil {
				cls = &c
			}
		}
		rows = append(rows, s.lq5SubjectStudentRow(r, st, cls, len(rows)+1, "assignment"))
	}
	return rows, nil
}

func (s *LegacyNodeService) NodeAddSubjectStudents(actor LegacyActor, subjectID uint, studentIDs []uint, classID uint, assignedAt *time.Time) ([]map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	if subjectID == 0 || len(studentIDs) == 0 {
		return nil, ErrValidation
	}
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, subjectID).First(&models.Subject{}).Error; err != nil {
		return nil, ErrNotFound
	}
	if classID != 0 {
		if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
			return nil, ErrNotFound
		}
	}
	seen := map[uint]bool{}
	uniq := []uint{}
	for _, sid := range studentIDs {
		if sid != 0 && !seen[sid] {
			seen[sid] = true
			uniq = append(uniq, sid)
		}
	}
	if len(uniq) == 0 {
		return nil, ErrValidation
	}
	var students []models.Student
	s.DB.Where("school_id = ? AND id IN ?", actor.SchoolID, uniq).Find(&students)
	if len(students) != len(uniq) {
		return nil, ErrNotFound
	}
	when := time.Now()
	if assignedAt != nil {
		when = *assignedAt
	}
	uid := actor.User.ID
	rows := []map[string]interface{}{}
	for _, st := range students {
		if !st.IsActive {
			continue
		}
		clsForAssign := st.ClassID
		if classID != 0 {
			cid := classID
			clsForAssign = &cid
		}
		var reg models.StudentSubject
		err := s.DB.Where("school_id = ? AND student_id = ? AND subject_id = ?", actor.SchoolID, st.ID, subjectID).First(&reg).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			reg = models.StudentSubject{
				SchoolID: actor.SchoolID, StudentID: st.ID, SubjectID: subjectID, ClassID: clsForAssign,
				AssignedAt: when, IsActive: true, AssignedBy: &uid,
			}
			if err := s.DB.Create(&reg).Error; err != nil {
				return nil, err
			}
		} else if err != nil {
			return nil, err
		} else {
			reg.IsActive = true
			reg.RemovedAt = nil
			reg.ClassID = clsForAssign
			if err := s.DB.Save(&reg).Error; err != nil {
				return nil, err
			}
		}
		rows = append(rows, s.lq5SubjectStudentRow(reg, st, nil, len(rows)+1, "assignment"))
	}
	return rows, nil
}

func (s *LegacyNodeService) NodeRemoveSubjectStudent(actor LegacyActor, subjectID, studentID uint) error {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return err
	}
	var reg models.StudentSubject
	err := s.DB.Where("school_id = ? AND student_id = ? AND subject_id = ?", actor.SchoolID, studentID, subjectID).First(&reg).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	now := time.Now()
	reg.IsActive = false
	reg.RemovedAt = &now
	return s.DB.Save(&reg).Error
}

func (s *LegacyNodeService) NodeListSubjectRegistrations(actor LegacyActor, q map[string]string) ([]map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	query := s.DB.Where("school_id = ?", actor.SchoolID)
	if sid := parseUint(q["subject"]); sid != 0 {
		query = query.Where("subject_id = ?", sid)
	}
	if cid := parseUint(q["class"]); cid != 0 {
		query = query.Where("class_id = ?", cid)
	}
	if v, ok := q["isActive"]; ok && v != "" {
		query = query.Where("is_active = ?", v == "true")
	}
	var regs []models.StudentSubject
	query.Order("assigned_at DESC, id DESC").Find(&regs)
	rows := []map[string]interface{}{}
	for _, r := range regs {
		row := map[string]interface{}{
			"_id": idStr(r.ID), "assignedAt": r.AssignedAt, "isActive": r.IsActive,
		}
		var st models.Student
		if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, r.StudentID).First(&st).Error; err == nil {
			row["studentId"] = idStr(st.ID)
			row["code"] = st.StudentCode
			row["fullname"] = st.FullName
			row["studentIsActive"] = st.IsActive
		} else {
			row["studentId"] = idStr(r.StudentID)
			row["code"] = ""
			row["fullname"] = ""
			row["studentIsActive"] = false
		}
		if r.ClassID != nil {
			var c models.Class
			if err := s.DB.First(&c, *r.ClassID).Error; err == nil {
				row["className"] = c.Name
				row["classLevel"] = c.Level
			} else {
				row["className"] = ""
				row["classLevel"] = ""
			}
		} else {
			row["className"] = ""
			row["classLevel"] = ""
		}
		row["subjectId"] = idStr(r.SubjectID)
		var sub models.Subject
		if err := s.DB.First(&sub, r.SubjectID).Error; err == nil {
			row["subjectName"] = sub.Name
		} else {
			row["subjectName"] = ""
		}
		rows = append(rows, row)
	}
	filter := func(term string) {
		if term == "" {
			return
		}
		lt := strings.ToLower(term)
		out := rows[:0]
		for _, r := range rows {
			hay := strings.ToLower(fmt.Sprintf("%v %v %v %v", r["fullname"], r["code"], r["className"], r["subjectName"]))
			if strings.Contains(hay, lt) {
				out = append(out, r)
			}
		}
		rows = out
	}
	filter(q["search"])
	if term := strings.TrimSpace(q["student"]); term != "" {
		lt := strings.ToLower(term)
		out := []map[string]interface{}{}
		for _, r := range rows {
			if strings.Contains(strings.ToLower(fmt.Sprint(r["fullname"])), lt) || strings.Contains(strings.ToLower(fmt.Sprint(r["code"])), lt) {
				out = append(out, r)
			}
		}
		rows = out
	}
	if rows == nil {
		rows = []map[string]interface{}{}
	}
	return rows, nil
}

func (s *LegacyNodeService) NodeToggleRegistrationActive(actor LegacyActor, id uint) (*models.StudentSubject, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	var reg models.StudentSubject
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&reg).Error; err != nil {
		return nil, ErrNotFound
	}
	reg.IsActive = !reg.IsActive
	if reg.IsActive {
		reg.RemovedAt = nil
	} else {
		now := time.Now()
		reg.RemovedAt = &now
	}
	if err := s.DB.Save(&reg).Error; err != nil {
		return nil, err
	}
	return &reg, nil
}

// ---- B. Student finance ---------------------------------------------------------

func (s *LegacyNodeService) lq5ProfilePayment(p models.FeePayment, withFee bool) map[string]interface{} {
	accCur := p.AmountAccountCurrency
	if accCur == 0 {
		accCur = p.Amount
	}
	m := map[string]interface{}{
		"_id": idStr(p.ID), "amount": lqRound2(p.Amount),
		"currency": func() string {
			if p.Currency == "" {
				return "USD"
			}
			return p.Currency
		}(),
		"amountUsd": lqRound2(p.AmountUsd), "amountAccountCurrency": lqRound2(accCur),
		"exchangeRate": p.ExchangeRate, "date": p.Date, "method": p.Method, "note": p.Note,
		"recordedBy": s.lq5Username(p.RecordedBy),
	}
	if withFee {
		m["fee"] = idStrPtr(p.FeeID)
	}
	return m
}

func (s *LegacyNodeService) NodeStudentFinance(actor LegacyActor, studentID uint) (map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, ErrNotFound
	}
	className, classLevel := "", ""
	if st.ClassID != nil {
		var c models.Class
		if err := s.DB.First(&c, *st.ClassID).Error; err == nil {
			className, classLevel = c.Name, c.Level
		}
	}
	var fees []models.FeeRecord
	s.DB.Where("school_id = ? AND student_id = ? AND is_voided = ?", actor.SchoolID, studentID, false).
		Order("year ASC, month ASC").Find(&fees)
	var payments []models.FeePayment
	s.DB.Where("school_id = ? AND student_id = ?", actor.SchoolID, studentID).
		Order("date ASC, id ASC").Find(&payments)
	byFee := map[uint][]map[string]interface{}{}
	for _, p := range payments {
		if p.FeeID == nil {
			continue
		}
		nested := s.lq5ProfilePayment(p, false)
		nested["isVoided"] = p.IsVoided
		nested["correctionOf"] = idStrPtr(p.CorrectionOf)
		byFee[*p.FeeID] = append(byFee[*p.FeeID], nested)
	}
	rows := []map[string]interface{}{}
	totGen, totPaid, totOut := 0.0, 0.0, 0.0
	nPaid, nPartial, nUnpaid := 0, 0, 0
	for i, f := range fees {
		amount := lqRound2(f.Amount)
		paid := lqRound2(lq5EffectivePaid(f))
		remaining := lqRound2(maxF(0, amount-paid))
		status := "unpaid"
		label := "Lama bixin"
		switch {
		case remaining <= 0 && amount > 0:
			status, label = "paid", "La bixiyay"
		case paid > 0:
			status, label = "partial", "Qayb ahaan"
		}
		if status == "paid" {
			nPaid++
		} else if status == "partial" {
			nPartial++
		} else {
			nUnpaid++
		}
		totGen += amount
		totPaid += paid
		totOut += remaining
		payList := byFee[f.ID]
		if payList == nil {
			payList = []map[string]interface{}{}
		}
		rows = append(rows, map[string]interface{}{
			"no": i + 1, "_id": idStr(f.ID), "month": f.Month, "year": f.Year,
			"periodLabel": fmt.Sprintf("%02d/%d", f.Month, f.Year),
			"amount":      amount, "paidAmount": paid, "remaining": remaining,
			"status": status, "statusLabel": label,
			"dueDate": f.DueDate, "paidDate": f.PaidDate, "source": nil,
			"payments": payList,
		})
	}
	topPayments := []map[string]interface{}{}
	for _, p := range payments {
		if !p.IsVoided {
			topPayments = append(topPayments, s.lq5ProfilePayment(p, true))
		}
	}
	student := map[string]interface{}{
		"_id": idStr(st.ID), "fullname": st.FullName, "studentId": st.StudentCode,
		"className": className, "classLevel": classLevel,
		"registrationDate": st.RegistrationDate, "isActive": st.IsActive,
		"educationCategory": st.EducationCategory, "profileImage": st.ProfileImage,
	}
	for k, v := range lq5PayerLabel(st) {
		student[k] = v
	}
	return map[string]interface{}{
		"student":     student,
		"arrangement": lq5Arrangement(st),
		"totals": map[string]interface{}{
			"generated": lqRound2(totGen), "paid": lqRound2(totPaid), "outstanding": lqRound2(totOut),
			"obligations": len(rows), "paidObligations": nPaid,
			"partialObligations": nPartial, "unpaidObligations": nUnpaid,
		},
		"rows": rows, "payments": topPayments,
	}, nil
}

func maxF(a, b float64) float64 {
	if a > b {
		return a
	}
	return b
}

func (s *LegacyNodeService) NodeStudentFinanceDebts(actor LegacyActor, q map[string]string) (map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	students, byClass := s.lq5StudentFilter(actor, q)
	empty := map[string]interface{}{
		"students": []map[string]interface{}{},
		"summary": map[string]interface{}{
			"debtors": 0, "totalFee": 0.0, "totalPaid": 0.0, "totalRemaining": 0.0, "partial": 0, "unpaid": 0,
		},
	}
	if len(students) == 0 {
		return empty, nil
	}
	ids := make([]uint, 0, len(students))
	stuByID := map[uint]models.Student{}
	for _, st := range students {
		ids = append(ids, st.ID)
		stuByID[st.ID] = st
	}
	var fees []models.FeeRecord
	if err := s.lq5FeeQuery(actor.SchoolID, ids, q).Find(&fees).Error; err != nil {
		return nil, err
	}
	type agg struct {
		fee, paid float64
		months    int
	}
	groups := map[uint]*agg{}
	for _, f := range fees {
		g := groups[f.StudentID]
		if g == nil {
			g = &agg{}
			groups[f.StudentID] = g
		}
		g.fee += f.Amount
		g.paid += lq5EffectivePaid(f)
		g.months++
	}
	type rowT struct {
		row map[string]interface{}
		rem float64
	}
	collected := []rowT{}
	for sid, g := range groups {
		rem := g.fee - g.paid
		if rem <= 0 {
			continue
		}
		st := stuByID[sid]
		arr := lq5Arrangement(st)
		className, classLevel, classShift := "", "", ""
		if st.ClassID != nil {
			if c, ok := byClass[*st.ClassID]; ok {
				className, classLevel, classShift = c.Name, c.Level, c.Shift
			}
		}
		status := "unpaid"
		statusLabel := "Lama bixin"
		if g.paid > 0 {
			status, statusLabel = "partial", "Qayb ahaan"
		}
		row := map[string]interface{}{
			"studentId": idStr(st.ID), "code": st.StudentCode, "fullname": st.FullName,
			"className": className, "classLevel": classLevel, "classShift": classShift,
			"monthlyFeeLabel": arr["label"], "monthlyFeeAmount": arr["amount"],
			"arrangement": arr["kind"], "totalFee": lqRound2(g.fee), "totalPaid": lqRound2(g.paid),
			"remaining": lqRound2(maxF(0, rem)), "months": g.months,
			"status": status, "statusLabel": statusLabel, "isActive": st.IsActive,
		}
		for k, v := range lq5PayerLabel(st) {
			row[k] = v
		}
		collected = append(collected, rowT{row: row, rem: lqRound2(maxF(0, rem))})
	}
	sort.SliceStable(collected, func(i, j int) bool { return collected[i].rem > collected[j].rem })
	rows := []map[string]interface{}{}
	totFee, totPaid, totRem := 0.0, 0.0, 0.0
	nPartial, nUnpaid := 0, 0
	for i, c := range collected {
		c.row["no"] = i + 1
		rows = append(rows, c.row)
		totFee += lq5MapFloat(c.row["totalFee"])
		totPaid += lq5MapFloat(c.row["totalPaid"])
		totRem += lq5MapFloat(c.row["remaining"])
		if c.row["status"] == "partial" {
			nPartial++
		} else {
			nUnpaid++
		}
	}
	return map[string]interface{}{
		"students": rows,
		"summary": map[string]interface{}{
			"debtors": len(rows), "totalFee": lqRound2(totFee), "totalPaid": lqRound2(totPaid),
			"totalRemaining": lqRound2(totRem), "partial": nPartial, "unpaid": nUnpaid,
		},
	}, nil
}

func (s *LegacyNodeService) NodeStudentFinanceSummary(actor LegacyActor) (map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	var fees []models.FeeRecord
	s.DB.Where("school_id = ? AND is_voided = ?", actor.SchoolID, false).Find(&fees)
	type agg struct{ fee, paid float64 }
	groups := map[uint]*agg{}
	for _, f := range fees {
		g := groups[f.StudentID]
		if g == nil {
			g = &agg{}
			groups[f.StudentID] = g
		}
		g.fee += f.Amount
		g.paid += lq5EffectivePaid(f)
	}
	var students []models.Student
	s.DB.Where("school_id = ?", actor.SchoolID).Find(&students)
	totExp, totPaid, totOut := 0.0, 0.0, 0.0
	fully, partialN, unpaidN := 0, 0, 0
	for _, g := range groups {
		rem := maxF(0, g.fee-g.paid)
		totExp += g.fee
		totPaid += g.paid
		totOut += rem
		switch {
		case rem <= 0:
			fully++
		case g.paid > 0:
			partialN++
		default:
			unpaidN++
		}
	}
	exempt, activeN, inactiveN := 0, 0, 0
	for _, st := range students {
		if st.MonthlyFeeExempt {
			exempt++
		}
		if st.IsActive {
			activeN++
		} else {
			inactiveN++
		}
	}
	return map[string]interface{}{
		"summary": map[string]interface{}{
			"totalExpected": lqRound2(totExp), "totalPaid": lqRound2(totPaid),
			"totalOutstanding":  lqRound2(totOut),
			"fullyPaidStudents": fully, "partialStudents": partialN, "unpaidStudents": unpaidN,
			"exemptStudents": exempt, "activeStudents": activeN, "inactiveStudents": inactiveN,
		},
	}, nil
}

func (s *LegacyNodeService) NodeReconcileStudentFees(actor LegacyActor, fields map[string]interface{}) (map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	now := time.Now()
	var students []models.Student
	if sid := lnID(fields, "studentId", "student"); sid != 0 {
		st, err := s.studentInSchool(actor.SchoolID, sid)
		if err != nil {
			return nil, ErrNotFound
		}
		students = []models.Student{st}
	} else {
		s.DB.Where("school_id = ? AND is_active = ?", actor.SchoolID, true).Find(&students)
	}
	created, touched, exempt := 0, 0, 0
	for _, st := range students {
		c, ex, err := s.lq5SyncStudent(actor, st, now)
		if err != nil {
			return nil, err
		}
		if ex {
			exempt++
			continue
		}
		if c > 0 {
			touched++
		}
		created += c
	}
	return map[string]interface{}{
		"students": len(students), "studentsTouched": touched, "created": created, "exempt": exempt,
	}, nil
}

func (s *LegacyNodeService) NodeRecordStudentPayment(actor LegacyActor, studentID uint, fields map[string]interface{}) (*models.FeePayment, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	feeID := lnID(fields, "feeId", "fee")
	value := lqRound2(lnFloat(fields["amount"]))
	if studentID == 0 || feeID == 0 || value <= 0 {
		return nil, ErrValidation
	}
	if key := strings.TrimSpace(lnStrField(fields, "idempotencyKey")); key != "" {
		var existing models.FeePayment
		if err := s.DB.Where("school_id = ? AND note = ?", actor.SchoolID, "idempotent:"+key).First(&existing).Error; err == nil {
			return nil, ErrConflict
		}
	}
	if _, err := s.studentInSchool(actor.SchoolID, studentID); err != nil {
		return nil, ErrNotFound
	}
	var fee models.FeeRecord
	if err := s.DB.Where("school_id = ? AND id = ? AND student_id = ?", actor.SchoolID, feeID, studentID).First(&fee).Error; err != nil {
		return nil, ErrNotFound
	}
	if fee.IsVoided {
		return nil, ErrValidation
	}
	currency := strings.ToUpper(firstNonEmpty2(lnStrField(fields, "currency"), "USD"))
	rate := lnFloat(fields["exchangeRate"])
	if lnHas(fields, "exchangeRate") && rate <= 0 {
		return nil, ErrValidation
	}
	if rate <= 0 {
		rate = 1
	}
	var receivingAccount *uint
	if accID := lnID(fields, "receivingAccountId", "receivingAccount"); accID != 0 {
		var acc models.PaymentAccount
		if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, accID).First(&acc).Error; err != nil {
			return nil, ErrNotFound
		}
		if !acc.IsActive {
			return nil, ErrValidation
		}
		if !strings.EqualFold(acc.Currency, currency) {
			return nil, ErrValidation
		}
		receivingAccount = &accID
	}
	remaining := lqRound2(maxF(0, fee.Amount-lq5EffectivePaid(fee)))
	if remaining <= 0 {
		return nil, ErrValidation
	}
	amountUsd := value
	if currency != "USD" {
		amountUsd = lqRound2(value / rate)
	}
	if amountUsd > remaining+0.001 {
		return nil, ErrValidation
	}
	payDate := time.Now()
	if lnHas(fields, "date") {
		if d, ok := parseFlexibleDate(lnStr(fields["date"])); ok {
			payDate = d
		} else {
			return nil, ErrValidation
		}
	}
	uid := actor.User.ID
	note := lnStrField(fields, "note")
	if key := strings.TrimSpace(lnStrField(fields, "idempotencyKey")); key != "" {
		note = "idempotent:" + key
	}
	payment := models.FeePayment{
		SchoolID: actor.SchoolID, FeeID: &feeID, StudentID: studentID,
		Amount: value, Currency: currency, ExchangeRate: rate,
		AmountUsd: amountUsd, AmountAccountCurrency: value,
		Date: payDate, Method: lnStrField(fields, "method"), Note: note,
		RecordedBy: &uid, ReceivingAccount: receivingAccount,
	}
	if err := s.DB.Create(&payment).Error; err != nil {
		return nil, err
	}
	if err := s.lq5RecalcFee(feeID); err != nil {
		return nil, err
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.student_payment.create", "fee_payment", idStr(payment.ID), "", "")
	}
	return &payment, nil
}

func firstNonEmpty2(v, def string) string {
	if strings.TrimSpace(v) == "" {
		return def
	}
	return v
}

func (s *LegacyNodeService) NodeVoidStudentPayment(actor LegacyActor, id uint, note string) error {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return err
	}
	var payment models.FeePayment
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&payment).Error; err != nil {
		return ErrNotFound
	}
	if payment.IsVoided {
		return ErrValidation
	}
	uid := actor.User.ID
	payment.IsVoided = true
	payment.VoidedBy = &uid
	if strings.TrimSpace(note) == "" {
		note = "La tirtiray"
	}
	payment.VoidNote = note
	if err := s.DB.Save(&payment).Error; err != nil {
		return err
	}
	if payment.FeeID != nil {
		return s.lq5RecalcFee(*payment.FeeID)
	}
	return nil
}

// ---- C. StudentFees module -------------------------------------------------------

func (s *LegacyNodeService) NodeStudentFeesClasses(actor LegacyActor) ([]models.Class, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	var classes []models.Class
	if err := s.DB.Where("school_id = ? AND is_active = ?", actor.SchoolID, true).Order("name ASC").Find(&classes).Error; err != nil {
		return nil, err
	}
	if classes == nil {
		classes = []models.Class{}
	}
	return classes, nil
}

func (s *LegacyNodeService) NodeStudentFeesBillingMonths(actor LegacyActor) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	now := time.Now()
	months := []map[string]interface{}{}
	for i := 0; i < 12; i++ {
		base := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location()).AddDate(0, -i, 0)
		y, m := base.Year(), int(base.Month())
		label := fmt.Sprintf("%04d-%02d", y, m)
		months = append(months, map[string]interface{}{
			"value": label, "label": label, "year": y, "month": m,
			"isCurrent": y == now.Year() && m == int(now.Month()),
		})
	}
	return map[string]interface{}{
		"months": months, "current": fmt.Sprintf("%04d-%02d", now.Year(), int(now.Month())),
	}, nil
}

func (s *LegacyNodeService) NodeStudentFeesExchangeRate(actor LegacyActor, currency string) (map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	currency = strings.ToUpper(strings.TrimSpace(currency))
	if currency == "" || currency == "USD" {
		return map[string]interface{}{"rate": 1.0, "currency": "USD", "isUsd": true}, nil
	}
	rate, ok := s.lq5EffectiveRate(actor.SchoolID, currency, time.Now())
	if !ok {
		return nil, ErrNotFound
	}
	return map[string]interface{}{"rate": *rate, "currency": currency, "isUsd": false}, nil
}

func (s *LegacyNodeService) NodeStudentFeesCollection(actor LegacyActor, fields map[string]interface{}) (int, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return 0, err
	}
	month := int(lnFloat(fields["month"]))
	year := int(lnFloat(fields["year"]))
	if month < 1 || month > 12 || year == 0 {
		return 0, ErrValidation
	}
	accID := lnID(fields, "receivingAccountId", "receivingAccount")
	if accID == 0 {
		return 0, ErrValidation
	}
	var acc models.PaymentAccount
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, accID).First(&acc).Error; err != nil {
		return 0, ErrNotFound
	}
	if !acc.IsActive {
		return 0, ErrValidation
	}
	query := s.DB.Where("school_id = ? AND is_active = ?", actor.SchoolID, true)
	if cid := lnID(fields, "classId", "class"); cid != 0 {
		query = query.Where("class_id = ?", cid)
	}
	var students []models.Student
	query.Find(&students)
	created := 0
	for _, st := range students {
		if lq5Arrangement(st)["kind"] != "fixed" {
			continue
		}
		var count int64
		s.DB.Model(&models.FeeRecord{}).
			Where("school_id = ? AND student_id = ? AND month = ? AND year = ?", actor.SchoolID, st.ID, month, year).
			Count(&count)
		if count > 0 {
			continue
		}
		uid := actor.User.ID
		due := time.Date(year, time.Month(month), 28, 0, 0, 0, 0, time.Now().Location())
		fee := models.FeeRecord{
			SchoolID: actor.SchoolID, StudentID: st.ID, ClassID: st.ClassID,
			Month: month, Year: year, Amount: lqRound2(*st.MonthlyFeeAmount),
			Currency: "USD", ExchangeRate: 1, Status: "pending", DueDate: &due, CreatedBy: &uid,
		}
		if err := s.DB.Create(&fee).Error; err != nil {
			return created, err
		}
		created++
	}
	return created, nil
}

func (s *LegacyNodeService) NodeStudentFeesCollectionStudents(actor LegacyActor, q map[string]string) (map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	month := parseInt(q["month"])
	year := parseInt(q["year"])
	if month < 1 || month > 12 || year == 0 {
		return nil, ErrValidation
	}
	students, byClass := s.lq5StudentFilter(actor, q)
	ids := make([]uint, 0, len(students))
	for _, st := range students {
		ids = append(ids, st.ID)
	}
	feeByStudent := map[uint]models.FeeRecord{}
	if len(ids) > 0 {
		var fees []models.FeeRecord
		s.DB.Where("school_id = ? AND is_voided = ? AND month = ? AND year = ? AND student_id IN ?", actor.SchoolID, false, month, year, ids).Find(&fees)
		for _, f := range fees {
			feeByStudent[f.StudentID] = f
		}
	}
	paidByStudent := map[uint]float64{}
	feeIDs := []uint{}
	for _, f := range feeByStudent {
		feeIDs = append(feeIDs, f.ID)
	}
	if len(feeIDs) > 0 {
		var payments []models.FeePayment
		s.DB.Where("school_id = ? AND is_voided = ? AND fee_id IN ?", actor.SchoolID, false, feeIDs).Find(&payments)
		for _, p := range payments {
			paidByStudent[p.StudentID] += lq5PaymentUsd(p)
		}
	}
	waivedByStudent := map[uint]float64{}
	if len(ids) > 0 {
		var exs []models.FeeExemption
		s.DB.Where("school_id = ? AND is_active = ? AND billing_month = ? AND billing_year = ? AND student_id IN ?", actor.SchoolID, true, month, year, ids).Find(&exs)
		for _, e := range exs {
			waivedByStudent[e.StudentID] += e.AmountWaived
		}
	}
	accountCurrency := "USD"
	accountRate := 1.0
	if accID := parseUint(q["receivingAccountId"]); accID != 0 {
		var acc models.PaymentAccount
		if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, accID).First(&acc).Error; err == nil {
			accountCurrency = strings.ToUpper(acc.Currency)
			if accountCurrency != "USD" {
				if r, ok := s.lq5EffectiveRate(actor.SchoolID, accountCurrency, time.Now()); ok && r != nil && *r > 0 {
					accountRate = *r
				}
			}
		}
	}
	toAccount := func(usd float64) float64 { return lqRound2(usd * accountRate) }
	rows := []map[string]interface{}{}
	for _, st := range students {
		fee, hasFee := feeByStudent[st.ID]
		if !hasFee {
			continue
		}
		paidUsd := paidByStudent[st.ID]
		waived := waivedByStudent[st.ID]
		remaining := maxF(0, fee.Amount-paidUsd-waived)
		status, label := "unpaid", "Aan bixin"
		switch {
		case remaining <= 0 && fee.Amount > 0:
			status, label = "paid", "Bixiyay"
		case paidUsd > 0:
			status, label = "partial", "Qayb bixin"
		}
		className, classLevel := "", ""
		if st.ClassID != nil {
			if c, ok := byClass[*st.ClassID]; ok {
				className, classLevel = c.Name, c.Level
			}
		}
		_, hasWaiver := waivedByStudent[st.ID]
		rows = append(rows, map[string]interface{}{
			"_id": idStr(st.ID), "studentId": st.StudentCode, "fullname": st.FullName,
			"className": className, "classLevel": classLevel, "feeId": idStr(fee.ID),
			"billingKey":      lq5BillingKey(st.ID, month, year),
			"amount":          toAccount(fee.Amount),
			"paidAmount":      toAccount(paidUsd),
			"amountWaived":    toAccount(waived),
			"remaining":       toAccount(remaining),
			"remainingUsd":    lqRound2(remaining),
			"status":          status,
			"statusLabel":     label,
			"isExempt":        lq5Arrangement(st)["kind"] == "exempt",
			"hasExemption":    hasWaiver,
			"guardianName":    st.GuardianName,
			"guardianPhone":   st.GuardianPhone,
			"accountCurrency": accountCurrency,
			"accountRate":     accountRate,
		})
	}
	return map[string]interface{}{
		"students": rows,
		"account":  map[string]interface{}{"currency": accountCurrency, "rate": accountRate},
	}, nil
}

func (s *LegacyNodeService) NodeStudentFeesStudentHistory(actor LegacyActor, q map[string]string) (map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	feeID := parseUint(q["feeId"])
	studentID := parseUint(q["studentId"])
	if feeID == 0 || studentID == 0 {
		return nil, ErrValidation
	}
	var fee models.FeeRecord
	if err := s.DB.Where("school_id = ? AND id = ? AND is_voided = ?", actor.SchoolID, feeID, false).First(&fee).Error; err != nil {
		return nil, ErrNotFound
	}
	if fee.StudentID != studentID {
		return nil, ErrValidation
	}
	var payments []models.FeePayment
	s.DB.Where("school_id = ? AND fee_id = ? AND is_voided = ?", actor.SchoolID, feeID, false).Order("date ASC, id ASC").Find(&payments)
	var exs []models.FeeExemption
	s.DB.Where("school_id = ? AND fee_id = ? AND is_active = ?", actor.SchoolID, feeID, true).Find(&exs)
	paidUsd, waivedUsd := 0.0, 0.0
	payViews := []map[string]interface{}{}
	for _, p := range payments {
		paidUsd += lq5PaymentUsd(p)
		payViews = append(payViews, map[string]interface{}{
			"_id": idStr(p.ID), "amount": lqRound2(p.Amount), "currency": p.Currency,
			"amountUsd": lqRound2(p.AmountUsd), "date": p.Date, "note": p.Note,
			"recordedBy": idStrPtr(p.RecordedBy),
		})
	}
	exViews := []map[string]interface{}{}
	for _, e := range exs {
		waivedUsd += e.AmountWaived
		approvedBy := uint(0)
		approvedBy = e.ApprovedBy
		exViews = append(exViews, map[string]interface{}{
			"_id": idStr(e.ID), "amountWaived": lqRound2(e.AmountWaived), "reason": e.Reason,
			"approvedBy": idStrPtr(&approvedBy), "approvedAt": e.ApprovedAt,
		})
	}
	remaining := lqRound2(maxF(0, fee.Amount-paidUsd-waivedUsd))
	return map[string]interface{}{
		"fee": map[string]interface{}{
			"amount": lqRound2(fee.Amount), "paidAmount": lqRound2(lq5EffectivePaid(fee)),
			"status": fee.Status, "month": fee.Month, "year": fee.Year,
			"currency": func() string {
				if fee.Currency == "" {
					return "USD"
				}
				return fee.Currency
			}(),
		},
		"payments": payViews, "exemptions": exViews,
		"remaining": remaining, "remainingUsd": remaining,
	}, nil
}

func (s *LegacyNodeService) NodeStudentFeesCollectionPayment(actor LegacyActor, fields map[string]interface{}) (*models.FeePayment, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	feeID := lnID(fields, "feeId", "fee")
	studentID := lnID(fields, "studentId", "student")
	if feeID == 0 || studentID == 0 {
		return nil, ErrValidation
	}
	var fee models.FeeRecord
	if err := s.DB.Where("school_id = ? AND id = ? AND is_voided = ?", actor.SchoolID, feeID, false).First(&fee).Error; err != nil {
		return nil, ErrNotFound
	}
	if fee.StudentID != studentID {
		return nil, ErrValidation
	}
	accID := lnID(fields, "receivingAccountId", "receivingAccount")
	if accID == 0 {
		return nil, ErrValidation
	}
	var acc models.PaymentAccount
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, accID).First(&acc).Error; err != nil {
		return nil, ErrNotFound
	}
	if !acc.IsActive {
		return nil, ErrValidation
	}
	if _, err := s.studentInSchool(actor.SchoolID, studentID); err != nil {
		return nil, ErrNotFound
	}
	currency := strings.ToUpper(firstNonEmpty2(lnStrField(fields, "currency"), "USD"))
	rate := lnFloat(fields["exchangeRate"])
	amount := lnFloat(fields["amount"])
	var usdAmount float64
	if currency == "USD" {
		usdAmount = lqRound2(amount)
	} else {
		if rate <= 0 {
			return nil, ErrValidation
		}
		usdAmount = lqRound2(amount / rate)
	}
	if usdAmount <= 0 {
		return nil, ErrValidation
	}
	var existing []models.FeePayment
	s.DB.Where("school_id = ? AND fee_id = ? AND is_voided = ?", actor.SchoolID, feeID, false).Find(&existing)
	paidUsd := 0.0
	for _, p := range existing {
		paidUsd += lq5PaymentUsd(p)
	}
	waived := s.lq5WaivedForStudentMonth(actor.SchoolID, studentID, fee.Month, fee.Year)
	remaining := lqRound2(maxF(0, fee.Amount-paidUsd-waived))
	if usdAmount > remaining+0.001 {
		return nil, ErrValidation
	}
	nativeAmount := usdAmount
	if !strings.EqualFold(acc.Currency, "USD") {
		effRate := rate
		if effRate <= 0 {
			if r, ok := s.lq5EffectiveRate(actor.SchoolID, acc.Currency, time.Now()); ok {
				effRate = *r
			}
		}
		nativeAmount = lqRound2(usdAmount * effRate)
	}
	payDate := time.Now()
	if lnHas(fields, "paymentDate") {
		if d, ok := parseFlexibleDate(lnStr(fields["paymentDate"])); ok {
			payDate = d
		}
	} else if lnHas(fields, "date") {
		if d, ok := parseFlexibleDate(lnStr(fields["date"])); ok {
			payDate = d
		}
	}
	uid := actor.User.ID
	payment := models.FeePayment{
		SchoolID: actor.SchoolID, FeeID: &feeID, StudentID: studentID,
		Amount: nativeAmount, Currency: acc.Currency, ExchangeRate: rate,
		AmountUsd: usdAmount, AmountAccountCurrency: nativeAmount,
		Date: payDate, Method: lnStrField(fields, "method"), Note: lnStrField(fields, "note"),
		RecordedBy: &uid, ReceivingAccount: &accID,
	}
	if err := s.DB.Create(&payment).Error; err != nil {
		return nil, err
	}
	if err := s.lq5RecalcFee(feeID); err != nil {
		return nil, err
	}
	if lnBool(fields["isExempt"]) && remaining-usdAmount > 0 {
		waive := lqRound2(remaining - usdAmount)
		reason := firstNonEmpty2(lnStrField(fields, "exemptionReason"), "Baaqiga bishan looga dhaafay")
		ex := models.FeeExemption{
			SchoolID: actor.SchoolID, StudentID: studentID, FeeID: &feeID,
			BillingMonth: fee.Month, BillingYear: fee.Year,
			OriginalAmount: fee.Amount, AmountWaived: waive,
			Reason: reason, ApprovedBy: uid, ApprovedAt: time.Now(), IsActive: true,
		}
		if err := s.DB.Create(&ex).Error; err != nil {
			return nil, err
		}
		if err := s.lq5RecalcFee(feeID); err != nil {
			return nil, err
		}
		if err := s.lq5ForceFeePaid(feeID); err != nil {
			return nil, err
		}
	}
	return &payment, nil
}

func (s *LegacyNodeService) NodeStudentFeesCollectionExemption(actor LegacyActor, fields map[string]interface{}) error {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return err
	}
	feeID := lnID(fields, "feeId", "fee")
	studentID := lnID(fields, "studentId", "student")
	if feeID == 0 || studentID == 0 {
		return ErrValidation
	}
	var fee models.FeeRecord
	if err := s.DB.Where("school_id = ? AND id = ? AND is_voided = ?", actor.SchoolID, feeID, false).First(&fee).Error; err != nil {
		return ErrNotFound
	}
	if fee.StudentID != studentID {
		return ErrValidation
	}
	var existing int64
	s.DB.Model(&models.FeeExemption{}).
		Where("school_id = ? AND student_id = ? AND billing_month = ? AND billing_year = ? AND is_active = ?",
			actor.SchoolID, studentID, fee.Month, fee.Year, true).Count(&existing)
	if existing > 0 {
		return ErrValidation
	}
	remainingUsd := lqRound2(maxF(0, fee.Amount-lq5EffectivePaid(fee)))
	var waiveUsd float64
	if !lnHas(fields, "amountWaived") || lnStr(fields["amountWaived"]) == "" {
		waiveUsd = remainingUsd
	} else {
		raw := lnFloat(fields["amountWaived"])
		currency := strings.ToUpper(firstNonEmpty2(lnStrField(fields, "currency"), "USD"))
		if currency == "USD" {
			waiveUsd = lqRound2(raw)
		} else {
			rate := lnFloat(fields["exchangeRate"])
			if rate <= 0 {
				if r, ok := s.lq5EffectiveRate(actor.SchoolID, currency, time.Now()); ok && r != nil {
					rate = *r
				}
			}
			if rate <= 0 {
				rate = 1
			}
			waiveUsd = lqRound2(raw / rate)
		}
	}
	if waiveUsd <= 0 || waiveUsd > remainingUsd+0.001 {
		return ErrValidation
	}
	uid := actor.User.ID
	reason := firstNonEmpty2(lnStrField(fields, "reason"), "Baaqiga bishan looga dhaafay")
	ex := models.FeeExemption{
		SchoolID: actor.SchoolID, StudentID: studentID, FeeID: &feeID,
		BillingMonth: fee.Month, BillingYear: fee.Year,
		OriginalAmount: fee.Amount, AmountWaived: waiveUsd,
		Reason: reason, ApprovedBy: uid, ApprovedAt: time.Now(), IsActive: true,
	}
	if err := s.DB.Create(&ex).Error; err != nil {
		return err
	}
	if err := s.lq5RecalcFee(feeID); err != nil {
		return err
	}
	return s.lq5ForceFeePaid(feeID)
}

func (s *LegacyNodeService) lq5FeeAggregates(schoolID uint, studentIDs []uint, q map[string]string) (fees []models.FeeRecord, paysByStudent, paysByFee, waivedByStudent, waivedByFee map[uint]float64) {
	paysByStudent = map[uint]float64{}
	paysByFee = map[uint]float64{}
	waivedByStudent = map[uint]float64{}
	waivedByFee = map[uint]float64{}
	if len(studentIDs) == 0 {
		return nil, paysByStudent, paysByFee, waivedByStudent, waivedByFee
	}
	s.lq5FeeQuery(schoolID, studentIDs, q).Find(&fees)
	var payments []models.FeePayment
	s.DB.Where("school_id = ? AND is_voided = ? AND student_id IN ?", schoolID, false, studentIDs).Find(&payments)
	for _, p := range payments {
		usd := lq5PaymentUsd(p)
		paysByStudent[p.StudentID] += usd
		if p.FeeID != nil {
			paysByFee[*p.FeeID] += usd
		}
	}
	var exs []models.FeeExemption
	s.DB.Where("school_id = ? AND is_active = ? AND student_id IN ?", schoolID, true, studentIDs).Find(&exs)
	for _, e := range exs {
		waivedByStudent[e.StudentID] += e.AmountWaived
		if e.FeeID != nil {
			waivedByFee[*e.FeeID] += e.AmountWaived
		}
	}
	return fees, paysByStudent, paysByFee, waivedByStudent, waivedByFee
}

func (s *LegacyNodeService) NodeStudentFeesSearch(actor LegacyActor, q map[string]string) (map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	students, byClass := s.lq5StudentFilter(actor, q)
	page, limit := lq5PageParams(q, 50)
	if len(students) == 0 {
		return map[string]interface{}{"students": []map[string]interface{}{}, "total": 0, "page": page, "totalPages": 0}, nil
	}
	ids := make([]uint, 0, len(students))
	for _, st := range students {
		ids = append(ids, st.ID)
	}
	fees, paysByStudent, _, waivedByStudent, _ := s.lq5FeeAggregates(actor.SchoolID, ids, q)
	feeByStudent := map[uint][]models.FeeRecord{}
	for _, f := range fees {
		feeByStudent[f.StudentID] = append(feeByStudent[f.StudentID], f)
	}
	rows := []map[string]interface{}{}
	for _, st := range students {
		arr := lq5Arrangement(st)
		if arr["kind"] == "exempt" {
			continue
		}
		totalFee := 0.0
		for _, f := range feeByStudent[st.ID] {
			totalFee += f.Amount
		}
		totalPaid := paysByStudent[st.ID]
		totalWaived := waivedByStudent[st.ID]
		remaining := maxF(0, totalFee-totalPaid-totalWaived)
		status, label := "aan_bixin", "Aan bixin"
		switch {
		case remaining <= 0 && totalFee > 0:
			status, label = "bixiyey", "Bixiyay"
		case totalPaid > 0:
			status, label = "qayb_bixin", "Qayb bixin"
		case totalWaived > 0:
			status, label = "ka_dhaaf", "Ka dhaaf"
		}
		className, classLevel, classShift := "", "", ""
		if st.ClassID != nil {
			if c, ok := byClass[*st.ClassID]; ok {
				className, classLevel, classShift = c.Name, c.Level, c.Shift
			}
		}
		rows = append(rows, map[string]interface{}{
			"_id": idStr(st.ID), "studentId": st.StudentCode, "fullname": st.FullName,
			"className": className, "classLevel": classLevel, "classShift": classShift,
			"totalFee": lqRound2(totalFee), "totalPaid": lqRound2(totalPaid),
			"totalWaived": lqRound2(totalWaived), "remaining": lqRound2(remaining),
			"status": status, "statusLabel": label,
			"guardianName": st.GuardianName, "guardianPhone": st.GuardianPhone,
			"monthlyFeeLabel": arr["label"], "monthlyFeeAmount": arr["amount"],
		})
	}
	if q["debtOnly"] == "true" || q["balanceOnly"] == "true" {
		filtered := []map[string]interface{}{}
		for _, r := range rows {
			if lq5MapFloat(r["remaining"]) > 0 {
				filtered = append(filtered, r)
			}
		}
		rows = filtered
	}
	rows = lq5FeeStatusFilter(rows, q["status"])
	lq5SortFeeRows(rows, q["sort"], "remaining")
	paged, total, totalPages := lq5PaginateMaps(rows, page, limit)
	return map[string]interface{}{"students": paged, "total": total, "page": page, "totalPages": totalPages}, nil
}

func (s *LegacyNodeService) NodeStudentFeesSummary(actor LegacyActor, q map[string]string) (map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	students, _ := s.lq5StudentFilter(actor, q)
	if len(students) == 0 {
		return map[string]interface{}{"summary": map[string]interface{}{
			"totalExpected": 0.0, "totalPaid": 0.0, "totalOutstanding": 0.0,
			"currentMonthWaived": 0.0, "totalWaived": 0.0, "totalDebt": 0.0,
			"totalStudents": 0, "paidStudents": 0, "partialStudents": 0, "unpaidStudents": 0,
		}}, nil
	}
	ids := make([]uint, 0, len(students))
	for _, st := range students {
		ids = append(ids, st.ID)
	}
	fees, paysByStudent, _, waivedByStudent, _ := s.lq5FeeAggregates(actor.SchoolID, ids, q)
	feeByStudent := map[uint]float64{}
	for _, f := range fees {
		feeByStudent[f.StudentID] += f.Amount
	}
	stuByID := map[uint]models.Student{}
	for _, st := range students {
		stuByID[st.ID] = st
	}
	now := time.Now()
	totExp, totPaid, totOut, totWaived, curWaived := 0.0, 0.0, 0.0, 0.0, 0.0
	paidN, partialN, unpaidN := 0, 0, 0
	var exs []models.FeeExemption
	s.DB.Where("school_id = ? AND is_active = ? AND student_id IN ?", actor.SchoolID, true, ids).Find(&exs)
	curWaivedByStudent := map[uint]float64{}
	for _, e := range exs {
		if e.BillingMonth == int(now.Month()) && e.BillingYear == now.Year() {
			curWaivedByStudent[e.StudentID] += e.AmountWaived
		}
	}
	for _, st := range students {
		if lq5Arrangement(st)["kind"] == "exempt" {
			continue
		}
		tf := feeByStudent[st.ID]
		tp := paysByStudent[st.ID]
		tw := waivedByStudent[st.ID]
		rem := maxF(0, tf-tp-tw)
		totExp += tf
		totPaid += tp
		totOut += rem
		totWaived += tw
		curWaived += curWaivedByStudent[st.ID]
		switch {
		case rem <= 0 && tf > 0:
			paidN++
		case tp > 0:
			partialN++
		default:
			unpaidN++
		}
	}
	return map[string]interface{}{"summary": map[string]interface{}{
		"totalExpected": lqRound2(totExp), "totalPaid": lqRound2(totPaid),
		"totalOutstanding": lqRound2(totOut), "currentMonthWaived": lqRound2(curWaived),
		"totalWaived": lqRound2(totWaived), "totalDebt": lqRound2(totOut),
		"totalStudents": len(students), "paidStudents": paidN,
		"partialStudents": partialN, "unpaidStudents": unpaidN,
	}}, nil
}

func (s *LegacyNodeService) NodeStudentFeesReport(actor LegacyActor, q map[string]string) (map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	students, byClass := s.lq5StudentFilter(actor, q)
	page, limit := lq5PageParams(q, 100)
	if len(students) == 0 {
		return map[string]interface{}{"rows": []map[string]interface{}{}, "total": 0, "page": page, "totalPages": 0}, nil
	}
	ids := make([]uint, 0, len(students))
	for _, st := range students {
		ids = append(ids, st.ID)
	}
	fees, _, paysByFee, _, waivedByFee := s.lq5FeeAggregates(actor.SchoolID, ids, q)
	stuByID := map[uint]models.Student{}
	for _, st := range students {
		stuByID[st.ID] = st
	}
	feeByStudent := map[uint][]models.FeeRecord{}
	for _, f := range fees {
		feeByStudent[f.StudentID] = append(feeByStudent[f.StudentID], f)
	}
	rows := []map[string]interface{}{}
	no := 0
	for _, st := range students {
		if lq5Arrangement(st)["kind"] == "exempt" {
			continue
		}
		className, classLevel := "", ""
		if st.ClassID != nil {
			if c, ok := byClass[*st.ClassID]; ok {
				className, classLevel = c.Name, c.Level
			}
		}
		for _, fee := range feeByStudent[st.ID] {
			_ = stuByID
			paid := paysByFee[fee.ID]
			waived := waivedByFee[fee.ID]
			remaining := maxF(0, fee.Amount-paid-waived)
			status, label := "aan_bixin", "Aan la bixin"
			switch {
			case remaining <= 0 && fee.Amount > 0:
				status, label = "bixiyey", "Bixiyay"
			case paid > 0:
				status, label = "qayb_bixin", "Qayb bixin"
			case waived > 0:
				status, label = "ka_dhaaf", "Ka dhaaf"
			}
			if want := q["status"]; want != "" && want != "dhammaan" && want != status {
				continue
			}
			no++
			rows = append(rows, map[string]interface{}{
				"no": no, "_id": idStr(fee.ID), "studentId": idStr(st.ID),
				"studentCode": st.StudentCode, "fullname": st.FullName,
				"guardianName": st.GuardianName, "guardianPhone": st.GuardianPhone,
				"billingMonth": fmt.Sprintf("%02d/%d", fee.Month, fee.Year),
				"className":    className, "classLevel": classLevel,
				"originalFee": lqRound2(fee.Amount), "paidAmount": lqRound2(paid),
				"waivedAmount": lqRound2(waived), "debt": lqRound2(remaining),
				"status": status, "statusLabel": label,
			})
		}
	}
	lq5SortFeeRows(rows, q["sort"], "debt")
	paged, total, totalPages := lq5PaginateMaps(rows, page, limit)
	return map[string]interface{}{"rows": paged, "total": total, "page": page, "totalPages": totalPages}, nil
}

// ---- appointments -----------------------------------------------------------------

func (s *LegacyNodeService) PaymentAppointmentView(a models.PaymentAppointment) map[string]interface{} {
	studentName, studentCode := "", ""
	var st models.Student
	if err := s.DB.First(&st, a.StudentID).Error; err == nil {
		studentName, studentCode = st.FullName, st.StudentCode
	}
	className, classLevel := "", ""
	var c models.Class
	if err := s.DB.First(&c, a.ClassID).Error; err == nil {
		className, classLevel = c.Name, c.Level
	}
	labels := map[string]string{
		"sugaya": "Sugaya", "la_dhammeeyay": "La dhammeeyay", "dib_loogu_dhigay": "Dib loo dhigay",
		"la_baajiyay": "La baajiyay", "la_seegay": "La seegay",
	}
	statusLabel := labels[a.Status]
	if statusLabel == "" {
		statusLabel = a.Status
	}
	return map[string]interface{}{
		"_id": idStr(a.ID), "studentId": idStr(a.StudentID), "studentName": studentName,
		"studentCode": studentCode, "classId": idStr(a.ClassID),
		"className": className, "classLevel": classLevel,
		"guardianName": a.GuardianName, "guardianPhone": a.GuardianPhone,
		"billingMonth":    fmt.Sprintf("%02d/%d", a.BillingMonth, a.BillingYear),
		"billingMonthNum": a.BillingMonth, "billingYear": a.BillingYear,
		"appointmentDate": a.AppointmentDate, "appointmentTime": a.AppointmentTime,
		"timeSlot": a.TimeSlot, "customTime": a.CustomTime, "notes": a.Notes,
		"status": a.Status, "statusLabel": statusLabel,
		"createdBy":   s.lq5Username(&a.CreatedBy),
		"completedAt": a.CompletedAt, "cancelledAt": a.CancelledAt, "cancelReason": a.CancelReason,
		"createdAt": a.CreatedAt, "updatedAt": a.UpdatedAt,
	}
}

func (s *LegacyNodeService) NodeListAppointments(actor LegacyActor, q map[string]string) (map[string]interface{}, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	page, limit := lq5PageParams(q, 50)
	query := s.DB.Where("school_id = ?", actor.SchoolID)
	if cid := parseUint(q["classId"]); cid != 0 {
		query = query.Where("class_id = ?", cid)
	}
	if status := strings.TrimSpace(q["status"]); status != "" {
		query = query.Where("status = ?", status)
	}
	var total int64
	query.Model(&models.PaymentAppointment{}).Count(&total)
	var list []models.PaymentAppointment
	query.Order("appointment_date ASC, appointment_time ASC, id ASC").
		Offset((page - 1) * limit).Limit(limit).Find(&list)
	views := []map[string]interface{}{}
	for _, a := range list {
		views = append(views, s.PaymentAppointmentView(a))
	}
	totalPages := 0
	if total > 0 {
		totalPages = int((total + int64(limit) - 1) / int64(limit))
	}
	return map[string]interface{}{
		"appointments": views, "total": int(total), "page": page, "totalPages": totalPages,
	}, nil
}

func (s *LegacyNodeService) NodeCreateAppointment(actor LegacyActor, fields map[string]interface{}) (*models.PaymentAppointment, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	studentID := lnID(fields, "studentId", "student")
	classID := lnID(fields, "classId", "class")
	if studentID == 0 || classID == 0 {
		return nil, ErrValidation
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, ErrNotFound
	}
	if !st.IsActive {
		return nil, ErrStudentInactive
	}
	if st.ClassID == nil || *st.ClassID != classID {
		return nil, ErrValidation
	}
	date, ok := lqTimeField(fields, "appointmentDate")
	if !ok {
		return nil, ErrValidation
	}
	timeSlot := lnStrField(fields, "timeSlot")
	customTime := lnStrField(fields, "customTime")
	finalTime := lnStrField(fields, "appointmentTime")
	if timeSlot == "custom" {
		if customTime == "" {
			return nil, ErrValidation
		}
		finalTime = customTime
	} else {
		customTime = ""
	}
	phone := st.GuardianPhone
	if phone == "" {
		phone = st.FatherNumber
	}
	if phone == "" {
		phone = st.MotherNumber
	}
	uid := actor.User.ID
	appt := models.PaymentAppointment{
		SchoolID: actor.SchoolID, StudentID: studentID, ClassID: classID,
		GuardianName: st.GuardianName, GuardianPhone: phone,
		BillingMonth: int(lnFloat(fields["billingMonth"])), BillingYear: int(lnFloat(fields["billingYear"])),
		AppointmentDate: date, AppointmentTime: finalTime, TimeSlot: timeSlot, CustomTime: customTime,
		Notes: lnStrField(fields, "notes"), Status: "sugaya", CreatedBy: uid,
	}
	if err := s.DB.Create(&appt).Error; err != nil {
		return nil, err
	}
	return &appt, nil
}

func (s *LegacyNodeService) NodeUpdateAppointment(actor LegacyActor, id uint, fields map[string]interface{}) (*models.PaymentAppointment, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	var appt models.PaymentAppointment
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&appt).Error; err != nil {
		return nil, ErrNotFound
	}
	if lnHas(fields, "appointmentDate") {
		d, ok := parseFlexibleDate(lnStr(fields["appointmentDate"]))
		if !ok {
			return nil, ErrValidation
		}
		appt.AppointmentDate = d
	}
	if v := lnStrField(fields, "appointmentTime"); v != "" {
		appt.AppointmentTime = v
	}
	if lnHas(fields, "timeSlot") {
		appt.TimeSlot = lnStrField(fields, "timeSlot")
		if appt.TimeSlot == "custom" {
			appt.CustomTime = lnStrField(fields, "customTime")
			if appt.CustomTime != "" {
				appt.AppointmentTime = appt.CustomTime
			}
		} else {
			appt.CustomTime = ""
		}
	}
	if lnHas(fields, "notes") {
		appt.Notes = lnStr(fields["notes"])
	}
	if status := lnStrField(fields, "status"); status != "" {
		prev := appt.Status
		appt.Status = status
		now := time.Now()
		uid := actor.User.ID
		switch {
		case status == "la_dhammeeyay" && prev != "la_dhammeeyay":
			appt.CompletedAt = &now
			appt.CompletedBy = &uid
		case status == "la_baajiyay" && prev != "la_baajiyay":
			appt.CancelledAt = &now
			appt.CancelledBy = &uid
			appt.CancelReason = lnStrField(fields, "cancelReason")
		}
	}
	uid := actor.User.ID
	appt.UpdatedBy = &uid
	if err := s.DB.Save(&appt).Error; err != nil {
		return nil, err
	}
	return &appt, nil
}

func (s *LegacyNodeService) NodeDeleteAppointment(actor LegacyActor, id uint) error {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return err
	}
	return s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).Delete(&models.PaymentAppointment{}).Error
}

func (s *LegacyNodeService) NodeAppointmentClasses(actor LegacyActor) ([]models.Class, error) {
	return s.NodeStudentFeesClasses(actor)
}

func (s *LegacyNodeService) NodeAppointmentStudents(actor LegacyActor, classID uint) ([]models.Student, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
		return nil, ErrNotFound
	}
	var students []models.Student
	s.DB.Where("school_id = ? AND class_id = ? AND is_active = ?", actor.SchoolID, classID, true).
		Order("full_name ASC").Find(&students)
	if students == nil {
		students = []models.Student{}
	}
	return students, nil
}

// ---- D. Attendance ----------------------------------------------------------------

var lq5AttStatuses = map[string]bool{"present": true, "absent": true, "late": true, "excused": true}

func lq5DateRange(startStr, endStr string) (time.Time, time.Time, error) {
	if strings.TrimSpace(startStr) == "" || strings.TrimSpace(endStr) == "" {
		return time.Time{}, time.Time{}, fmt.Errorf("Start date and end date are required.")
	}
	parse := func(s string) (time.Time, bool) {
		if len(s) != 10 || s[4] != '-' || s[7] != '-' {
			return time.Time{}, false
		}
		d, ok := parseFlexibleDate(s)
		if !ok || dayString(d) != s {
			return time.Time{}, false
		}
		return d, true
	}
	start, ok1 := parse(strings.TrimSpace(startStr))
	endDate, ok2 := parse(strings.TrimSpace(endStr))
	if !ok1 || !ok2 {
		return time.Time{}, time.Time{}, fmt.Errorf("Dates must be valid YYYY-MM-DD values.")
	}
	if endDate.Before(start) {
		return time.Time{}, time.Time{}, fmt.Errorf("End date cannot be earlier than start date.")
	}
	return start, endDate.AddDate(0, 0, 1), nil
}

func (s *LegacyNodeService) lq5ResponsibleTeacher(actor LegacyActor, fields map[string]interface{}) (*uint, error) {
	if isTeacherActor(actor) {
		profile, _ := s.teacherProfileForActor(actor)
		if profile == nil {
			return nil, fmt.Errorf("A responsible teacher is required for Fasax attendance.")
		}
		id := profile.ID
		return &id, nil
	}
	tid := lnID(fields, "teacher", "teacherId")
	if tid == 0 {
		return nil, fmt.Errorf("A responsible teacher is required for Fasax attendance.")
	}
	var t models.Teacher
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, tid).First(&t).Error; err != nil {
		return nil, fmt.Errorf("The selected Fasax teacher was not found.")
	}
	return &tid, nil
}

func (s *LegacyNodeService) lq5NormalizeAttEntry(actor LegacyActor, classID, studentID uint, status, note string, fields map[string]interface{}) (AttEntry, *uint, error) {
	if studentID == 0 {
		return AttEntry{}, nil, fmt.Errorf("student is required")
	}
	if status == "" {
		status = "present"
	}
	if !lq5AttStatuses[status] {
		return AttEntry{}, nil, fmt.Errorf("Invalid attendance status for student %d.", studentID)
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return AttEntry{}, nil, ErrNotFound
	}
	if st.ClassID == nil || *st.ClassID != classID {
		return AttEntry{}, nil, fmt.Errorf("Every student must belong to the selected class.")
	}
	var teacherIDPtr *uint
	if status == "excused" {
		tp, err := s.lq5ResponsibleTeacher(actor, fields)
		if err != nil {
			return AttEntry{}, nil, err
		}
		teacherIDPtr = tp
	}
	if len(note) > 500 {
		note = note[:500]
	}
	return AttEntry{StudentID: studentID, Status: status, Note: strings.TrimSpace(note)}, teacherIDPtr, nil
}

func (s *LegacyNodeService) lq5UpsertAttRow(schoolID, classID uint, day string, e AttEntry, teacherIDPtr *uint) (models.Attendance, error) {
	var row models.Attendance
	err := s.DB.Where("school_id = ? AND class_id = ? AND date = ? AND student_id = ?", schoolID, classID, day, e.StudentID).First(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		row = models.Attendance{
			SchoolID: schoolID, ClassID: &classID, Date: day,
			StudentID: e.StudentID, Status: e.Status, Note: e.Note, TeacherID: teacherIDPtr,
		}
		if err := s.DB.Create(&row).Error; err != nil {
			return row, err
		}
		return row, nil
	}
	if err != nil {
		return row, err
	}
	row.Status = e.Status
	row.Note = e.Note
	row.TeacherID = teacherIDPtr
	if err := s.DB.Save(&row).Error; err != nil {
		return row, err
	}
	return row, nil
}

func (s *LegacyNodeService) NodeCreateIndividualAttendance(actor LegacyActor, fields map[string]interface{}) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	classID := lnID(fields, "classId", "class")
	studentID := lnID(fields, "studentId", "student")
	dateStr := lnStrField(fields, "date")
	if classID == 0 || studentID == 0 || strings.TrimSpace(dateStr) == "" {
		return nil, fmt.Errorf("classId, date and studentId are required.")
	}
	if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
		return nil, ErrNotFound
	}
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return nil, err
	}
	d, ok := parseFlexibleDate(dateStr)
	if !ok {
		return nil, fmt.Errorf("Dates must be valid YYYY-MM-DD values.")
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, ErrNotFound
	}
	if !st.IsActive {
		return nil, ErrStudentInactive
	}
	day := dayString(d)
	entry, teacherIDPtr, err := s.lq5NormalizeAttEntry(actor, classID, studentID,
		lnStrField(fields, "status"), lnStrField(fields, "note", "notes"), fields)
	if err != nil {
		return nil, err
	}
	var existing models.Attendance
	if err := s.DB.Where("school_id = ? AND class_id = ? AND date = ? AND student_id = ?",
		actor.SchoolID, classID, day, studentID).First(&existing).Error; err == nil {
		return nil, ErrConflict
	}
	if _, err := s.lq5UpsertAttRow(actor.SchoolID, classID, day, entry, teacherIDPtr); err != nil {
		return nil, err
	}
	var rows []models.Attendance
	s.DB.Where("school_id = ? AND class_id = ? AND date = ?", actor.SchoolID, classID, day).Find(&rows)
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.attendance.individual", "class", idStr(classID), day, "")
	}
	return s.attendanceDayView(classID, day, rows, true), nil
}

func (s *LegacyNodeService) NodeBulkCreateAttendance(actor LegacyActor, records []map[string]interface{}) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if len(records) == 0 {
		return nil, fmt.Errorf("At least one student attendance record is required.")
	}
	type norm struct {
		classID     uint
		day         string
		entry       AttEntry
		teacherIDPM *uint
	}
	normalized := []norm{}
	for _, rec := range records {
		classID := lnID(rec, "classId", "class")
		studentID := lnID(rec, "studentId", "student")
		if studentID == 0 {
			return nil, fmt.Errorf("classId, date and studentId are required.")
		}
		if classID == 0 {
			st, err := s.studentInSchool(actor.SchoolID, studentID)
			if err != nil {
				return nil, ErrNotFound
			}
			if st.ClassID != nil {
				classID = *st.ClassID
			}
		}
		if classID == 0 {
			return nil, fmt.Errorf("classId, date and studentId are required.")
		}
		if _, err := s.classInSchool(actor.SchoolID, classID); err != nil {
			return nil, ErrNotFound
		}
		st, err := s.studentInSchool(actor.SchoolID, studentID)
		if err != nil {
			return nil, ErrNotFound
		}
		if !st.IsActive {
			return nil, ErrStudentInactive
		}
		if err := s.requireTeacherClass(actor, classID); err != nil {
			return nil, err
		}
		d, ok := parseFlexibleDate(lnStrField(rec, "date"))
		if !ok {
			return nil, fmt.Errorf("Dates must be valid YYYY-MM-DD values.")
		}
		entry, tp, err := s.lq5NormalizeAttEntry(actor, classID, studentID,
			lnStrField(rec, "status"), lnStrField(rec, "note", "notes"), rec)
		if err != nil {
			return nil, err
		}
		normalized = append(normalized, norm{classID: classID, day: dayString(d), entry: entry, teacherIDPM: tp})
	}
	out := []map[string]interface{}{}
	for _, n := range normalized {
		row, err := s.lq5UpsertAttRow(actor.SchoolID, n.classID, n.day, n.entry, n.teacherIDPM)
		if err != nil {
			return nil, err
		}
		out = append(out, s.AttendanceRowView(row))
	}
	return out, nil
}

func (s *LegacyNodeService) NodeClassAttendanceList(actor LegacyActor, classID uint) ([]map[string]interface{}, error) {
	return s.NodeClassAttendance(actor, classID)
}

func (s *LegacyNodeService) NodeStudentAttendanceList(actor LegacyActor, studentID uint) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, ErrNotFound
	}
	if isTeacherActor(actor) {
		classID := uint(0)
		if st.ClassID != nil {
			classID = *st.ClassID
		}
		if !s.lqCanManageClass(actor, classID) {
			return nil, ErrForbidden
		}
	}
	var rows []models.Attendance
	s.DB.Where("school_id = ? AND student_id = ?", actor.SchoolID, studentID).Order("date DESC, id DESC").Find(&rows)
	out := []map[string]interface{}{}
	for _, r := range rows {
		out = append(out, s.AttendanceRowView(r))
	}
	return out, nil
}

func (s *LegacyNodeService) NodeAttendanceClassReport(actor LegacyActor, classID uint, fromStr, toStr string) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	start, end, err := lq5DateRange(fromStr, toStr)
	if err != nil {
		return nil, err
	}
	cls, err := s.classInSchool(actor.SchoolID, classID)
	if err != nil {
		return nil, ErrNotFound
	}
	if err := s.requireTeacherClass(actor, classID); err != nil {
		return nil, err
	}
	var rows []models.Attendance
	s.DB.Where("school_id = ? AND class_id = ? AND date >= ? AND date < ?", actor.SchoolID, classID, dayString(start), dayString(end)).
		Order("date DESC, id ASC").Find(&rows)
	return map[string]interface{}{
		"attendance": s.groupAttendanceDays(classID, rows, true),
		"class":      map[string]interface{}{"_id": idStr(cls.ID), "name": cls.Name, "level": cls.Level},
		"startDate":  strings.TrimSpace(fromStr),
		"endDate":    strings.TrimSpace(toStr),
	}, nil
}

func (s *LegacyNodeService) NodeAttendanceStudentReport(actor LegacyActor, studentID uint, fromStr, toStr string) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	start, end, err := lq5DateRange(fromStr, toStr)
	if err != nil {
		return nil, err
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, ErrNotFound
	}
	classID := uint(0)
	var classVal interface{}
	if st.ClassID != nil {
		classID = *st.ClassID
		var c models.Class
		if err := s.DB.First(&c, classID).Error; err == nil {
			classVal = map[string]interface{}{"_id": idStr(c.ID), "name": c.Name, "level": c.Level}
		}
	}
	if isTeacherActor(actor) && !s.lqCanManageClass(actor, classID) {
		return nil, ErrForbidden
	}
	var rows []models.Attendance
	s.DB.Where("school_id = ? AND student_id = ? AND date >= ? AND date < ?", actor.SchoolID, studentID, dayString(start), dayString(end)).
		Order("date DESC, id DESC").Find(&rows)
	seenDates := map[string]bool{}
	records := []map[string]interface{}{}
	stats := map[string]int{
		"present": 0, "late": 0, "absent": 0, "excused": 0,
	}
	studentVal := map[string]interface{}{"_id": idStr(st.ID), "fullname": st.FullName, "studentId": st.StudentCode, "class": classVal}
	for _, r := range rows {
		if seenDates[r.Date] {
			continue
		}
		seenDates[r.Date] = true
		var teacher interface{}
		if r.TeacherID != nil {
			var t models.Teacher
			if err := s.DB.First(&t, *r.TeacherID).Error; err == nil {
				teacher = map[string]interface{}{"_id": idStr(t.ID), "name": t.Name, "email": t.Email}
			} else {
				teacher = idStr(*r.TeacherID)
			}
		}
		records = append(records, map[string]interface{}{
			"_id": idStr(r.ID), "date": r.Date, "class": classVal,
			"student": studentVal, "status": r.Status, "note": r.Note, "teacher": teacher,
		})
		if _, ok := stats[r.Status]; ok {
			stats[r.Status]++
		}
	}
	classDays := 0
	if classID != 0 {
		var dates []string
		s.DB.Model(&models.Attendance{}).
			Where("school_id = ? AND class_id = ? AND date >= ? AND date < ?", actor.SchoolID, classID, dayString(start), dayString(end)).
			Distinct("date").Pluck("date", &dates)
		classDays = len(dates)
	}
	assessed := stats["present"] + stats["late"] + stats["absent"]
	rate := 0
	if assessed > 0 {
		rate = int(float64(stats["present"]+stats["late"]) / float64(assessed) * 100.0)
	}
	unrecorded := classDays - len(records)
	if unrecorded < 0 {
		unrecorded = 0
	}
	statistics := map[string]interface{}{
		"classAttendanceDays": classDays, "recordedStudentDays": len(records),
		"unrecordedStudentDays": unrecorded,
		"present":               stats["present"], "late": stats["late"],
		"absent": stats["absent"], "excused": stats["excused"],
		"attendanceRate": rate,
	}
	return map[string]interface{}{
		"student": studentVal, "attendance": records, "statistics": statistics,
		"startDate": strings.TrimSpace(fromStr), "endDate": strings.TrimSpace(toStr),
	}, nil
}

// ---- E. Discipline types & reports -------------------------------------------------

var lq5SystemDembiTypes = []string{
	"Aamusnaan fasalka dhaxdiisa ah",
	"Aliflaha oo la maqliwaayo",
	"Ardayga oo subciska iskaga baxa",
	"Been badheedha",
	"Bilaa dirays",
	"Caytan",
	"Ciddiyaha oo lala boxo",
	"Cunto (xanjo) kudhax cunay fasalka",
	"Dacas soo xidhay/xidhatay",
	"Dagaal",
	"Dirayskoo laga yimaado",
	"Fasaxaada aan hore u hoyan",
	"Habsanka duhurkii",
	"Habsanka salaadda ka dib",
	"Isdhaxtaag fasal",
	"Isku qabsasho kursi",
	"Macallinka ku afceliya",
	"Masaajidkoo lagu ciyaaro",
	"Qur'aan akhris la'aan",
	"Sheeko",
	"Warbixin",
	"Cashar badan kabixi",
}

func lq5NormalizeTypeName(name string) string {
	return strings.ToLower(strings.TrimSpace(name))
}

func (s *LegacyNodeService) DisciplineTypeView(t models.DisciplineType) map[string]interface{} {
	return map[string]interface{}{
		"_id": idStr(t.ID), "id": t.ID, "category": t.Category, "name": t.Name,
		"normalizedName": t.NormalizedName, "isSystemType": t.IsSystemType,
		"createdAt": t.CreatedAt, "updatedAt": t.UpdatedAt,
	}
}

func (s *LegacyNodeService) lq5SeedDisciplineTypes(schoolID uint) error {
	for _, name := range lq5SystemDembiTypes {
		norm := lq5NormalizeTypeName(name)
		var count int64
		s.DB.Model(&models.DisciplineType{}).
			Where("school_id = ? AND category = ? AND normalized_name = ?", schoolID, "DEMBI", norm).Count(&count)
		if count > 0 {
			continue
		}
		row := models.DisciplineType{
			SchoolID: schoolID, Category: "DEMBI", Name: name,
			NormalizedName: norm, IsSystemType: true,
		}
		if err := s.DB.Create(&row).Error; err != nil {
			return err
		}
	}
	return nil
}

func lq5DisciplineAccess(actor LegacyActor) error {
	if actor.User == nil {
		return ErrForbidden
	}
	r := actor.User.Role.Name
	if r == models.RoleTeacher || r == models.RoleSchoolOwner || r == models.RoleSchoolAdmin {
		return nil
	}
	return ErrForbidden
}

func (s *LegacyNodeService) NodeListDisciplineTypes(actor LegacyActor) ([]models.DisciplineType, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if err := lq5DisciplineAccess(actor); err != nil {
		return nil, err
	}
	if err := s.lq5SeedDisciplineTypes(actor.SchoolID); err != nil {
		return nil, err
	}
	var out []models.DisciplineType
	if err := s.DB.Where("school_id = ?", actor.SchoolID).Order("category ASC, name ASC").Find(&out).Error; err != nil {
		return nil, err
	}
	if out == nil {
		out = []models.DisciplineType{}
	}
	return out, nil
}

func lq5ValidDisciplineCategory(c string) bool { return c == "DEMBI" || c == "DADAAL" }

func (s *LegacyNodeService) NodeCreateDisciplineType(actor LegacyActor, fields map[string]interface{}) (*models.DisciplineType, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	category := strings.TrimSpace(lnStrField(fields, "category"))
	name := strings.TrimSpace(lnStrField(fields, "name"))
	if !lq5ValidDisciplineCategory(category) || name == "" || len(name) > 120 {
		return nil, ErrValidation
	}
	norm := lq5NormalizeTypeName(name)
	var count int64
	s.DB.Model(&models.DisciplineType{}).
		Where("school_id = ? AND category = ? AND normalized_name = ?", actor.SchoolID, category, norm).Count(&count)
	if count > 0 {
		return nil, ErrConflict
	}
	row := models.DisciplineType{
		SchoolID: actor.SchoolID, Category: category, Name: name, NormalizedName: norm,
	}
	if err := s.DB.Create(&row).Error; err != nil {
		return nil, err
	}
	return &row, nil
}

func (s *LegacyNodeService) NodeUpdateDisciplineType(actor LegacyActor, id uint, fields map[string]interface{}) (*models.DisciplineType, error) {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return nil, err
	}
	var row models.DisciplineType
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&row).Error; err != nil {
		return nil, ErrNotFound
	}
	if row.IsSystemType {
		return nil, ErrForbidden
	}
	name := strings.TrimSpace(lnStrField(fields, "name"))
	if name == "" || len(name) > 120 {
		return nil, ErrValidation
	}
	norm := lq5NormalizeTypeName(name)
	var count int64
	s.DB.Model(&models.DisciplineType{}).
		Where("school_id = ? AND category = ? AND normalized_name = ? AND id <> ?", actor.SchoolID, row.Category, norm, id).Count(&count)
	if count > 0 {
		return nil, ErrConflict
	}
	row.Name = name
	row.NormalizedName = norm
	if err := s.DB.Save(&row).Error; err != nil {
		return nil, err
	}
	return &row, nil
}

func (s *LegacyNodeService) NodeDeleteDisciplineType(actor LegacyActor, id uint) error {
	if err := s.lq5RequireAdmin(actor); err != nil {
		return err
	}
	var row models.DisciplineType
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&row).Error; err != nil {
		return ErrNotFound
	}
	if row.IsSystemType {
		return ErrForbidden
	}
	var inUse int64
	s.DB.Model(&models.DisciplineRecord{}).Where("school_id = ? AND type = ?", actor.SchoolID, row.Name).Count(&inUse)
	if inUse > 0 {
		return ErrConflict
	}
	return s.DB.Delete(&row).Error
}

func (s *LegacyNodeService) lq5DisciplineReportView(d models.DisciplineRecord) map[string]interface{} {
	v := s.DisciplineView(d)
	v["category"] = "DEMBI"
	v["comment"] = d.Note
	v["incidentLevel"] = "MEDIUM"
	v["status"] = "FINAL"
	v["eventType"] = nil
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", d.SchoolID, d.StudentID).First(&st).Error; err == nil && st.ClassID != nil {
		v["class"] = s.lqClassSketch(*st.ClassID)
	} else {
		v["class"] = nil
	}
	return v
}

func (s *LegacyNodeService) NodeDisciplineReport(actor LegacyActor, q map[string]string) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if err := lq5DisciplineAccess(actor); err != nil {
		return nil, err
	}
	if cat := strings.TrimSpace(q["category"]); cat != "" && !lq5ValidDisciplineCategory(cat) {
		return nil, ErrValidation
	}
	if lvl := strings.TrimSpace(q["incidentLevel"]); lvl != "" && lvl != "HIGH" && lvl != "MEDIUM" && lvl != "LOW" {
		return nil, ErrValidation
	}
	if st := strings.TrimSpace(q["status"]); st != "" && st != "DRAFT" && st != "FINAL" {
		return nil, ErrValidation
	}
	// Go DisciplineRecord has no category/level/status columns: every stored
	// row surfaces as DEMBI/MEDIUM/FINAL (Node defaults). Filters for other
	// values therefore match nothing, as they would for legacy Node rows.
	if q["category"] == "DADAAL" || q["incidentLevel"] == "HIGH" || q["incidentLevel"] == "LOW" || q["status"] == "DRAFT" {
		// Still validate date range below-mirrored behaviour is unnecessary; empty result.
		if q["status"] == "DRAFT" || q["category"] == "DADAAL" || q["incidentLevel"] == "HIGH" || q["incidentLevel"] == "LOW" {
			return []map[string]interface{}{}, nil
		}
	}
	classID := parseUint(q["classId"])
	studentID := parseUint(q["studentId"])
	if q["scope"] == "class" {
		classID = parseUint(q["id"])
	}
	if q["scope"] == "student" {
		studentID = parseUint(q["id"])
	}
	query := s.disciplineQuery(actor)
	if classID != 0 {
		if isTeacherActor(actor) && !s.lqCanManageClass(actor, classID) {
			return nil, ErrForbidden
		}
		query = query.Where("student_id IN (?)",
			s.DB.Model(&models.Student{}).Select("id").Where("school_id = ? AND class_id = ?", actor.SchoolID, classID))
	}
	if studentID != 0 {
		st, err := s.studentInSchool(actor.SchoolID, studentID)
		if err != nil {
			return []map[string]interface{}{}, nil
		}
		if isTeacherActor(actor) {
			cid := uint(0)
			if st.ClassID != nil {
				cid = *st.ClassID
			}
			if !s.lqCanManageClass(actor, cid) {
				return nil, ErrForbidden
			}
		}
		query = query.Where("student_id = ?", studentID)
	}
	if ev := strings.TrimSpace(q["eventType"]); ev != "" {
		query = query.Where("type = ?", ev)
	}
	if q["startDate"] != "" || q["endDate"] != "" {
		start, end, err := lq5DateRange(q["startDate"], q["endDate"])
		if err != nil {
			return nil, err
		}
		query = query.Where("date >= ? AND date < ?", start, end)
	}
	var recs []models.DisciplineRecord
	if err := query.Order("date DESC, id DESC").Find(&recs).Error; err != nil {
		return nil, err
	}
	out := []map[string]interface{}{}
	for _, d := range recs {
		out = append(out, s.lq5DisciplineReportView(d))
	}
	return out, nil
}

func (s *LegacyNodeService) NodeDisciplineStudentReport(actor LegacyActor, studentID uint) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if err := lq5DisciplineAccess(actor); err != nil {
		return nil, err
	}
	st, err := s.studentInSchool(actor.SchoolID, studentID)
	if err != nil {
		return nil, ErrNotFound
	}
	if isTeacherActor(actor) {
		cid := uint(0)
		if st.ClassID != nil {
			cid = *st.ClassID
		}
		if !s.lqCanManageClass(actor, cid) {
			return nil, ErrForbidden
		}
	}
	var recs []models.DisciplineRecord
	s.DB.Where("school_id = ? AND student_id = ?", actor.SchoolID, studentID).Order("date DESC, id DESC").Find(&recs)
	records := []map[string]interface{}{}
	for _, d := range recs {
		records = append(records, s.lq5DisciplineReportView(d))
	}
	var classVal interface{}
	if st.ClassID != nil {
		classVal = s.lqClassSketch(*st.ClassID)
	}
	return map[string]interface{}{
		"student": map[string]interface{}{
			"_id": idStr(st.ID), "fullname": st.FullName, "studentId": st.StudentCode, "class": classVal,
		},
		"records": records,
	}, nil
}

func (s *LegacyNodeService) NodeDisciplineStudents(actor LegacyActor, classID uint) ([]models.Student, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if err := lq5DisciplineAccess(actor); err != nil {
		return nil, err
	}
	query := s.DB.Where("school_id = ? AND is_active = ?", actor.SchoolID, true)
	if classID != 0 {
		if err := s.requireTeacherClass(actor, classID); err != nil {
			return nil, err
		}
		query = query.Where("class_id = ?", classID)
	} else if isTeacherActor(actor) {
		_, linkIDs := s.teacherProfileForActor(actor)
		use := linkIDs
		if len(use) == 0 {
			use = s.lqTeacherClassIDs(actor)
		}
		if len(use) == 0 {
			return []models.Student{}, nil
		}
		query = query.Where("class_id IN ?", use)
	}
	var students []models.Student
	if err := query.Order("full_name ASC").Find(&students).Error; err != nil {
		return nil, err
	}
	if students == nil {
		students = []models.Student{}
	}
	return students, nil
}

// ---- F. Lesson reports -------------------------------------------------------------

func (s *LegacyNodeService) lq5OwnedHalaqaIDs(actor LegacyActor) ([]uint, bool) {
	if !isTeacherActor(actor) {
		return nil, false
	}
	profile, _ := s.teacherProfileForActor(actor)
	query := s.DB.Where("school_id = ?", actor.SchoolID)
	if profile != nil {
		query = query.Where("owner_id = ? OR teacher_id = ?", actor.User.ID, profile.ID)
	} else {
		query = query.Where("owner_id = ?", actor.User.ID)
	}
	var halaqas []models.Halaqa
	query.Find(&halaqas)
	ids := []uint{}
	for _, h := range halaqas {
		ids = append(ids, h.ID)
	}
	return ids, true
}

func lq5FilterLessonPerfs(view map[string]interface{}, keep func(uint) bool) {
	perfs, _ := view["studentPerformances"].([]interface{})
	out := []interface{}{}
	for _, p := range perfs {
		m, _ := p.(map[string]interface{})
		if m == nil {
			continue
		}
		if sid := parseIDValue(m["student"]); sid != 0 && keep(sid) {
			out = append(out, p)
		}
	}
	view["studentPerformances"] = out
}

func (s *LegacyNodeService) lq5LessonReport(actor LegacyActor, typ, scope string, id uint, startStr, endStr string) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if (typ != "quran" && typ != "subcis") || (scope != "class" && scope != "student") {
		return nil, ErrValidation
	}
	start, end, err := lq5DateRange(startStr, endStr)
	if err != nil {
		return nil, err
	}
	query := s.DB.Where("school_id = ? AND type = ? AND date >= ? AND date < ?", actor.SchoolID, typ, start, end)

	ownedIDs, restricted := s.lq5OwnedHalaqaIDs(actor)

	var keepAll map[uint]bool
	if scope == "class" {
		if _, err := s.classInSchool(actor.SchoolID, id); err != nil {
			return nil, ErrNotFound
		}
		if err := s.requireTeacherClass(actor, id); err != nil {
			return nil, err
		}
		var classStudents []models.Student
		s.DB.Where("school_id = ? AND class_id = ?", actor.SchoolID, id).Find(&classStudents)
		keepAll = map[uint]bool{}
		for _, st := range classStudents {
			if !strings.EqualFold(st.EducationCategory, "HIGAAD") {
				keepAll[st.ID] = true
			}
		}
		if typ == "quran" {
			query = query.Where("class_id = ?", id)
		} else {
			if len(keepAll) == 0 {
				return []map[string]interface{}{}, nil
			}
			if restricted && len(ownedIDs) == 0 {
				return []map[string]interface{}{}, nil
			}
			if restricted {
				query = query.Where("halaqa_id IN ?", ownedIDs)
			}
		}
	} else {
		st, err := s.studentInSchool(actor.SchoolID, id)
		if err != nil {
			return nil, ErrNotFound
		}
		if strings.EqualFold(st.EducationCategory, "HIGAAD") {
			return nil, ErrValidation
		}
		if isTeacherActor(actor) {
			cid := uint(0)
			if st.ClassID != nil {
				cid = *st.ClassID
			}
			if !s.lqCanManageClass(actor, cid) {
				return nil, ErrForbidden
			}
		}
		if typ == "subcis" && restricted && len(ownedIDs) == 0 {
			return []map[string]interface{}{}, nil
		}
		if typ == "subcis" && restricted {
			query = query.Where("halaqa_id IN ?", ownedIDs)
		}
		keepAll = map[uint]bool{id: true}
	}

	var records []models.LessonRecord
	if err := query.Order("date DESC, id DESC").Find(&records).Error; err != nil {
		return nil, err
	}
	out := []map[string]interface{}{}
	for _, rec := range records {
		view := s.LessonView(rec)
		keep := keepAll
		lq5FilterLessonPerfs(view, func(sid uint) bool { return keep[sid] })
		if scope == "class" && typ == "subcis" {
			if perfs, _ := view["studentPerformances"].([]interface{}); len(perfs) == 0 {
				continue
			}
		}
		if scope == "student" {
			if perfs, _ := view["studentPerformances"].([]interface{}); len(perfs) == 0 {
				continue
			}
		}
		out = append(out, view)
	}
	return out, nil
}

func (s *LegacyNodeService) NodeLessonReportQuranClass(actor LegacyActor, classID uint, startStr, endStr string) ([]map[string]interface{}, error) {
	return s.lq5LessonReport(actor, "quran", "class", classID, startStr, endStr)
}

func (s *LegacyNodeService) NodeLessonReportQuranStudent(actor LegacyActor, studentID uint, startStr, endStr string) ([]map[string]interface{}, error) {
	return s.lq5LessonReport(actor, "quran", "student", studentID, startStr, endStr)
}

func (s *LegacyNodeService) NodeLessonReportSubcisClass(actor LegacyActor, classID uint, startStr, endStr string) ([]map[string]interface{}, error) {
	return s.lq5LessonReport(actor, "subcis", "class", classID, startStr, endStr)
}

func (s *LegacyNodeService) NodeLessonReportSubcisStudent(actor LegacyActor, studentID uint, startStr, endStr string) ([]map[string]interface{}, error) {
	return s.lq5LessonReport(actor, "subcis", "student", studentID, startStr, endStr)
}

// ---- G. DailyQuran halaqa create ---------------------------------------------------

func (s *LegacyNodeService) NodeCreateHalaqaDailyQuran(actor LegacyActor, halaqaID uint, fields map[string]interface{}) ([]models.DailyQuranRecord, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	rawStudents, _ := fields["students"].([]interface{})
	if len(rawStudents) == 0 {
		return nil, fmt.Errorf("Halaqa has no students to record.")
	}
	startSurah := strings.TrimSpace(lnStrField(fields, "startSurah"))
	endSurah := strings.TrimSpace(lnStrField(fields, "endSurah"))
	if startSurah == "" || endSurah == "" || !lnHas(fields, "fromVerse") || !lnHas(fields, "toVerse") ||
		strings.TrimSpace(lnStr(fields["fromVerse"])) == "" || strings.TrimSpace(lnStr(fields["toVerse"])) == "" {
		return nil, fmt.Errorf("Choose the starting and ending Surah and ayah.")
	}
	fromAyah := int(lnFloat(fields["fromVerse"]))
	toAyah := int(lnFloat(fields["toVerse"]))
	if fromAyah < 1 || toAyah < 1 {
		return nil, fmt.Errorf("Ayah numbers must be valid for the selected starting and ending Surahs.")
	}
	if startSurah == endSurah && fromAyah > toAyah {
		return nil, fmt.Errorf("Ayah numbers must be valid for the selected starting and ending Surahs.")
	}
	day := time.Now()
	if lnHas(fields, "date") {
		d, ok := parseFlexibleDate(lnStr(fields["date"]))
		if !ok {
			return nil, fmt.Errorf("The selected date is invalid.")
		}
		day = d
	}
	dayStart := time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, day.Location())

	var halaqa models.Halaqa
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, halaqaID).First(&halaqa).Error; err != nil {
		return nil, ErrNotFound
	}
	if isTeacherActor(actor) {
		ownsByUser := halaqa.OwnerID != nil && *halaqa.OwnerID == actor.User.ID
		profile, _ := s.teacherProfileForActor(actor)
		ownsByTeacher := profile != nil && halaqa.TeacherID != nil && *halaqa.TeacherID == profile.ID
		if !ownsByUser && !ownsByTeacher {
			return nil, ErrForbidden
		}
	}
	if halaqa.ClassID == nil {
		return nil, ErrForbidden
	}
	if err := s.requireTeacherClass(actor, *halaqa.ClassID); err != nil {
		return nil, err
	}
	var links []models.HalaqaStudent
	s.DB.Where("halaqa_id = ?", halaqaID).Find(&links)
	allowed := map[uint]models.Student{}
	for _, l := range links {
		var st models.Student
		if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, l.StudentID).First(&st).Error; err == nil {
			if st.IsActive {
				allowed[st.ID] = st
			}
		}
	}
	for _, st := range allowed {
		if strings.EqualFold(st.EducationCategory, "HIGAAD") {
			return nil, fmt.Errorf("Halaqa contains Higaad students. Remove them before recording Quran sessions.")
		}
		qStatus := st.QuranStatus
		if qStatus == "" {
			qStatus = "wada"
		}
		if qStatus != "wada" {
			return nil, fmt.Errorf("Student %s is %s and cannot receive Daily Quran records.", st.FullName, qStatus)
		}
	}
	type item struct {
		studentID uint
		result    string
		notes     string
	}
	items := []item{}
	seen := map[uint]bool{}
	for _, raw := range rawStudents {
		m, _ := raw.(map[string]interface{})
		if m == nil {
			return nil, fmt.Errorf("Choose a valid Quran result for every student.")
		}
		sid := lnID(m, "studentId", "student", "_id", "id")
		if sid == 0 {
			if v := m["studentId"]; v != nil {
				sid = parseIDValue(v)
			}
		}
		if sid == 0 {
			if v := m["student"]; v != nil {
				sid = parseIDValue(v)
			}
		}
		if sid == 0 {
			if v := m["_id"]; v != nil {
				sid = parseIDValue(v)
			}
		}
		if _, ok := allowed[sid]; !ok {
			return nil, fmt.Errorf("Only students assigned to this Halaqa can be recorded.")
		}
		result := lnStrField(m, "result", "status")
		if result != "gartay" && result != "garan waayay" {
			return nil, fmt.Errorf("Choose a valid Quran result for every student.")
		}
		attStatus := lnStrField(m, "attendanceStatus", "attendance", "status")
		if attStatus != "" && attStatus != "present" && attStatus != "absent" && attStatus != "excused" && attStatus != "late" {
			return nil, fmt.Errorf("Choose a valid student status for every student.")
		}
		if seen[sid] {
			return nil, fmt.Errorf("A student can only be recorded once in this session.")
		}
		seen[sid] = true
		notes := lnStrField(m, "notes", "note")
		items = append(items, item{studentID: sid, result: result, notes: strings.TrimSpace(notes)})
	}
	classID := *halaqa.ClassID
	out := []models.DailyQuranRecord{}
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		for _, it := range items {
			var existing models.DailyQuranRecord
			err := tx.Where("school_id = ? AND student_id = ? AND class_id = ? AND date >= ? AND date < ?",
				actor.SchoolID, it.studentID, classID, dayStart, dayStart.AddDate(0, 0, 1)).First(&existing).Error
			if errors.Is(err, gorm.ErrRecordNotFound) {
				rec := models.DailyQuranRecord{
					SchoolID: actor.SchoolID, StudentID: it.studentID, ClassID: &classID, HalaqaID: &halaqaID,
					Date: dayStart, Status: it.result, Surah: startSurah,
					FromVerse: lnStr(fields["fromVerse"]), ToVerse: lnStr(fields["toVerse"]), Notes: it.notes,
				}
				if err := tx.Create(&rec).Error; err != nil {
					return err
				}
				out = append(out, rec)
			} else if err != nil {
				return err
			} else {
				existing.HalaqaID = &halaqaID
				existing.Status = it.result
				existing.Surah = startSurah
				existing.FromVerse = lnStr(fields["fromVerse"])
				existing.ToVerse = lnStr(fields["toVerse"])
				existing.Notes = it.notes
				if err := tx.Save(&existing).Error; err != nil {
					return err
				}
				out = append(out, existing)
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	if s.Audit != nil {
		s.Audit.Log(&actor.User.ID, &actor.SchoolID, "legacy.daily_quran.halaqa_create", "halaqa", idStr(halaqaID), dayString(dayStart), "")
	}
	return out, nil
}
