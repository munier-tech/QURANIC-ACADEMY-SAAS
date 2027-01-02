package handlers

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"quranic-academy/config"
	"quranic-academy/locations"
	"quranic-academy/middleware"
	"quranic-academy/models"
	"quranic-academy/pkg/pagination"
	"quranic-academy/repositories"
	"quranic-academy/services"
	"quranic-academy/utils"
)

type Handler struct {
	DB            *gorm.DB
	Cfg           config.Config
	Users         *repositories.UserRepo
	Schools       *repositories.SchoolRepo
	Apps          *repositories.ApplicationRepo
	Audit         *repositories.AuditRepo
	Tenant        *repositories.TenantRepo
	Auth          *services.AuthService
	Platform      *services.PlatformService
	School        *services.SchoolService
	Subscriptions *services.SubscriptionService
	LegacyAuth    *services.LegacyAuthService
	LegacySchool  *services.LegacySchoolService
	LegacyNode    *services.LegacyNodeService
	Sessions      *repositories.SessionRepo
}

func handleSvcErr(c *gin.Context, err error) {
	var fe services.FieldErrors
	if errors.As(err, &fe) {
		utils.ErrFields(c, http.StatusUnprocessableEntity, fe)
		return
	}
	switch {
	case errors.Is(err, services.ErrNotFound):
		utils.Err(c, http.StatusNotFound, "not_found", "record not found")
	case errors.Is(err, services.ErrForbidden):
		utils.Err(c, http.StatusForbidden, "forbidden", "forbidden")
	case errors.Is(err, services.ErrConflict):
		utils.Err(c, http.StatusConflict, "conflict", "conflict")
	case errors.Is(err, services.ErrStudentInactive):
		utils.Err(c, http.StatusConflict, "STUDENT_INACTIVE", "student is deactivated")
	case errors.Is(err, services.ErrStudentAlreadyExists):
		utils.Err(c, http.StatusConflict, "STUDENT_ALREADY_EXISTS", "student already exists")
	case errors.Is(err, services.ErrPlanLimit):
		utils.Err(c, http.StatusConflict, "PLAN_LIMIT_REACHED", err.Error())
	case errors.Is(err, services.ErrFeatureNotEnabled):
		utils.Err(c, http.StatusForbidden, "FEATURE_NOT_ENABLED", err.Error())
	case errors.Is(err, services.ErrSubscriptionInactive):
		utils.Err(c, http.StatusForbidden, "SUBSCRIPTION_INACTIVE", err.Error())
	case errors.Is(err, services.ErrPlanInactive):
		utils.Err(c, http.StatusForbidden, "PLAN_INACTIVE", err.Error())
	case errors.Is(err, services.ErrUnavailable):
		utils.Err(c, http.StatusServiceUnavailable, "unavailable", err.Error())
	default:
		utils.Err(c, http.StatusBadRequest, "bad_request", err.Error())
	}
}
func paramID(c *gin.Context, name string) uint {
	v, _ := strconv.ParseUint(c.Param(name), 10, 64)
	return uint(v)
}

// ---- Auth -------------------------------------------------------------------
func (h *Handler) Register(c *gin.Context) {
	var in services.RegisterInput
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON body")
		return
	}
	user, app, err := h.Auth.Register(in, c.ClientIP())
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusCreated, gin.H{
		"user": user.PublicUser(),
		"application": gin.H{
			"id": app.ID, "reference": app.Reference, "status": app.Status,
			"schoolName": app.SchoolName, "createdAt": app.CreatedAt,
		},
	})
}

func (h *Handler) Login(c *gin.Context) {
	var in struct {
		Login    string `json:"login"`
		Username string `json:"username"`
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := c.ShouldBindJSON(&in); err != nil || in.Password == "" {
		utils.Err(c, http.StatusBadRequest, "bad_request", "login and password required")
		return
	}
	login := in.Login
	if login == "" {
		login = in.Username
	}
	if login == "" {
		login = in.Email
	}
	if login == "" {
		utils.Err(c, http.StatusBadRequest, "bad_request", "login and password required")
		return
	}
	user, token, refreshRaw, err := h.Auth.LoginSession(login, in.Password, c.ClientIP(), c.GetHeader("User-Agent"))
	if err != nil {
		utils.Err(c, http.StatusUnauthorized, "invalid_credentials", "invalid login or password")
		return
	}
	h.LegacyNode.RecordLoginDevice(user.ID, c.GetHeader("User-Agent"), c.ClientIP(), true, "")
	h.setRefreshCookie(c, refreshRaw)
	resp := gin.H{"token": token, "user": user.PublicUser()}
	// Include application status for pending owners so the UI can route them.
	if user.Role.Name == models.RoleSchoolOwner && user.SchoolID == nil {
		if app, err := h.Apps.ByApplicant(user.ID); err == nil {
			resp["application"] = gin.H{"id": app.ID, "reference": app.Reference, "status": app.Status, "rejectionReason": app.RejectionReason, "createdAt": app.CreatedAt}
		}
	}
	utils.OK(c, http.StatusOK, resp)
}

// RefreshTokenCookie is the HttpOnly cookie carrying the rotating refresh token.
// The raw token is never returned in a JSON body and never stored client-side
// in localStorage; only its SHA-256 hash exists in the database.
const RefreshTokenCookie = "qa_refresh"

func (h *Handler) setRefreshCookie(c *gin.Context, raw string) {
	maxAge := h.Cfg.RefreshTokenDays * 24 * 3600
	if maxAge <= 0 {
		maxAge = 30 * 24 * 3600
	}
	c.SetSameSite(http.SameSiteLaxMode)
	// Path "/api" (not "/api/v1/auth") so the SAME session cookie also
	// authenticates the legacy /api/* (Luqmaan) endpoints, which accept the
	// qa_refresh cookie via LegacyAuthenticate. "/api" is a prefix of both
	// /api/v1/auth/* and /api/*, so platform refresh keeps working.
	c.SetCookie(RefreshTokenCookie, raw, maxAge, "/api", "", h.Cfg.CookieSecure, true)
}

func (h *Handler) clearRefreshCookie(c *gin.Context) {
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(RefreshTokenCookie, "", -1, "/api", "", h.Cfg.CookieSecure, true)
	// Clear any legacy-path cookie issued before the path unification above.
	c.SetCookie(RefreshTokenCookie, "", -1, "/api/v1/auth", "", h.Cfg.CookieSecure, true)
}

// Refresh rotates the refresh token (cookie) and returns a fresh access token.
// Reuse of a revoked token revokes the whole token family (see AuthService).
func (h *Handler) Refresh(c *gin.Context) {
	raw, err := c.Cookie(RefreshTokenCookie)
	if err != nil || raw == "" {
		utils.Err(c, http.StatusUnauthorized, "invalid_refresh", "refresh token required")
		return
	}
	user, access, newRaw, err := h.Auth.Refresh(raw, c.ClientIP(), c.GetHeader("User-Agent"))
	if err != nil {
		h.clearRefreshCookie(c)
		utils.Err(c, http.StatusUnauthorized, "invalid_refresh", "session expired or revoked; sign in again")
		return
	}
	h.setRefreshCookie(c, newRaw)
	utils.OK(c, http.StatusOK, gin.H{"token": access, "user": user.PublicUser()})
}

// Logout revokes the presented refresh session (cookie) or, for bearer-only
// clients, all sessions of the authenticated user. Always clears the cookie.
func (h *Handler) Logout(c *gin.Context) {
	// Revoke the presented access token (JTI) immediately so it cannot be
	// used again until its natural expiry, independent of refresh revocation.
	if claims, err := utils.ParseToken(h.Cfg.JWTSecret, authBearer(c)); err == nil && claims.ID != "" {
		_ = h.Sessions.RevokeAccessToken(claims.ID, claims.UserID, claims.ExpiresAt.Time)
	}
	if raw, err := c.Cookie(RefreshTokenCookie); err == nil && raw != "" {
		h.Auth.Logout(raw)
	} else if claims, err := utils.ParseToken(h.Cfg.JWTSecret, authBearer(c)); err == nil {
		_ = h.Auth.RevokeAllUserSessionsOn(h.Auth.DB, claims.UserID)
	}
	h.clearRefreshCookie(c)
	utils.OK(c, http.StatusOK, gin.H{"loggedOut": true})
}

func authBearer(c *gin.Context) string {
	hdr := c.GetHeader("Authorization")
	if len(hdr) > 7 && hdr[:7] == "Bearer " {
		return hdr[7:]
	}
	return ""
}

func (h *Handler) Me(c *gin.Context) {
	u := middleware.CurrentUser(c)
	if u == nil {
		utils.Err(c, http.StatusUnauthorized, "unauthorized", "no user")
		return
	}
	if u.Role.Name == models.RoleSchoolOwner && u.SchoolID == nil {
		if app, err := h.Apps.ByApplicant(u.ID); err == nil {
			utils.OK(c, http.StatusOK, gin.H{"user": u.PublicUser(), "application": gin.H{"id": app.ID, "reference": app.Reference, "status": app.Status, "rejectionReason": app.RejectionReason, "createdAt": app.CreatedAt}})
			return
		}
	}
	utils.OK(c, http.StatusOK, gin.H{"user": u.PublicUser()})
}

// ---- Public -----------------------------------------------------------------
func (h *Handler) Locations(c *gin.Context) {
	utils.OK(c, http.StatusOK, gin.H{"countries": locations.All(), "otherCity": locations.OtherCity})
}
func (h *Handler) ApplicationStatus(c *gin.Context) {
	app, err := h.Apps.ByReference(c.Param("reference"))
	if err != nil {
		utils.Err(c, http.StatusNotFound, "not_found", "application not found")
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"application": app})
}
func (h *Handler) WhatsAppWebhook(c *gin.Context) {
	if c.Request.Method == "GET" {
		if c.Query("hub.verify_token") == "quranic" {
			c.String(200, c.Query("hub.challenge"))
			return
		}
		c.Status(403)
		return
	}
	var body struct {
		Entries []struct {
			Changes []struct {
				Value struct {
					Statuses []struct {
						ID      string `json:"id"`
						Status  string `json:"status"`
						Message string `json:"message"`
					} `json:"statuses"`
				} `json:"changes"`
			} `json:"entry"`
		} `json:"entry"`
	}
	_ = c.ShouldBindJSON(&body)
	for _, e := range body.Entries {
		for _, ch := range e.Changes {
			for _, s := range ch.Value.Statuses {
				if s.ID == "" {
					continue
				}
				status := s.Status
				if status == "sent" || status == "delivered" || status == "read" || status == "failed" {
					h.DB.Model(&models.WhatsAppMessage{}).
						Where("message_id = ?", s.ID).
						Updates(map[string]interface{}{
							"status": status,
							"error":  s.Message,
						})
				}
			}
		}
	}
	c.JSON(200, gin.H{"status": "ok"})
}

func (h *Handler) GetWhatsAppMessages(c *gin.Context) {
	var msgs []models.WhatsAppMessage
	h.DB.Find(&msgs)
	c.JSON(200, gin.H{"messages": msgs})
}

func (h *Handler) Features(c *gin.Context) {
	utils.OK(c, http.StatusOK, gin.H{"features": []string{
		"student_management", "teacher_management", "class_halaqa_management",
		"attendance_management", "quran_memorization_tracking", "daily_quran_reports",
		"student_performance_reports", "role_based_access_control", "school_settings",
	}})
}

// ---- Platform ---------------------------------------------------------------
func (h *Handler) PlatformDashboard(c *gin.Context) {
	d, err := h.Platform.Dashboard()
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, d)
}
func (h *Handler) ListApplications(c *gin.Context) {
	p := pagination.Parse(c)
	apps, meta, err := h.Apps.ListPaginated(c.Query("status"), p)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	c.JSON(http.StatusOK, pagination.NewResponse(apps, meta))
}
func (h *Handler) GetApplication(c *gin.Context) {
	app, err := h.Apps.ByID(paramID(c, "id"))
	if err != nil {
		utils.Err(c, http.StatusNotFound, "not_found", "application not found")
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"application": app})
}
func (h *Handler) ApproveApplication(c *gin.Context) {
	app, school, err := h.Platform.Approve(paramID(c, "id"), middleware.CurrentUser(c).ID, c.ClientIP())
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	token, _ := h.Auth.IssueToken(middleware.CurrentUser(c))
	_ = token
	utils.OK(c, http.StatusOK, gin.H{"application": app, "school": school})
}
func (h *Handler) RejectApplication(c *gin.Context) {
	var in struct {
		Reason string `json:"reason"`
	}
	_ = c.ShouldBindJSON(&in)
	app, err := h.Platform.Reject(paramID(c, "id"), middleware.CurrentUser(c).ID, in.Reason, c.ClientIP())
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"application": app})
}
func (h *Handler) UnderReviewApplication(c *gin.Context) {
	app, err := h.Platform.SetUnderReview(paramID(c, "id"), middleware.CurrentUser(c).ID, c.ClientIP())
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"application": app})
}
func (h *Handler) ListSchools(c *gin.Context) {
	p := pagination.Parse(c)
	schools, meta, err := h.Schools.ListPaginated(p, c.Query("status"))
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	c.JSON(http.StatusOK, pagination.NewResponse(schools, meta))
}
func (h *Handler) GetSchool(c *gin.Context) {
	s, err := h.Schools.ByID(paramID(c, "id"))
	if err != nil {
		utils.Err(c, http.StatusNotFound, "not_found", "school not found")
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"school": s})
}
func (h *Handler) SuspendSchool(c *gin.Context) {
	s, err := h.Platform.SuspendSchool(paramID(c, "id"), middleware.CurrentUser(c).ID, c.ClientIP())
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"school": s})
}
func (h *Handler) ActivateSchool(c *gin.Context) {
	s, err := h.Platform.ActivateSchool(paramID(c, "id"), middleware.CurrentUser(c).ID, c.ClientIP())
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"school": s})
}
func (h *Handler) PlatformUsers(c *gin.Context) {
	p := pagination.Parse(c)
	q := h.Users.DB.Model(&models.User{}).Preload("Role").Preload("School")
	if p.Search != "" {
		like := "%" + p.Search + "%"
		q = q.Where("username LIKE ? OR email LIKE ? OR full_name LIKE ?", like, like, like)
	}
	allowed := map[string]string{"username": "username", "email": "email", "created_at": "created_at"}
	var users []models.User
	meta, err := pagination.PaginateGORM(q, p, allowed, "created_at DESC", &users)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	out := make([]map[string]interface{}, 0, len(users))
	for i := range users {
		out = append(out, users[i].PublicUser())
	}
	c.JSON(http.StatusOK, pagination.NewResponse(out, meta))
}
func (h *Handler) AuditLogs(c *gin.Context) {
	p := pagination.Parse(c)
	logs, meta, err := h.Audit.ListPaginated(p)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	c.JSON(http.StatusOK, pagination.NewResponse(logs, meta))
}

// ---- School / teacher (tenant-scoped) ---------------------------------------
func (h *Handler) actor(c *gin.Context) services.Actor {
	return h.School.ResolveActor(middleware.CurrentUser(c))
}
func (h *Handler) SchoolDashboard(c *gin.Context) {
	d, err := h.School.Dashboard(h.actor(c))
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, d)
}
func (h *Handler) SchoolProfile(c *gin.Context) {
	school, setting, err := h.School.Profile(h.actor(c))
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"school": school, "settings": setting})
}
func (h *Handler) UpdateSchoolProfile(c *gin.Context) {
	var in map[string]interface{}
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON")
		return
	}
	if err := h.School.UpdateProfile(h.actor(c), in); err != nil {
		handleSvcErr(c, err)
		return
	}
	h.SchoolProfile(c)
}
func (h *Handler) SchoolUsers(c *gin.Context) {
	p := pagination.Parse(c)
	users, meta, err := h.Users.ListBySchoolPaginated(middleware.CurrentSchoolID(c), p)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	out := make([]map[string]interface{}, 0, len(users))
	for i := range users {
		out = append(out, users[i].PublicUser())
	}
	c.JSON(http.StatusOK, pagination.NewResponse(out, meta))
}
func (h *Handler) CreateSchoolUser(c *gin.Context) {
	var in services.CreateSchoolUserInput
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON body")
		return
	}
	user, teacher, err := h.School.CreateSchoolUser(h.actor(c), in)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	resp := gin.H{"user": user.PublicUser()}
	if teacher != nil {
		resp["teacher"] = teacher
	}
	utils.OK(c, http.StatusCreated, resp)
}

func (h *Handler) UpdateSchoolUser(c *gin.Context) {
	var in services.UpdateSchoolUserInput
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON body")
		return
	}
	user, err := h.School.UpdateSchoolUser(h.actor(c), paramID(c, "id"), in)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"user": user.PublicUser()})
}

func (h *Handler) DeactivateSchoolUser(c *gin.Context) {
	if err := h.School.DeactivateSchoolUser(h.actor(c), paramID(c, "id")); err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"deactivated": true})
}

func (h *Handler) SchoolSubscription(c *gin.Context) {
	a := h.actor(c)
	if h.School.Subscriptions == nil {
		utils.Err(c, http.StatusInternalServerError, "unavailable", "subscription service unavailable")
		return
	}
	usage, err := h.School.Subscriptions.UsageForSchool(a.SchoolID)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"subscription": usage})
}

func (h *Handler) PlatformPlans(c *gin.Context) {
	if h.Subscriptions == nil {
		utils.Err(c, http.StatusInternalServerError, "unavailable", "subscription service unavailable")
		return
	}
	plans, err := h.Subscriptions.ListPlans()
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"plans": plans})
}

func (h *Handler) CreatePlan(c *gin.Context) {
	var in services.PlanCreateInput
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON body")
		return
	}
	plan, err := h.Subscriptions.CreatePlan(in)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusCreated, gin.H{"plan": plan})
}

func (h *Handler) UpdatePlan(c *gin.Context) {
	var in services.PlanUpdateInput
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON body")
		return
	}
	plan, err := h.Subscriptions.UpdatePlan(paramID(c, "id"), in)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"plan": plan})
}

func (h *Handler) DeactivatePlan(c *gin.Context) {
	if err := h.Subscriptions.DeactivatePlan(paramID(c, "id")); err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"deactivated": true})
}

func (h *Handler) PlatformSubscriptions(c *gin.Context) {
	if h.Subscriptions == nil {
		utils.Err(c, http.StatusInternalServerError, "unavailable", "subscription service unavailable")
		return
	}
	items, err := h.Subscriptions.ListSubscriptions()
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"subscriptions": items})
}

func (h *Handler) GetSchoolSubscription(c *gin.Context) {
	if h.Subscriptions == nil {
		utils.Err(c, http.StatusInternalServerError, "unavailable", "subscription service unavailable")
		return
	}
	usage, err := h.Subscriptions.UsageForSchool(paramID(c, "id"))
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"subscription": usage})
}

func (h *Handler) UpdateSchoolSubscription(c *gin.Context) {
	var in services.SubscriptionUpdateInput
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON body")
		return
	}
	sub, err := h.Subscriptions.ChangeSchoolSubscription(paramID(c, "id"), in)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"subscription": sub})
}

func (h *Handler) SchoolSettings(c *gin.Context) { h.SchoolProfile(c) }

func (h *Handler) ListTeachers(c *gin.Context) {
	p := pagination.Parse(c)
	var branchID *uint
	if b := c.Query("branch"); b != "" {
		if n, err := strconv.Atoi(b); err == nil {
			u := uint(n)
			branchID = &u
		}
	}
	teachers, meta, err := h.School.ListTeachersPaginated(h.actor(c), branchID, p)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	c.JSON(http.StatusOK, pagination.NewResponse(teachers, meta))
}

func (h *Handler) CreateTeacher(c *gin.Context) {
	var in services.CreateTeacherInput
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON")
		return
	}
	prof, user, err := h.School.CreateTeacher(h.actor(c), in)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusCreated, gin.H{"teacher": prof, "user": user.PublicUser()})
}

func (h *Handler) ListStudents(c *gin.Context) {
	p := pagination.Parse(c)
	status := c.Query("status")
	students, meta, err := h.School.ListStudentsPaginated(h.actor(c), status, p)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	c.JSON(http.StatusOK, pagination.NewResponse(students, meta))
}
func (h *Handler) GetStudent(c *gin.Context) {
	st, err := h.School.GetStudent(h.actor(c), paramID(c, "id"))
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"student": st})
}
func (h *Handler) CreateStudent(c *gin.Context) {
	var in models.Student
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON")
		return
	}
	// Never trust a client-supplied schoolId.
	in.SchoolID = 0
	in.ID = 0
	st, err := h.School.CreateStudent(h.actor(c), in)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusCreated, gin.H{"student": st})
}
func (h *Handler) UpdateStudent(c *gin.Context) {
	var in models.Student
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON")
		return
	}
	if err := h.School.UpdateStudent(h.actor(c), paramID(c, "id"), in); err != nil {
		handleSvcErr(c, err)
		return
	}
	h.GetStudent(c)
}
func (h *Handler) DeleteStudent(c *gin.Context) {
	if err := h.School.DeleteStudent(h.actor(c), paramID(c, "id")); err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"deleted": true})
}

func (h *Handler) ListClasses(c *gin.Context) {
	p := pagination.Parse(c)
	var branchID *uint
	if b := c.Query("branch"); b != "" {
		if n, err := strconv.Atoi(b); err == nil {
			u := uint(n)
			branchID = &u
		}
	}
	classes, meta, err := h.School.ListClassesPaginated(h.actor(c), branchID, p)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	c.JSON(http.StatusOK, pagination.NewResponse(classes, meta))
}
func (h *Handler) CreateClass(c *gin.Context) {
	var in models.Class
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON")
		return
	}
	in.SchoolID = 0
	in.ID = 0
	cl, err := h.School.CreateClass(h.actor(c), in)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusCreated, gin.H{"class": cl})
}
func (h *Handler) UpdateClass(c *gin.Context) {
	var in models.Class
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON")
		return
	}
	if err := h.School.UpdateClass(h.actor(c), paramID(c, "id"), in); err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"updated": true})
}
func (h *Handler) DeleteClass(c *gin.Context) {
	if err := h.School.DeleteClass(h.actor(c), paramID(c, "id")); err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"deleted": true})
}

func (h *Handler) MarkAttendance(c *gin.Context) {
	var in models.Attendance
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON")
		return
	}
	in.SchoolID = 0
	if err := h.School.MarkAttendance(h.actor(c), in); err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"saved": true})
}
func (h *Handler) ListAttendance(c *gin.Context) {
	p := pagination.Parse(c)
	var branchID *uint
	if b := c.Query("branch"); b != "" {
		if n, err := strconv.Atoi(b); err == nil {
			u := uint(n)
			branchID = &u
		}
	}
	rows, meta, err := h.School.ListAttendancePaginated(h.actor(c), c.Query("date"), branchID, p)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	c.JSON(http.StatusOK, pagination.NewResponse(rows, meta))
}

func (h *Handler) CreateQuranRecord(c *gin.Context) {
	var in models.QuranRecord
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON")
		return
	}
	in.SchoolID = 0
	in.ID = 0
	if err := h.School.CreateQuranRecord(h.actor(c), in); err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusCreated, gin.H{"saved": true})
}
func (h *Handler) ListQuranRecords(c *gin.Context) {
	p := pagination.Parse(c)
	var branchID *uint
	if b := c.Query("branch"); b != "" {
		if n, err := strconv.Atoi(b); err == nil {
			u := uint(n)
			branchID = &u
		}
	}
	rows, meta, err := h.School.ListQuranRecordsPaginated(h.actor(c), branchID, p)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	c.JSON(http.StatusOK, pagination.NewResponse(rows, meta))
}

// ---- branches ---------------------------------------------------------------
func (h *Handler) ListBranches(c *gin.Context) {
	p := pagination.Parse(c)
	branches, meta, err := h.School.ListBranchesPaginated(h.actor(c), p)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	c.JSON(http.StatusOK, pagination.NewResponse(branches, meta))
}
func (h *Handler) GetBranch(c *gin.Context) {
	b, err := h.School.GetBranch(h.actor(c), paramID(c, "id"))
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"branch": b})
}
func (h *Handler) CreateBranch(c *gin.Context) {
	var in models.Branch
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON")
		return
	}
	in.SchoolID = 0
	in.ID = 0
	b, err := h.School.CreateBranch(h.actor(c), in)
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusCreated, gin.H{"branch": b})
}
func (h *Handler) UpdateBranch(c *gin.Context) {
	var in models.Branch
	if err := c.ShouldBindJSON(&in); err != nil {
		utils.Err(c, http.StatusBadRequest, "bad_request", "invalid JSON")
		return
	}
	if err := h.School.UpdateBranch(h.actor(c), paramID(c, "id"), in); err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"updated": true})
}
func (h *Handler) DeleteBranch(c *gin.Context) {
	if err := h.School.DeleteBranch(h.actor(c), paramID(c, "id")); err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"deleted": true})
}
func (h *Handler) ToggleBranch(c *gin.Context) {
	b, err := h.School.ToggleBranch(h.actor(c), paramID(c, "id"))
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, gin.H{"branch": b})
}
func (h *Handler) SchoolReports(c *gin.Context) {
	d, err := h.School.Reports(h.actor(c))
	if err != nil {
		handleSvcErr(c, err)
		return
	}
	utils.OK(c, http.StatusOK, d)
}
