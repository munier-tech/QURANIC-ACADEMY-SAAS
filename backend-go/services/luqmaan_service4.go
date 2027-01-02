package services

import (
	"encoding/json"
	"strings"
	"time"

	"quranic-academy/models"
)

// ---- Higaad -------------------------------------------------------------------------

func (s *LegacyNodeService) HigaadPointView(p models.HigaadLearningPoint) map[string]interface{} {
	return map[string]interface{}{
		"_id": idStr(p.ID), "name": p.Name, "order": p.Order,
		"createdAt": p.CreatedAt, "updatedAt": p.UpdatedAt,
	}
}

func (s *LegacyNodeService) NodeListLearningPoints(actor LegacyActor) ([]models.HigaadLearningPoint, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var list []models.HigaadLearningPoint
	err := s.DB.Where("school_id = ?", actor.SchoolID).Order(`"order" asc, name asc`).Find(&list).Error
	return list, err
}

func (s *LegacyNodeService) NodeCreateLearningPoint(actor LegacyActor, fields map[string]interface{}) (*models.HigaadLearningPoint, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	name := strings.TrimSpace(lnStrField(fields, "name"))
	if name == "" {
		return nil, ErrValidation
	}
	var exists int64
	s.DB.Model(&models.HigaadLearningPoint{}).Where("school_id = ? AND name = ?", actor.SchoolID, name).Count(&exists)
	if exists > 0 {
		return nil, ErrConflict
	}
	p := models.HigaadLearningPoint{SchoolID: actor.SchoolID, Name: name, Order: int(lnFloat(fields["order"]))}
	if err := s.DB.Create(&p).Error; err != nil {
		return nil, err
	}
	return &p, nil
}

func (s *LegacyNodeService) lqResolveLearningPoint(actor LegacyActor, value string) *models.HigaadLearningPoint {
	text := strings.TrimSpace(value)
	if text == "" {
		return nil
	}
	var p models.HigaadLearningPoint
	if id := parseIDValue(text); id != 0 {
		if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&p).Error; err == nil {
			return &p
		}
	}
	if err := s.DB.Where("school_id = ? AND name = ?", actor.SchoolID, text).First(&p).Error; err == nil {
		return &p
	}
	return nil
}

func (s *LegacyNodeService) lqPointSketch(actor LegacyActor, idPtr *uint, text string) interface{} {
	if idPtr != nil && *idPtr != 0 {
		var p models.HigaadLearningPoint
		if err := s.DB.First(&p, *idPtr).Error; err == nil {
			return map[string]interface{}{"_id": idStr(p.ID), "name": p.Name, "order": p.Order}
		}
		return idStr(*idPtr)
	}
	if text != "" {
		return text
	}
	return nil
}

type lqHigaadAssessment struct {
	StudentID         uint      `json:"studentId"`
	Date              time.Time `json:"date"`
	StartingPointID   *uint     `json:"startingPointId"`
	EndingPointID     *uint     `json:"endingPointId"`
	StartingPointText string    `json:"startingPointText"`
	EndingPointText   string    `json:"endingPointText"`
	Status            string    `json:"status"`
}

func (s *LegacyNodeService) HigaadRecordView(actor LegacyActor, r models.HigaadRecord) map[string]interface{} {
	assessments := []map[string]interface{}{}
	var raw []lqHigaadAssessment
	_ = json.Unmarshal([]byte(r.AssessmentsJSON), &raw)
	for _, a := range raw {
		assessments = append(assessments, map[string]interface{}{
			"student":           s.lqStudentSketch(a.StudentID),
			"date":              a.Date,
			"startingPoint":     s.lqPointSketch(actor, a.StartingPointID, a.StartingPointText),
			"endingPoint":       s.lqPointSketch(actor, a.EndingPointID, a.EndingPointText),
			"startingPointText": a.StartingPointText,
			"endingPointText":   a.EndingPointText,
			"status":            a.Status,
		})
	}
	return map[string]interface{}{
		"_id": idStr(r.ID), "class": s.lqClassSketch(r.ClassID), "date": r.Date,
		"startingPoint":     s.lqPointSketch(actor, r.StartingPointID, r.StartingPointText),
		"endingPoint":       s.lqPointSketch(actor, r.EndingPointID, r.EndingPointText),
		"startingPointText": r.StartingPointText, "endingPointText": r.EndingPointText,
		"assessments": assessments, "teacher": idStrPtr(r.TeacherID),
		"createdAt": r.CreatedAt, "updatedAt": r.UpdatedAt,
	}
}

func (s *LegacyNodeService) NodeHigaadClassStudents(actor LegacyActor, classID uint) ([]models.Student, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if !s.lqCanManageClass(actor, classID) {
		return nil, ErrForbidden
	}
	var cls models.Class
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, classID).First(&cls).Error; err != nil {
		return nil, ErrNotFound
	}
	var list []models.Student
	err := s.DB.Where("school_id = ? AND class_id = ? AND education_category = 'HIGAAD' AND is_active = ?", actor.SchoolID, classID, true).
		Order("full_name asc").Find(&list).Error
	return list, err
}

var lqHigaadStatuses = map[string]bool{"Gartay": true, "Garanwaayay": true, "Lama Waydiin": true}

func (s *LegacyNodeService) NodeCreateHigaadRecord(actor LegacyActor, fields map[string]interface{}) (*models.HigaadRecord, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	classID := lnID(fields, "classId", "class")
	rawList, _ := fields["assessments"].([]interface{})
	if classID == 0 || rawList == nil {
		return nil, ErrValidation
	}
	if !s.lqCanManageClass(actor, classID) {
		return nil, ErrForbidden
	}
	var cls models.Class
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, classID).First(&cls).Error; err != nil {
		return nil, ErrNotFound
	}
	seen := map[uint]bool{}
	assessments := []lqHigaadAssessment{}
	for _, raw := range rawList {
		item, _ := raw.(map[string]interface{})
		if item == nil {
			return nil, ErrValidation
		}
		studentID := lnID(item, "student", "studentId")
		if studentID == 0 || seen[studentID] {
			return nil, ErrValidation
		}
		seen[studentID] = true
		st, err := s.studentInSchool(actor.SchoolID, studentID)
		if err != nil {
			return nil, ErrNotFound
		}
		if !st.IsActive {
			return nil, ErrStudentInactive
		}
		date, ok := lqTimeField(item, "date")
		startText := strings.TrimSpace(lnStrField(item, "startingPointText", "startingPoint"))
		endText := strings.TrimSpace(lnStrField(item, "endingPointText", "endingPoint"))
		status := lnStrField(item, "status")
		if !ok || startText == "" || endText == "" || len(startText) > 200 || len(endText) > 200 || !lqHigaadStatuses[status] {
			return nil, ErrValidation
		}
		sp := s.lqResolveLearningPoint(actor, startText)
		ep := s.lqResolveLearningPoint(actor, endText)
		a := lqHigaadAssessment{
			StudentID: studentID, Date: date, StartingPointText: startText, EndingPointText: endText, Status: status,
		}
		if sp != nil {
			a.StartingPointID = &sp.ID
			a.StartingPointText = sp.Name
		}
		if ep != nil {
			a.EndingPointID = &ep.ID
			a.EndingPointText = ep.Name
		}
		assessments = append(assessments, a)
	}
	var classStudents []models.Student
	s.DB.Where("school_id = ? AND class_id = ? AND education_category = 'HIGAAD' AND is_active = ?", actor.SchoolID, classID, true).Find(&classStudents)
	if len(classStudents) != len(assessments) {
		return nil, ErrValidation
	}
	for _, st := range classStudents {
		if !seen[st.ID] {
			return nil, ErrValidation
		}
	}
	recordDate := assessments[0].Date
	var exists int64
	s.DB.Model(&models.HigaadRecord{}).
		Where("school_id = ? AND class_id = ? AND date = ?", actor.SchoolID, classID, recordDate).Count(&exists)
	if exists > 0 {
		return nil, ErrConflict
	}
	aj, _ := json.Marshal(assessments)
	r := models.HigaadRecord{
		SchoolID: actor.SchoolID, ClassID: classID, Date: recordDate,
		StartingPointID: assessments[0].StartingPointID, EndingPointID: assessments[0].EndingPointID,
		StartingPointText: assessments[0].StartingPointText, EndingPointText: assessments[0].EndingPointText,
		AssessmentsJSON: string(aj),
	}
	if actor.User.Role.Name == models.RoleTeacher {
		var t models.Teacher
		if err := s.DB.Where("user_id = ?", actor.User.ID).First(&t).Error; err == nil {
			r.TeacherID = &t.ID
		}
	}
	if err := s.DB.Create(&r).Error; err != nil {
		return nil, err
	}
	return &r, nil
}

func lqFilterAssessments(actor LegacyActor, s *LegacyNodeService, r models.HigaadRecord, rangeStart, rangeEnd *time.Time, onlyStudent uint) map[string]interface{} {
	v := s.HigaadRecordView(actor, r)
	if list, ok := v["assessments"].([]map[string]interface{}); ok {
		filtered := []map[string]interface{}{}
		for _, a := range list {
			if onlyStudent != 0 {
				st, _ := a["student"].(map[string]interface{})
				if st == nil || parseIDValue(lnStr(st["_id"])) != onlyStudent {
					continue
				}
			}
			if rangeStart != nil || rangeEnd != nil {
				d, _ := a["date"].(time.Time)
				if rangeStart != nil && d.Before(*rangeStart) {
					continue
				}
				if rangeEnd != nil && d.After(*rangeEnd) {
					continue
				}
			}
			filtered = append(filtered, a)
		}
		v["assessments"] = filtered
	}
	return v
}

func (s *LegacyNodeService) NodeHigaadClassReport(actor LegacyActor, classID uint, startStr, endStr string) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if !s.lqCanManageClass(actor, classID) {
		return nil, ErrForbidden
	}
	var start, end *time.Time
	if startStr != "" {
		t, ok := parseFlexibleDate(startStr)
		if ok {
			start = &t
		}
	}
	if endStr != "" {
		t, ok := parseFlexibleDate(endStr)
		if ok {
			e := t.Add(24*time.Hour - time.Second)
			end = &e
		}
	}
	var records []models.HigaadRecord
	q := s.DB.Where("school_id = ? AND class_id = ?", actor.SchoolID, classID)
	if start != nil || end != nil {
		q = q.Where("date >= ? AND date <= ?", time.Time{}, time.Now().Add(365*24*time.Hour))
	}
	if err := q.Order("date DESC").Find(&records).Error; err != nil {
		return nil, err
	}
	out := []map[string]interface{}{}
	for _, r := range records {
		out = append(out, lqFilterAssessments(actor, s, r, start, end, 0))
	}
	return out, nil
}

func (s *LegacyNodeService) NodeHigaadStudentReport(actor LegacyActor, studentID uint, startStr, endStr string) ([]map[string]interface{}, *models.Student, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, nil, err
	}
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, studentID).First(&st).Error; err != nil {
		return nil, nil, ErrNotFound
	}
	if st.EducationCategory != "HIGAAD" {
		return nil, nil, ErrValidation
	}
	if !s.lqCanManageClass(actor, uintVal(st.ClassID)) {
		return nil, nil, ErrForbidden
	}
	var start, end *time.Time
	if startStr != "" {
		if t, ok := parseFlexibleDate(startStr); ok {
			start = &t
		}
	}
	if endStr != "" {
		if t, ok := parseFlexibleDate(endStr); ok {
			e := t.Add(24*time.Hour - time.Second)
			end = &e
		}
	}
	var records []models.HigaadRecord
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if actor.User.Role.Name == models.RoleTeacher {
		q = q.Where("class_id IN ?", s.lqTeacherClassIDs(actor))
	}
	q.Order("date DESC").Find(&records)
	out := []map[string]interface{}{}
	for _, r := range records {
		v := lqFilterAssessments(actor, s, r, start, end, studentID)
		if list, ok := v["assessments"].([]map[string]interface{}); ok && len(list) > 0 {
			out = append(out, v)
		}
	}
	return out, &st, nil
}

// ---- Higaad Tahdiid ----------------------------------------------------------------------------

var lqTahdiidStatuses = map[string]bool{"SOCDA": true, "DHAMMAADAY": true, "HAKADAY": true}

func (s *LegacyNodeService) HigaadTahdiidView(actor LegacyActor, r models.HigaadTahdiid) map[string]interface{} {
	var student interface{}
	if r.StudentID != nil {
		var st models.Student
		var sk interface{}
		if err := s.DB.First(&st, *r.StudentID).Error; err == nil && st.EducationCategory == "HIGAAD" {
			sk = s.lqStudentSketch(st.ID)
		}
		student = sk
		if student == nil {
			student = s.lqStudentSketch(*r.StudentID)
		}
	}
	return map[string]interface{}{
		"_id": idStr(r.ID), "type": r.Type, "class": s.lqClassSketch(r.ClassID),
		"student": student, "date": r.Date,
		"currentPoint":     s.lqPointSketch(actor, r.CurrentPointID, r.CurrentPointText),
		"targetPoint":      s.lqPointSketch(actor, r.TargetPointID, r.TargetPointText),
		"currentPointText": r.CurrentPointText, "targetPointText": r.TargetPointText,
		"status": r.Status, "teacher": idStrPtr(r.TeacherID),
		"createdAt": r.CreatedAt, "updatedAt": r.UpdatedAt,
	}
}

func (s *LegacyNodeService) NodeHigaadTahdiidClasses(actor LegacyActor) ([]models.Class, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if actor.User.Role.Name == models.RoleTeacher {
		ids := s.lqTeacherClassIDs(actor)
		if len(ids) == 0 {
			return []models.Class{}, nil
		}
		q = q.Where("id IN ?", ids)
	}
	var classes []models.Class
	if err := q.Order("name asc").Find(&classes).Error; err != nil {
		return nil, err
	}
	return classes, nil
}

func (s *LegacyNodeService) NodeHigaadTahdiidStudents(actor LegacyActor, classID uint) ([]models.Student, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	q := s.DB.Where("school_id = ? AND education_category = 'HIGAAD' AND is_active = ?", actor.SchoolID, true)
	if classID != 0 {
		if !s.lqCanManageClass(actor, classID) {
			return nil, ErrForbidden
		}
		q = q.Where("class_id = ?", classID)
	} else if actor.User.Role.Name == models.RoleTeacher {
		ids := s.lqTeacherClassIDs(actor)
		if len(ids) == 0 {
			return []models.Student{}, nil
		}
		q = q.Where("class_id IN ?", ids)
	}
	var list []models.Student
	err := q.Order("full_name asc").Find(&list).Error
	return list, err
}

func (s *LegacyNodeService) lqValidateTahdiid(actor LegacyActor, fields map[string]interface{}, base *models.HigaadTahdiid) (map[string]interface{}, string) {
	getStr := func(key string, def string) string {
		if v, ok := fields[key]; ok {
			return lnStr(v)
		}
		return def
	}
	typ := getStr("type", "")
	classID := lnID(fields, "classId", "class")
	studentID := lnID(fields, "studentId", "student")
	status := getStr("status", "")
	curText := strings.TrimSpace(getStr("currentPointText", ""))
	tgtText := strings.TrimSpace(getStr("targetPointText", ""))
	dateStr := getStr("date", "")
	if base != nil {
		if typ == "" {
			typ = base.Type
		}
		if classID == 0 {
			classID = base.ClassID
		}
		if status == "" {
			status = base.Status
		}
		if curText == "" {
			if base.CurrentPointID != nil {
				if p := s.lqResolveLearningPoint(actor, idStr(*base.CurrentPointID)); p != nil {
					curText = p.Name
				}
			}
			if curText == "" {
				curText = base.CurrentPointText
			}
		}
		if tgtText == "" {
			if base.TargetPointID != nil {
				if p := s.lqResolveLearningPoint(actor, idStr(*base.TargetPointID)); p != nil {
					tgtText = p.Name
				}
			}
			if tgtText == "" {
				tgtText = base.TargetPointText
			}
		}
		if dateStr == "" && base.Date != nil {
			dateStr = base.Date.Format("2006-01-02")
		}
		if _, ok := fields["studentId"]; !ok {
			studentID = uintVal(base.StudentID)
		}
	}
	if status == "" {
		status = "SOCDA"
	}
	if typ != "STUDENT" && typ != "GROUP" {
		return nil, "Dooro nooca Tahdiid-ka."
	}
	if classID == 0 || curText == "" || tgtText == "" || len(curText) > 200 || len(tgtText) > 200 {
		return nil, "Fasalka iyo labada meelood ee waxbarashada geli."
	}
	date, ok := parseFlexibleDate(dateStr)
	if !ok {
		return nil, "Geli taariikh sax ah."
	}
	if !lqTahdiidStatuses[status] {
		return nil, "Dooro xaalad sax ah."
	}
	if typ == "STUDENT" && studentID == 0 {
		return nil, "Dooro arday Higaad ah."
	}
	if typ == "GROUP" && studentID != 0 {
		return nil, "Diiwaanka kooxda kuma jiri karo arday gaar ah."
	}
	if !s.lqCanManageClass(actor, classID) {
		return nil, "Fasalkan ma lihid oggolaansho."
	}
	var cls models.Class
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, classID).First(&cls).Error; err != nil {
		return nil, "Fasalka lama helin."
	}
	cur := s.lqResolveLearningPoint(actor, curText)
	tgt := s.lqResolveLearningPoint(actor, tgtText)
	if cur != nil && tgt != nil && cur.Order > tgt.Order {
		return nil, "Halka laga rabo kama horrayn karto halka uu hadda marayo."
	}
	var higaadStudents []models.Student
	s.DB.Where("school_id = ? AND class_id = ? AND education_category = 'HIGAAD'", actor.SchoolID, classID).Find(&higaadStudents)
	if len(higaadStudents) == 0 {
		return nil, "Fasalkan kuma jiraan arday Higaad ah."
	}
	if typ == "STUDENT" {
		found := false
		for _, st := range higaadStudents {
			if st.ID == studentID {
				found = true
			}
		}
		if !found {
			return nil, "Dooro arday Higaad ah oo ku jira fasalkan."
		}
	}
	var curID, tgtID *uint
	curFinal, tgtFinal := curText, tgtText
	if cur != nil {
		curID = &cur.ID
		curFinal = cur.Name
	}
	if tgt != nil {
		tgtID = &tgt.ID
		tgtFinal = tgt.Name
	}
	var sidPtr *uint
	if typ == "STUDENT" {
		sidPtr = &studentID
	}
	return map[string]interface{}{
		"type": typ, "classId": classID, "studentId": sidPtr, "date": date,
		"currentPointId": curID, "targetPointId": tgtID,
		"currentPointText": curFinal, "targetPointText": tgtFinal, "status": status,
	}, ""
}

func (s *LegacyNodeService) NodeCreateHigaadTahdiid(actor LegacyActor, fields map[string]interface{}) (*models.HigaadTahdiid, string) {
	if err := s.requireSchool(actor); err != nil {
		return nil, "invalid"
	}
	v, msg := s.lqValidateTahdiid(actor, fields, nil)
	if msg != "" {
		return nil, msg
	}
	st, err := s.studentInSchool(actor.SchoolID, *v["studentId"].(*uint))
	if err != nil {
		return nil, "invalid"
	}
	if !st.IsActive {
		return nil, "student_inactive"
	}
	r := models.HigaadTahdiid{
		SchoolID: actor.SchoolID, Type: v["type"].(string), ClassID: v["classId"].(uint),
		StudentID: v["studentId"].(*uint), Date: ptrTime(v["date"].(time.Time)),
		CurrentPointID: v["currentPointId"].(*uint), TargetPointID: v["targetPointId"].(*uint),
		CurrentPointText: v["currentPointText"].(string), TargetPointText: v["targetPointText"].(string),
		Status: v["status"].(string),
	}
	if actor.User.Role.Name == models.RoleTeacher {
		var t models.Teacher
		if err := s.DB.Where("user_id = ?", actor.User.ID).First(&t).Error; err == nil {
			r.TeacherID = &t.ID
		}
	}
	if err := s.DB.Create(&r).Error; err != nil {
		return nil, "Diiwaanka Tahdiid-Hingaad lama kaydin karin."
	}
	return &r, ""
}

func ptrTime(t time.Time) *time.Time { return &t }

func (s *LegacyNodeService) NodeUpdateHigaadTahdiid(actor LegacyActor, id uint, fields map[string]interface{}) (*models.HigaadTahdiid, string) {
	if err := s.requireSchool(actor); err != nil {
		return nil, "invalid"
	}
	var r models.HigaadTahdiid
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&r).Error; err != nil {
		return nil, "NOT_FOUND"
	}
	if !s.lqCanManageClass(actor, r.ClassID) {
		return nil, "FORBIDDEN"
	}
	v, msg := s.lqValidateTahdiid(actor, fields, &r)
	if msg != "" {
		return nil, msg
	}
	nst, err := s.studentInSchool(actor.SchoolID, *v["studentId"].(*uint))
	if err != nil {
		return nil, "invalid"
	}
	if !nst.IsActive {
		return nil, "student_inactive"
	}
	r.Type = v["type"].(string)
	r.ClassID = v["classId"].(uint)
	r.StudentID = v["studentId"].(*uint)
	r.Date = ptrTime(v["date"].(time.Time))
	r.CurrentPointID = v["currentPointId"].(*uint)
	r.TargetPointID = v["targetPointId"].(*uint)
	r.CurrentPointText = v["currentPointText"].(string)
	r.TargetPointText = v["targetPointText"].(string)
	r.Status = v["status"].(string)
	if err := s.DB.Save(&r).Error; err != nil {
		return nil, "Diiwaanka Tahdiid-Hingaad lama cusboonaysiin karin."
	}
	return &r, ""
}

func (s *LegacyNodeService) NodeDeleteHigaadTahdiid(actor LegacyActor, id uint) string {
	if err := s.requireSchool(actor); err != nil {
		return "invalid"
	}
	var r models.HigaadTahdiid
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&r).Error; err != nil {
		return "NOT_FOUND"
	}
	if !s.lqCanManageClass(actor, r.ClassID) {
		return "FORBIDDEN"
	}
	if err := s.DB.Delete(&r).Error; err != nil {
		return "Diiwaanka Tahdiid-Hingaad lama tirtiri karin."
	}
	return ""
}

func (s *LegacyNodeService) NodeListHigaadTahdiid(actor LegacyActor) ([]models.HigaadTahdiid, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if actor.User.Role.Name == models.RoleTeacher {
		ids := s.lqTeacherClassIDs(actor)
		if len(ids) == 0 {
			return []models.HigaadTahdiid{}, nil
		}
		q = q.Where("class_id IN ?", ids)
	}
	var list []models.HigaadTahdiid
	if err := q.Order("date DESC, updated_at DESC").Find(&list).Error; err != nil {
		return nil, err
	}
	var higaadClassIDs []uint
	s.DB.Model(&models.Student{}).Where("school_id = ? AND education_category = 'HIGAAD' AND class_id IS NOT NULL", actor.SchoolID).Distinct("class_id").Pluck("class_id", &higaadClassIDs)
	set := map[uint]bool{}
	for _, id := range higaadClassIDs {
		set[id] = true
	}
	out := []models.HigaadTahdiid{}
	for _, r := range list {
		if r.Type == "GROUP" {
			if set[r.ClassID] {
				out = append(out, r)
			}
			continue
		}
		if r.StudentID != nil {
			var st models.Student
			if err := s.DB.First(&st, *r.StudentID).Error; err == nil && st.EducationCategory == "HIGAAD" {
				out = append(out, r)
			}
		}
	}
	return out, nil
}

func (s *LegacyNodeService) NodeHigaadTahdiidReport(actor LegacyActor, q map[string]string) ([]models.HigaadTahdiid, string) {
	if err := s.requireSchool(actor); err != nil {
		return nil, "invalid"
	}
	classID := parseIDValue(q["classId"])
	studentID := parseIDValue(q["studentId"])
	startStr, endStr := q["startDate"], q["endDate"]
	if startStr == "" || endStr == "" {
		return nil, "Dooro taariikhda bilowga iyo dhammaadka."
	}
	start, ok1 := parseFlexibleDate(startStr)
	end, ok2 := parseFlexibleDate(endStr)
	if !ok1 || !ok2 || end.Before(start) {
		return nil, "Geli taariikho sax ah."
	}
	if classID == 0 && studentID == 0 {
		return nil, "Dooro fasal ama arday Higaad ah."
	}
	if classID != 0 && !s.lqCanManageClass(actor, classID) {
		return nil, "Fasalkan ma lihid oggolaansho."
	}
	query := s.DB.Where("school_id = ? AND date >= ? AND date < ?", actor.SchoolID, start, end.Add(24*time.Hour))
	if classID != 0 {
		query = query.Where("class_id = ?", classID)
	}
	if studentID != 0 {
		var st models.Student
		if err := s.DB.Where("school_id = ? AND id = ? AND education_category = 'HIGAAD'", actor.SchoolID, studentID).First(&st).Error; err != nil {
			return nil, "NOT_FOUND_STUDENT"
		}
		if !s.lqCanManageClass(actor, uintVal(st.ClassID)) {
			return nil, "Fasalkan ma lihid oggolaansho."
		}
		if classID != 0 && uintVal(st.ClassID) != classID {
			return nil, "Ardaygu kuma jiro fasalka la doortay."
		}
		query = query.Where("student_id = ? AND type = 'STUDENT'", studentID)
	}
	var list []models.HigaadTahdiid
	if err := query.Order("date DESC, updated_at DESC").Find(&list).Error; err != nil {
		return nil, "Warbixinta Tahdiid-Higaad lama soo gelin karin."
	}
	out := []models.HigaadTahdiid{}
	for _, r := range list {
		if r.Type == "GROUP" {
			if studentID == 0 {
				out = append(out, r)
			}
			continue
		}
		if r.StudentID != nil {
			var st models.Student
			if err := s.DB.First(&st, *r.StudentID).Error; err == nil && st.EducationCategory == "HIGAAD" {
				out = append(out, r)
			}
		}
	}
	return out, ""
}

// ---- Quran completion / stopped ---------------------------------------------------------------

func (s *LegacyNodeService) QuranCompletionView(c models.QuranCompletion) map[string]interface{} {
	out := map[string]interface{}{}
	if c.PayloadJSON != "" {
		var p map[string]interface{}
		if err := json.Unmarshal([]byte(c.PayloadJSON), &p); err == nil {
			out = p
		}
	}
	out["_id"] = idStr(c.ID)
	out["student"] = s.lqStudentSketch(c.StudentID)
	out["class"] = s.lqClassSketch(c.ClassID)
	out["completionDate"] = c.CompletionDate
	out["completionTime"] = c.CompletionTime
	out["completionType"] = c.CompletionType
	out["grade"] = c.Grade
	out["notes"] = c.Notes
	out["certificateUrl"] = c.CertificateURL
	out["certificatePublicId"] = c.CertificatePublicID
	out["createdBy"] = s.lqUserSketch(uintVal(c.CreatedBy))
	out["createdAt"] = c.CreatedAt
	out["updatedAt"] = c.UpdatedAt
	return out
}

func (s *LegacyNodeService) QuranStoppedView(st models.QuranStopped) map[string]interface{} {
	out := map[string]interface{}{}
	if st.PayloadJSON != "" {
		var p map[string]interface{}
		if err := json.Unmarshal([]byte(st.PayloadJSON), &p); err == nil {
			out = p
		}
	}
	out["_id"] = idStr(st.ID)
	out["student"] = s.lqStudentSketch(st.StudentID)
	out["class"] = s.lqClassSketch(st.ClassID)
	out["reason"] = st.Reason
	out["stoppedDate"] = st.StoppedDate
	out["stoppedBy"] = s.lqUserSketch(uintVal(st.StoppedBy))
	out["restoredAt"] = st.RestoredAt
	out["restoredBy"] = s.lqUserSketch(uintVal(st.RestoredBy))
	out["restorationReason"] = st.RestorationReason
	out["createdAt"] = st.CreatedAt
	out["updatedAt"] = st.UpdatedAt
	return out
}

func (s *LegacyNodeService) NodeCreateQuranCompletion(actor LegacyActor, fields map[string]interface{}, certURL, certPublicID string) (*models.QuranCompletion, string, int) {
	if err := s.requireSchool(actor); err != nil {
		return nil, "invalid", 403
	}
	studentID := lnID(fields, "student", "studentId")
	classID := lnID(fields, "class", "classId")
	date, okDate := lqTimeField(fields, "completionDate")
	ctype := lnStrField(fields, "completionType")
	grade := lnStrField(fields, "grade")
	if studentID == 0 || classID == 0 || !okDate || ctype == "" || grade == "" {
		return nil, "Student, class, completion date, type, and grade are required.", 400
	}
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, studentID).First(&st).Error; err != nil {
		return nil, "Student not found.", 404
	}
	if !st.IsActive {
		return nil, "Student is deactivated.", 409
	}
	var cls models.Class
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, classID).First(&cls).Error; err != nil {
		return nil, "Class not found.", 404
	}
	if uintVal(st.ClassID) != classID {
		return nil, "Student does not belong to the selected class.", 400
	}
	if !s.lqCanManageClass(actor, classID) {
		return nil, "Forbidden - not authorized for this class.", 403
	}
	qStatus := st.QuranStatus
	if qStatus == "" {
		qStatus = "wada"
	}
	if qStatus != "wada" {
		msg := "Student is already stopped."
		if qStatus == "dhameeyey" {
			msg = "Student is already completed."
		}
		return nil, msg, 400
	}
	var exists int64
	s.DB.Model(&models.QuranCompletion{}).Where("school_id = ? AND student_id = ?", actor.SchoolID, studentID).Count(&exists)
	if exists > 0 {
		return nil, "A completion record already exists for this student.", 400
	}
	payload, _ := json.Marshal(fields)
	c := models.QuranCompletion{
		SchoolID: actor.SchoolID, StudentID: studentID, ClassID: classID,
		CompletionDate: date, CompletionTime: lnStrField(fields, "completionTime"),
		CompletionType: ctype, Grade: grade, Notes: lnStrField(fields, "notes"),
		CertificateURL: certURL, CertificatePublicID: certPublicID,
		CreatedBy: &actor.User.ID, PayloadJSON: string(payload),
	}
	if err := s.DB.Create(&c).Error; err != nil {
		return nil, "Server error.", 500
	}
	st.QuranStatus = "dhameeyey"
	_ = s.DB.Save(&st).Error
	return &c, "", 201
}

func (s *LegacyNodeService) NodeListQuranCompletions(actor LegacyActor, q map[string]string) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	query := s.DB.Where("school_id = ?", actor.SchoolID)
	if v := parseIDValue(q["classId"]); v != 0 {
		query = query.Where("class_id = ?", v)
	}
	if q["completionType"] != "" {
		query = query.Where("completion_type = ?", q["completionType"])
	}
	if q["grade"] != "" {
		query = query.Where("grade = ?", q["grade"])
	}
	if q["startDate"] != "" {
		if t, ok := parseFlexibleDate(q["startDate"]); ok {
			query = query.Where("completion_date >= ?", t)
		}
	}
	if q["endDate"] != "" {
		if t, ok := parseFlexibleDate(q["endDate"]); ok {
			query = query.Where("completion_date <= ?", t.Add(24*time.Hour-time.Second))
		}
	}
	var list []models.QuranCompletion
	if err := query.Order("completion_date DESC, id DESC").Find(&list).Error; err != nil {
		return nil, err
	}
	search := strings.ToLower(q["search"])
	out := []map[string]interface{}{}
	for _, c := range list {
		if actor.User.Role.Name == models.RoleTeacher && !s.lqCanManageClass(actor, c.ClassID) {
			continue
		}
		if search != "" {
			var st models.Student
			_ = s.DB.First(&st, c.StudentID).Error
			if !strings.Contains(strings.ToLower(st.FullName), search) && !strings.Contains(strings.ToLower(st.StudentCode), search) {
				continue
			}
		}
		out = append(out, s.QuranCompletionView(c))
	}
	return out, nil
}

func (s *LegacyNodeService) NodeGetQuranCompletion(actor LegacyActor, id uint) (*models.QuranCompletion, string, int) {
	c, err := s.lqGetCompletion(actor, id)
	if err != nil {
		return nil, "Completion record not found.", 404
	}
	if actor.User.Role.Name == models.RoleTeacher && !s.lqCanManageClass(actor, c.ClassID) {
		return nil, "Forbidden.", 403
	}
	return c, "", 200
}

func (s *LegacyNodeService) lqGetCompletion(actor LegacyActor, id uint) (*models.QuranCompletion, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var c models.QuranCompletion
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&c).Error; err != nil {
		return nil, ErrNotFound
	}
	return &c, nil
}

func (s *LegacyNodeService) NodeUpdateQuranCompletion(actor LegacyActor, id uint, fields map[string]interface{}) (*models.QuranCompletion, string, int) {
	c, msg, code := s.NodeGetQuranCompletion(actor, id)
	if msg != "" {
		return nil, msg, code
	}
	if t, ok := lqTimeField(fields, "completionDate"); ok {
		c.CompletionDate = t
	}
	if v, ok := fields["completionTime"]; ok {
		c.CompletionTime = lnStr(v)
	}
	if v := lnStrField(fields, "completionType"); v != "" {
		c.CompletionType = v
	}
	if v := lnStrField(fields, "grade"); v != "" {
		c.Grade = v
	}
	if v, ok := fields["notes"]; ok {
		c.Notes = lnStr(v)
	}
	if err := s.DB.Save(c).Error; err != nil {
		return nil, "Server error.", 500
	}
	return c, "", 200
}

func (s *LegacyNodeService) NodeDeleteQuranCompletion(actor LegacyActor, id uint) string {
	c, msg, _ := s.NodeGetQuranCompletion(actor, id)
	if msg != "" {
		return msg
	}
	var st models.Student
	if err := s.DB.First(&st, c.StudentID).Error; err == nil {
		st.QuranStatus = "wada"
		_ = s.DB.Save(&st).Error
	}
	if err := s.DB.Delete(c).Error; err != nil {
		return "Server error."
	}
	return ""
}

func (s *LegacyNodeService) NodeStudentQuranStatus(actor LegacyActor, studentID uint) (map[string]interface{}, string, int) {
	if err := s.requireSchool(actor); err != nil {
		return nil, "invalid", 403
	}
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, studentID).First(&st).Error; err != nil {
		return nil, "Student not found.", 404
	}
	var completion interface{}
	var comp models.QuranCompletion
	if err := s.DB.Where("school_id = ? AND student_id = ?", actor.SchoolID, studentID).First(&comp).Error; err == nil {
		completion = s.QuranCompletionView(comp)
	}
	var stopped interface{}
	var qs models.QuranStopped
	if err := s.DB.Where("school_id = ? AND student_id = ? AND restored_at IS NULL", actor.SchoolID, studentID).First(&qs).Error; err == nil {
		stopped = s.QuranStoppedView(qs)
	}
	student := s.StudentView(st, nil)
	if st.ClassID != nil {
		student["class"] = s.lqClassSketch(*st.ClassID)
	}
	return map[string]interface{}{
		"student": student, "quranStatus": st.QuranStatus,
		"completion": completion, "stopped": stopped,
	}, "", 200
}

func (s *LegacyNodeService) NodeCreateQuranStopped(actor LegacyActor, fields map[string]interface{}) (*models.QuranStopped, string, int) {
	if err := s.requireSchool(actor); err != nil {
		return nil, "invalid", 403
	}
	studentID := lnID(fields, "student", "studentId")
	classID := lnID(fields, "class", "classId")
	reason := lnStrField(fields, "reason")
	date, ok := lqTimeField(fields, "stoppedDate")
	if studentID == 0 || classID == 0 || reason == "" || !ok {
		return nil, "Student, class, reason, and date are required.", 400
	}
	var st models.Student
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, studentID).First(&st).Error; err != nil {
		return nil, "Student not found.", 404
	}
	if !st.IsActive {
		return nil, "Student is deactivated.", 409
	}
	var cls models.Class
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, classID).First(&cls).Error; err != nil {
		return nil, "Class not found.", 404
	}
	if uintVal(st.ClassID) != classID {
		return nil, "Student does not belong to the selected class.", 400
	}
	if !s.lqCanManageClass(actor, classID) {
		return nil, "Forbidden - not authorized for this class.", 403
	}
	qStatus := st.QuranStatus
	if qStatus == "" {
		qStatus = "wada"
	}
	if qStatus != "wada" {
		msg := "Student is already stopped."
		if qStatus == "dhameeyey" {
			msg = "Student is already completed."
		}
		return nil, msg, 400
	}
	var exists int64
	s.DB.Model(&models.QuranStopped{}).Where("school_id = ? AND student_id = ? AND restored_at IS NULL", actor.SchoolID, studentID).Count(&exists)
	if exists > 0 {
		return nil, "An active stopped record already exists for this student.", 400
	}
	payload, _ := json.Marshal(fields)
	r := models.QuranStopped{
		SchoolID: actor.SchoolID, StudentID: studentID, ClassID: classID,
		Reason: reason, StoppedDate: date, StoppedBy: &actor.User.ID, PayloadJSON: string(payload),
	}
	if err := s.DB.Create(&r).Error; err != nil {
		return nil, "Server error.", 500
	}
	st.QuranStatus = "laga-joojiyay"
	_ = s.DB.Save(&st).Error
	return &r, "", 201
}

func (s *LegacyNodeService) NodeListQuranStoppeds(actor LegacyActor, q map[string]string) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	base := s.DB.Where("school_id = ? AND restored_at IS NULL", actor.SchoolID)
	if v := parseIDValue(q["classId"]); v != 0 {
		base = base.Where("class_id = ?", v)
	}
	if q["startDate"] != "" {
		if t, ok := parseFlexibleDate(q["startDate"]); ok {
			base = base.Where("stopped_date >= ?", t)
		}
	}
	if q["endDate"] != "" {
		if t, ok := parseFlexibleDate(q["endDate"]); ok {
			base = base.Where("stopped_date <= ?", t.Add(24*time.Hour-time.Second))
		}
	}
	var list []models.QuranStopped
	if err := base.Order("stopped_date DESC, id DESC").Find(&list).Error; err != nil {
		return nil, err
	}
	search := strings.ToLower(q["search"])
	out := []map[string]interface{}{}
	for _, r := range list {
		if actor.User.Role.Name == models.RoleTeacher && !s.lqCanManageClass(actor, r.ClassID) {
			continue
		}
		if search != "" {
			var st models.Student
			_ = s.DB.First(&st, r.StudentID).Error
			if !strings.Contains(strings.ToLower(st.FullName), search) && !strings.Contains(strings.ToLower(st.StudentCode), search) {
				continue
			}
		}
		out = append(out, s.QuranStoppedView(r))
	}
	return out, nil
}

func (s *LegacyNodeService) NodeRestoreQuranStopped(actor LegacyActor, id uint, reason string) (*models.QuranStopped, string, int) {
	if err := s.requireSchool(actor); err != nil {
		return nil, "invalid", 403
	}
	var r models.QuranStopped
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&r).Error; err != nil {
		return nil, "Stopped record not found.", 404
	}
	if !s.lqCanManageClass(actor, r.ClassID) {
		return nil, "Forbidden.", 403
	}
	var st models.Student
	if err := s.DB.First(&st, r.StudentID).Error; err == nil {
		st.QuranStatus = "wada"
		_ = s.DB.Save(&st).Error
	}
	now := time.Now()
	r.RestoredAt = &now
	r.RestoredBy = &actor.User.ID
	r.RestorationReason = reason
	if err := s.DB.Save(&r).Error; err != nil {
		return nil, "Server error.", 500
	}
	return &r, "", 200
}

func (s *LegacyNodeService) NodeUpdateQuranStopped(actor LegacyActor, id uint, fields map[string]interface{}) (*models.QuranStopped, string, int) {
	if err := s.requireSchool(actor); err != nil {
		return nil, "invalid", 403
	}
	var r models.QuranStopped
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&r).Error; err != nil {
		return nil, "Stopped record not found.", 404
	}
	if !s.lqCanManageClass(actor, r.ClassID) {
		return nil, "Forbidden.", 403
	}
	if v := lnStrField(fields, "reason"); v != "" {
		r.Reason = v
	}
	if err := s.DB.Save(&r).Error; err != nil {
		return nil, "Server error.", 500
	}
	return &r, "", 200
}

// ---- Tasks / plans --------------------------------------------------------------------------------

var lqTaskStatusList = []string{"sugaya", "socda", "dhamaaday", "la-joojiyey"}

func lqIsOverdue(t models.Task, now time.Time) bool {
	if t.Status == "dhamaaday" || t.Status == "la-joojiyey" {
		return false
	}
	end := time.Date(t.DueDate.Year(), t.DueDate.Month(), t.DueDate.Day(), 23, 59, 59, 0, t.DueDate.Location())
	return end.Before(now)
}

func lqEffectiveStatus(t models.Task, now time.Time) string {
	if lqIsOverdue(t, now) {
		return "daahay"
	}
	return t.Status
}

func lqDaysBetween(from, to time.Time) int {
	d1 := time.Date(from.Year(), from.Month(), from.Day(), 0, 0, 0, 0, from.Location())
	d2 := time.Date(to.Year(), to.Month(), to.Day(), 0, 0, 0, 0, to.Location())
	return int(d2.Sub(d1).Hours() / 24)
}

func (s *LegacyNodeService) TaskView(t models.Task) map[string]interface{} {
	now := time.Now()
	eff := lqEffectiveStatus(t, now)
	planSketch := map[string]interface{}{"_id": idStr(t.PlanID), "title": "", "isActive": false}
	var plan models.TaskPlan
	if err := s.DB.Where("school_id = ? AND id = ?", t.SchoolID, t.PlanID).First(&plan).Error; err == nil {
		planSketch = map[string]interface{}{"_id": idStr(plan.ID), "title": plan.Title, "isActive": plan.IsActive}
	}
	days := 0
	if eff == "daahay" {
		days = lqDaysBetween(t.DueDate, now)
		if days < 0 {
			days = 0
		}
	}
	return map[string]interface{}{
		"_id": idStr(t.ID), "plan": planSketch,
		"title": t.Title, "description": t.Description,
		"startDate": t.StartDate, "dueDate": t.DueDate, "status": t.Status,
		"assignedTo":  s.lqUserSketch(uintVal(t.AssignedTo)),
		"completedAt": t.CompletedAt, "cancelledAt": t.CancelledAt,
		"createdBy":       s.lqUserSketch(t.CreatedBy),
		"effectiveStatus": eff, "effectiveStatusLabel": lqTaskLabels[eff],
		"isOverdue": eff == "daahay", "daysOverdue": days,
		"createdAt": t.CreatedAt, "updatedAt": t.UpdatedAt,
	}
}

func lqEmptyBreakdown() map[string]interface{} {
	return map[string]interface{}{
		"taskCount": 0, "total": 0, "completed": 0, "cancelled": 0,
		"ongoing": 0, "pending": 0, "overdue": 0, "progress": 0,
	}
}

func (s *LegacyNodeService) lqPlanBreakdown(actor LegacyActor, planIDs []uint) map[uint]map[string]interface{} {
	out := map[uint]map[string]interface{}{}
	if len(planIDs) == 0 {
		return out
	}
	var tasks []models.Task
	s.DB.Where("school_id = ? AND plan_id IN ?", actor.SchoolID, planIDs).Find(&tasks)
	now := time.Now()
	for _, t := range tasks {
		b, ok := out[t.PlanID]
		if !ok {
			b = lqEmptyBreakdown()
			out[t.PlanID] = b
		}
		b["taskCount"] = b["taskCount"].(int) + 1
		b["total"] = b["total"].(int) + 1
		switch t.Status {
		case "dhamaaday":
			b["completed"] = b["completed"].(int) + 1
		case "la-joojiyey":
			b["cancelled"] = b["cancelled"].(int) + 1
		case "socda":
			b["ongoing"] = b["ongoing"].(int) + 1
		case "sugaya":
			b["pending"] = b["pending"].(int) + 1
		}
		if lqIsOverdue(t, now) {
			b["overdue"] = b["overdue"].(int) + 1
		}
	}
	for _, b := range out {
		if b["total"].(int) > 0 {
			b["progress"] = int(float64(b["completed"].(int)) / float64(b["total"].(int)) * 100)
		}
	}
	return out
}

func (s *LegacyNodeService) TaskPlanView(p models.TaskPlan, breakdown map[string]interface{}) map[string]interface{} {
	out := map[string]interface{}{
		"_id": idStr(p.ID), "title": p.Title, "description": p.Description,
		"startDate": p.StartDate, "endDate": p.EndDate, "isActive": p.IsActive,
		"createdBy": s.lqUserSketch(p.CreatedBy),
		"createdAt": p.CreatedAt, "updatedAt": p.UpdatedAt,
	}
	if breakdown == nil {
		breakdown = lqEmptyBreakdown()
	}
	for k, v := range breakdown {
		out[k] = v
	}
	return out
}

func (s *LegacyNodeService) NodeListTaskPlans(actor LegacyActor, activeOnly *bool) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if activeOnly != nil {
		q = q.Where("is_active = ?", *activeOnly)
	}
	var list []models.TaskPlan
	if err := q.Order("start_date DESC").Find(&list).Error; err != nil {
		return nil, err
	}
	ids := make([]uint, 0, len(list))
	for _, p := range list {
		ids = append(ids, p.ID)
	}
	breakdowns := s.lqPlanBreakdown(actor, ids)
	out := []map[string]interface{}{}
	for _, p := range list {
		out = append(out, s.TaskPlanView(p, breakdowns[p.ID]))
	}
	return out, nil
}

func (s *LegacyNodeService) NodeGetTaskPlan(actor LegacyActor, id uint) (*models.TaskPlan, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var p models.TaskPlan
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&p).Error; err != nil {
		return nil, ErrNotFound
	}
	return &p, nil
}

func (s *LegacyNodeService) NodeCreateTaskPlan(actor LegacyActor, fields map[string]interface{}) (*models.TaskPlan, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	title := strings.TrimSpace(lnStrField(fields, "title"))
	start, ok1 := lqTimeField(fields, "startDate")
	end, ok2 := lqTimeField(fields, "endDate")
	if title == "" || !ok1 || !ok2 || end.Before(start) {
		return nil, ErrValidation
	}
	p := models.TaskPlan{
		SchoolID: actor.SchoolID, Title: title, Description: strings.TrimSpace(lnStrField(fields, "description")),
		StartDate: start, EndDate: end, IsActive: true, CreatedBy: actor.User.ID,
	}
	if v, ok := fields["isActive"]; ok {
		p.IsActive = lnBool(v)
	}
	if err := s.DB.Create(&p).Error; err != nil {
		return nil, err
	}
	return &p, nil
}

func (s *LegacyNodeService) NodeUpdateTaskPlan(actor LegacyActor, id uint, fields map[string]interface{}) (*models.TaskPlan, error) {
	p, err := s.NodeGetTaskPlan(actor, id)
	if err != nil {
		return nil, err
	}
	if v, ok := fields["title"]; ok {
		p.Title = strings.TrimSpace(lnStr(v))
	}
	if v, ok := fields["description"]; ok {
		p.Description = strings.TrimSpace(lnStr(v))
	}
	if t, ok := lqTimeField(fields, "startDate"); ok {
		p.StartDate = t
	}
	if t, ok := lqTimeField(fields, "endDate"); ok {
		p.EndDate = t
	}
	if p.EndDate.Before(p.StartDate) {
		return nil, ErrValidation
	}
	if v, ok := fields["isActive"]; ok {
		p.IsActive = lnBool(v)
	}
	if err := s.DB.Save(p).Error; err != nil {
		return nil, err
	}
	return p, nil
}

func (s *LegacyNodeService) NodeToggleTaskPlan(actor LegacyActor, id uint) (*models.TaskPlan, error) {
	p, err := s.NodeGetTaskPlan(actor, id)
	if err != nil {
		return nil, err
	}
	p.IsActive = !p.IsActive
	if err := s.DB.Save(p).Error; err != nil {
		return nil, err
	}
	return p, nil
}

func (s *LegacyNodeService) NodeDeleteTaskPlan(actor LegacyActor, id uint, force bool) (int, *int, error) {
	p, err := s.NodeGetTaskPlan(actor, id)
	if err != nil {
		return 0, nil, err
	}
	var total int64
	s.DB.Model(&models.Task{}).Where("school_id = ? AND plan_id = ?", actor.SchoolID, id).Count(&total)
	var open int64
	s.DB.Model(&models.Task{}).Where("school_id = ? AND plan_id = ? AND status NOT IN ?", actor.SchoolID, id, []string{"dhamaaday", "la-joojiyey"}).Count(&open)
	if open > 0 && !force {
		o := int(open)
		tot := int(total)
		return tot, &o, ErrConflict
	}
	if total > 0 {
		s.DB.Where("school_id = ? AND plan_id = ?", actor.SchoolID, id).Delete(&models.Task{})
	}
	if err := s.DB.Delete(p).Error; err != nil {
		return 0, nil, err
	}
	return int(total), nil, nil
}

func (s *LegacyNodeService) NodeCreateTask(actor LegacyActor, planID uint, fields map[string]interface{}) (*models.Task, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if _, err := s.NodeGetTaskPlan(actor, planID); err != nil {
		return nil, ErrNotFound
	}
	title := strings.TrimSpace(lnStrField(fields, "title"))
	start, ok1 := lqTimeField(fields, "startDate")
	due, ok2 := lqTimeField(fields, "dueDate")
	if title == "" || !ok1 || !ok2 || due.Before(start) {
		return nil, ErrValidation
	}
	status := lnStrField(fields, "status")
	validStatus := false
	for _, st := range lqTaskStatusList {
		if st == status {
			validStatus = true
		}
	}
	if !validStatus {
		status = "sugaya"
	}
	t := models.Task{
		SchoolID: actor.SchoolID, PlanID: planID, Title: title,
		Description: strings.TrimSpace(lnStrField(fields, "description")),
		StartDate:   start, DueDate: due, Status: status, CreatedBy: actor.User.ID,
	}
	if v := lnID(fields, "assignedTo"); v != 0 {
		t.AssignedTo = &v
	}
	now := time.Now()
	if status == "dhamaaday" {
		t.CompletedAt = &now
	}
	if status == "la-joojiyey" {
		t.CancelledAt = &now
	}
	if err := s.DB.Create(&t).Error; err != nil {
		return nil, err
	}
	return &t, nil
}

func (s *LegacyNodeService) lqTaskQuery(actor LegacyActor, q map[string]string) ([]models.Task, string, error) {
	query := s.DB.Where("school_id = ?", actor.SchoolID)
	view := q["view"]
	if view == "" {
		view = "all"
	}
	now := time.Now()
	switch view {
	case "ongoing":
		query = query.Where("status = 'socda'")
	case "pending":
		query = query.Where("status = 'sugaya'")
	case "completed":
		query = query.Where("status = 'dhamaaday'")
	case "cancelled":
		query = query.Where("status = 'la-joojiyey'")
	case "overdue":
		query = query.Where("status IN ('sugaya','socda') AND due_date < ?", lqStartOfToday(now))
	default:
		if q["status"] == "daahay" {
			query = query.Where("status IN ('sugaya','socda') AND due_date < ?", lqStartOfToday(now))
		} else if q["status"] != "" {
			for _, st := range lqTaskStatusList {
				if st == q["status"] {
					query = query.Where("status = ?", st)
				}
			}
		}
	}
	if v := parseIDValue(q["planId"]); v != 0 {
		query = query.Where("plan_id = ?", v)
	}
	if q["from"] != "" {
		if t, ok := parseFlexibleDate(q["from"]); ok {
			query = query.Where("due_date >= ?", t)
		}
	}
	if q["to"] != "" {
		if t, ok := parseFlexibleDate(q["to"]); ok {
			query = query.Where("due_date <= ?", t.Add(24*time.Hour-time.Second))
		}
	}
	var list []models.Task
	if err := query.Order("due_date asc, id desc").Find(&list).Error; err != nil {
		return nil, view, err
	}
	search := strings.ToLower(q["search"])
	if search != "" {
		filtered := []models.Task{}
		for _, t := range list {
			if strings.Contains(strings.ToLower(t.Title), search) || strings.Contains(strings.ToLower(t.Description), search) {
				filtered = append(filtered, t)
			}
		}
		list = filtered
	}
	return list, view, nil
}

func lqStartOfToday(t time.Time) time.Time {
	return time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, t.Location())
}

func (s *LegacyNodeService) NodeListTasks(actor LegacyActor, q map[string]string) ([]map[string]interface{}, string, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, "", err
	}
	list, view, err := s.lqTaskQuery(actor, q)
	if err != nil {
		return nil, view, err
	}
	out := []map[string]interface{}{}
	for _, t := range list {
		out = append(out, s.TaskView(t))
	}
	return out, view, nil
}

func (s *LegacyNodeService) NodeTasksByPlan(actor LegacyActor, planID uint) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var list []models.Task
	if err := s.DB.Where("school_id = ? AND plan_id = ?", actor.SchoolID, planID).Order("due_date asc").Find(&list).Error; err != nil {
		return nil, err
	}
	out := []map[string]interface{}{}
	for _, t := range list {
		out = append(out, s.TaskView(t))
	}
	return out, nil
}

func (s *LegacyNodeService) NodeGetTask(actor LegacyActor, id uint) (*models.Task, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var t models.Task
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&t).Error; err != nil {
		return nil, ErrNotFound
	}
	return &t, nil
}

func (s *LegacyNodeService) NodeUpdateTask(actor LegacyActor, id uint, fields map[string]interface{}) (*models.Task, error) {
	t, err := s.NodeGetTask(actor, id)
	if err != nil {
		return nil, err
	}
	if v, ok := fields["title"]; ok {
		t.Title = strings.TrimSpace(lnStr(v))
	}
	if v, ok := fields["description"]; ok {
		t.Description = strings.TrimSpace(lnStr(v))
	}
	if ts, ok := lqTimeField(fields, "startDate"); ok {
		t.StartDate = ts
	}
	if td, ok := lqTimeField(fields, "dueDate"); ok {
		t.DueDate = td
	}
	if t.DueDate.Before(t.StartDate) {
		return nil, ErrValidation
	}
	if v, ok := fields["assignedTo"]; ok {
		aid := lnID(map[string]interface{}{"assignedTo": v})
		if aid == 0 {
			t.AssignedTo = nil
		} else {
			t.AssignedTo = &aid
		}
	}
	if err := s.DB.Save(t).Error; err != nil {
		return nil, err
	}
	return t, nil
}

func (s *LegacyNodeService) NodeUpdateTaskStatus(actor LegacyActor, id uint, status string) (*models.Task, error) {
	valid := false
	for _, st := range lqTaskStatusList {
		if st == status {
			valid = true
		}
	}
	if !valid {
		return nil, ErrValidation
	}
	t, err := s.NodeGetTask(actor, id)
	if err != nil {
		return nil, err
	}
	now := time.Now()
	t.Status = status
	switch status {
	case "dhamaaday":
		t.CompletedAt = &now
		t.CancelledAt = nil
	case "la-joojiyey":
		t.CancelledAt = &now
		t.CompletedAt = nil
	default:
		t.CompletedAt = nil
		t.CancelledAt = nil
	}
	if err := s.DB.Save(t).Error; err != nil {
		return nil, err
	}
	return t, nil
}

func (s *LegacyNodeService) NodeDeleteTask(actor LegacyActor, id uint) error {
	t, err := s.NodeGetTask(actor, id)
	if err != nil {
		return err
	}
	return s.DB.Delete(t).Error
}

func (s *LegacyNodeService) NodeTaskStats(actor LegacyActor) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	counts, overdue := s.lqTaskCounts(actor)
	var total int64
	s.DB.Model(&models.Task{}).Where("school_id = ?", actor.SchoolID).Count(&total)
	return map[string]interface{}{
		"sugaya": counts["sugaya"], "socda": counts["socda"],
		"dhamaaday": counts["dhamaaday"], "la-joojiyey": counts["la-joojiyey"],
		"daahay": overdue, "total": int(total),
		"pending": counts["sugaya"] + counts["socda"],
	}, nil
}

// ---- Activities ---------------------------------------------------------------------------------

var lqInitialActivityCategories = []string{"Tartan", "Abaalmarin", "Dalxiis", "Ciyaar", "Kulan Waalid", "Xaflad", "Kale"}

func lqNormalizeActivityName(name string) string {
	return strings.ToLower(strings.Join(strings.Fields(strings.TrimSpace(name)), " "))
}

func (s *LegacyNodeService) ActivityCategoryView(c models.ActivityCategory) map[string]interface{} {
	return map[string]interface{}{
		"_id": idStr(c.ID), "name": c.Name, "normalizedName": c.NormalizedName,
		"isActive": c.IsActive, "createdAt": c.CreatedAt, "updatedAt": c.UpdatedAt,
	}
}

func (s *LegacyNodeService) NodeListActivityCategories(actor LegacyActor) ([]models.ActivityCategory, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	// Seed initial categories once per school (Node seeds globally).
	var count int64
	s.DB.Model(&models.ActivityCategory{}).Where("school_id = ?", actor.SchoolID).Count(&count)
	if count == 0 {
		for _, name := range lqInitialActivityCategories {
			_ = s.DB.Create(&models.ActivityCategory{
				SchoolID: actor.SchoolID, Name: name,
				NormalizedName: lqNormalizeActivityName(name), IsActive: true,
			}).Error
		}
	}
	var list []models.ActivityCategory
	err := s.DB.Where("school_id = ? AND is_active = ?", actor.SchoolID, true).Order("name asc").Find(&list).Error
	return list, err
}

func (s *LegacyNodeService) NodeGetActivityCategory(actor LegacyActor, id uint) (*models.ActivityCategory, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var c models.ActivityCategory
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&c).Error; err != nil {
		return nil, ErrNotFound
	}
	return &c, nil
}

func (s *LegacyNodeService) NodeCreateActivityCategory(actor LegacyActor, fields map[string]interface{}) (*models.ActivityCategory, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	name := strings.Join(strings.Fields(strings.TrimSpace(lnStrField(fields, "name"))), " ")
	if name == "" || len(name) > 80 {
		return nil, ErrValidation
	}
	norm := lqNormalizeActivityName(name)
	var exists int64
	s.DB.Model(&models.ActivityCategory{}).Where("school_id = ? AND normalized_name = ?", actor.SchoolID, norm).Count(&exists)
	if exists > 0 {
		return nil, ErrConflict
	}
	c := models.ActivityCategory{SchoolID: actor.SchoolID, Name: name, NormalizedName: norm, IsActive: true}
	if err := s.DB.Create(&c).Error; err != nil {
		return nil, err
	}
	return &c, nil
}

func (s *LegacyNodeService) NodeUpdateActivityCategory(actor LegacyActor, id uint, fields map[string]interface{}) (*models.ActivityCategory, error) {
	c, err := s.NodeGetActivityCategory(actor, id)
	if err != nil {
		return nil, err
	}
	name := strings.Join(strings.Fields(strings.TrimSpace(lnStrField(fields, "name"))), " ")
	if name == "" || len(name) > 80 {
		return nil, ErrValidation
	}
	norm := lqNormalizeActivityName(name)
	var exists int64
	s.DB.Model(&models.ActivityCategory{}).Where("school_id = ? AND normalized_name = ? AND id <> ?", actor.SchoolID, norm, id).Count(&exists)
	if exists > 0 {
		return nil, ErrConflict
	}
	c.Name = name
	c.NormalizedName = norm
	c.IsActive = true
	if err := s.DB.Save(c).Error; err != nil {
		return nil, err
	}
	return c, nil
}

func (s *LegacyNodeService) NodeDeleteActivityCategory(actor LegacyActor, id uint) error {
	c, err := s.NodeGetActivityCategory(actor, id)
	if err != nil {
		return err
	}
	if !c.IsActive {
		return ErrNotFound
	}
	var used int64
	s.DB.Model(&models.Activity{}).Where("school_id = ? AND category_id = ?", actor.SchoolID, id).Count(&used)
	if used > 0 {
		return ErrConflict
	}
	c.IsActive = false
	return s.DB.Save(c).Error
}

func (s *LegacyNodeService) NodeActivityCreators(actor LegacyActor) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var users []models.User
	s.DB.Preload("Role").
		Where("school_id = ? AND role_id IN (SELECT id FROM roles WHERE name IN ('teacher','school_owner','school_admin'))", actor.SchoolID).
		Order("username asc").Find(&users)
	out := []map[string]interface{}{}
	for _, u := range users {
		out = append(out, map[string]interface{}{
			"_id": idStr(u.ID), "name": u.Username, "role": legacyRoleName(u.Role.Name),
		})
	}
	return out, nil
}

func (s *LegacyNodeService) NodeActivityClasses(actor LegacyActor) ([]models.Class, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	q := s.DB.Where("school_id = ?", actor.SchoolID)
	if actor.User.Role.Name == models.RoleTeacher {
		ids := s.lqTeacherClassIDs(actor)
		if len(ids) == 0 {
			return []models.Class{}, nil
		}
		q = q.Where("id IN ?", ids)
	}
	var list []models.Class
	err := q.Order("name asc").Find(&list).Error
	return list, err
}

func (s *LegacyNodeService) ActivityView(a models.Activity) map[string]interface{} {
	classSketch := s.lqClassSketch(a.ClassID)
	var categorySketch interface{} = idStr(a.CategoryID)
	var cat models.ActivityCategory
	if err := s.DB.First(&cat, a.CategoryID).Error; err == nil {
		categorySketch = map[string]interface{}{"_id": idStr(cat.ID), "name": cat.Name}
	}
	return map[string]interface{}{
		"_id": idStr(a.ID), "classId": classSketch, "class": classSketch,
		"categoryId": categorySketch, "date": a.Date, "description": a.Description,
		"imageUrl": a.ImageURL, "imagePublicId": a.ImagePublicID,
		"createdBy":        s.lqUserSketch(a.CreatedBy),
		"teacherProfileId": idStrPtr(a.TeacherProfileID),
		"createdByName":    a.CreatedByName, "creatorRole": a.CreatorRole,
		"createdAt": a.CreatedAt, "updatedAt": a.UpdatedAt,
	}
}

func (s *LegacyNodeService) lqActivityVisible(actor LegacyActor, a *models.Activity) bool {
	if isAdminActor(actor) {
		return true
	}
	return a.CreatedBy == actor.User.ID
}

func (s *LegacyNodeService) NodeListActivities(actor LegacyActor, q map[string]string) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	query := s.DB.Where("school_id = ?", actor.SchoolID)
	if !isAdminActor(actor) {
		query = query.Where("created_by = ?", actor.User.ID)
	}
	if v := parseIDValue(q["classId"]); v != 0 {
		query = query.Where("class_id = ?", v)
	}
	if v := parseIDValue(q["categoryId"]); v != 0 {
		query = query.Where("category_id = ?", v)
	}
	if q["teacherId"] != "" {
		if !isAdminActor(actor) {
			return nil, ErrForbidden
		}
		query = query.Where("created_by = ?", parseIDValue(q["teacherId"]))
	}
	fromStr := q["date"]
	if fromStr == "" {
		fromStr = q["startDate"]
	}
	toStr := q["date"]
	if toStr == "" {
		toStr = q["endDate"]
	}
	if fromStr != "" {
		if t, ok := parseFlexibleDate(fromStr); ok {
			query = query.Where("date >= ?", t)
		}
	}
	if toStr != "" {
		if t, ok := parseFlexibleDate(toStr); ok {
			query = query.Where("date <= ?", t.Add(24*time.Hour-time.Second))
		}
	}
	var list []models.Activity
	if err := query.Order("date DESC, id DESC").Find(&list).Error; err != nil {
		return nil, err
	}
	out := []map[string]interface{}{}
	for _, a := range list {
		out = append(out, s.ActivityView(a))
	}
	return out, nil
}

func (s *LegacyNodeService) NodeGetActivity(actor LegacyActor, id uint) (*models.Activity, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var a models.Activity
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&a).Error; err != nil {
		return nil, ErrNotFound
	}
	if !s.lqActivityVisible(actor, &a) {
		return nil, ErrNotFound
	}
	return &a, nil
}

func (s *LegacyNodeService) NodeCreateActivity(actor LegacyActor, fields map[string]interface{}, imageURL *string) (*models.Activity, bool, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, false, err
	}
	classID := lnID(fields, "classId", "class")
	categoryID := lnID(fields, "categoryId", "category")
	date, ok := lqTimeField(fields, "date")
	if _, hasDate := fields["date"]; !hasDate {
		if t, ok2 := parseFlexibleDate(lnStrField(fields, "date")); ok2 {
			date, ok = t, true
		}
	}
	desc := strings.TrimSpace(lnStrField(fields, "description"))
	subKey := lnStrField(fields, "submissionKey")
	if classID == 0 || !ok || categoryID == 0 || desc == "" || len(desc) > 10000 {
		return nil, false, ErrValidation
	}
	if subKey != "" && len(subKey) > 100 {
		return nil, false, ErrValidation
	}
	if !s.lqCanManageClass(actor, classID) {
		return nil, false, ErrForbidden
	}
	var cls models.Class
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, classID).First(&cls).Error; err != nil {
		return nil, false, ErrNotFound
	}
	cat, err := s.NodeGetActivityCategory(actor, categoryID)
	if err != nil || !cat.IsActive {
		return nil, false, ErrValidation
	}
	if subKey != "" {
		var existing models.Activity
		if err := s.DB.Where("school_id = ? AND created_by = ? AND submission_key = ?", actor.SchoolID, actor.User.ID, subKey).First(&existing).Error; err == nil {
			return &existing, true, nil
		}
	}
	var teacherID *uint
	if actor.User.Role.Name == models.RoleTeacher {
		var t models.Teacher
		if err := s.DB.Where("user_id = ?", actor.User.ID).First(&t).Error; err != nil {
			return nil, false, ErrConflict
		}
		teacherID = &t.ID
	}
	a := models.Activity{
		SchoolID: actor.SchoolID, ClassID: classID, Date: date, CategoryID: categoryID,
		Description: desc, ImageURL: imageURL, CreatedBy: actor.User.ID,
		TeacherProfileID: teacherID, CreatedByName: actor.User.Username,
		CreatorRole: legacyRoleName(actor.User.Role.Name), SubmissionKey: subKey,
	}
	if err := s.DB.Create(&a).Error; err != nil {
		return nil, false, err
	}
	return &a, false, nil
}

func (s *LegacyNodeService) NodeUpdateActivity(actor LegacyActor, id uint, fields map[string]interface{}, imageURL *string, removeImage bool) (*models.Activity, error) {
	a, err := s.NodeGetActivity(actor, id)
	if err != nil {
		return nil, err
	}
	classID := a.ClassID
	if v := lnID(fields, "classId", "class"); v != 0 {
		classID = v
	}
	categoryID := a.CategoryID
	if v := lnID(fields, "categoryId", "category"); v != 0 {
		categoryID = v
	}
	date := a.Date
	if t, ok := lqTimeField(fields, "date"); ok {
		date = t
	}
	desc := a.Description
	if v, ok := fields["description"]; ok {
		desc = strings.TrimSpace(lnStr(v))
	}
	if classID == 0 || categoryID == 0 || desc == "" || len(desc) > 10000 {
		return nil, ErrValidation
	}
	if !s.lqCanManageClass(actor, classID) {
		return nil, ErrForbidden
	}
	var cls models.Class
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, classID).First(&cls).Error; err != nil {
		return nil, ErrNotFound
	}
	cat, err := s.NodeGetActivityCategory(actor, categoryID)
	if err != nil || !cat.IsActive {
		return nil, ErrValidation
	}
	a.ClassID = classID
	a.CategoryID = categoryID
	a.Date = date
	a.Description = desc
	if imageURL != nil {
		a.ImageURL = imageURL
	} else if removeImage {
		a.ImageURL = nil
		a.ImagePublicID = nil
	}
	if err := s.DB.Save(a).Error; err != nil {
		return nil, err
	}
	return a, nil
}

func (s *LegacyNodeService) NodeDeleteActivity(actor LegacyActor, id uint) error {
	a, err := s.NodeGetActivity(actor, id)
	if err != nil {
		return err
	}
	return s.DB.Delete(a).Error
}
