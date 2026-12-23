package handlers

import (
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"

	"quranic-academy/models"
	"quranic-academy/services"
)

// ---- Batch C handlers -----------------------------------------------------------
// StudentFees dispatcher, attendance extras, and lesson-record reports.
// Student/subject/discipline/dailyQuran dispatch extensions are wired by the
// main agent using the Batch C services.

func lq5CIDParam(c *gin.Context, names ...string) uint {
	for _, n := range names {
		if v := c.Param(n); v != "" {
			return segID(v)
		}
	}
	segs := restSegs(c)
	if len(segs) > 0 {
		return segID(segs[len(segs)-1])
	}
	return 0
}

func lq5ClassLite(cl models.Class) map[string]interface{} {
	var shift interface{}
	if cl.Shift != "" {
		shift = cl.Shift
	}
	return map[string]interface{}{
		"_id": idStr2(cl.ID), "name": cl.Name, "level": cl.Level, "shift": shift,
	}
}

func lq5StudentLite(st models.Student) map[string]interface{} {
	return map[string]interface{}{
		"_id": idStr2(st.ID), "fullname": st.FullName, "studentId": st.StudentCode,
		"guardianName": st.GuardianName, "guardianPhone": st.GuardianPhone,
	}
}

// ---- StudentFees (/api/student-fees/*) -------------------------------------------

func (h *Handler) LegacyStudentFeesDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	svc := h.LegacyNode
	if !lqIsAdminActor(actor) {
		lqForbidden(c)
		return
	}
	segs := restSegs(c)
	method := c.Request.Method
	key := ""
	if len(segs) > 0 {
		key = segs[0]
	}
	// appointments sub-resources first (longer paths)
	if len(segs) >= 1 && segs[0] == "appointments" {
		switch {
		case method == http.MethodGet && len(segs) == 2 && segs[1] == "classes":
			classes, err := svc.NodeAppointmentClasses(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			views := make([]map[string]interface{}, 0, len(classes))
			for _, cl := range classes {
				views = append(views, lq5ClassLite(cl))
			}
			nodeJSON(c, http.StatusOK, gin.H{"classes": views})
			return
		case method == http.MethodGet && len(segs) == 2 && segs[1] == "students":
			classID := uint(0)
			if v := queryIntQ(c, "classId"); v > 0 {
				classID = uint(v)
			}
			students, err := svc.NodeAppointmentStudents(actor, classID)
			if err != nil {
				lqErr(c, err, "Fasalka ma saxna", "", "")
				return
			}
			views := make([]map[string]interface{}, 0, len(students))
			for _, st := range students {
				views = append(views, lq5StudentLite(st))
			}
			nodeJSON(c, http.StatusOK, gin.H{"students": views})
			return
		case method == http.MethodPost && len(segs) == 1:
			fields, _ := parseFields(c)
			appt, err := svc.NodeCreateAppointment(actor, fields)
			if err != nil {
				lqErr(c, err, "", "", "Aqoonsiga ardayga ama fasalka ma saxna")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{
				"message": "Ballanta waa la abuuray", "appointment": svc.PaymentAppointmentView(*appt),
			})
			return
		case method == http.MethodGet && len(segs) == 1:
			out, err := svc.NodeListAppointments(actor, lqQMap(c))
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			nodeJSON(c, http.StatusOK, out)
			return
		case method == http.MethodPut && len(segs) == 2:
			fields, _ := parseFields(c)
			appt, err := svc.NodeUpdateAppointment(actor, segID(segs[1]), fields)
			if err != nil {
				lqErr(c, err, "Ballanta lama helin", "", "Taariikhda ma saxna")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{
				"message": "Ballanta waa la cusboonaysiiyay", "appointment": svc.PaymentAppointmentView(*appt),
			})
			return
		case method == http.MethodDelete && len(segs) == 2:
			if err := svc.NodeDeleteAppointment(actor, segID(segs[1])); err != nil {
				nodeErr(c, err, "", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Ballanta waa la tirtiray"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		return
	}
	if len(segs) >= 1 && segs[0] == "collection" {
		switch {
		case method == http.MethodPost && len(segs) == 1:
			fields, _ := parseFields(c)
			created, err := svc.NodeStudentFeesCollection(actor, fields)
			if err != nil {
				lqErr(c, err, "Akawunta lama helin ama ma firfircoon", "", "Bil iyo sanad waa loo baahan yahay")
				return
			}
			month := int(nodeFloatVal(fields["month"]))
			year := int(nodeFloatVal(fields["year"]))
			nodeJSON(c, http.StatusOK, gin.H{
				"message": fmt.Sprintf("Diiwaanka bishii %04d-%02d waa la abuuray. %d cusub.", year, month, created),
				"created": created,
			})
			return
		case method == http.MethodGet && len(segs) == 2 && segs[1] == "students":
			out, err := svc.NodeStudentFeesCollectionStudents(actor, lqQMap(c))
			if err != nil {
				lqErr(c, err, "", "", "Bil iyo sanad waa loo baahan yahay")
				return
			}
			nodeJSON(c, http.StatusOK, out)
			return
		case method == http.MethodGet && len(segs) == 2 && segs[1] == "student-history":
			out, err := svc.NodeStudentFeesStudentHistory(actor, lqQMap(c))
			if err != nil {
				lqErr(c, err, "Diiwaanka lama helin", "", "Aqoonsiga ma saxna")
				return
			}
			nodeJSON(c, http.StatusOK, out)
			return
		case method == http.MethodPost && len(segs) == 2 && segs[1] == "payment":
			fields, _ := parseFields(c)
			payment, err := svc.NodeStudentFeesCollectionPayment(actor, fields)
			if err != nil {
				lqErr(c, err, "Diiwaanka lama helin", "", "Lacagta ma saxna")
				return
			}
			msg := "Bixinta waa la diiwaangeliyay"
			if v, ok := fields["isExempt"].(bool); ok && v {
				msg = "Bixinta iyo dhaafinta waa la diiwaangeliyay"
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": msg, "payment": svc.FeePaymentView(*payment)})
			return
		case method == http.MethodPost && len(segs) == 2 && segs[1] == "exemption":
			fields, _ := parseFields(c)
			if err := svc.NodeStudentFeesCollectionExemption(actor, fields); err != nil {
				lqErr(c, err, "Diiwaanka lama helin", "", "Lacagta dhaafinta ma saxna")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Dhaafinta waa la diiwaangeliyay"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		return
	}

	switch {
	case method == http.MethodGet && key == "classes" && len(segs) == 1:
		classes, err := svc.NodeStudentFeesClasses(actor)
		if err != nil {
			nodeErr(c, err, "", "")
			return
		}
		views := make([]map[string]interface{}, 0, len(classes))
		for _, cl := range classes {
			views = append(views, lq5ClassLite(cl))
		}
		nodeJSON(c, http.StatusOK, gin.H{"classes": views})
	case method == http.MethodGet && key == "billing-months" && len(segs) == 1:
		out, err := svc.NodeStudentFeesBillingMonths(actor)
		if err != nil {
			nodeErr(c, err, "", "")
			return
		}
		nodeJSON(c, http.StatusOK, out)
	case method == http.MethodGet && key == "payment-accounts" && len(segs) == 1:
		accounts, err := svc.NodeListPaymentAccounts(actor, true)
		if err != nil {
			nodeErr(c, err, "", "")
			return
		}
		nodeJSON(c, http.StatusOK, gin.H{"accounts": accounts})
	case method == http.MethodGet && key == "exchange-rate" && len(segs) == 1:
		out, err := svc.NodeStudentFeesExchangeRate(actor, c.Query("currency"))
		if err != nil {
			lqErr(c, err, "Xarfanka lama helin", "", "")
			return
		}
		nodeJSON(c, http.StatusOK, out)
	case method == http.MethodGet && key == "search" && len(segs) == 1:
		out, err := svc.NodeStudentFeesSearch(actor, lqQMap(c))
		if err != nil {
			nodeErr(c, err, "", "")
			return
		}
		nodeJSON(c, http.StatusOK, out)
	case method == http.MethodGet && key == "summary" && len(segs) == 1:
		out, err := svc.NodeStudentFeesSummary(actor, lqQMap(c))
		if err != nil {
			nodeErr(c, err, "", "")
			return
		}
		nodeJSON(c, http.StatusOK, out)
	case method == http.MethodGet && key == "report" && len(segs) == 1:
		out, err := svc.NodeStudentFeesReport(actor, lqQMap(c))
		if err != nil {
			nodeErr(c, err, "", "")
			return
		}
		nodeJSON(c, http.StatusOK, out)
	default:
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	}
}

// ---- Attendance extras -------------------------------------------------------------

func (h *Handler) LegacyAttendanceIndividual(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	view, err := h.LegacyNode.NodeCreateIndividualAttendance(actor, fields)
	if err != nil {
		lqErr(c, err, "Fasalka lama helin", "Ardaygan xaadiris ayuu hore u leeyahay taariikhdaas.", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": "Xaadiriska ardayga waa la diiwaangeliyay.", "attendance": view})
}

func (h *Handler) LegacyAttendanceBulkCreate(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	records := []map[string]interface{}{}
	if raw, ok := fields["records"].([]interface{}); ok {
		for _, item := range raw {
			if m, ok := item.(map[string]interface{}); ok {
				records = append(records, m)
			}
		}
	}
	rows, err := h.LegacyNode.NodeBulkCreateAttendance(actor, records)
	if err != nil {
		lqErr(c, err, "Fasalka ama ardayga lama helin", "", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": "Xaadiriska waa la diiwaangeliyay.", "attendance": rows})
}

func (h *Handler) LegacyClassAttendance(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	rows, err := h.LegacyNode.NodeClassAttendanceList(actor, lq5CIDParam(c, "classId"))
	if err != nil {
		lqErr(c, err, "Fasalka lama helin", "", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"attendance": rows})
}

func (h *Handler) LegacyStudentAttendance(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	rows, err := h.LegacyNode.NodeStudentAttendanceList(actor, lq5CIDParam(c, "studentId"))
	if err != nil {
		lqErr(c, err, "Ardayga lama helin", "", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"attendance": rows})
}

func (h *Handler) LegacyAttendanceClassReport(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	from := c.Query("startDate")
	if from == "" {
		from = c.Query("from")
	}
	to := c.Query("endDate")
	if to == "" {
		to = c.Query("to")
	}
	out, err := h.LegacyNode.NodeAttendanceClassReport(actor, lq5CIDParam(c, "classId"), from, to)
	if err != nil {
		lqErr(c, err, "Class not found.", "", "")
		return
	}
	nodeJSON(c, http.StatusOK, out)
}

func (h *Handler) LegacyAttendanceStudentReport(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	from := c.Query("startDate")
	if from == "" {
		from = c.Query("from")
	}
	to := c.Query("endDate")
	if to == "" {
		to = c.Query("to")
	}
	out, err := h.LegacyNode.NodeAttendanceStudentReport(actor, lq5CIDParam(c, "studentId"), from, to)
	if err != nil {
		lqErr(c, err, "Student not found.", "", "")
		return
	}
	nodeJSON(c, http.StatusOK, out)
}

// ---- Lesson reports (/api/lesson-records/report/:type/:scope/:id) ------------------

func (h *Handler) LegacyLessonReportsDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	if len(segs) > 0 && segs[0] == "report" {
		segs = segs[1:]
	}
	if len(segs) != 3 || c.Request.Method != http.MethodGet {
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		return
	}
	typ, scope, idStrID := segs[0], segs[1], segs[2]
	id := segID(idStrID)
	startDate, endDate := c.Query("startDate"), c.Query("endDate")
	var (
		rows []map[string]interface{}
		err  error
	)
	switch {
	case typ == "quran" && scope == "class":
		rows, err = h.LegacyNode.NodeLessonReportQuranClass(actor, id, startDate, endDate)
	case typ == "quran" && scope == "student":
		rows, err = h.LegacyNode.NodeLessonReportQuranStudent(actor, id, startDate, endDate)
	case typ == "subcis" && scope == "class":
		rows, err = h.LegacyNode.NodeLessonReportSubcisClass(actor, id, startDate, endDate)
	case typ == "subcis" && scope == "student":
		rows, err = h.LegacyNode.NodeLessonReportSubcisStudent(actor, id, startDate, endDate)
	default:
		nodeJSON(c, http.StatusBadRequest, gin.H{"message": "Nooca warbixinta lama taageero."})
		return
	}
	if err != nil {
		msg := "Class not found."
		if scope == "student" {
			msg = "Student not found."
		}
		lqErr(c, err, msg, "", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"records": rows})
}

var _ = services.ErrNotFound
