package handlers

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"

	"quranic-academy/models"
	"quranic-academy/services"
)

// lqQMap flattens query params to first values for service contracts.
func lqQMap(c *gin.Context) map[string]string {
	q := map[string]string{}
	for k, vs := range c.Request.URL.Query() {
		if len(vs) > 0 {
			q[k] = vs[0]
		}
	}
	return q
}

// lqIsAdminActor mirrors Node adminRoute (school owner/admin in Go roles).
func lqIsAdminActor(actor services.LegacyActor) bool {
	return actor.User.Role.Name == models.RoleSchoolOwner || actor.User.Role.Name == models.RoleSchoolAdmin
}

func lqForbidden(c *gin.Context) {
	nodeJSON(c, http.StatusForbidden, gin.H{"message": "Forbidden"})
}

// ---- Terms (Node /api/terms) ------------------------------------------------

func (h *Handler) LegacyTermsDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	svc := h.LegacyNode
	switch c.Request.Method {
	case http.MethodGet:
		if len(segs) == 0 {
			yearID := segID(c.Query("academicYearId"))
			yearName := c.Query("academicYear")
			activeOnly := c.Query("isActive") == "true"
			list, err := svc.NodeListTerms(actor, yearID, yearName, activeOnly)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			views := make([]map[string]interface{}, 0, len(list))
			for _, t := range list {
				views = append(views, svc.TermView(t))
			}
			nodeJSON(c, http.StatusOK, gin.H{"terms": views, "count": len(views)})
			return
		}
		if len(segs) == 1 {
			t, err := svc.NodeGetTerm(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Term not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"term": svc.TermView(*t)})
			return
		}
	case http.MethodPost:
		if len(segs) == 0 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			fields, _ := parseFields(c)
			t, err := svc.NodeCreateTerm(actor, fields)
			if err != nil {
				lqErr(c, err, "", "Term already exists", "Term name and academic year are required")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"term": svc.TermView(*t), "message": "Qaybta waa la abuuray."})
			return
		}
	case http.MethodPut:
		if len(segs) == 1 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			fields, _ := parseFields(c)
			t, err := svc.NodeUpdateTerm(actor, segID(segs[0]), fields)
			if err != nil {
				lqErr(c, err, "Term not found", "Term already exists", "Invalid term data")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"term": svc.TermView(*t), "message": "Qaybta waa la cusboonaysiiyay."})
			return
		}
	case http.MethodDelete:
		if len(segs) == 1 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			deactivated, err := svc.NodeDeleteTerm(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Term not found", "")
				return
			}
			msg := "Term deleted successfully"
			if deactivated {
				msg = "Term is in use by exams and was deactivated instead"
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": msg})
			return
		}
	}
	nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
}

// ---- Exam formats (Node /api/exam-formats) -----------------------------------

func (h *Handler) LegacyExamFormatsDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	svc := h.LegacyNode
	switch c.Request.Method {
	case http.MethodGet:
		if len(segs) == 0 {
			list, err := svc.NodeListExamFormats(actor, segID(c.Query("subjectId")), segID(c.Query("academicYearId")), c.Query("academicYear"))
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			views := make([]map[string]interface{}, 0, len(list))
			for _, f := range list {
				views = append(views, svc.ExamFormatView(f))
			}
			nodeJSON(c, http.StatusOK, gin.H{"formats": views, "count": len(views)})
			return
		}
		if len(segs) == 1 {
			f, err := svc.NodeGetExamFormat(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Exam format not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"format": svc.ExamFormatView(*f)})
			return
		}
	case http.MethodPost:
		if len(segs) == 0 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			fields, _ := parseFields(c)
			f, _, err := svc.NodeSaveExamFormat(actor, fields)
			if err != nil {
				lqErr(c, err, "Subject or academic year not found", "", "Subject and maxMarks (>=1) are required")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"format": svc.ExamFormatView(*f), "message": "Qaabka imtixaanka waa la kaydiyay."})
			return
		}
	case http.MethodPut:
		if len(segs) == 1 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			fields, _ := parseFields(c)
			f, err := svc.NodeUpdateExamFormat(actor, segID(segs[0]), fields)
			if err != nil {
				lqErr(c, err, "Exam format not found", "", "Invalid exam format data")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"format": svc.ExamFormatView(*f), "message": "Qaabka imtixaanka waa la cusboonaysiiyay."})
			return
		}
	case http.MethodDelete:
		if len(segs) == 1 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			if err := svc.NodeDeleteExamFormat(actor, segID(segs[0])); err != nil {
				nodeErr(c, err, "Exam format not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Qaabka imtixaanka waa la tirtiray."})
			return
		}
	}
	nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
}

// ---- Module exams (Node /api/exams: list, draft, publish, status, results, reports) ----
// Legacy single-student exam endpoints (/create, /createClassExam, /student,
// /classExams, /student/:id/report, /update/:id, /delete/:id) are served by the
// same dispatcher and delegate to the legacy handlers/services.

func (h *Handler) LegacyModuleExamsDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	svc := h.LegacyNode

	// Legacy single-student exam patterns (delegates; update/delete/report use segs).
	switch {
	case c.Request.Method == http.MethodPost && len(segs) == 1 && segs[0] == "create":
		h.LegacyCreateExam(c)
		return
	case c.Request.Method == http.MethodPost && len(segs) == 1 && segs[0] == "createClassExam":
		h.LegacyCreateClassExam(c)
		return
	case c.Request.Method == http.MethodPost && len(segs) == 1 && segs[0] == "student":
		h.LegacyStudentExams(c)
		return
	case c.Request.Method == http.MethodPost && len(segs) == 1 && segs[0] == "classExams":
		h.LegacyClassExams(c)
		return
	case c.Request.Method == http.MethodGet && len(segs) == 3 && segs[0] == "student" && segs[2] == "report":
		st, list, err := svc.NodeStudentExamReport(actor, segID(segs[1]), c.Query("startDate"), c.Query("endDate"))
		if err != nil {
			nodeErr(c, err, "Ardayga lama helin", "")
			return
		}
		nodeJSON(c, http.StatusOK, gin.H{"success": true, "exams": h.examViews(list), "student": svc.StudentView(*st, nil)})
		return
	case c.Request.Method == http.MethodPatch && len(segs) == 2 && segs[0] == "update":
		fields, _ := parseFields(c)
		ex, err := svc.NodeUpdateExam(actor, segID(segs[1]), fields)
		if err != nil {
			nodeErr(c, err, "Exam not found", "")
			return
		}
		nodeJSON(c, http.StatusOK, gin.H{"message": "Imtixaanka waa la cusboonaysiiyay.", "exam": svc.ExamView(*ex)})
		return
	case c.Request.Method == http.MethodDelete && len(segs) == 2 && segs[0] == "delete":
		if err := svc.NodeDeleteExam(actor, segID(segs[1])); err != nil {
			nodeErr(c, err, "Exam not found", "")
			return
		}
		nodeJSON(c, http.StatusOK, gin.H{"message": "Imtixaanka waa la tirtiray."})
		return
	}

	// Module exam patterns.
	switch c.Request.Method {
	case http.MethodGet:
		switch {
		case len(segs) == 0:
			list, _, err := svc.NodeListModuleExams(actor, lqQMap(c))
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			views := make([]map[string]interface{}, 0, len(list))
			for _, e := range list {
				views = append(views, svc.ModuleExamView(e))
			}
			nodeJSON(c, http.StatusOK, gin.H{"exams": views, "count": len(views)})
		case len(segs) == 2 && segs[0] == "report" && segs[1] == "class":
			out, err := svc.NodeClassExamReport(actor, lqQMap(c))
			if err != nil {
				lqErr(c, err, "", "", "classId is required")
				return
			}
			if out == nil {
				out = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusOK, gin.H{"exams": out, "count": len(out)})
		case len(segs) == 2 && segs[0] == "report" && segs[1] == "student":
			student, out, err := svc.NodeModuleStudentExamReport(actor, lqQMap(c))
			if err != nil {
				lqErr(c, err, "Student not found", "", "studentId is required")
				return
			}
			if out == nil {
				out = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusOK, gin.H{"student": student, "exams": out})
		case len(segs) == 2 && segs[1] == "results":
			e, results, maxMarks, err := svc.NodeGetExamResults(actor, segID(segs[0]), segID(c.Query("classId")))
			if err != nil {
				lqErr(c, err, "Exam not found", "", "classId is required")
				return
			}
			views := make([]map[string]interface{}, 0, len(results))
			for _, r := range results {
				views = append(views, svc.ModuleExamResultView(r))
			}
			nodeJSON(c, http.StatusOK, gin.H{"exam": svc.ModuleExamView(*e), "results": views, "maxMarks": maxMarks})
		case len(segs) == 1:
			e, err := svc.NodeGetModuleExam(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Exam not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"exam": svc.ModuleExamView(*e)})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}
	case http.MethodPost:
		if len(segs) == 1 && segs[0] == "draft" {
			fields, _ := parseFields(c)
			e, err := svc.NodeCreateExamDraft(actor, fields)
			if err != nil {
				lqErr(c, err, "Subject, term or class not found", "", "Exam name, subject, class and a valid date/type are required")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"exam": svc.ModuleExamView(*e), "message": "Imtixaanka qabyo ahaan waa la abuuray."})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodPut:
		if len(segs) == 2 && segs[1] == "results" {
			fields, _ := parseFields(c)
			results, maxMarks, err := svc.NodeSaveExamResults(actor, segID(segs[0]), fields)
			if err != nil {
				lqErr(c, err, "Exam not found", "", "classId and valid results are required")
				return
			}
			views := make([]map[string]interface{}, 0, len(results))
			for _, r := range results {
				views = append(views, svc.ModuleExamResultView(r))
			}
			e, _ := svc.NodeGetModuleExam(actor, segID(segs[0]))
			body := gin.H{"message": "Natiijooyinka waa la kaydiyay.", "results": views, "maxMarks": maxMarks}
			if e != nil {
				body["exam"] = svc.ModuleExamView(*e)
			}
			nodeJSON(c, http.StatusOK, body)
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodPatch:
		if len(segs) == 2 && segs[1] == "publish" {
			fields, _ := parseFields(c)
			published, _ := fields["published"].(bool)
			e, err := svc.NodeSetExamPublished(actor, segID(segs[0]), published)
			if err != nil {
				lqErr(c, err, "Exam not found", "", "All students must have results before publishing")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"exam": svc.ModuleExamView(*e), "message": "Xaaladda faafinta imtixaanka waa la cusboonaysiiyay."})
			return
		}
		if len(segs) == 2 && segs[1] == "status" {
			fields, _ := parseFields(c)
			status, _ := fields["status"].(string)
			e, err := svc.NodeSetExamStatus(actor, segID(segs[0]), status)
			if err != nil {
				lqErr(c, err, "Exam not found", "", "Invalid exam status")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"exam": svc.ModuleExamView(*e), "message": "Xaaladda imtixaanka waa la cusboonaysiiyay."})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

// ---- Monthly exams (Node /api/monthly-exams) ---------------------------------

func (h *Handler) LegacyMonthlyExamsDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	svc := h.LegacyNode
	switch c.Request.Method {
	case http.MethodGet:
		switch {
		case len(segs) == 0:
			list, err := svc.NodeListMonthlyExams(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			views := make([]map[string]interface{}, 0, len(list))
			for _, e := range list {
				views = append(views, svc.MonthlyExamView(actor, e))
			}
			nodeJSON(c, http.StatusOK, gin.H{"exams": views, "count": len(views)})
		case len(segs) == 1 && segs[0] == "grading":
			grading, err := svc.NodeGetMonthlyGrading(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"grading": grading})
		case len(segs) == 2 && segs[0] == "reports" && segs[1] == "class":
			rows, summary, err := svc.NodeMonthlyClassReport(actor, lqQMap(c))
			if err != nil {
				lqErr(c, err, "", "", "classId is required")
				return
			}
			if rows == nil {
				rows = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusOK, gin.H{"rows": rows, "summary": summary})
		case len(segs) == 2 && segs[0] == "reports" && segs[1] == "student":
			student, rows, avg, err := svc.NodeMonthlyStudentReport(actor, lqQMap(c))
			if err != nil {
				lqErr(c, err, "Student not found", "", "studentId is required")
				return
			}
			if rows == nil {
				rows = []map[string]interface{}{}
			}
			summary := lqMonthlySummary(actor, svc, rows)
			nodeJSON(c, http.StatusOK, gin.H{"student": student, "rows": rows, "summary": summary, "average": avg})
		case len(segs) == 1:
			exam, classes, completed, registered, err := svc.NodeMonthlyExamDetail(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Monthly exam not found", "")
				return
			}
			if classes == nil {
				classes = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusOK, gin.H{"exam": exam, "classes": classes, "completed": completed, "registered": registered})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}
	case http.MethodPost:
		switch {
		case len(segs) == 0:
			fields, _ := parseFields(c)
			e, err := svc.NodeCreateMonthlyExam(actor, fields)
			if err != nil {
				lqErr(c, err, "Academic year or class not found", "", "Name, academic year, dates and at least one class are required")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"exam": svc.MonthlyExamView(actor, *e), "message": "Imtixaanka billaha ah waa la abuuray."})
		case len(segs) == 2 && segs[1] == "deactivate":
			if err := svc.NodeDeactivateMonthlyExam(actor, segID(segs[0])); err != nil {
				nodeErr(c, err, "Monthly exam not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Imtixaanka billaha ah waa la hakiyay."})
		case len(segs) == 2 && segs[1] == "records":
			fields, _ := parseFields(c)
			r, err := svc.NodeSaveMonthlyRecord(actor, segID(segs[0]), fields)
			if err != nil {
				lqErr(c, err, "Monthly exam, class or student not found", "", "Invalid monthly exam record")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"record": svc.MonthlyExamRecordView(*r), "message": "Diiwaanka waa la kaydiyay."})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}
	case http.MethodPut:
		switch {
		case len(segs) == 1 && segs[0] == "grading":
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			fields, _ := parseFields(c)
			grading, err := svc.NodeSaveMonthlyGrading(actor, fields)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"grading": grading, "message": "Dejinta qiimaynta waa la kaydiyay."})
		case len(segs) == 1:
			fields, _ := parseFields(c)
			e, err := svc.NodeUpdateMonthlyExam(actor, segID(segs[0]), fields)
			if err != nil {
				lqErr(c, err, "Monthly exam not found", "", "Invalid monthly exam data")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"exam": svc.MonthlyExamView(actor, *e), "message": "Imtixaanka billaha ah waa la cusboonaysiiyay."})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}
	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

func lqMonthlySummary(actor services.LegacyActor, svc *services.LegacyNodeService, rows []map[string]interface{}) map[string]interface{} {
	grading, _ := svc.NodeGetMonthlyGrading(actor)
	pass := 0.0
	if grading != nil {
		if v, ok := grading["passPercent"].(float64); ok {
			pass = v
		}
	}
	attended, completed, passed := 0, 0, 0
	sum := 0.0
	for _, r := range rows {
		if r["attendance"] == "Xaadir" {
			attended++
		}
		if done, _ := r["completed"].(bool); done {
			completed++
			g, _ := r["grade"].(float64)
			sum += g
			if g >= pass {
				passed++
			}
		}
	}
	avg := 0.0
	if completed > 0 {
		avg = sum / float64(completed)
	}
	return map[string]interface{}{
		"total": len(rows), "attended": attended, "absent": len(rows) - attended,
		"completed": completed, "average": avg, "passed": passed, "failed": completed - passed,
	}
}

// ---- Holidays (Node /api/holidays) --------------------------------------------

func (h *Handler) LegacyHolidaysDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	svc := h.LegacyNode
	switch c.Request.Method {
	case http.MethodGet:
		switch {
		case len(segs) == 0:
			list, err := svc.NodeListHolidays(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			views := make([]map[string]interface{}, 0, len(list))
			for _, hol := range list {
				views = append(views, svc.HolidayView(hol))
			}
			nodeJSON(c, http.StatusOK, gin.H{"holidays": views, "count": len(views)})
		case len(segs) == 1 && segs[0] == "check":
			out, err := svc.NodeHolidayCheck(actor, c.Query("date"), segID(c.Query("classId")))
			if err != nil {
				lqErr(c, err, "", "", "Taariikh ma saxna")
				return
			}
			nodeJSON(c, http.StatusOK, out)
		case len(segs) == 1:
			hol, err := svc.NodeGetHoliday(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Holiday not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"holiday": svc.HolidayView(*hol)})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}
	case http.MethodPost:
		if len(segs) == 0 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			fields, _ := parseFields(c)
			hol, err := svc.NodeCreateHoliday(actor, fields)
			if err != nil {
				lqErr(c, err, "Academic year or class not found", "", "Holiday type, duration, start date and academic year are required")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"holiday": svc.HolidayView(*hol), "message": "Fasaxa waa la abuuray."})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodPut:
		if len(segs) == 1 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			fields, _ := parseFields(c)
			hol, err := svc.NodeUpdateHoliday(actor, segID(segs[0]), fields)
			if err != nil {
				lqErr(c, err, "Holiday not found", "", "Invalid holiday data")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"holiday": svc.HolidayView(*hol), "message": "Holiday updated successfully"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodPatch:
		if len(segs) == 2 && segs[1] == "active" {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			fields, _ := parseFields(c)
			active := lnFieldBool(fields, "isActive", true)
			if err := svc.NodeSetHolidayActive(actor, segID(segs[0]), active); err != nil {
				nodeErr(c, err, "Holiday not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Holiday status updated"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodDelete:
		if len(segs) == 1 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			if err := svc.NodeDeleteHoliday(actor, segID(segs[0])); err != nil {
				nodeErr(c, err, "Holiday not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Holiday deleted successfully"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

// ---- Higaad + Tahdiid (Node /api/higaad/*) ------------------------------------

func (h *Handler) LegacyHigaadDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	svc := h.LegacyNode

	// Tahdiid sub-resource.
	if len(segs) >= 1 && segs[0] == "tahdiid" {
		h.legacyHigaadTahdiid(c, actor, segs[1:])
		return
	}

	switch c.Request.Method {
	case http.MethodGet:
		switch {
		case len(segs) == 1 && segs[0] == "learning-points":
			list, err := svc.NodeListLearningPoints(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			views := make([]map[string]interface{}, 0, len(list))
			for _, p := range list {
				views = append(views, svc.HigaadPointView(p))
			}
			nodeJSON(c, http.StatusOK, gin.H{"points": views, "count": len(views)})
		case len(segs) == 3 && segs[0] == "classes" && segs[2] == "students":
			list, err := svc.NodeHigaadClassStudents(actor, segID(segs[1]))
			if err != nil {
				nodeErr(c, err, "Class not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"students": h.studentViews(list)})
		case len(segs) == 3 && segs[0] == "classes" && segs[2] == "reports":
			rows, err := svc.NodeHigaadClassReport(actor, segID(segs[1]), c.Query("startDate"), c.Query("endDate"))
			if err != nil {
				nodeErr(c, err, "Class not found", "")
				return
			}
			if rows == nil {
				rows = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusOK, gin.H{"records": rows})
		case len(segs) == 3 && segs[0] == "students" && segs[2] == "reports":
			rows, st, err := svc.NodeHigaadStudentReport(actor, segID(segs[1]), c.Query("startDate"), c.Query("endDate"))
			if err != nil {
				nodeErr(c, err, "Student not found", "")
				return
			}
			if rows == nil {
				rows = []map[string]interface{}{}
			}
			body := gin.H{"records": rows}
			if st != nil {
				body["student"] = svc.StudentView(*st, nil)
			}
			nodeJSON(c, http.StatusOK, body)
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}
	case http.MethodPost:
		switch {
		case len(segs) == 1 && segs[0] == "learning-points":
			fields, _ := parseFields(c)
			p, err := svc.NodeCreateLearningPoint(actor, fields)
			if err != nil {
				lqErr(c, err, "", "Learning point already exists", "Learning point name is required")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"point": svc.HigaadPointView(*p), "message": "Learning point created successfully"})
		case len(segs) == 1 && segs[0] == "records":
			fields, _ := parseFields(c)
			r, err := svc.NodeCreateHigaadRecord(actor, fields)
			if err != nil {
				if errors.Is(err, services.ErrConflict) {
					nodeJSON(c, http.StatusConflict, gin.H{"message": "Higaad record already exists for this class and date"})
					return
				}
				lqErr(c, err, "Class or student not found", "", "Invalid Higaad record data")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"record": svc.HigaadRecordView(actor, *r), "message": "Higaad record saved successfully"})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}
	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

func (h *Handler) legacyHigaadTahdiid(c *gin.Context, actor services.LegacyActor, segs []string) {
	svc := h.LegacyNode
	lqTahdiidErr := func(msg string) {
		switch msg {
		case "NOT_FOUND":
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Tahdiid record not found"})
		case "FORBIDDEN":
			lqForbidden(c)
		case "invalid":
			nodeJSON(c, http.StatusForbidden, gin.H{"message": "Forbidden"})
		case "student_inactive":
			nodeJSON(c, http.StatusConflict, gin.H{"message": "student is deactivated", "code": "STUDENT_INACTIVE"})
		default:
			nodeJSON(c, http.StatusBadRequest, gin.H{"message": msg})
		}
	}
	switch c.Request.Method {
	case http.MethodGet:
		switch {
		case len(segs) == 0:
			list, err := svc.NodeListHigaadTahdiid(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			views := make([]map[string]interface{}, 0, len(list))
			for _, r := range list {
				views = append(views, svc.HigaadTahdiidView(actor, r))
			}
			nodeJSON(c, http.StatusOK, gin.H{"records": views, "count": len(views)})
		case len(segs) == 1 && segs[0] == "classes":
			list, err := svc.NodeHigaadTahdiidClasses(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			views := make([]map[string]interface{}, 0, len(list))
			for _, cls := range list {
				views = append(views, svc.ClassView(cls))
			}
			nodeJSON(c, http.StatusOK, gin.H{"classes": views})
		case len(segs) == 1 && segs[0] == "students":
			list, err := svc.NodeHigaadTahdiidStudents(actor, segID(c.Query("classId")))
			if err != nil {
				nodeErr(c, err, "Class not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"students": h.studentViews(list)})
		case len(segs) == 1 && segs[0] == "report":
			list, msg := svc.NodeHigaadTahdiidReport(actor, lqQMap(c))
			if msg != "" {
				lqTahdiidErr(msg)
				return
			}
			views := make([]map[string]interface{}, 0, len(list))
			for _, r := range list {
				views = append(views, svc.HigaadTahdiidView(actor, r))
			}
			nodeJSON(c, http.StatusOK, gin.H{"records": views, "count": len(views)})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}
	case http.MethodPost:
		if len(segs) == 0 {
			fields, _ := parseFields(c)
			r, msg := svc.NodeCreateHigaadTahdiid(actor, fields)
			if msg != "" {
				lqTahdiidErr(msg)
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"record": svc.HigaadTahdiidView(actor, *r), "message": "Tahdiid record created successfully"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodPut:
		if len(segs) == 1 {
			fields, _ := parseFields(c)
			r, msg := svc.NodeUpdateHigaadTahdiid(actor, segID(segs[0]), fields)
			if msg != "" {
				lqTahdiidErr(msg)
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"record": svc.HigaadTahdiidView(actor, *r), "message": "Tahdiid record updated successfully"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodDelete:
		if len(segs) == 1 {
			if msg := svc.NodeDeleteHigaadTahdiid(actor, segID(segs[0])); msg != "" {
				lqTahdiidErr(msg)
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Tahdiid record deleted successfully"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

// ---- Quran completion / stopped (Node /api/quran-completion, /api/quran-stopped) ----

func (h *Handler) LegacyQuranCompletionDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	svc := h.LegacyNode
	lqFail := func(msg string, status int, code ...string) {
		body := gin.H{"success": false, "message": msg}
		if len(code) > 0 {
			body["error"] = gin.H{"code": code[0], "message": msg}
		}
		nodeJSON(c, status, body)
	}
	switch c.Request.Method {
	case http.MethodGet:
		if len(segs) == 0 {
			views, err := svc.NodeListQuranCompletions(actor, lqQMap(c))
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			if views == nil {
				views = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "count": len(views), "data": views})
			return
		}
		if len(segs) == 2 && segs[0] == "student" {
			out, msg, status := svc.NodeStudentQuranStatus(actor, segID(segs[1]))
			if msg != "" {
				lqFail(msg, status)
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "data": out})
			return
		}
		if len(segs) == 1 {
			completion, msg, status := svc.NodeGetQuranCompletion(actor, segID(segs[0]))
			if msg != "" {
				lqFail(msg, status)
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "data": svc.QuranCompletionView(*completion)})
			return
		}
	case http.MethodPost:
		if len(segs) == 0 {
			fields, files := parseFields(c)
			certURL, certPublicID := "", ""
			if f, ok := files["certificate"]; ok && f != nil {
				if url, err := svc.SaveProfileUploadPublic(f, "quran-certificates"); err == nil {
					certURL = url
					certPublicID = url
				}
			}
			completion, msg, status := svc.NodeCreateQuranCompletion(actor, fields, certURL, certPublicID)
			if msg != "" {
				if msg == "Student is deactivated." {
					lqFail(msg, status, "STUDENT_INACTIVE")
					return
				}
				lqFail(msg, status)
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"success": true, "message": "Quran completion recorded successfully.", "data": svc.QuranCompletionView(*completion)})
			return
		}
	case http.MethodPut:
		if len(segs) == 1 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			fields, files := parseFields(c)
			certURL, certPublicID := "", ""
			if f, ok := files["certificate"]; ok && f != nil {
				if url, err := svc.SaveProfileUploadPublic(f, "quran-certificates"); err == nil {
					certURL = url
					certPublicID = url
				}
			}
			completion, msg, status := svc.NodeUpdateQuranCompletion(actor, segID(segs[0]), fields)
			_ = certURL
			_ = certPublicID
			if msg != "" {
				lqFail(msg, status)
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Completion record updated.", "data": svc.QuranCompletionView(*completion)})
			return
		}
	case http.MethodDelete:
		if len(segs) == 1 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			if msg := svc.NodeDeleteQuranCompletion(actor, segID(segs[0])); msg != "" {
				nodeJSON(c, http.StatusNotFound, gin.H{"success": false, "message": msg})
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Completion record deleted. Student restored to active status."})
			return
		}
	}
	nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
}

func (h *Handler) LegacyQuranStoppedDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	svc := h.LegacyNode
	lqFail := func(msg string, status int, code ...string) {
		body := gin.H{"success": false, "message": msg}
		if len(code) > 0 {
			body["error"] = gin.H{"code": code[0], "message": msg}
		}
		nodeJSON(c, status, body)
	}
	switch c.Request.Method {
	case http.MethodGet:
		if len(segs) == 0 {
			views, err := svc.NodeListQuranStoppeds(actor, lqQMap(c))
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			if views == nil {
				views = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "count": len(views), "data": views})
			return
		}
	case http.MethodPost:
		if len(segs) == 0 {
			fields, _ := parseFields(c)
			stopped, msg, status := svc.NodeCreateQuranStopped(actor, fields)
			if msg != "" {
				if msg == "Student is deactivated." {
					lqFail(msg, status, "STUDENT_INACTIVE")
					return
				}
				lqFail(msg, status)
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"success": true, "message": "Student stopped successfully.", "data": svc.QuranStoppedView(*stopped)})
			return
		}
	case http.MethodPut:
		if len(segs) == 1 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			fields, _ := parseFields(c)
			stopped, msg, status := svc.NodeUpdateQuranStopped(actor, segID(segs[0]), fields)
			if msg != "" {
				lqFail(msg, status)
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Stopped record updated.", "data": svc.QuranStoppedView(*stopped)})
			return
		}
	case http.MethodPatch:
		if len(segs) == 2 && segs[1] == "restore" {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			fields, _ := parseFields(c)
			reason, _ := fields["reason"].(string)
			stopped, msg, status := svc.NodeRestoreQuranStopped(actor, segID(segs[0]), reason)
			if msg != "" {
				lqFail(msg, status)
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Student restored successfully.", "data": svc.QuranStoppedView(*stopped)})
			return
		}
	}
	nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
}

// ---- Tasks & plans (Node /api/tasks) -------------------------------------------

func (h *Handler) LegacyTasksDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	svc := h.LegacyNode
	if !lqIsAdminActor(actor) {
		lqForbidden(c)
		return
	}

	// Plans sub-resource.
	if len(segs) >= 1 && segs[0] == "plans" {
		h.legacyTaskPlans(c, actor, segs[1:])
		return
	}

	switch c.Request.Method {
	case http.MethodGet:
		switch {
		case len(segs) == 0:
			views, _, err := svc.NodeListTasks(actor, lqQMap(c))
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			if views == nil {
				views = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "tasks": views, "count": len(views)})
		case len(segs) == 1 && segs[0] == "stats":
			stats, err := svc.NodeTaskStats(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "stats": stats})
		case len(segs) == 1:
			t, err := svc.NodeGetTask(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Task not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "task": svc.TaskView(*t)})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}
	case http.MethodPut:
		if len(segs) == 1 {
			fields, _ := parseFields(c)
			t, err := svc.NodeUpdateTask(actor, segID(segs[0]), fields)
			if err != nil {
				lqErr(c, err, "Task not found", "", "Invalid task data")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "task": svc.TaskView(*t), "message": "Task updated successfully"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodPatch:
		if len(segs) == 2 && segs[1] == "status" {
			fields, _ := parseFields(c)
			status, _ := fields["status"].(string)
			t, err := svc.NodeUpdateTaskStatus(actor, segID(segs[0]), status)
			if err != nil {
				lqErr(c, err, "Task not found", "", "Invalid task status")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "task": svc.TaskView(*t), "message": "Task status updated"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodDelete:
		if len(segs) == 1 {
			if err := svc.NodeDeleteTask(actor, segID(segs[0])); err != nil {
				nodeErr(c, err, "Task not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Task deleted successfully"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

func (h *Handler) legacyTaskPlans(c *gin.Context, actor services.LegacyActor, segs []string) {
	svc := h.LegacyNode
	switch c.Request.Method {
	case http.MethodGet:
		switch {
		case len(segs) == 0:
			var activeOnly *bool
			if v, ok := lqQueryBool(c, "isActive"); ok {
				activeOnly = &v
			}
			views, err := svc.NodeListTaskPlans(actor, activeOnly)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			if views == nil {
				views = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "plans": views, "count": len(views)})
		case len(segs) == 1:
			p, err := svc.NodeGetTaskPlan(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Plan not found", "")
				return
			}
			tasks, err := svc.NodeTasksByPlan(actor, p.ID)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			if tasks == nil {
				tasks = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "plan": svc.TaskPlanView(*p, nil), "tasks": tasks})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}
	case http.MethodPost:
		switch {
		case len(segs) == 0:
			fields, _ := parseFields(c)
			p, err := svc.NodeCreateTaskPlan(actor, fields)
			if err != nil {
				lqErr(c, err, "", "", "Plan title is required")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"success": true, "plan": svc.TaskPlanView(*p, nil), "message": "Plan created successfully"})
		case len(segs) == 2 && segs[1] == "tasks":
			fields, _ := parseFields(c)
			t, err := svc.NodeCreateTask(actor, segID(segs[0]), fields)
			if err != nil {
				lqErr(c, err, "Plan not found", "", "Task title, dates and assignee are required")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"success": true, "task": svc.TaskView(*t), "message": "Task created successfully"})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}
	case http.MethodPut:
		if len(segs) == 1 {
			fields, _ := parseFields(c)
			p, err := svc.NodeUpdateTaskPlan(actor, segID(segs[0]), fields)
			if err != nil {
				lqErr(c, err, "Plan not found", "", "Invalid plan data")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "plan": svc.TaskPlanView(*p, nil), "message": "Plan updated successfully"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodPatch:
		if len(segs) == 2 && segs[1] == "toggle" {
			p, err := svc.NodeToggleTaskPlan(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Plan not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "plan": svc.TaskPlanView(*p, nil), "message": "Plan status toggled"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodDelete:
		if len(segs) == 1 {
			force := c.Query("force") == "true" || c.Query("force") == "1"
			_, open, err := svc.NodeDeleteTaskPlan(actor, segID(segs[0]), force)
			if err != nil {
				if errors.Is(err, services.ErrConflict) {
					body := gin.H{"success": false, "message": "Plan has open tasks; delete with force=true to remove it and its tasks."}
					if open != nil {
						body["openTasks"] = *open
					}
					nodeJSON(c, http.StatusConflict, body)
					return
				}
				nodeErr(c, err, "Plan not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Plan deleted successfully"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

// ---- Activities (Node /api/activities) -----------------------------------------

func (h *Handler) LegacyActivitiesDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	svc := h.LegacyNode

	if len(segs) >= 1 && segs[0] == "categories" {
		h.legacyActivityCategories(c, actor, segs[1:])
		return
	}

	switch c.Request.Method {
	case http.MethodGet:
		switch {
		case len(segs) == 0:
			views, err := svc.NodeListActivities(actor, lqQMap(c))
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			if views == nil {
				views = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "activities": views, "count": len(views)})
		case len(segs) == 1 && segs[0] == "creators":
			creators, err := svc.NodeActivityCreators(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			if creators == nil {
				creators = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "creators": creators})
		case len(segs) == 1 && segs[0] == "classes":
			list, err := svc.NodeActivityClasses(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			views := make([]map[string]interface{}, 0, len(list))
			for _, cls := range list {
				views = append(views, svc.ClassView(cls))
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "classes": views})
		case len(segs) == 1:
			a, err := svc.NodeGetActivity(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Activity not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "activity": svc.ActivityView(*a)})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}
	case http.MethodPost:
		if len(segs) == 0 {
			fields, files := parseFields(c)
			var imageURL *string
			if f, ok := files["image"]; ok && f != nil {
				url, err := svc.SaveProfileUploadPublic(f, "activities")
				if err != nil {
					nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": "Image could not be saved"})
					return
				}
				imageURL = &url
			}
			a, _, err := svc.NodeCreateActivity(actor, fields, imageURL)
			if err != nil {
				lqErr(c, err, "Class or category not found", "", "Invalid activity data")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"success": true, "activity": svc.ActivityView(*a), "message": "Activity created successfully"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodPut:
		if len(segs) == 1 {
			fields, files := parseFields(c)
			var imageURL *string
			if f, ok := files["image"]; ok && f != nil {
				url, err := svc.SaveProfileUploadPublic(f, "activities")
				if err != nil {
					nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": "Image could not be saved"})
					return
				}
				imageURL = &url
			}
			removeImage := fields["removeImage"] == "true" || fields["removeImage"] == true
			a, err := svc.NodeUpdateActivity(actor, segID(segs[0]), fields, imageURL, removeImage)
			if err != nil {
				lqErr(c, err, "Activity not found", "", "Invalid activity data")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "activity": svc.ActivityView(*a), "message": "Activity updated successfully"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodDelete:
		if len(segs) == 1 {
			if err := svc.NodeDeleteActivity(actor, segID(segs[0])); err != nil {
				nodeErr(c, err, "Activity not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Activity deleted successfully"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

func (h *Handler) legacyActivityCategories(c *gin.Context, actor services.LegacyActor, segs []string) {
	svc := h.LegacyNode
	switch c.Request.Method {
	case http.MethodGet:
		if len(segs) == 0 {
			list, err := svc.NodeListActivityCategories(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			views := make([]map[string]interface{}, 0, len(list))
			for _, cat := range list {
				views = append(views, svc.ActivityCategoryView(cat))
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "categories": views, "count": len(views)})
			return
		}
		if len(segs) == 1 {
			cat, err := svc.NodeGetActivityCategory(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Category not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "category": svc.ActivityCategoryView(*cat)})
			return
		}
	case http.MethodPost:
		if len(segs) == 0 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			fields, _ := parseFields(c)
			cat, err := svc.NodeCreateActivityCategory(actor, fields)
			if err != nil {
				lqErr(c, err, "", "Category already exists", "Category name is required")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"success": true, "category": svc.ActivityCategoryView(*cat), "message": "Category created successfully"})
			return
		}
	case http.MethodPut:
		if len(segs) == 1 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			fields, _ := parseFields(c)
			cat, err := svc.NodeUpdateActivityCategory(actor, segID(segs[0]), fields)
			if err != nil {
				lqErr(c, err, "Category not found", "Category already exists", "Invalid category data")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "category": svc.ActivityCategoryView(*cat), "message": "Category updated successfully"})
			return
		}
	case http.MethodDelete:
		if len(segs) == 1 {
			if !lqIsAdminActor(actor) {
				lqForbidden(c)
				return
			}
			if err := svc.NodeDeleteActivityCategory(actor, segID(segs[0])); err != nil {
				nodeErr(c, err, "Category not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Category deleted successfully"})
			return
		}
	}
	nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
}
