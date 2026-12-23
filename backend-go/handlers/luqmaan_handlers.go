package handlers

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"quranic-academy/services"
)

// lqErr maps LUQMAAN service errors to the Node {message} shape, with a
// caller-supplied message for validation failures.
func lqErr(c *gin.Context, err error, notFoundMsg, conflictMsg, validationMsg string) {
	if errors.Is(err, services.ErrValidation) && validationMsg != "" {
		nodeJSON(c, http.StatusBadRequest, gin.H{"message": validationMsg})
		return
	}
	nodeErr(c, err, notFoundMsg, conflictMsg)
}

func lqQueryBool(c *gin.Context, name string) (bool, bool) {
	v, ok := c.GetQuery(name)
	if !ok {
		return false, false
	}
	return v == "true" || v == "1", true
}

// ---- Dashboard (Node /api/dashboard/*) ----------------------------------------

func (h *Handler) LegacyDashboardDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	if len(segs) != 1 || c.Request.Method != http.MethodGet {
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		return
	}
	date := c.Query("date")
	shift := c.Query("shift")
	switch segs[0] {
	case "overview":
		out, err := h.LegacyNode.NodeDashboardOverview(actor, date, shift)
		if err != nil {
			lqErr(c, err, "", "", "Taariikhda ama gelinka ma saxna")
			return
		}
		nodeJSON(c, http.StatusOK, out)
	case "attendance":
		out, err := h.LegacyNode.NodeDashboardAttendance(actor, date, shift, c.Query("status"))
		if err != nil {
			lqErr(c, err, "", "", "Taariikhda ama gelinka ma saxna")
			return
		}
		nodeJSON(c, http.StatusOK, out)
	case "class-work":
		out, err := h.LegacyNode.NodeDashboardClassWork(actor, date, shift)
		if err != nil {
			lqErr(c, err, "", "", "Taariikhda ama gelinka ma saxna")
			return
		}
		nodeJSON(c, http.StatusOK, out)
	case "monthly-fees":
		out, err := h.LegacyNode.NodeDashboardMonthlyFees(actor)
		if err != nil {
			lqErr(c, err, "", "", "invalid data")
			return
		}
		nodeJSON(c, http.StatusOK, out)
	case "shift-summary":
		out, err := h.LegacyNode.NodeShiftSummary(actor)
		if err != nil {
			lqErr(c, err, "", "", "invalid data")
			return
		}
		nodeJSON(c, http.StatusOK, out)
	default:
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	}
}

// ---- Settings -------------------------------------------------------------------

func (h *Handler) LegacyGetLanguage(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	lang, err := h.LegacyNode.NodeGetLanguage(actor)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"language": lang, "defaultLanguage": lang})
}

func (h *Handler) LegacyUpdateLanguage(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	lang := ""
	if v, ok := fields["language"].(string); ok {
		lang = v
	} else if v, ok := fields["defaultLanguage"].(string); ok {
		lang = v
	}
	out, err := h.LegacyNode.NodeUpdateLanguage(actor, lang)
	if err != nil {
		lqErr(c, err, "", "", "Luuqad ma saxna")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"language": out, "defaultLanguage": out, "message": "Language updated"})
}

func (h *Handler) LegacyGetSchoolProfile(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	out, err := h.LegacyNode.NodeGetSchoolProfile(actor)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	nodeJSON(c, http.StatusOK, out)
}

func (h *Handler) LegacyUpdateSchoolProfile(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, files := parseFields(c)
	// Optional logo upload (multipart 'logoUrl' file or plain string field).
	if f, ok := files["logoUrl"]; ok && f != nil {
		if url, err := h.LegacyNode.SaveProfileUploadPublic(f, "school-profiles"); err == nil {
			fields["logoUrl"] = url
		}
	}
	out, err := h.LegacyNode.NodeUpdateSchoolProfile(actor, fields)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	nodeJSON(c, http.StatusOK, out)
}

func (h *Handler) LegacyUpdateExamSettings(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	out, err := h.LegacyNode.NodeUpdateExamSettings(actor, fields)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	nodeJSON(c, http.StatusOK, out)
}

func (h *Handler) LegacyGetExamSettings(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	out, err := h.LegacyNode.NodeGetExamSettings(actor)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	nodeJSON(c, http.StatusOK, out)
}

// ---- Academic years ---------------------------------------------------------------

func (h *Handler) LegacyAcademicYearsDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	svc := h.LegacyNode
	switch c.Request.Method {
	case http.MethodGet:
		switch {
		case len(segs) == 0:
			var activeOnly *bool
			if v, ok := lqQueryBool(c, "isActive"); ok {
				activeOnly = &v
			}
			list, err := svc.NodeListAcademicYears(actor, activeOnly)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			views := make([]map[string]interface{}, 0, len(list))
			for _, y := range list {
				views = append(views, svc.AcademicYearView(y))
			}
			nodeJSON(c, http.StatusOK, gin.H{"academicYears": views, "count": len(views)})
		case len(segs) == 1 && segs[0] == "active":
			y, err := svc.NodeActiveAcademicYear(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			if y == nil {
				nodeJSON(c, http.StatusOK, gin.H{"academicYear": nil, "message": "Sannad waxbarasho oo firfircoon lama dejin."})
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"academicYear": svc.AcademicYearView(*y)})
		case len(segs) == 1:
			y, err := svc.NodeGetAcademicYear(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Academic year not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, svc.AcademicYearView(*y))
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}
	case http.MethodPost:
		switch {
		case len(segs) == 0:
			fields, _ := parseFields(c)
			y, err := svc.NodeCreateAcademicYear(actor, fields)
			if err != nil {
				lqErr(c, err, "", "Academic year already exists", "Name, start date and end date are required and must be valid (YYYY/YYYY)")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"academicYear": svc.AcademicYearView(*y), "message": "Sannadka waxbarashada waa la abuuray."})
		case len(segs) == 2 && segs[1] == "activate":
			y, err := svc.NodeActivateAcademicYear(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Academic year not found", "")
				return
			}
			list, _ := svc.NodeListAcademicYears(actor, nil)
			views := make([]map[string]interface{}, 0, len(list))
			for _, yy := range list {
				views = append(views, svc.AcademicYearView(yy))
			}
			nodeJSON(c, http.StatusOK, gin.H{"academicYear": svc.AcademicYearView(*y), "academicYears": views, "message": "Sannadka waxbarashada waa la firfircooneeyay."})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}
	case http.MethodPut:
		if len(segs) == 1 {
			fields, _ := parseFields(c)
			y, err := svc.NodeUpdateAcademicYear(actor, segID(segs[0]), fields)
			if err != nil {
				lqErr(c, err, "Academic year not found", "Academic year already exists", "Invalid academic year data")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"academicYear": svc.AcademicYearView(*y), "message": "Sannadka waxbarashada waa la cusboonaysiiyay."})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodDelete:
		if len(segs) == 1 {
			if err := svc.NodeDeleteAcademicYear(actor, segID(segs[0])); err != nil {
				lqErr(c, err, "Academic year not found", "Cannot delete the active academic year or a year that is in use", "invalid data")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Sannadka waxbarashada waa la tirtiray."})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

// ---- Payment accounts ---------------------------------------------------------------

func (h *Handler) LegacyPaymentAccountsDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	svc := h.LegacyNode
	switch c.Request.Method {
	case http.MethodGet:
		if len(segs) == 0 {
			activeOnly, _ := lqQueryBool(c, "activeOnly")
			list, err := svc.NodeListPaymentAccounts(actor, activeOnly)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "accounts": list})
			return
		}
		if len(segs) == 1 {
			a, err := svc.NodeGetPaymentAccount(actor, segID(segs[0]))
			if err != nil {
				nodeJSON(c, http.StatusNotFound, gin.H{"success": false, "message": "Xisaabka lacagta lama helin."})
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "account": svc.PaymentAccountView(*a, true)})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodPost:
		if len(segs) == 0 {
			fields, _ := parseFields(c)
			a, err := svc.NodeCreatePaymentAccount(actor, fields)
			if err != nil {
				if errors.Is(err, services.ErrConflict) {
					nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": "Xisaab leh magac iyo lacagtan ayaa horey u jirta."})
					return
				}
				lqErr(c, err, "", "", "Account name and currency are required.")
				// lqErr writes success-less body; rewrite not needed for frontend message reads.
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"success": true, "message": "Xisaabka lacagta waa la abuuray.", "account": svc.PaymentAccountView(*a, true)})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodPut:
		if len(segs) == 1 {
			fields, _ := parseFields(c)
			a, err := svc.NodeUpdatePaymentAccount(actor, segID(segs[0]), fields)
			if err != nil {
				nodeErr(c, err, "Xisaabka lacagta lama helin.", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Xisaabka lacagta waa la cusboonaysiiyay.", "account": svc.PaymentAccountView(*a, true)})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodPatch:
		if len(segs) == 2 && segs[1] == "toggle" {
			a, err := svc.NodeTogglePaymentAccount(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Xisaabka lacagta lama helin.", "")
				return
			}
			msg := "Payment account deactivated."
			if a.IsActive {
				msg = "Payment account activated."
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": msg, "account": svc.PaymentAccountView(*a, true)})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodDelete:
		if len(segs) == 1 {
			if err := svc.NodeDeletePaymentAccount(actor, segID(segs[0])); err != nil {
				if errors.Is(err, services.ErrConflict) {
					nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": "Xisaabkan ma tirtiri kartid haddii uu leeyahay diiwaanno lacag. Demi oo keliya."})
					return
				}
				nodeErr(c, err, "Xisaabka lacagta lama helin.", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Xisaabka lacagta waa la tirtiray."})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

// ---- Exchange rates / currencies -----------------------------------------------------

func (h *Handler) LegacyExchangeRates(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	switch c.Request.Method {
	case http.MethodGet:
		rates, err := h.LegacyNode.NodeExchangeRates(actor)
		if err != nil {
			nodeErr(c, err, "", "")
			return
		}
		nodeJSON(c, http.StatusOK, gin.H{"success": true, "rates": rates})
	case http.MethodPost:
		fields, _ := parseFields(c)
		out, err := h.LegacyNode.NodeSaveExchangeRate(actor, fields)
		if err != nil {
			lqErr(c, err, "", "", "Currency and a valid exchange rate are required.")
			return
		}
		nodeJSON(c, http.StatusCreated, gin.H{"success": true, "message": "Sarifka waa la kaydiyay.", "rate": out})
	}
}

func (h *Handler) LegacyCurrencies(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	switch c.Request.Method {
	case http.MethodGet:
		list, err := h.LegacyNode.NodeListCurrencies(actor)
		if err != nil {
			nodeErr(c, err, "", "")
			return
		}
		nodeJSON(c, http.StatusOK, gin.H{"success": true, "currencies": list})
	case http.MethodPost:
		fields, _ := parseFields(c)
		cur, err := h.LegacyNode.NodeCreateCurrency(actor, fields)
		if err != nil {
			if errors.Is(err, services.ErrConflict) {
				nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": "Lacagtan horey ayay u jirtaa."})
				return
			}
			lqErr(c, err, "", "", "Currency code and name are required.")
			return
		}
		nodeJSON(c, http.StatusCreated, gin.H{"success": true, "message": "Currency created.", "currency": h.LegacyNode.CurrencyView(*cur)})
	}
}

// ---- Expenses --------------------------------------------------------------------------

func (h *Handler) LegacyExpensesDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)
	svc := h.LegacyNode
	q := map[string]string{
		"search": c.Query("search"), "startDate": c.Query("startDate"), "endDate": c.Query("endDate"),
		"category": c.Query("category"), "account": c.Query("account"), "currency": c.Query("currency"),
	}
	switch c.Request.Method {
	case http.MethodGet:
		list, err := svc.NodeListExpenses(actor, q)
		if err != nil {
			nodeErr(c, err, "", "")
			return
		}
		nodeJSON(c, http.StatusOK, gin.H{"success": true, "expenses": list, "count": len(list)})
	case http.MethodPost:
		fields, _ := parseFields(c)
		e, err := svc.NodeCreateExpense(actor, fields)
		if err != nil {
			lqErr(c, err, "", "", "Kharashka lama diiwaan gelin karin (xisaab/lacag/nooc ma saxna)")
			return
		}
		nodeJSON(c, http.StatusCreated, gin.H{"success": true, "message": "Kharashka waa la diiwaangeliyay", "expense": svc.ExpenseView(*e)})
	case http.MethodPut:
		if len(segs) == 1 {
			fields, _ := parseFields(c)
			e, err := svc.NodeUpdateExpense(actor, segID(segs[0]), fields)
			if err != nil {
				lqErr(c, err, "Kharashka lama helin", "", "Kharashka lama beddel karin")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Kharashka waa la cusboonaysiiyay", "expense": svc.ExpenseView(*e)})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	case http.MethodPatch:
		if len(segs) == 2 && segs[1] == "void" {
			fields, _ := parseFields(c)
			note := ""
			if v, ok := fields["note"].(string); ok {
				note = v
			}
			if err := svc.NodeVoidExpense(actor, segID(segs[0]), note); err != nil {
				lqErr(c, err, "Kharashka lama helin", "", "Kharashkani mar hore waa la tirtiray")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Kharashka waa la tirtiray (reversal)"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

// ---- Finance dashboard + debt report ------------------------------------------------------

func (h *Handler) LegacyFinanceDashboard(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	month, _ := strconv.Atoi(c.Query("month"))
	year, _ := strconv.Atoi(c.Query("year"))
	classID := segID(c.Query("classId"))
	out, err := h.LegacyNode.NodeFinanceDashboard(actor, month, year, classID)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	nodeJSON(c, http.StatusOK, out)
}

func (h *Handler) LegacyDebtReport(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	records, err := h.LegacyNode.NodeDebtReportRecords(actor)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"records": records})
}

// ---- Auth profile / password / devices (LUQMAAN /api/auth/*) --------------------------------

func (h *Handler) LegacyUpdateOwnProfile(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, files := parseFields(c)
	out, err := h.LegacyNode.NodeUpdateOwnProfile(actor, fields, files)
	if err != nil {
		if errors.Is(err, services.ErrConflict) {
			nodeJSON(c, http.StatusConflict, gin.H{"message": "Iimaylkaas horey ayaa loo isticmaalayaa."})
			return
		}
		lqErr(c, err, "User not found.", "", "Invalid profile data. Username, email and a valid language are required (phone, if provided, must be a valid number).")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": "Profile-ka waa la cusboonaysiiyay.", "user": out})
}

func (h *Handler) LegacyChangeOwnPassword(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	if err := h.LegacyNode.NodeChangeOwnPassword(actor, fields); err != nil {
		if errors.Is(err, services.ErrValidation) {
			nodeJSON(c, http.StatusBadRequest, gin.H{"message": "Passwordkii hore waa khalad ama kan cusub waa inuu ugu yaraan 8 xaraf noqdaa"})
			return
		}
		nodeErr(c, err, "Isticmaalaha lama helin", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": "Erayga sirta ah si guul leh ayaa loo beddelay"})
}

func (h *Handler) LegacyOwnSessions(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	devices, err := h.LegacyNode.NodeListUserDevices(actor.User.ID)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	views := make([]map[string]interface{}, 0, len(devices))
	for _, d := range devices {
		views = append(views, h.LegacyNode.LoginDeviceView(d))
	}
	nodeJSON(c, http.StatusOK, gin.H{"sessions": views})
}

func (h *Handler) LegacyUserDevices(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	targetID := segID(c.Param("id"))
	user, err := h.LegacyNode.NodeGetTargetUser(actor, targetID)
	if err != nil {
		nodeErr(c, err, "User not found.", "")
		return
	}
	devices, err := h.LegacyNode.NodeListUserDevices(targetID)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	views := make([]map[string]interface{}, 0, len(devices))
	for _, d := range devices {
		views = append(views, h.LegacyNode.LoginDeviceView(d))
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"user": map[string]interface{}{
			"_id": idStr2(user.ID), "username": user.Username, "fullName": user.FullName,
			"role": user.Role.Name,
		},
		"devices": views,
	})
}

func (h *Handler) LegacyDeviceHistory(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	targetID := segID(c.Param("id"))
	deviceID := segID(c.Param("deviceId"))
	if _, err := h.LegacyNode.NodeGetTargetUser(actor, targetID); err != nil {
		nodeErr(c, err, "User not found.", "")
		return
	}
	dev, events, err := h.LegacyNode.NodeDeviceHistory(targetID, deviceID)
	if err != nil {
		nodeErr(c, err, "Device not found.", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"device": h.LegacyNode.LoginDeviceView(*dev), "events": events})
}

func (h *Handler) LegacyRevokeDevice(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	targetID := segID(c.Param("id"))
	deviceID := segID(c.Param("deviceId"))
	if _, err := h.LegacyNode.NodeGetTargetUser(actor, targetID); err != nil {
		nodeErr(c, err, "User not found.", "")
		return
	}
	dev, err := h.LegacyNode.NodeRevokeDevice(targetID, deviceID)
	if err != nil {
		nodeErr(c, err, "Device not found.", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": "Session-ka qalabka waa la baajiyay.", "device": h.LegacyNode.LoginDeviceView(*dev)})
}

func (h *Handler) LegacyRevokeAllUserSessions(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	targetID := segID(c.Param("id"))
	user, err := h.LegacyNode.NodeGetTargetUser(actor, targetID)
	if err != nil {
		nodeErr(c, err, "User not found.", "")
		return
	}
	user.SessionVersion++
	_ = h.LegacyNode.BumpUserSessionVersion(user.ID)
	h.LegacyNode.NodeRevokeAllUserSessions(targetID)
	nodeJSON(c, http.StatusOK, gin.H{"message": "Dhammaan session-yada waa la baajiyay."})
}

func (h *Handler) LegacySetLoginEnabled(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	targetID := segID(c.Param("id"))
	fields, _ := parseFields(c)
	enabled, ok := fields["enabled"].(bool)
	if !ok {
		nodeJSON(c, http.StatusBadRequest, gin.H{"message": "enabled must be a boolean."})
		return
	}
	// School scoping: admin actors manage only their own school's users.
	user, err := h.LegacyNode.NodeSetLoginEnabled(actor, targetID, enabled)
	if err != nil {
		nodeErr(c, err, "User not found.", "")
		return
	}
	msg := "Login enabled."
	if !enabled {
		msg = "Login disabled."
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": msg, "user": h.LegacyNode.UserView(user)})
}

func (h *Handler) LegacyAdminResetPassword(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	targetID := segID(c.Param("id"))
	fields, _ := parseFields(c)
	newPw, _ := fields["newPassword"].(string)
	if err := h.LegacyNode.NodeAdminResetUserPassword(actor, targetID, newPw); err != nil {
		lqErr(c, err, "User not found.", "", "Password must be at least 8 characters.")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": "Furaha sirta waa la cusboonaysiiyay."})
}

func idStr2(id uint) string {
	return strconv.FormatUint(uint64(id), 10)
}
