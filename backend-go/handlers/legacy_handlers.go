package handlers

import (
	"encoding/json"
	"errors"
	"fmt"
	"mime/multipart"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"

	"quranic-academy/models"
	"quranic-academy/pkg/pagination"
	"quranic-academy/services"
	"quranic-academy/utils"
)

// LegacyNodeHandlers implements the original Node/Express contract for the
// Luqmaan Al-Xakiim dashboards: raw Node response shapes (no {data} wrapper),
// {message:...} top-level errors, string _id identifiers, and the exact Node
// route paths. The /api/v1 platform API keeps its own envelope in handlers.go.

// ---- shared helpers ----------------------------------------------------------

func LegacyActorFromContext(c *gin.Context) services.LegacyActor {
	if v, ok := c.Get("legacyActor"); ok {
		if a, ok := v.(services.LegacyActor); ok {
			return a
		}
	}
	return services.LegacyActor{}
}

func nodeJSON(c *gin.Context, status int, body gin.H) {
	c.JSON(status, body)
}

// legacyPaginate slices items according to page/page_size/limit query params and
// returns the standardized {data, pagination} envelope, optionally preserving legacyKey
// and extra metadata fields for backward compatibility.
func legacyPaginate[T any](c *gin.Context, items []T, legacyKey string, extra ...gin.H) {
	p := pagination.Parse(c)
	pageItems, meta := pagination.PaginateSlice(items, p)
	body := gin.H{
		"data":       pageItems,
		"pagination": meta,
	}
	if legacyKey != "" {
		body[legacyKey] = pageItems
	}
	for _, ex := range extra {
		for k, v := range ex {
			body[k] = v
		}
	}
	nodeJSON(c, http.StatusOK, body)
}

func isAdminActor(actor services.LegacyActor) bool {
	r := actor.User.Role.Name
	return r == models.RoleSchoolOwner || r == models.RoleSchoolAdmin
}

func fieldErrMsg(fe services.FieldErrors) string {
	for _, k := range []string{"email", "username", "password", "role", "name", "classId"} {
		if v, ok := fe[k]; ok && v != "" {
			return v
		}
	}
	keys := make([]string, 0, len(fe))
	for k := range fe {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	if len(keys) > 0 {
		return fe[keys[0]]
	}
	return "invalid data"
}

// nodeErr maps service errors to the Node shape: {message:...}.
func nodeErr(c *gin.Context, err error, notFoundMsg, conflictMsg string) {
	var fe services.FieldErrors
	if errors.As(err, &fe) {
		nodeJSON(c, http.StatusBadRequest, gin.H{"message": fieldErrMsg(fe), "errors": fe})
		return
	}
	switch {
	case errors.Is(err, services.ErrNotFound):
		if notFoundMsg == "" {
			notFoundMsg = "record not found"
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": notFoundMsg})
	case errors.Is(err, services.ErrForbidden):
		nodeJSON(c, http.StatusForbidden, gin.H{"message": "Forbidden"})
	case errors.Is(err, services.ErrConflict):
		if conflictMsg == "" {
			conflictMsg = "conflict"
		}
		nodeJSON(c, http.StatusConflict, gin.H{"message": conflictMsg})
	case errors.Is(err, services.ErrStudentAlreadyExists):
		if conflictMsg == "" {
			conflictMsg = "student already exists"
		}
		nodeJSON(c, http.StatusConflict, gin.H{"message": conflictMsg, "code": "STUDENT_ALREADY_EXISTS"})
	case errors.Is(err, services.ErrStudentInactive):
		nodeJSON(c, http.StatusConflict, gin.H{"message": "student is deactivated", "code": "STUDENT_INACTIVE"})
	case errors.Is(err, services.ErrPlanLimit):
		nodeJSON(c, http.StatusConflict, gin.H{"message": err.Error(), "code": "PLAN_LIMIT_REACHED"})
	case errors.Is(err, services.ErrFeatureNotEnabled):
		nodeJSON(c, http.StatusForbidden, gin.H{"message": err.Error(), "code": "FEATURE_NOT_ENABLED"})
	case errors.Is(err, services.ErrSubscriptionInactive):
		nodeJSON(c, http.StatusForbidden, gin.H{"message": err.Error(), "code": "SUBSCRIPTION_INACTIVE"})
	case errors.Is(err, services.ErrPlanInactive):
		nodeJSON(c, http.StatusForbidden, gin.H{"message": err.Error(), "code": "PLAN_INACTIVE"})
	default:
		nodeJSON(c, http.StatusBadRequest, gin.H{"message": err.Error()})
	}
}

// parseFields reads a request body as fields for JSON, urlencoded, and
// multipart/form-data requests (teacher profile uploads included).
func parseFields(c *gin.Context) (map[string]interface{}, map[string]*multipart.FileHeader) {
	fields := map[string]interface{}{}
	files := map[string]*multipart.FileHeader{}
	ct := c.GetHeader("Content-Type")

	if strings.Contains(ct, "multipart/form-data") {
		if form, err := c.MultipartForm(); err == nil && form != nil {
			for k, vals := range form.Value {
				if len(vals) > 0 {
					fields[k] = vals[len(vals)-1]
				}
			}
			for name, fhs := range form.File {
				if len(fhs) > 0 {
					files[name] = fhs[0]
				}
			}
		}
		return fields, files
	}

	if strings.Contains(ct, "application/x-www-form-urlencoded") {
		_ = c.Request.ParseForm()
		for k, vals := range c.Request.PostForm {
			if len(vals) > 0 {
				fields[k] = vals[0]
			}
		}
		return fields, files
	}

	if c.Request.Body != nil {
		var m map[string]interface{}
		if err := json.NewDecoder(c.Request.Body).Decode(&m); err == nil && m != nil {
			// Preserve any multipart-style files parsed earlier (none here).
			return m, files
		}
	}
	return fields, files
}

func nodeStrVal(v interface{}) string {
	switch t := v.(type) {
	case nil:
		return ""
	case string:
		return t
	case fmt.Stringer:
		return t.String()
	default:
		return fmt.Sprintf("%v", v)
	}
}

func nodeStr(fields map[string]interface{}, keys ...string) string {
	for _, k := range keys {
		if v, ok := fields[k]; ok {
			if s := strings.TrimSpace(nodeStrVal(v)); s != "" {
				return s
			}
		}
	}
	return ""
}

func nodeFloatVal(v interface{}) float64 {
	switch t := v.(type) {
	case float64:
		return t
	case int:
		return float64(t)
	case int64:
		return float64(t)
	case string:
		f, _ := strconv.ParseFloat(strings.TrimSpace(t), 64)
		return f
	case bool:
		if t {
			return 1
		}
	}
	return 0
}

func nodeIDVal(v interface{}) uint {
	switch t := v.(type) {
	case float64:
		if t < 0 {
			return 0
		}
		return uint(t)
	case string:
		n, _ := strconv.ParseUint(strings.TrimSpace(t), 10, 64)
		return uint(n)
	case map[string]interface{}:
		return nodeID(t, "_id", "id", "student", "studentId", "teacher", "teacherId")
	}
	return 0
}

func nodeID(fields map[string]interface{}, keys ...string) uint {
	for _, k := range keys {
		if v, ok := fields[k]; ok {
			if id := nodeIDVal(v); id != 0 {
				return id
			}
		}
	}
	return 0
}

func nodeHas(fields map[string]interface{}, keys ...string) bool {
	for _, k := range keys {
		if _, ok := fields[k]; ok {
			return true
		}
	}
	return false
}

// nodeIDs parses an id list from a JSON array, a JSON string encoding an
// array, a comma-separated string, or an array of {student:...} objects.
func nodeIDs(v interface{}) []uint {
	var out []uint
	switch t := v.(type) {
	case nil:
		return out
	case []interface{}:
		for _, item := range t {
			if id := nodeIDVal(item); id != 0 {
				out = append(out, id)
			}
		}
	case []map[string]interface{}:
		for _, item := range t {
			if id := nodeID(item, "student", "studentId", "_id", "id", "teacher", "teacherId"); id != 0 {
				out = append(out, id)
			}
		}
	case string:
		s := strings.TrimSpace(t)
		if s == "" {
			return out
		}
		if strings.HasPrefix(s, "[") {
			var arr []interface{}
			if err := json.Unmarshal([]byte(s), &arr); err == nil {
				return nodeIDs(arr)
			}
			var arr2 []float64
			if err := json.Unmarshal([]byte(s), &arr2); err == nil {
				for _, f := range arr2 {
					out = append(out, uint(f))
				}
				return out
			}
		}
		for _, part := range strings.Split(s, ",") {
			if id := nodeIDVal(part); id != 0 {
				out = append(out, id)
			}
		}
	case float64:
		out = append(out, uint(t))
	}
	return out
}

func idsFrom(fields map[string]interface{}, keys ...string) []uint {
	for _, k := range keys {
		if v, ok := fields[k]; ok {
			if ids := nodeIDs(v); len(ids) > 0 {
				return ids
			}
		}
	}
	return nil
}

func queryIntQ(c *gin.Context, name string) int {
	v, _ := strconv.Atoi(c.Query(name))
	return v
}

func queryBoolPtr(c *gin.Context, name string) *bool {
	if v, ok := c.GetQuery(name); ok {
		b := v == "true" || v == "1"
		return &b
	}
	return nil
}

func restSegs(c *gin.Context) []string {
	rest := c.Param("rest")
	var out []string
	for _, p := range strings.Split(rest, "/") {
		if p != "" {
			out = append(out, p)
		}
	}
	return out
}

func segID(s string) uint {
	n, _ := strconv.ParseUint(s, 10, 64)
	return uint(n)
}

func mergedView(view map[string]interface{}, key string) gin.H {
	out := gin.H{}
	for k, v := range view {
		out[k] = v
	}
	out[key] = view
	return out
}

// ---- view slice helpers ------------------------------------------------------

func (h *Handler) teacherViews(list []models.Teacher) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, t := range list {
		out = append(out, h.LegacyNode.TeacherView(t))
	}
	return out
}

func (h *Handler) studentViews(list []models.Student) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, s := range list {
		out = append(out, h.LegacyNode.StudentView(s, nil))
	}
	return out
}

func (h *Handler) classViews(list []models.Class) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, s := range list {
		out = append(out, h.LegacyNode.ClassView(s))
	}
	return out
}

func (h *Handler) subjectViews(list []models.Subject) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, s := range list {
		out = append(out, h.LegacyNode.SubjectView(s))
	}
	return out
}

func (h *Handler) examViews(list []models.Exam) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, e := range list {
		out = append(out, h.LegacyNode.ExamView(e))
	}
	return out
}

func (h *Handler) feeViews(list []models.FeeRecord) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, f := range list {
		out = append(out, h.LegacyNode.FeeView(f))
	}
	return out
}

func (h *Handler) familyFeeViews(list []models.FamilyFee) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, f := range list {
		out = append(out, h.LegacyNode.FamilyFeeView(f))
	}
	return out
}

func (h *Handler) salaryViews(list []models.Salary) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, s := range list {
		out = append(out, h.LegacyNode.SalaryView(s))
	}
	return out
}

func (h *Handler) financeViews(list []models.FinanceRecord) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, f := range list {
		out = append(out, h.LegacyNode.FinanceView(f))
	}
	return out
}

func (h *Handler) halaqaViews(list []models.Halaqa) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, x := range list {
		out = append(out, h.LegacyNode.HalaqaView(x))
	}
	return out
}

func (h *Handler) dailyViews(list []models.DailyQuranRecord) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, d := range list {
		out = append(out, h.LegacyNode.DailyQuranView(d))
	}
	return out
}

func (h *Handler) lessonViews(list []models.LessonRecord) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, l := range list {
		out = append(out, h.LegacyNode.LessonView(l))
	}
	return out
}

func (h *Handler) disciplineViews(list []models.DisciplineRecord) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, d := range list {
		out = append(out, h.LegacyNode.DisciplineView(d))
	}
	return out
}

func (h *Handler) healthViews(list []models.HealthRecord) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, x := range list {
		out = append(out, h.LegacyNode.HealthView(x))
	}
	return out
}

func (h *Handler) teacherAttViews(list []models.TeacherAttendance) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(list))
	for _, t := range list {
		out = append(out, h.LegacyNode.TeacherAttendanceView(t))
	}
	return out
}

// ---- Auth (Node /api/auth/*) -------------------------------------------------

// resolveOptionalActor mirrors LegacyAuthenticate without aborting, used by the
// public signUp route so an authenticated admin creating a user keeps their
// school scope (Node's User Management flow posts to /auth/signUp).
func (h *Handler) resolveOptionalActor(c *gin.Context) *models.User {
	var user *models.User
	if tok := authBearer(c); tok != "" {
		if claims, err := utils.ParseToken(h.Cfg.JWTSecret, tok); err == nil {
			user, _ = h.Users.ByID(claims.UserID)
		}
	}
	if user == nil {
		if raw, err := c.Cookie(RefreshTokenCookie); err == nil && raw != "" {
			user, _, _ = h.LegacyAuth.ValidateRefreshToken(raw)
		}
	}
	return user
}

func (h *Handler) LegacySignUp(c *gin.Context) {
	fields, _ := parseFields(c)
	in := services.LegacyRegisterInput{
		Username:       nodeStr(fields, "username"),
		Password:       nodeStr(fields, "password"),
		Email:          nodeStr(fields, "email"),
		FullName:       nodeStr(fields, "fullName", "fullname", "name"),
		ProfilePicture: nodeStr(fields, "profilePicture"),
		Role:           nodeStr(fields, "role"),
	}
	actor := h.resolveOptionalActor(c)
	var user *models.User
	var err error
	if actor != nil {
		user, err = h.LegacyAuth.LegacySignUpAs(actor, in, c.ClientIP())
	} else {
		user, err = h.LegacyAuth.LegacySignUp(in, c.ClientIP())
	}
	if err != nil {
		nodeErr(c, err, "", "Isticmaale horay ayuu u jiraa")
		return
	}
	if actor == nil {
		if _, raw, serr := h.LegacyAuth.IssueLegacySession(user, c.ClientIP(), c.GetHeader("User-Agent")); serr == nil {
			h.setRefreshCookie(c, raw)
		}
	}
	nodeJSON(c, http.StatusCreated, gin.H{
		"message": "Isticmaalaha si guul leh ayaa loo abuuray",
		"user":    h.LegacyNode.UserView(user),
	})
}

// LegacySignUpAsHandler creates a teacher account for the authenticated
// school owner (UserManagement modal). The school is derived from the
// owner's database record; the service forces the teacher role, rejects
// privileged roles, hashes the password, and creates the Teacher profile
// in the same transaction.
func (h *Handler) LegacySignUpAsHandler(c *gin.Context) {
	fields, _ := parseFields(c)
	in := services.LegacyRegisterInput{
		Username:       nodeStr(fields, "username"),
		Password:       nodeStr(fields, "password"),
		Email:          nodeStr(fields, "email"),
		FullName:       nodeStr(fields, "fullName", "fullname", "name"),
		ProfilePicture: nodeStr(fields, "profilePicture"),
		Role:           nodeStr(fields, "role"),
	}
	actor := LegacyActorFromContext(c)
	dbUser := actor.User
	if dbUser == nil {
		nodeJSON(c, http.StatusUnauthorized, gin.H{"message": "Fadlan gal akoonkaaga marka hore"})
		return
	}
	user, err := h.LegacyAuth.LegacySignUpAs(dbUser, in, c.ClientIP())
	if err != nil {
		nodeErr(c, err, "", "Isticmaale horay ayuu u jiraa")
		return
	}
	nodeJSON(c, http.StatusCreated, gin.H{
		"message": "Isticmaalaha si guul leh ayaa loo abuuray",
		"success": true,
		"user":    h.LegacyNode.UserView(user),
	})
}

func (h *Handler) LegacyLogin(c *gin.Context) {
	fields, _ := parseFields(c)
	login := nodeStr(fields, "email", "login", "username")
	password := nodeStr(fields, "password")
	if login == "" || password == "" {
		nodeJSON(c, http.StatusBadRequest, gin.H{"message": "Fadlan geli iimaylka iyo furaha sirta ah"})
		return
	}
	user, access, raw, err := h.LegacyAuth.LegacyLogin(login, password, c.ClientIP(), c.GetHeader("User-Agent"))
	if err != nil {
		nodeJSON(c, http.StatusUnauthorized, gin.H{"message": "Iimaylka ama furaha sirta waa khalad"})
		return
	}
	h.LegacyNode.RecordLoginDevice(user.ID, c.GetHeader("User-Agent"), c.ClientIP(), true, "")
	h.setRefreshCookie(c, raw)
	nodeJSON(c, http.StatusOK, gin.H{
		"message": "Si guul leh ayaad u gashay",
		"user":    h.LegacyNode.UserView(user),
		"token":   access,
	})
}

func (h *Handler) LegacyLogout(c *gin.Context) {
	// Revoke the presented access token (JTI) immediately so it cannot be
	// reused until expiry, independent of refresh revocation.
	if claims, err := utils.ParseToken(h.Cfg.JWTSecret, authBearer(c)); err == nil && claims.ID != "" {
		_ = h.Sessions.RevokeAccessToken(claims.ID, claims.UserID, claims.ExpiresAt.Time)
	}
	if raw, err := c.Cookie(RefreshTokenCookie); err == nil && raw != "" {
		h.LegacyAuth.LegacyLogout(raw)
	}
	h.clearRefreshCookie(c)
	nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Si guul leh ayaad u baxday"})
}

func (h *Handler) LegacyWhoAmI(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	user, err := h.LegacyAuth.LegacyWhoAmI(actor.User.ID)
	if err != nil {
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Isticmaale lama helin"})
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"message": "Isticmaale si guul leh ayaa loo helay",
		"user":    h.LegacyNode.UserView(user),
	})
}

func (h *Handler) LegacyMe(c *gin.Context) { h.LegacyWhoAmI(c) }

func (h *Handler) LegacyListUsers(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	users, err := h.LegacyAuth.LegacyListUsers(actor.User)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	out := make([]map[string]interface{}, 0, len(users))
	for i := range users {
		out = append(out, h.LegacyNode.UserView(&users[i]))
	}
	legacyPaginate(c, out, "users", gin.H{"message": "Users retrieved successfully"})
}

func (h *Handler) LegacyUpdateUser(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	// Node requires username and email on update.
	if nodeStr(fields, "username") == "" || nodeStr(fields, "email") == "" {
		nodeJSON(c, http.StatusBadRequest, gin.H{"message": "Fadlan buuxi magaca isticmaale iyo iimaylka"})
		return
	}
	user, err := h.LegacyAuth.LegacyUpdateUser(actor.User, paramID(c, "userId"),
		nodeStr(fields, "username"), nodeStr(fields, "email"),
		nodeStr(fields, "profilePicture"), nodeStr(fields, "role"))
	if err != nil {
		nodeErr(c, err, "Isticmaale lama helin", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"message": "Isticmaalaha si guul leh ayaa loo cusboonaysiiyay",
		"user":    h.LegacyNode.UserView(user),
	})
}

func (h *Handler) LegacyDeleteUser(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	if err := h.LegacyAuth.LegacyDeleteUser(actor.User, paramID(c, "userId")); err != nil {
		nodeErr(c, err, "Isticmaale lama helin", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": "Isticmaalaha si guul leh ayaa loo tirtiray"})
}

func (h *Handler) LegacyForgotPassword(c *gin.Context) {
	fields, _ := parseFields(c)
	email := nodeStr(fields, "email")
	if email == "" {
		nodeJSON(c, http.StatusBadRequest, gin.H{"message": "Fadlan geli emailkaaga"})
		return
	}
	link, err := h.LegacyAuth.LegacyForgotPassword(email)
	if err != nil {
		nodeJSON(c, http.StatusInternalServerError, gin.H{"message": "Server error"})
		return
	}
	if link == "" {
		nodeJSON(c, http.StatusOK, gin.H{
			"success": true,
			"message": "Haddii emailkaagu diiwaangashan yahay, waxaad heli doontaa fariin dib u dejin ah.",
		})
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"success":       true,
		"message":       "Farriinta dib-u-dejinta furaha sirta waa laguu diray",
		"resetLink":     link,
		"emailDelivery": "not-configured",
	})
}

func (h *Handler) LegacyResetPassword(c *gin.Context) {
	fields, _ := parseFields(c)
	token := nodeStr(fields, "token")
	newPass := nodeStr(fields, "newPassword", "password")
	if token == "" || newPass == "" {
		nodeJSON(c, http.StatusBadRequest, gin.H{"message": "Fadlan geli token-ka iyo furaha sirta ee cusub"})
		return
	}
	if confirm := nodeStr(fields, "confirmPassword", "confirm_password"); confirm != "" && confirm != newPass {
		nodeJSON(c, http.StatusBadRequest, gin.H{"message": "Labada furaha sirta ah isku mid ma aha"})
		return
	}
	if err := h.LegacyAuth.LegacyResetPassword(token, newPass); err != nil {
		nodeJSON(c, http.StatusBadRequest, gin.H{"message": err.Error()})
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Furaha sirta ah si guul leh ayaa loo beddelay"})
}

// ---- Teachers (Node /api/teachers/*) -----------------------------------------

func (h *Handler) LegacyListTeachers(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	list, err := h.LegacyNode.NodeListTeachers(actor)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	legacyPaginate(c, h.teacherViews(list), "teachers", gin.H{"message": "Macallimiinta si guul leh ayaa loo helay"})
}

func (h *Handler) LegacyGetTeacher(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	t, err := h.LegacyNode.NodeGetTeacher(actor, paramID(c, "teacherId"))
	if err != nil {
		nodeErr(c, err, "Macallin lama helin", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"message": "Macallinka si guul leh ayaa loo helay",
		"teacher": h.LegacyNode.TeacherView(*t),
	})
}

func (h *Handler) LegacyCreateTeacher(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, files := parseFields(c)
	t, err := h.LegacyNode.NodeCreateTeacher(actor, fields, files)
	if err != nil {
		nodeErr(c, err, "", "Macallin horay ayuu u jiraa")
		return
	}
	nodeJSON(c, http.StatusCreated, gin.H{
		"message": "Macallinka si guul leh ayaa loo abuuray",
		"teacher": h.LegacyNode.TeacherView(*t),
	})
}

func (h *Handler) LegacyUpdateTeacher(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, files := parseFields(c)
	t, err := h.LegacyNode.NodeUpdateTeacher(actor, paramID(c, "teacherId"), fields, files)
	if err != nil {
		nodeErr(c, err, "Macallin lama helin", "Macallin horay ayuu u jiraa")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"message": "Macallinka si guul leh ayaa loo cusboonaysiiyay",
		"teacher": h.LegacyNode.TeacherView(*t),
	})
}

func (h *Handler) LegacyDeleteTeacher(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	if err := h.LegacyNode.NodeDeleteTeacher(actor, paramID(c, "teacherId")); err != nil {
		nodeErr(c, err, "Macallin lama helin", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": "Macallinka si guul leh ayaa loo tirtiray"})
}

// ---- Students (Node /api/students/* dispatcher) ------------------------------

func lnFieldID(fields map[string]interface{}, key string) uint {
	switch v := fields[key].(type) {
	case float64:
		return uint(v)
	case string:
		n, _ := strconv.ParseUint(v, 10, 64)
		return uint(n)
	}
	return 0
}
func lnFieldIDs(fields map[string]interface{}, key string) []uint {
	raw, _ := fields[key].([]interface{})
	out := []uint{}
	for _, it := range raw {
		switch v := it.(type) {
		case float64:
			out = append(out, uint(v))
		case string:
			n, _ := strconv.ParseUint(v, 10, 64)
			if n > 0 {
				out = append(out, uint(n))
			}
		}
	}
	return out
}
func lnFieldBool(fields map[string]interface{}, key string, def bool) bool {
	if v, ok := fields[key].(bool); ok {
		return v
	}
	if s, ok := fields[key].(string); ok {
		return s == "true" || s == "1" || strings.EqualFold(s, "yes")
	}
	return def
}

func (h *Handler) LegacyStudentsDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)

	switch c.Request.Method {
	case http.MethodGet:
		switch {
		case len(segs) == 1 && segs[0] == "getAll":
			status := c.Query("status")
			list, err := h.LegacyNode.NodeListStudents(actor, status)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			legacyPaginate(c, h.studentViews(list), "students")
		case len(segs) == 2 && segs[0] == "getId":
			st, err := h.LegacyNode.NodeGetStudent(actor, segID(segs[1]))
			if err != nil {
				nodeErr(c, err, "Ardayga lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"student": h.LegacyNode.NodeStudentDetailView(*st)})
		case len(segs) == 2 && segs[0] == "class":
			eduCat := c.Query("educationCategory")
			list, err := h.LegacyNode.NodeStudentsByClass(actor, segID(segs[1]), eduCat)
			if err != nil {
				nodeErr(c, err, "Fasalka lama helin", "")
				return
			}
			legacyPaginate(c, h.studentViews(list), "students", gin.H{"success": true})
		case len(segs) == 2 && segs[0] == "fee-status":
			m, err := h.LegacyNode.NodeStudentFeeStatus(actor, segID(segs[1]))
			if err != nil {
				nodeErr(c, err, "Ardayga lama helin", "")
				return
			}
			body := gin.H{"message": "Fee status retrieved successfully", "fee": m}
			for k, v := range m {
				body[k] = v
			}
			nodeJSON(c, http.StatusOK, body)
		case len(segs) == 2 && segs[0] == "finance" && segs[1] == "summary":
			m, err := h.LegacyNode.NodeStudentFinanceSummary(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			body := gin.H{"success": true}
			for k, v := range m {
				body[k] = v
			}
			nodeJSON(c, http.StatusOK, body)
		case len(segs) == 2 && segs[0] == "finance" && segs[1] == "debts":
			m, err := h.LegacyNode.NodeStudentFinanceDebts(actor, lqQMap(c))
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			body := gin.H{"success": true}
			for k, v := range m {
				body[k] = v
			}
			nodeJSON(c, http.StatusOK, body)
		case len(segs) == 2 && segs[1] == "finance":
			m, err := h.LegacyNode.NodeStudentFinance(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Ardayga lama helin", "")
				return
			}
			body := gin.H{"success": true}
			for k, v := range m {
				body[k] = v
			}
			nodeJSON(c, http.StatusOK, body)
		case len(segs) == 3 && segs[0] == "subjects" && segs[2] == "students":
			rows, err := h.LegacyNode.NodeSubjectStudents(actor, segID(segs[1]))
			if err != nil {
				nodeErr(c, err, "Subject not found", "")
				return
			}
			if rows == nil {
				rows = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "rows": rows})
		case len(segs) == 2 && segs[1] == "template" && c.Request.Method == http.MethodGet:
			h.nodeDownloadStudentTemplate(c, actor)
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}

	case http.MethodPost:
		switch {
		case len(segs) == 1 && segs[0] == "create":
			fields, _ := parseFields(c)
			st, err := h.LegacyNode.NodeCreateStudent(actor, fields)
			if err != nil {
				nodeErr(c, err, "Fasalka lama helin", "Ardayga magacaas hore ayaa loo diiwaangeliyay")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{
				"message": "Ardayga si guul leh ayaa loo abuuray",
				"student": h.LegacyNode.StudentView(*st, nil),
			})
		case len(segs) == 2 && segs[1] == "confirm" && c.Request.Method == http.MethodPost:
			h.nodeConfirmStudentImport(c, actor)
		case len(segs) == 2 && segs[1] == "preview" && c.Request.Method == http.MethodPost:
			h.nodePreviewStudentImport(c, actor)
		case len(segs) == 1 && segs[0] == "create-multiple" && c.Request.Method == http.MethodPost:
			h.nodeCreateMultipleStudents(c, actor)
		case len(segs) == 2:
		case len(segs) == 1 && segs[0] == "transfer":
			fields, _ := parseFields(c)
			fromID := lnFieldID(fields, "fromClassId")
			if fromID == 0 {
				fromID = lnFieldID(fields, "fromClassID")
			}
			n, err := h.LegacyNode.NodeTransferStudents(actor, fromID, lnFieldID(fields, "toClassId"), lnFieldIDs(fields, "studentIds"))
			if err != nil {
				nodeErr(c, err, "Ardayga ama fasallada lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Ardayda si guul leh ayaa loo wareejiyay", "count": n, "transferred": n})
		case len(segs) == 2 && segs[0] == "finance" && segs[1] == "reconcile":
			fields, _ := parseFields(c)
			m, err := h.LegacyNode.NodeReconcileStudentFees(actor, fields)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			body := gin.H{"success": true, "message": "Diiwaannada bishii la hubiyay"}
			for k, v := range m {
				body[k] = v
			}
			nodeJSON(c, http.StatusOK, body)
		case len(segs) == 3 && segs[0] == "finance" && segs[2] == "payments":
			fields, _ := parseFields(c)
			p, err := h.LegacyNode.NodeRecordStudentPayment(actor, segID(segs[1]), fields)
			if err != nil {
				nodeErr(c, err, "Ardayga lama helin", "")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"success": true, "message": "Lacagta waa la diiwaangeliyay", "payment": h.LegacyNode.FeePaymentView(*p)})
		case len(segs) == 3 && segs[0] == "subjects" && segs[2] == "students":
			fields, _ := parseFields(c)
			rows, err := h.LegacyNode.NodeAddSubjectStudents(actor, segID(segs[1]), []uint{lnFieldID(fields, "studentId")}, 0, nil)
			if err != nil {
				nodeErr(c, err, "Subject not found", "")
				return
			}
			if rows == nil {
				rows = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Ardayga si guul leh ayaa maaddada loogu daray", "assigned": len(rows), "rows": rows})

			st, cls, _, err := h.LegacyNode.NodeAssignStudentToClass(actor, segID(segs[0]), segID(segs[1]))
			if err != nil {
				nodeErr(c, err, "Ardayga ama fasalka lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{
				"message": "Ardayga si guul leh ayaa fasalka loogu daray",
				"student": h.LegacyNode.StudentView(*st, nil),
				"class":   h.LegacyNode.ClassView(*cls),
			})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}

	case http.MethodPut:
		if len(segs) == 2 && segs[0] == "update" {
			fields, _ := parseFields(c)
			st, err := h.LegacyNode.NodeUpdateStudent(actor, segID(segs[1]), fields)
			if err != nil {
				nodeErr(c, err, "Ardayga ama fasalka lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{
				"message": "Ardayga si guul leh ayaa loo cusboonaysiiyay",
				"student": h.LegacyNode.StudentView(*st, nil),
			})
			return
		}
		if len(segs) == 2 && segs[1] == "subjects" {
			fields, _ := parseFields(c)
			m, err := h.LegacyNode.NodeReplaceStudentSubjects(actor, segID(segs[0]), lnFieldIDs(fields, "subjects"))
			if err != nil {
				nodeErr(c, err, "Ardayga ama maaddada lama helin", "")
				return
			}
			body := gin.H{"message": "Maaddooyinka ardayga si guul leh ayaa loo cusboonaysiiyay", "success": true}
			for k, v := range m {
				body[k] = v
			}
			nodeJSON(c, http.StatusOK, body)
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})

	case http.MethodDelete:
		switch {
		case len(segs) == 2 && segs[0] == "delete":
			if err := h.LegacyNode.NodeDeleteStudent(actor, segID(segs[1])); err != nil {
				nodeErr(c, err, "Ardayga lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Ardayga si guul leh ayaa loo tirtiray"})
		case len(segs) == 2 && segs[0] == "permanent":
			if err := h.LegacyNode.NodePermanentDeleteStudent(actor, segID(segs[1])); err != nil {
				nodeErr(c, err, "Ardayga lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Ardayga si guul leh ayaa loo tirtiray"})
		case len(segs) == 4 && segs[0] == "subjects" && segs[2] == "students":
			if err := h.LegacyNode.NodeRemoveSubjectStudent(actor, segID(segs[1]), segID(segs[3])); err != nil {
				nodeErr(c, err, "Subject not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Ardayga waa laga saaray maaddada"})
		case len(segs) == 3 && segs[0] == "finance" && segs[1] == "payments":
			fields, _ := parseFields(c)
			note, _ := fields["note"].(string)
			if err := h.LegacyNode.NodeVoidStudentPayment(actor, segID(segs[2]), note); err != nil {
				nodeErr(c, err, "Payment not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Lacagta waa la tirtiray"})

		case len(segs) == 2 && segs[0] == "reset-fee":
			st, err := h.LegacyNode.NodeResetStudentFee(actor, segID(segs[1]))
			if err != nil {
				nodeErr(c, err, "Ardayga lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{
				"message": "Lacagta ardayga si guul leh ayaa loo nadiifiyay",
				"student": h.LegacyNode.StudentView(*st, nil),
				"fee":     map[string]interface{}{"total": st.FeeTotal, "paid": st.FeePaid},
			})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}

	case http.MethodPatch:
		if len(segs) == 2 && segs[1] == "active" {
			fields, _ := parseFields(c)
			st, err := h.LegacyNode.NodeSetStudentActive(actor, segID(segs[0]), lnFieldBool(fields, "isActive", true))
			if err != nil {
				nodeErr(c, err, "Ardayga lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Ardayga waa la cusboonaysiiyay", "student": h.LegacyNode.StudentView(*st, nil)})
			return
		}

		if len(segs) == 2 && (segs[0] == "track-fee" || segs[0] == "update-fee") {
			fields, _ := parseFields(c)
			var st *models.Student
			var err error
			if segs[0] == "track-fee" {
				st, err = h.LegacyNode.NodeTrackStudentFee(actor, segID(segs[1]), fields)
			} else {
				st, err = h.LegacyNode.NodeUpdateStudentFee(actor, segID(segs[1]), fields)
			}
			if err != nil {
				nodeErr(c, err, "Ardayga lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{
				"message": "Lacagta ardayga si guul leh ayaa loo cusboonaysiiyay",
				"student": h.LegacyNode.StudentView(*st, nil),
				"fee":     map[string]interface{}{"total": st.FeeTotal, "paid": st.FeePaid},
			})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})

	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

func (h *Handler) nodeCreateMultipleStudents(c *gin.Context, actor services.LegacyActor) {
	fields, files := parseFields(c)
	classID := nodeID(fields, "classId", "class")
	if classID == 0 {
		nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": "classId is required"})
		return
	}

	var file *multipart.FileHeader
	for _, name := range []string{"file", "xlsxFile", "excel", "upload"} {
		if f, ok := files[name]; ok {
			file = f
			break
		}
	}
	if file == nil {
		for _, f := range files {
			file = f
			break
		}
	}

	var manual []map[string]interface{}
	if file == nil {
		switch v := fields["students"].(type) {
		case []interface{}:
			for _, item := range v {
				if m, ok := item.(map[string]interface{}); ok {
					manual = append(manual, m)
				}
			}
		case string:
			_ = json.Unmarshal([]byte(v), &manual)
		case []map[string]interface{}:
			manual = v
		}
		if len(manual) == 0 {
			nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": "Fadlan soo gudbi arday badan ama faylka Excel-ka"})
			return
		}
	}

	created, errs, err := h.LegacyNode.NodeCreateMultipleStudents(actor, classID, manual, file)
	if err != nil {
		if errors.Is(err, services.ErrNotFound) {
			nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": "Fasalka lama helin"})
			return
		}
		nodeErr(c, err, "", "")
		return
	}
	if len(errs) > 0 && len(created) == 0 {
		nodeJSON(c, http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Qalado ayaa dhacay markii la abuurinayo ardayda",
			"errors":  errs,
		})
		return
	}
	views := h.studentViews(created)
	if views == nil {
		views = []map[string]interface{}{}
	}
	msg := fmt.Sprintf("%d arday si guul leh ayaa loo abuuray", len(created))
	body := gin.H{"success": true, "message": msg, "students": views}
	if len(errs) > 0 {
		body["warnings"] = errs
		body["message"] = fmt.Sprintf("%d arday ayaa loo abuuray, %d ardayna way fashilmeen", len(created), len(errs))
	}
	nodeJSON(c, http.StatusCreated, body)
}

// nodeDownloadStudentTemplate serves a two-sheet .xlsx template for
// student bulk registration. GET /api/students/create-multiple/template
func (h *Handler) nodeDownloadStudentTemplate(c *gin.Context, actor services.LegacyActor) {
	if !isAdminActor(actor) {
		nodeJSON(c, http.StatusForbidden, gin.H{"success": false, "message": "Lama ogola"})
		return
	}
	if actor.SchoolID == 0 {
		nodeJSON(c, http.StatusForbidden, gin.H{"success": false, "message": "Tenant not found"})
		return
	}
	data, err := h.LegacySchool.GenerateStudentTemplate()
	if err != nil {
		nodeErr(c, err, "Template generation failed", "")
		return
	}
	c.Header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	c.Header("Content-Disposition", `attachment; filename="quranic-academy-student-template.xlsx"`)
	c.Header("Cache-Control", "no-store")
	c.Data(http.StatusOK, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", data)
}

// nodePreviewStudentImport parses an uploaded .xlsx and returns valid/invalid
// rows with row numbers and error messages. No database writes occur.
// POST /api/students/create-multiple/preview
func (h *Handler) nodePreviewStudentImport(c *gin.Context, actor services.LegacyActor) {
	if !isAdminActor(actor) {
		nodeJSON(c, http.StatusForbidden, gin.H{"success": false, "message": "Lama ogola"})
		return
	}
	if actor.SchoolID == 0 {
		nodeJSON(c, http.StatusForbidden, gin.H{"success": false, "message": "Tenant not found"})
		return
	}
	_, files := parseFields(c)
	var file *multipart.FileHeader
	for _, name := range []string{"file", "xlsxFile", "excel", "upload"} {
		if f, ok := files[name]; ok {
			file = f
			break
		}
	}
	if file == nil {
		for _, f := range files {
			file = f
			break
		}
	}
	if file == nil {
		nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": "Fadlan dooro faylka Excel."})
		return
	}
	result, err := h.LegacySchool.PreviewStudentImport(actor, file)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"success": true,
		"total":   result.Total,
		"valid":   result.Valid,
		"invalid": result.Invalid,
		"counts":  result.Counts,
	})
}

// nodeConfirmStudentImport creates the validated import rows as students
// inside a single database transaction. Each row's class is resolved
// individually within the authenticated school.
// POST /api/students/create-multiple/confirm
func (h *Handler) nodeConfirmStudentImport(c *gin.Context, actor services.LegacyActor) {
	if !isAdminActor(actor) {
		nodeJSON(c, http.StatusForbidden, gin.H{"success": false, "message": "Lama ogola"})
		return
	}
	if actor.SchoolID == 0 {
		nodeJSON(c, http.StatusForbidden, gin.H{"success": false, "message": "Tenant not found"})
		return
	}
	fields, _ := parseFields(c)
	raw, ok := fields["rows"]
	if !ok {
		nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": "Fadlan soo gudbi qoraalka ardayda."})
		return
	}
	var rows []utils.XLSXImportRow
	switch v := raw.(type) {
	case []interface{}:
		b, err := json.Marshal(v)
		if err != nil {
			nodeErr(c, err, "", "")
			return
		}
		if err := json.Unmarshal(b, &rows); err != nil {
			nodeErr(c, err, "", "")
			return
		}
	case string:
		if err := json.Unmarshal([]byte(v), &rows); err != nil {
			nodeErr(c, err, "", "")
			return
		}
	default:
		nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": "Qoraalka ardayda lama helin."})
		return
	}

	created, errs, err := h.LegacySchool.ConfirmStudentImport(actor, rows)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	views := h.studentViews(created)
	if views == nil {
		views = []map[string]interface{}{}
	}
	body := gin.H{"success": true, "students": views, "count": len(created)}
	if len(errs) > 0 {
		body["warnings"] = errs
		body["message"] = fmt.Sprintf("%d arday ayaa loo abuuray, %d fashilmeen", len(created), len(errs))
	} else {
		body["message"] = fmt.Sprintf("%d arday si guul leh ayaa loo abuuray", len(created))
	}
	nodeJSON(c, http.StatusCreated, body)
}

// ---- Classes (Node /api/classes/* dispatcher) --------------------------------

func (h *Handler) LegacyClassesDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)

	switch c.Request.Method {
	case http.MethodGet:
		switch {
		case len(segs) == 1 && segs[0] == "getAll":
			list, err := h.LegacyNode.NodeListClasses(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			legacyPaginate(c, h.classViews(list), "classes")
		case len(segs) == 2 && segs[0] == "getId":
			cls, err := h.LegacyNode.NodeGetClass(actor, segID(segs[1]))
			if err != nil {
				nodeErr(c, err, "Fasalka lama helin", "")
				return
			}
			view := h.LegacyNode.ClassView(*cls)
			nodeJSON(c, http.StatusOK, gin.H{"classData": view, "class": view})
		case len(segs) == 2 && segs[0] == "getAttendance":
			days, err := h.LegacyNode.NodeClassAttendance(actor, segID(segs[1]))
			if err != nil {
				nodeErr(c, err, "Fasalka lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Xaadiriska fasalka si guul leh ayaa loo helay", "attendance": days})
		case len(segs) == 2 && (segs[0] == "getStudents" || (len(segs) == 2 && segs[1] == "students")):
			var cid uint
			if segs[0] == "getStudents" {
				cid = segID(segs[1])
			} else {
				cid = segID(segs[0])
			}
			eduCat := c.Query("educationCategory")
			list, err := h.LegacyNode.NodeStudentsByClass(actor, cid, eduCat)
			if err != nil {
				nodeErr(c, err, "Fasalka lama helin", "")
				return
			}
			legacyPaginate(c, h.studentViews(list), "students")
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}

	case http.MethodPost:
		switch {
		case len(segs) == 1 && segs[0] == "create":
			fields, _ := parseFields(c)
			cls, err := h.LegacyNode.NodeCreateClass(actor, fields)
			if err != nil {
				nodeErr(c, err, "", "Fasal magaciisu horey ayuu u jiraa")
				return
			}
			view := h.LegacyNode.ClassView(*cls)
			nodeJSON(c, http.StatusCreated, gin.H{
				"message":   "Fasal si guul leh ayaa loo abuuray",
				"classData": view,
				"class":     view,
			})
		case len(segs) == 4 && segs[1] == "assign-teacher":
			cls, t, err := h.LegacyNode.NodeAssignClassTeacher(actor, segID(segs[0]), segID(segs[3]))
			if err != nil {
				nodeErr(c, err, "Fasalka ama macallinka lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{
				"message": "Macallinka si guul leh ayaa loo qoondeeyay fasalkan",
				"teacher": h.LegacyNode.TeacherView(*t),
				"class":   h.LegacyNode.ClassView(*cls),
			})
		case len(segs) == 2:
			_, _, already, err := h.LegacyNode.NodeAssignStudentToClass(actor, segID(segs[0]), segID(segs[1]))
			if err != nil {
				nodeErr(c, err, "Ardayga ama fasalka lama helin", "")
				return
			}
			if already {
				nodeJSON(c, http.StatusBadRequest, gin.H{"message": "Ardayga horey ayaa fasalka loogu daray"})
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Ardayga si guul leh ayaa fasalka loogu daray"})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}

	case http.MethodPut:
		if len(segs) == 2 && segs[0] == "update" {
			fields, _ := parseFields(c)
			cls, err := h.LegacyNode.NodeUpdateClass(actor, segID(segs[1]), fields)
			if err != nil {
				nodeErr(c, err, "Fasalka lama helin", "Fasal magaciisu horey ayuu u jiraa")
				return
			}
			view := h.LegacyNode.ClassView(*cls)
			nodeJSON(c, http.StatusOK, gin.H{
				"message":   "Fasalka si guul leh ayaa loo cusboonaysiiyay",
				"classData": view,
				"class":     view,
			})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})

	case http.MethodDelete:
		switch {
		case len(segs) == 2 && segs[0] == "delete":
			if err := h.LegacyNode.NodeDeleteClass(actor, segID(segs[1])); err != nil {
				nodeErr(c, err, "Fasalka lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Fasalka si guul leh ayaa loo tirtiray"})
		case len(segs) == 2:
			if err := h.LegacyNode.NodeRemoveStudentFromClass(actor, segID(segs[0]), segID(segs[1])); err != nil {
				nodeErr(c, err, "Ardayga ama fasalka lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Ardayga si guul leh ayaa laga saaray fasalka"})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}

	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

// ---- Subjects (Node /api/subjects/* + /api/subject/:id alias) ----------------

func (h *Handler) LegacySubjectsDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)

	switch c.Request.Method {
	case http.MethodGet:
		if len(segs) == 0 {
			list, err := h.LegacyNode.NodeListSubjects(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			legacyPaginate(c, h.subjectViews(list), "subjects", gin.H{"count": len(list)})
			return
		}
		if len(segs) == 1 && segs[0] == "registrations" {
			rows, err := h.LegacyNode.NodeListSubjectRegistrations(actor, lqQMap(c))
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			if rows == nil {
				rows = []map[string]interface{}{}
			}
			legacyPaginate(c, rows, "rows", gin.H{"success": true})
			return
		}

		if len(segs) == 1 {
			sub, err := h.LegacyNode.NodeGetSubject(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Subject not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, mergedView(h.LegacyNode.SubjectView(*sub), "subject"))
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})

	case http.MethodPost:
		if len(segs) == 1 && segs[0] == "create" {
			fields, _ := parseFields(c)
			sub, err := h.LegacyNode.NodeCreateSubject(actor, fields)
			if err != nil {
				nodeErr(c, err, "", "Subject already exists")
				return
			}
			body := mergedView(h.LegacyNode.SubjectView(*sub), "subject")
			body["message"] = "Subject created successfully"
			nodeJSON(c, http.StatusCreated, body)
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})

	case http.MethodPut:
		if len(segs) == 2 && segs[0] == "update" {
			fields, _ := parseFields(c)
			sub, err := h.LegacyNode.NodeUpdateSubject(actor, segID(segs[1]), fields)
			if err != nil {
				nodeErr(c, err, "Subject not found", "Subject with this name already exists")
				return
			}
			body := mergedView(h.LegacyNode.SubjectView(*sub), "subject")
			body["message"] = "Subject updated successfully"
			nodeJSON(c, http.StatusOK, body)
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})

	case http.MethodDelete:
		if len(segs) == 2 && segs[0] == "delete" {
			if err := h.LegacyNode.NodeDeleteSubject(actor, segID(segs[1])); err != nil {
				nodeErr(c, err, "Subject not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Subject removed successfully"})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})

	case http.MethodPatch:
		if len(segs) == 3 && segs[0] == "registrations" && segs[2] == "toggle-active" {
			r, err := h.LegacyNode.NodeToggleRegistrationActive(actor, segID(segs[1]))
			if err != nil {
				nodeErr(c, err, "Registration not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Diiwaanka waa la cusboonaysiiyay", "registration": h.LegacyNode.StudentSubjectView(*r)})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})

	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

// ---- Attendance (Node /api/attendance/*) -------------------------------------

func attEntries(fields map[string]interface{}) ([]services.AttEntry, bool) {
	raw, ok := fields["students"]
	if !ok {
		return nil, false
	}
	items, _ := raw.([]interface{})
	out := make([]services.AttEntry, 0, len(items))
	for _, item := range items {
		m, _ := item.(map[string]interface{})
		if m == nil {
			continue
		}
		out = append(out, services.AttEntry{
			StudentID: nodeID(m, "student", "studentId", "_id", "id"),
			Status:    nodeStr(m, "status"),
			Note:      nodeStr(m, "note", "notes"),
		})
	}
	return out, true
}

func (h *Handler) LegacyCreateAttendance(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	classID := nodeID(fields, "classId", "class")
	dateStr := nodeStr(fields, "date")
	entries, _ := attEntries(fields)
	if classID == 0 || dateStr == "" || len(entries) == 0 {
		nodeJSON(c, http.StatusBadRequest, gin.H{"message": "Fadlan buuxi dhammaan xogahan: classId, date, iyo students[]"})
		return
	}
	view, err := h.LegacyNode.NodeCreateAttendance(actor, classID, dateStr, entries)
	if err != nil {
		nodeErr(c, err, "Fasalka ama ardayga lama helin", "")
		return
	}
	nodeJSON(c, http.StatusCreated, gin.H{
		"message":    "Xaadiris si guul leh ayaa loo diiwaangeliyay",
		"attendance": view,
	})
}

func (h *Handler) LegacyGetAttendanceDay(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	view, err := h.LegacyNode.NodeGetAttendanceDay(actor, paramID(c, "classId"), c.Param("date"))
	if err != nil {
		if errors.Is(err, services.ErrNotFound) {
			nodeJSON(c, http.StatusNotFound, gin.H{"message": fmt.Sprintf("Xaadiris lama helin fasalka iyo taariikhda %s", c.Param("date"))})
			return
		}
		nodeErr(c, err, "", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"attendance": view})
}

func (h *Handler) LegacyListAttendanceFlat(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	from := c.Query("from")
	to := c.Query("to")
	var classID, studentID uint
	if v, ok := c.GetQuery("classId"); ok {
		n, _ := strconv.ParseUint(v, 10, 64)
		classID = uint(n)
	}
	if v, ok := c.GetQuery("studentId"); ok {
		n, _ := strconv.ParseUint(v, 10, 64)
		studentID = uint(n)
	}
	list, err := h.LegacyNode.NodeListAttendanceFlat(actor, from, to, classID, studentID)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	if list == nil {
		list = []map[string]interface{}{}
	}
	legacyPaginate(c, list, "attendance")
}

func (h *Handler) LegacyGetAttendanceRow(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	view, err := h.LegacyNode.NodeGetAttendanceRow(actor, paramID(c, "attendanceId"))
	if err != nil {
		nodeErr(c, err, "Xaadiris lama helin", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"attendance": view})
}

func (h *Handler) LegacyUpdateAttendance(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	entries, hasEntries := attEntries(fields)
	view, err := h.LegacyNode.NodeUpdateAttendance(actor, paramID(c, "attendanceId"), nodeStr(fields, "date"), entries, hasEntries)
	if err != nil {
		nodeErr(c, err, "Xaadiris lama helin", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"message":    "Xaadiris si guul leh ayaa loo cusboonaysiiyay",
		"attendance": view,
	})
}

func (h *Handler) LegacyDeleteAttendance(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	if err := h.LegacyNode.NodeDeleteAttendance(actor, paramID(c, "attendanceId")); err != nil {
		nodeErr(c, err, "Xaadiris lama helin", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": "Xaadiris si guul leh ayaa loo tirtiray"})
}

// ---- Exams (Node /api/exams/*) ------------------------------------------------

func (h *Handler) LegacyCreateExam(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	in := services.ExamInput{
		StudentID:     nodeID(fields, "studentId", "student"),
		ClassID:       nodeID(fields, "classId", "class"),
		TeacherRaw:    nodeID(fields, "teacher", "teacherId", "teacher_id"),
		SubjectID:     nodeID(fields, "subjectId", "subject"),
		ExamType:      nodeStr(fields, "examType", "type"),
		DateStr:       nodeStr(fields, "date"),
		TotalMarks:    nodeFloatVal(fields["totalMarks"]),
		ObtainedMarks: nodeFloatVal(fields["obtainedMarks"]),
		HasObtained:   nodeHas(fields, "obtainedMarks"),
		AcademicYear:  nodeStr(fields, "academicYear"),
	}
	ex, err := h.LegacyNode.NodeCreateExam(actor, in)
	if err != nil {
		if errors.Is(err, services.ErrConflict) {
			nodeJSON(c, http.StatusBadRequest, gin.H{
				"success": false,
				"message": "Duplicate exam record (student, subject, examType, and academic year combination already exists)",
			})
			return
		}
		nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
		return
	}
	view := h.LegacyNode.ExamView(*ex)
	nodeJSON(c, http.StatusCreated, gin.H{
		"success": true,
		"message": "Exam record created successfully",
		"data":    view,
		"exam":    view,
	})
}

func (h *Handler) LegacyCreateClassExam(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	marks := make([]struct {
		StudentID     uint
		ObtainedMarks float64
	}, 0)
	rawList, _ := fields["marksList"].([]interface{})
	if rawList == nil {
		if v, ok := fields["marks"].([]interface{}); ok {
			rawList = v
		}
	}
	for _, item := range rawList {
		m, _ := item.(map[string]interface{})
		if m == nil {
			continue
		}
		obtained := m["obtainedMarks"]
		if obtained == nil {
			obtained = m["obtained"]
		}
		if obtained == nil {
			obtained = m["marks"]
		}
		marks = append(marks, struct {
			StudentID     uint
			ObtainedMarks float64
		}{
			StudentID:     nodeID(m, "studentId", "student", "_id", "id"),
			ObtainedMarks: nodeFloatVal(obtained),
		})
	}
	created, err := h.LegacyNode.NodeCreateClassExam(actor,
		nodeID(fields, "classId", "class"),
		nodeID(fields, "subjectId", "subject"),
		nodeStr(fields, "examType", "type"),
		nodeStr(fields, "date"),
		nodeFloatVal(fields["totalMarks"]),
		marks,
	)
	if err != nil {
		nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
		return
	}
	views := h.examViews(created)
	nodeJSON(c, http.StatusCreated, gin.H{
		"success":    true,
		"message":    "Class exams created successfully",
		"examsCount": len(created),
		"data":       views,
		"exams":      views,
	})
}

func (h *Handler) LegacyStudentExams(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	studentID := nodeID(fields, "studentId", "student")
	ay := nodeStr(fields, "academicYear")
	list, err := h.LegacyNode.NodeStudentExams(actor, studentID, ay)
	if err != nil {
		nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
		return
	}
	views := h.examViews(list)
	msg := "Exam records retrieved successfully."
	if len(views) == 0 {
		msg = fmt.Sprintf("No exam records found for academic year %s.", ay)
	}
	legacyPaginate(c, views, "exams", gin.H{
		"success": true,
		"message": msg,
	})
}

func (h *Handler) LegacyClassExams(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	classID := nodeID(fields, "classId", "class")
	ay := nodeStr(fields, "academicYear")
	examType := nodeStr(fields, "examType", "type")
	subjectID := nodeID(fields, "subjectId", "subject")
	if classID == 0 || ay == "" || examType == "" || subjectID == 0 {
		nodeJSON(c, http.StatusBadRequest, gin.H{"message": "classId, academicYear, examType, and subjectId are required"})
		return
	}
	list, err := h.LegacyNode.NodeClassExams(actor, classID, ay, examType, subjectID)
	if err != nil {
		nodeErr(c, err, "This class has no recorded exams.", "")
		return
	}
	if len(list) == 0 {
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "No exams found for this combination."})
		return
	}
	legacyPaginate(c, h.examViews(list), "exams")
}

func (h *Handler) LegacyStudentExamReport(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	st, list, err := h.LegacyNode.NodeStudentExamReport(actor, paramID(c, "studentId"), c.Query("startDate"), c.Query("endDate"))
	if err != nil {
		nodeErr(c, err, "Ardayga lama helin", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"success": true,
		"exams":   h.examViews(list),
		"student": h.LegacyNode.StudentView(*st, nil),
	})
}

func (h *Handler) LegacyUpdateExam(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	ex, err := h.LegacyNode.NodeUpdateExam(actor, paramID(c, "examId"), fields)
	if err != nil {
		nodeErr(c, err, "Exam not found", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"message": "Exam updated successfully",
		"exam":    h.LegacyNode.ExamView(*ex),
	})
}

func (h *Handler) LegacyDeleteExam(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	if err := h.LegacyNode.NodeDeleteExam(actor, paramID(c, "examId")); err != nil {
		nodeErr(c, err, "Exam not found", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": "Exam deleted successfully"})
}

// ---- Fees (Node /api/fees/*) --------------------------------------------------

func (h *Handler) LegacyCreateFee(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	rec, created, err := h.LegacyNode.NodeCreateFee(actor, fields)
	if err != nil {
		nodeErr(c, err, "Ardayga ama fasalka lama helin", "")
		return
	}
	if !created {
		nodeJSON(c, http.StatusOK, gin.H{
			"message":   "Fee already exists for this student/month/year",
			"feeRecord": h.LegacyNode.FeeView(*rec),
		})
		return
	}
	nodeJSON(c, http.StatusCreated, gin.H{
		"message":   "Diiwaanka lacagta si guul leh ayaa loo abuuray",
		"feeRecord": h.LegacyNode.FeeView(*rec),
	})
}

func (h *Handler) LegacyCreateClassFees(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	recs, created, existing, err := h.LegacyNode.NodeCreateClassFees(actor, fields)
	if err != nil {
		nodeErr(c, err, "Fasalka lama helin", "")
		return
	}
	msg := fmt.Sprintf("%d diiwaanka lacagta si guul leh ayaa loo abuuray", created)
	if existing > 0 {
		msg += fmt.Sprintf(". %d ardayga horay ayaa lacagtooda la abuuray", existing)
	}
	nodeJSON(c, http.StatusCreated, gin.H{
		"message":    msg,
		"created":    created,
		"existing":   existing,
		"feeRecords": h.feeViews(recs),
	})
}

func (h *Handler) LegacyListFees(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	month := queryIntQ(c, "month")
	year := queryIntQ(c, "year")
	classID := queryIntQ(c, "classId")
	list, err := h.LegacyNode.NodeListFees(actor, month, year, classID, queryBoolPtr(c, "paid"))
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	legacyPaginate(c, h.feeViews(list), "feeRecords", gin.H{"message": "Diiwaanka lacagta si guul leh ayaa loo helay"})
}

func (h *Handler) LegacyFeeStudentsByClass(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	classID := paramID(c, "classId")
	if _, err := h.LegacyNode.NodeGetClass(actor, classID); err != nil {
		nodeErr(c, err, "Fasalka lama helin", "")
		return
	}
	students, err := h.LegacyNode.NodeStudentsByClass(actor, classID, "")
	if err != nil {
		nodeErr(c, err, "Fasalka lama helin", "")
		return
	}
	if len(students) == 0 {
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Fasalkan ardayga kuma jiraan"})
		return
	}
	month := queryIntQ(c, "month")
	year := queryIntQ(c, "year")
	feeByStudent := map[uint]models.FeeRecord{}
	if month != 0 && year != 0 {
		fees, ferr := h.LegacyNode.NodeListFees(actor, month, year, int(classID), nil)
		if ferr == nil {
			for _, f := range fees {
				feeByStudent[f.StudentID] = f
			}
		}
	}
	out := make([]map[string]interface{}, 0, len(students))
	for _, st := range students {
		v := h.LegacyNode.StudentView(st, nil)
		if f, ok := feeByStudent[st.ID]; ok {
			v["feeRecord"] = h.LegacyNode.FeeView(f)
		} else {
			v["feeRecord"] = nil
		}
		out = append(out, v)
	}
	legacyPaginate(c, out, "students", gin.H{"message": "Ardayda si guul leh ayaa loo helay"})
}

func (h *Handler) LegacyStudentFees(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	list, err := h.LegacyNode.NodeStudentFees(actor, paramID(c, "studentId"), queryIntQ(c, "year"))
	if err != nil {
		nodeErr(c, err, "Ardayga lama helin", "")
		return
	}
	legacyPaginate(c, h.feeViews(list), "feeRecords", gin.H{"message": "Diiwaanka lacagta ardayga si guul leh ayaa loo helay"})
}

func (h *Handler) LegacyUpdateFee(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	rec, err := h.LegacyNode.NodeUpdateFee(actor, paramID(c, "feeId"), fields)
	if err != nil {
		nodeErr(c, err, "Diiwaanka lacagta lama helin", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"message":   "Diiwaanka lacagta si guul leh ayaa loo cusboonaysiiyay",
		"feeRecord": h.LegacyNode.FeeView(*rec),
	})
}

func (h *Handler) LegacyDeleteFee(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	if err := h.LegacyNode.NodeDeleteFee(actor, paramID(c, "feeId")); err != nil {
		nodeErr(c, err, "Diiwaanka lacagta lama helin", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": "Diiwaanka lacagta si guul leh ayaa loo tirtay"})
}

func (h *Handler) LegacyFeeStatistics(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	st, err := h.LegacyNode.NodeFeeStatistics(actor, queryIntQ(c, "month"), queryIntQ(c, "year"))
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"message":    "Tirakoobka lacagta si guul leh ayaa loo helay",
		"statistics": st,
	})
}

// ---- Family fees (Node /api/family-fees/* dispatcher) ------------------------

func (h *Handler) LegacyFamilyFeesDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)

	switch c.Request.Method {
	case http.MethodPost:
		switch {
		case len(segs) == 1 && segs[0] == "create":
			fields, _ := parseFields(c)
			ff, err := h.LegacyNode.NodeCreateFamilyFee(actor, fields, idsFrom(fields, "students", "studentIds"))
			if err != nil {
				nodeErr(c, err, "Ardayga lama helin", "")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{
				"message":   "Family fee record created successfully",
				"familyFee": h.LegacyNode.FamilyFeeView(*ff),
			})
		case len(segs) == 3 && segs[1] == "students":
			fields, _ := parseFields(c)
			ff, err := h.LegacyNode.NodeAddFamilyFeeStudent(actor, segID(segs[0]), nodeID(fields, "studentId", "student"))
			if err != nil {
				nodeErr(c, err, "Diiwaanka ama ardayga lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Student added successfully", "familyFee": h.LegacyNode.FamilyFeeView(*ff)})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}

	case http.MethodGet:
		switch {
		case len(segs) == 1 && segs[0] == "getAll":
			list, err := h.LegacyNode.NodeListFamilyFees(actor, queryIntQ(c, "month"), queryIntQ(c, "year"), queryBoolPtr(c, "paid"), c.Query("familyName"))
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			legacyPaginate(c, h.familyFeeViews(list), "familyFees", gin.H{
				"message": "Family fees retrieved successfully",
				"total":   len(list),
			})
		case len(segs) == 1 && segs[0] == "statistics":
			m, err := h.LegacyNode.NodeFamilyFeeStatistics(actor, queryIntQ(c, "month"), queryIntQ(c, "year"))
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Family fee statistics retrieved successfully", "statistics": m})
		case len(segs) == 1:
			ff, err := h.LegacyNode.NodeGetFamilyFee(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Family fee record not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Family fee retrieved successfully", "familyFee": h.LegacyNode.FamilyFeeView(*ff)})
		case len(segs) == 2 && segs[1] == "students":
			ff, err := h.LegacyNode.NodeGetFamilyFee(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Family fee record not found", "")
				return
			}
			view := h.LegacyNode.FamilyFeeView(*ff)
			nodeJSON(c, http.StatusOK, gin.H{"message": "Family fee retrieved successfully", "familyFee": view, "students": view["students"]})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}

	case http.MethodPut, http.MethodPatch:
		switch {
		case len(segs) == 2 && segs[0] == "update":
			fields, _ := parseFields(c)
			replace := nodeHas(fields, "students", "studentIds")
			ff, err := h.LegacyNode.NodeUpdateFamilyFee(actor, segID(segs[1]), fields, idsFrom(fields, "students", "studentIds"), replace)
			if err != nil {
				nodeErr(c, err, "Family fee record not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Family fee updated successfully", "familyFee": h.LegacyNode.FamilyFeeView(*ff)})
		case len(segs) == 2 && segs[0] == "payment":
			fields, _ := parseFields(c)
			ff, err := h.LegacyNode.NodeFamilyFeePayment(actor, segID(segs[1]), fields)
			if err != nil {
				nodeErr(c, err, "Family fee record not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Family fee payment processed successfully", "familyFee": h.LegacyNode.FamilyFeeView(*ff)})
		case len(segs) == 3 && segs[1] == "students":
			fields, _ := parseFields(c)
			ff, err := h.LegacyNode.NodeUpdateFamilyFeeStudent(actor, segID(segs[0]), segID(segs[2]), nodeID(fields, "newStudentId", "studentId", "student"))
			if err != nil {
				nodeErr(c, err, "Diiwaanka ama ardayga lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Family fee student updated successfully", "familyFee": h.LegacyNode.FamilyFeeView(*ff)})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}

	case http.MethodDelete:
		switch {
		case len(segs) == 2 && segs[0] == "delete":
			if err := h.LegacyNode.NodeDeleteFamilyFee(actor, segID(segs[1])); err != nil {
				nodeErr(c, err, "Family fee record not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Family fee record deleted successfully"})
		case len(segs) == 3 && segs[1] == "students":
			ff, err := h.LegacyNode.NodeDeleteFamilyFeeStudent(actor, segID(segs[0]), segID(segs[2]))
			if err != nil {
				nodeErr(c, err, "Diiwaanka ama ardayga lama helin", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Student removed successfully", "familyFee": h.LegacyNode.FamilyFeeView(*ff)})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}

	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

// ---- Salaries (Node /api/salaries/*) ------------------------------------------

func (h *Handler) LegacyCreateSalary(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	rec, err := h.LegacyNode.NodeCreateSalary(actor, fields)
	if err != nil {
		nodeErr(c, err, "Macallinka lama helin", "")
		return
	}
	nodeJSON(c, http.StatusCreated, gin.H{
		"message":      "Diiwaanka mushaharka si guul leh ayaa loo abuuray",
		"salaryRecord": h.LegacyNode.SalaryView(*rec),
	})
}

func (h *Handler) LegacyCreateAllSalaries(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	recs, created, existing, err := h.LegacyNode.NodeCreateAllSalaries(actor, fields)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	msg := fmt.Sprintf("%d diiwaanka mushaharka si guul leh ayaa loo abuuray", created)
	if existing > 0 {
		msg += fmt.Sprintf(". %d macalin horay ayaa mushaharkooda la abuuray", existing)
	}
	nodeJSON(c, http.StatusCreated, gin.H{
		"message":       msg,
		"created":       created,
		"existing":      existing,
		"salaryRecords": h.salaryViews(recs),
	})
}

func (h *Handler) LegacyListSalaries(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	list, err := h.LegacyNode.NodeListSalaries(actor, queryIntQ(c, "month"), queryIntQ(c, "year"), queryBoolPtr(c, "paid"))
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	legacyPaginate(c, h.salaryViews(list), "salaryRecords", gin.H{"message": "Diiwaanka mushaharka si guul leh ayaa loo helay"})
}

func (h *Handler) LegacyTeacherSalaries(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	list, err := h.LegacyNode.NodeTeacherSalaries(actor, paramID(c, "teacherId"), queryIntQ(c, "year"))
	if err != nil {
		nodeErr(c, err, "Macallinka lama helin", "")
		return
	}
	legacyPaginate(c, h.salaryViews(list), "salaryRecords", gin.H{"message": "Diiwaanka mushaharka macalinka si guul leh ayaa loo helay"})
}

func (h *Handler) LegacyTeachersWithSalary(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	list, err := h.LegacyNode.NodeTeachersWithSalary(actor, queryIntQ(c, "month"), queryIntQ(c, "year"))
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	if list == nil {
		list = []map[string]interface{}{}
	}
	legacyPaginate(c, list, "teachers", gin.H{"message": "Macaliminta si guul leh ayaa loo helay"})
}

func (h *Handler) LegacyUpdateSalary(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	rec, err := h.LegacyNode.NodeUpdateSalary(actor, paramID(c, "salaryId"), fields)
	if err != nil {
		nodeErr(c, err, "Diiwaanka mushaharka lama helin", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"message":      "Diiwaanka mushaharka si guul leh ayaa loo cusboonaysiiyay",
		"salaryRecord": h.LegacyNode.SalaryView(*rec),
	})
}

func (h *Handler) LegacyDeleteSalary(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	if err := h.LegacyNode.NodeDeleteSalary(actor, paramID(c, "salaryId")); err != nil {
		nodeErr(c, err, "Diiwaanka mushaharka lama helin", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": "Diiwaanka mushaharka si guul leh ayaa loo tirtay"})
}

func (h *Handler) LegacySalaryStatistics(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	st, err := h.LegacyNode.NodeSalaryStatistics(actor, queryIntQ(c, "month"), queryIntQ(c, "year"))
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"message":    "Tirakoobka mushaharka si guul leh ayaa loo helay",
		"statistics": st,
	})
}

// ---- Finance (Node /api/finance/*) --------------------------------------------

// financeMonthNames is only used to enrich yearly-breakdown rows, matching the
// Node monthly breakdown entries the frontend renders by month name.
var financeMonthNames = []string{
	"January", "February", "March", "April", "May", "June",
	"July", "August", "September", "October", "November", "December",
}

func (h *Handler) LegacyCreateFinance(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	rec, err := h.LegacyNode.NodeCreateFinance(actor, fields)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	nodeJSON(c, http.StatusCreated, gin.H{
		"message": "Maalgelinta si guul leh ayaa loo abuuray",
		"finance": h.LegacyNode.FinanceView(*rec),
	})
}

func (h *Handler) LegacyGenerateMonthlyFinance(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	month := int(nodeFloatVal(fields["month"]))
	year := int(nodeFloatVal(fields["year"]))
	if month == 0 {
		month = queryIntQ(c, "month")
	}
	if year == 0 {
		year = queryIntQ(c, "year")
	}
	rec, isNew, err := h.LegacyNode.NodeGenerateMonthly(actor, month, year)
	if err != nil {
		nodeJSON(c, http.StatusInternalServerError, gin.H{"message": err.Error()})
		return
	}
	if isNew {
		nodeJSON(c, http.StatusCreated, gin.H{
			"message": "Maalgelinta bishan si guul leh ayaa loo abuuray",
			"finance": h.LegacyNode.FinanceView(*rec),
		})
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"message": "Maalgelinta bishan si guul leh ayaa loo cusboonaysiiyay",
		"finance": h.LegacyNode.FinanceView(*rec),
	})
}

func (h *Handler) LegacyListFinance(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	list, err := h.LegacyNode.NodeListFinance(actor)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	legacyPaginate(c, h.financeViews(list), "finance", gin.H{"message": "Maalgelinta si guul leh ayaa loo helay"})
}

func (h *Handler) LegacyGetFinance(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	rec, err := h.LegacyNode.NodeGetFinance(actor, paramID(c, "financeId"))
	if err != nil {
		nodeErr(c, err, "Maalgelinta lama helin", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"message": "Maalgelinta si guul leh ayaa loo helay",
		"finance": h.LegacyNode.FinanceView(*rec),
	})
}

func (h *Handler) LegacyFinanceSummary(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	m, err := h.LegacyNode.NodeFinanceSummary(actor, queryIntQ(c, "month"), queryIntQ(c, "year"))
	if err != nil {
		nodeJSON(c, http.StatusInternalServerError, gin.H{"message": err.Error()})
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"message": "Faahfaahinta maalgelinta si guul leh ayaa loo helay",
		"summary": m,
	})
}

func (h *Handler) LegacyFinanceYearly(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	m, err := h.LegacyNode.NodeFinanceYearly(actor, queryIntQ(c, "year"))
	if err != nil {
		nodeJSON(c, http.StatusInternalServerError, gin.H{"message": err.Error()})
		return
	}
	if monthly, ok := m["monthlyBreakdown"].([]map[string]interface{}); ok {
		for _, row := range monthly {
			if mv, ok := row["month"].(int); ok && mv >= 1 && mv <= 12 {
				row["monthName"] = financeMonthNames[mv-1]
			}
		}
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"message":         "Faahfaahinta maalgelinta sanadka si guul leh ayaa loo helay",
		"yearlyBreakdown": m,
	})
}

// ---- Halaqas (Node /api/halaqas/* dispatcher) ---------------------------------

func (h *Handler) LegacyHalaqasDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)

	switch c.Request.Method {
	case http.MethodPost:
		switch {
		case len(segs) == 1 && segs[0] == "create":
			fields, _ := parseFields(c)
			hq, err := h.LegacyNode.NodeCreateHalaqa(actor, fields)
			if err != nil {
				nodeErr(c, err, "Macallinka lama helin", "")
				return
			}
			c.JSON(http.StatusCreated, mergedView(h.LegacyNode.HalaqaView(*hq), "halaqa"))
		case len(segs) == 2 && segs[1] == "students":
			fields, _ := parseFields(c)
			hq, err := h.LegacyNode.NodeAddHalaqaStudents(actor, segID(segs[0]), idsFrom(fields, "studentIds", "students"))
			if err != nil {
				nodeErr(c, err, "Halaqa not found", "")
				return
			}
			c.JSON(http.StatusOK, mergedView(h.LegacyNode.HalaqaView(*hq), "halaqa"))
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}

	case http.MethodGet:
		switch {
		case len(segs) == 1 && segs[0] == "getAll":
			list, err := h.LegacyNode.NodeListHalaqas(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			legacyPaginate(c, h.halaqaViews(list), "halaqas")
		case len(segs) == 1 && segs[0] == "search":
			hq, err := h.LegacyNode.NodeSearchHalaqa(actor, c.Query("name"))
			if err != nil {
				nodeErr(c, err, "Halaqa not found", "")
				return
			}
			c.JSON(http.StatusOK, mergedView(h.LegacyNode.HalaqaView(*hq), "halaqa"))
		case len(segs) == 1:
			hq, err := h.LegacyNode.NodeGetHalaqa(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Halaqa not found", "")
				return
			}
			c.JSON(http.StatusOK, mergedView(h.LegacyNode.HalaqaView(*hq), "halaqa"))
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}

	case http.MethodPut:
		if len(segs) == 2 && segs[0] == "update" {
			fields, _ := parseFields(c)
			hq, err := h.LegacyNode.NodeUpdateHalaqa(actor, segID(segs[1]), fields)
			if err != nil {
				nodeErr(c, err, "Halaqa not found", "")
				return
			}
			c.JSON(http.StatusOK, mergedView(h.LegacyNode.HalaqaView(*hq), "halaqa"))
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})

	case http.MethodDelete:
		switch {
		case len(segs) == 2 && segs[0] == "delete":
			if err := h.LegacyNode.NodeDeleteHalaqa(actor, segID(segs[1])); err != nil {
				nodeErr(c, err, "Halaqa not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Halaqa deleted"})
		case len(segs) == 3 && segs[1] == "students":
			hq, err := h.LegacyNode.NodeRemoveHalaqaStudent(actor, segID(segs[0]), segID(segs[2]))
			if err != nil {
				nodeErr(c, err, "Halaqa not found", "")
				return
			}
			c.JSON(http.StatusOK, mergedView(h.LegacyNode.HalaqaView(*hq), "halaqa"))
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}

	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

// ---- Daily Quran (Node /api/dailyQuran/* dispatcher) --------------------------

func (h *Handler) LegacyDailyQuranDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)

	switch c.Request.Method {
	case http.MethodPost:
		switch {
		case len(segs) == 1 && segs[0] == "create":
			fields, _ := parseFields(c)
			rec, dup, err := h.LegacyNode.NodeCreateDailyQuran(actor, fields)
			if err != nil {
				nodeErr(c, err, "Ardayga lama helin", "")
				return
			}
			if dup {
				nodeJSON(c, http.StatusBadRequest, gin.H{
					"success": false,
					"message": "Casharka hore u diiwaangashan yahay",
					"data":    h.LegacyNode.DailyQuranView(*rec),
				})
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{
				"success": true,
				"message": "Casharka quraanka maalinle waa lagu daray",
				"data":    h.LegacyNode.DailyQuranView(*rec),
			})
		case len(segs) == 2 && segs[0] == "create" && segs[1] == "bulk":
			fields, _ := parseFields(c)
			res, err := h.LegacyNode.NodeBulkDailyQuran(actor, fields)
			if err != nil {
				nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
				return
			}
			data := h.dailyViews(res.Data)
			if data == nil {
				data = []map[string]interface{}{}
			}
			errs := res.Errors
			if errs == nil {
				errs = []string{}
			}
			msg := ""
			if res.NewSessions > 0 {
				msg = fmt.Sprintf("%d cashar cusub ayaa lagu daray", res.NewSessions)
			}
			if res.UpdatedSessions > 0 {
				if msg != "" {
					msg += ", "
				}
				msg += fmt.Sprintf("%d cashar ayaa la cusboonaysiiyay", res.UpdatedSessions)
			}
			if msg == "" {
				msg = "Wax cashar cusub ah lagama darin"
			}
			body := gin.H{
				"success": true,
				"message": msg,
				"summary": res.Summary,
				"data":    data,
				"errors":  errs,
			}
			if len(res.Skipped) > 0 {
				body["skipped"] = res.Skipped
			}
			nodeJSON(c, http.StatusCreated, body)
		case len(segs) == 3 && segs[0] == "halaqa" && segs[2] == "create":
			fields, _ := parseFields(c)
			recs, err := h.LegacyNode.NodeCreateHalaqaDailyQuran(actor, segID(segs[1]), fields)
			if err != nil {
				nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
				return
			}
			data := h.dailyViews(recs)
			if data == nil {
				data = []map[string]interface{}{}
			}
			nodeJSON(c, http.StatusCreated, gin.H{"success": true, "message": "Casharka halaqada waa lagu daray", "data": data})

		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"success": false, "message": "Route not found"})
		}

	case http.MethodGet:
		switch {
		case len(segs) == 1 && segs[0] == "test":
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Daily Quran API is working"})
		case len(segs) == 2 && segs[0] == "today":
			rows, dateStr, err := h.LegacyNode.NodeDailyQuranToday(actor, segID(segs[1]))
			if err != nil {
				nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
				return
			}
			legacyPaginate(c, h.dailyViews(rows), "", gin.H{
				"success": true,
				"date":    dateStr,
				"count":   len(rows),
			})
		case len(segs) == 4 && segs[0] == "class" && segs[2] == "date":
			m, err := h.LegacyNode.NodeDailyQuranClassDate(actor, segID(segs[1]), segs[3])
			if err != nil {
				nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
				return
			}
			if t, ok := m["date"].(time.Time); ok {
				m["date"] = t.Format("2006-01-02")
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "data": m})
		case len(segs) == 2 && segs[0] == "class":
			rows, err := h.LegacyNode.NodeDailyQuranByClass(actor, segID(segs[1]),
				c.Query("date"), c.Query("startDate"), c.Query("endDate"))
			if err != nil {
				nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
				return
			}
			legacyPaginate(c, h.dailyViews(rows), "", gin.H{
				"success": true,
				"count":   len(rows),
				"filters": gin.H{
					"date":      c.Query("date"),
					"startDate": c.Query("startDate"),
					"endDate":   c.Query("endDate"),
				},
			})
		case len(segs) == 2 && segs[0] == "student":
			m, err := h.LegacyNode.NodeDailyQuranStudent(actor, segID(segs[1]), c.Query("startDate"), c.Query("endDate"))
			if err != nil {
				if errors.Is(err, services.ErrNotFound) {
					nodeJSON(c, http.StatusNotFound, gin.H{"success": false, "message": "Ardayga lama helin"})
					return
				}
				nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
				return
			}
			data, _ := m["data"].([]map[string]interface{})
			if data == nil {
				data = []map[string]interface{}{}
			}
			legacyPaginate(c, data, "", gin.H{
				"success":    true,
				"count":      len(data),
				"statistics": m["statistics"],
				"filters":    m["filters"],
			})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"success": false, "message": "Route not found"})
		}

	case http.MethodPut:
		if len(segs) == 2 && segs[0] == "update" {
			fields, _ := parseFields(c)
			rec, err := h.LegacyNode.NodeUpdateDailyQuran(actor, segID(segs[1]), fields)
			if err != nil {
				nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{
				"success": true,
				"message": "Casharka waa la cusboonaysiiyay",
				"data":    h.LegacyNode.DailyQuranView(*rec),
			})
			return
		}
		nodeJSON(c, http.StatusNotFound, gin.H{"success": false, "message": "Route not found"})

	case http.MethodDelete:
		switch {
		case len(segs) == 2 && segs[0] == "delete" && segs[1] == "bulk":
			fields, _ := parseFields(c)
			deleted, failed, err := h.LegacyNode.NodeBulkDeleteDailyQuran(actor, idsFrom(fields, "ids"))
			if err != nil {
				nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{
				"success":      true,
				"message":      fmt.Sprintf("%d cashar ayaa la tirtiray", deleted),
				"deletedCount": deleted,
				"failedCount":  failed,
			})
		case len(segs) == 2 && segs[0] == "delete":
			if err := h.LegacyNode.NodeDeleteDailyQuran(actor, segID(segs[1])); err != nil {
				nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Casharka waa la tirtiray"})
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"success": false, "message": "Route not found"})
		}

	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

// ---- Lesson records (Node /api/lesson-records/*) ------------------------------

func (h *Handler) LegacyCreateQuranLesson(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	rec, err := h.LegacyNode.NodeCreateQuranLesson(actor, fields)
	if err != nil {
		nodeErr(c, err, "Fasalka lama helin", "")
		return
	}
	c.JSON(http.StatusCreated, h.LegacyNode.LessonView(*rec))
}

func (h *Handler) LegacyListQuranLessons(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	list, err := h.LegacyNode.NodeListQuranLessons(actor, paramID(c, "classId"), c.Query("month"), c.Query("year"))
	if err != nil {
		nodeErr(c, err, "Fasalka lama helin", "")
		return
	}
	legacyPaginate(c, h.lessonViews(list), "lessons")
}

func (h *Handler) LegacyCreateSubciLesson(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	rec, err := h.LegacyNode.NodeCreateSubciLesson(actor, fields)
	if err != nil {
		nodeErr(c, err, "Halaqa lama helin", "")
		return
	}
	c.JSON(http.StatusCreated, h.LegacyNode.LessonView(*rec))
}

func (h *Handler) LegacyListHalaqaLessons(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	list, err := h.LegacyNode.NodeListHalaqaLessons(actor, paramID(c, "halaqaId"))
	if err != nil {
		nodeErr(c, err, "Halaqa not found", "")
		return
	}
	legacyPaginate(c, h.lessonViews(list), "lessons")
}

func (h *Handler) LegacyUpdateLesson(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	rec, err := h.LegacyNode.NodeUpdateLesson(actor, paramID(c, "id"), fields)
	if err != nil {
		nodeErr(c, err, "Record not found", "")
		return
	}
	c.JSON(http.StatusOK, h.LegacyNode.LessonView(*rec))
}

func (h *Handler) LegacyDeleteLesson(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	if err := h.LegacyNode.NodeDeleteLesson(actor, paramID(c, "id")); err != nil {
		nodeErr(c, err, "Record not found", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": "Record deleted"})
}

// ---- Discipline (Node /api/discipline/* dispatcher; bare-record contract) -----

func (h *Handler) LegacyDisciplineDispatch(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	segs := restSegs(c)

	switch c.Request.Method {
	case http.MethodPost:
		if len(segs) == 1 && segs[0] == "create" {
			fields, _ := parseFields(c)
			rec, err := h.LegacyNode.NodeCreateDiscipline(actor, fields)
			if err != nil {
				nodeErr(c, err, "Ardayga lama helin", "")
				return
			}
			c.JSON(http.StatusCreated, h.LegacyNode.DisciplineView(*rec))
			return
		}
		if len(segs) == 1 && segs[0] == "types" {
			fields, _ := parseFields(c)
			t, err := h.LegacyNode.NodeCreateDisciplineType(actor, fields)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			nodeJSON(c, http.StatusCreated, gin.H{"message": "Nooca waa la abuuray", "type": h.LegacyNode.DisciplineTypeView(*t)})
			return
		}

		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})

	case http.MethodGet:
		switch {
		case len(segs) == 1 && segs[0] == "getAll":
			var studentID uint
			if v, ok := c.GetQuery("studentId"); ok {
				n, _ := strconv.ParseUint(v, 10, 64)
				studentID = uint(n)
			}
			list, err := h.LegacyNode.NodeListDiscipline(actor, studentID)
			if err != nil {
				nodeErr(c, err, "Ardayga lama helin", "")
				return
			}
			legacyPaginate(c, h.disciplineViews(list), "records")
		case len(segs) == 1 && segs[0] == "types":
			list, err := h.LegacyNode.NodeListDisciplineTypes(actor)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			views := make([]map[string]interface{}, 0, len(list))
			for _, t := range list {
				views = append(views, h.LegacyNode.DisciplineTypeView(t))
			}
			legacyPaginate(c, views, "types")
		case len(segs) == 1 && segs[0] == "report":
			rows, err := h.LegacyNode.NodeDisciplineReport(actor, lqQMap(c))
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			if rows == nil {
				rows = []map[string]interface{}{}
			}
			legacyPaginate(c, rows, "records", gin.H{"rows": rows})
		case len(segs) == 3 && segs[0] == "report" && segs[1] == "student":
			mm, err := h.LegacyNode.NodeDisciplineStudentReport(actor, segID(segs[2]))
			if err != nil {
				nodeErr(c, err, "Ardayga lama helin", "")
				return
			}
			body := gin.H{"success": true}
			for k, v := range mm {
				body[k] = v
			}
			nodeJSON(c, http.StatusOK, body)
		case len(segs) == 1 && segs[0] == "students":
			var classID uint
			if v, ok := c.GetQuery("classId"); ok {
				n, _ := strconv.ParseUint(v, 10, 64)
				classID = uint(n)
			}
			list, err := h.LegacyNode.NodeDisciplineStudents(actor, classID)
			if err != nil {
				nodeErr(c, err, "", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"success": true, "students": h.studentViews(list)})

		case len(segs) == 1:
			rec, err := h.LegacyNode.NodeGetDiscipline(actor, segID(segs[0]))
			if err != nil {
				nodeErr(c, err, "Record not found", "")
				return
			}
			c.JSON(http.StatusOK, h.LegacyNode.DisciplineView(*rec))
		default:
			nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})
		}

	case http.MethodPut:
		if len(segs) == 1 {
			fields, _ := parseFields(c)
			rec, err := h.LegacyNode.NodeUpdateDiscipline(actor, segID(segs[0]), fields)
			if err != nil {
				nodeErr(c, err, "Record not found", "")
				return
			}
			c.JSON(http.StatusOK, h.LegacyNode.DisciplineView(*rec))
			return
		}
		if len(segs) == 2 && segs[0] == "types" {
			fields, _ := parseFields(c)
			t, err := h.LegacyNode.NodeUpdateDisciplineType(actor, segID(segs[1]), fields)
			if err != nil {
				nodeErr(c, err, "Type not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Nooca waa la cusboonaysiiyay", "type": h.LegacyNode.DisciplineTypeView(*t)})
			return
		}

		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})

	case http.MethodDelete:
		if len(segs) == 1 {
			if err := h.LegacyNode.NodeDeleteDiscipline(actor, segID(segs[0])); err != nil {
				nodeErr(c, err, "Record not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Discipline record deleted successfully"})
			return
		}
		if len(segs) == 2 && segs[0] == "types" {
			if err := h.LegacyNode.NodeDeleteDisciplineType(actor, segID(segs[1])); err != nil {
				nodeErr(c, err, "Type not found", "")
				return
			}
			nodeJSON(c, http.StatusOK, gin.H{"message": "Nooca waa la tirtiray"})
			return
		}

		nodeJSON(c, http.StatusNotFound, gin.H{"message": "Route not found"})

	default:
		nodeJSON(c, http.StatusMethodNotAllowed, gin.H{"message": "Method not allowed"})
	}
}

// ---- Health (Node /api/health/*) ----------------------------------------------

func (h *Handler) LegacyCreateHealth(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	rec, err := h.LegacyNode.NodeCreateHealth(actor, fields)
	if err != nil {
		nodeErr(c, err, "Ardayga lama helin", "")
		return
	}
	nodeJSON(c, http.StatusCreated, gin.H{
		"message":      "Diiwaanka caafimaadka si guul leh ayaa loo abuuray",
		"healthRecord": h.LegacyNode.HealthView(*rec),
	})
}

func (h *Handler) LegacyListHealth(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	list, err := h.LegacyNode.NodeListHealth(actor)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	legacyPaginate(c, h.healthViews(list), "healthRecords")
}

func (h *Handler) LegacyStudentHealth(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	list, err := h.LegacyNode.NodeStudentHealth(actor, paramID(c, "studentId"))
	if err != nil {
		nodeErr(c, err, "Arday lama helin", "")
		return
	}
	legacyPaginate(c, h.healthViews(list), "studentHealthRecords")
}

func (h *Handler) LegacyUpdateHealth(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	rec, err := h.LegacyNode.NodeUpdateHealth(actor, paramID(c, "healthId"), fields)
	if err != nil {
		nodeErr(c, err, "Health record not found", "")
		return
	}
	view := h.LegacyNode.HealthView(*rec)
	nodeJSON(c, http.StatusOK, gin.H{
		"message":      "Health record updated successfully",
		"Health":       view,
		"healthRecord": view,
	})
}

func (h *Handler) LegacyDeleteHealth(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	if err := h.LegacyNode.NodeDeleteHealth(actor, paramID(c, "healthId")); err != nil {
		nodeErr(c, err, "Health record not found", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"message": "Health record deleted successfully"})
}

// ---- Teacher attendance (Node /api/teachersAttendance/* + /teacher-attendance alias)

func (h *Handler) LegacyCreateTeacherAttendance(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	rec, err := h.LegacyNode.NodeCreateTeacherAttendance(actor, fields)
	if err != nil {
		nodeErr(c, err, "Macallinka lama helin", "")
		return
	}
	view := h.LegacyNode.TeacherAttendanceView(*rec)
	nodeJSON(c, http.StatusCreated, gin.H{
		"success": true,
		"data":    view,
		"date":    view["date"],
	})
}

func (h *Handler) LegacyListTeacherAttendance(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	var teacherID uint
	if v, ok := c.GetQuery("teacherId"); ok {
		n, _ := strconv.ParseUint(v, 10, 64)
		teacherID = uint(n)
	}
	if date := c.Query("date"); date != "" {
		list, err := h.LegacyNode.NodeTeacherAttendanceByDate(actor, date, teacherID)
		if err != nil {
			nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
			return
		}
		legacyPaginate(c, h.teacherAttViews(list), "", gin.H{
			"success": true,
			"date":    date,
			"count":   len(list),
		})
		return
	}
	list, err := h.LegacyNode.NodeListTeacherAttendance(actor, c.Query("from"), c.Query("to"), teacherID)
	if err != nil {
		nodeErr(c, err, "", "")
		return
	}
	legacyPaginate(c, h.teacherAttViews(list), "", gin.H{
		"success": true,
		"count":   len(list),
	})
}

func (h *Handler) LegacyTeacherAttendanceByDate(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	dateStr := c.Param("date")
	if dateStr == "" {
		dateStr = c.Query("date")
	}
	if dateStr == "" {
		nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": "Date parameter is required (YYYY-MM-DD format)"})
		return
	}
	var teacherID uint
	if v, ok := c.GetQuery("teacherId"); ok {
		n, _ := strconv.ParseUint(v, 10, 64)
		teacherID = uint(n)
	}
	list, err := h.LegacyNode.NodeTeacherAttendanceByDate(actor, dateStr, teacherID)
	if err != nil {
		nodeJSON(c, http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"success": true,
		"date":    dateStr,
		"count":   len(list),
		"data":    h.teacherAttViews(list),
	})
}

// teacherAttIDFrom resolves the record id from the path param, falling back to
// the request body (the frontend sends {id} in the body for update/delete).
func (h *Handler) teacherAttIDFrom(c *gin.Context, fields map[string]interface{}) uint {
	if id := paramID(c, "id"); id != 0 {
		return id
	}
	return nodeID(fields, "id", "_id", "attendanceId")
}

func (h *Handler) LegacyUpdateTeacherAttendance(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	id := h.teacherAttIDFrom(c, fields)
	rec, err := h.LegacyNode.NodeUpdateTeacherAttendance(actor, id, fields)
	if err != nil {
		nodeErr(c, err, "Attendance record not found", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{
		"success": true,
		"data":    h.LegacyNode.TeacherAttendanceView(*rec),
	})
}

func (h *Handler) LegacyDeleteTeacherAttendance(c *gin.Context) {
	actor := LegacyActorFromContext(c)
	fields, _ := parseFields(c)
	id := h.teacherAttIDFrom(c, fields)
	if err := h.LegacyNode.NodeDeleteTeacherAttendance(actor, id); err != nil {
		nodeErr(c, err, "Attendance record not found", "")
		return
	}
	nodeJSON(c, http.StatusOK, gin.H{"success": true, "message": "Attendance record deleted successfully"})
}
