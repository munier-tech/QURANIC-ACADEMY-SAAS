package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"quranic-academy/config"
	"quranic-academy/database"
	"quranic-academy/handlers"
	"quranic-academy/repositories"
	"quranic-academy/routes"
	"quranic-academy/services"

	"gorm.io/gorm"
)

type testApp struct {
	srv   *httptest.Server
	cfg   config.Config
	n     int
	db    *gorm.DB
	notif *services.NotificationService
}

func setup(t *testing.T) *testApp {
	t.Helper()
	// In-memory SQLite (shared cache, unique per test). On-disk test DBs were
	// extremely slow on Windows — every CREATE INDEX fsyncs to disk — which
	// made the suite time out. Memory keeps each test isolated and fast.
	dbName := strings.NewReplacer("/", "_", " ", "_").Replace(t.Name())
	cfg := config.Config{
		Port: "0", DBDriver: "sqlite", SQLitePath: "file:" + dbName + "?mode=memory&cache=shared",
		JWTSecret: "test-secret", JWTExpiryHours: 24,
		CORSOrigins:     "http://localhost:5173",
		SuperAdminEmail: "admin@test.so", SuperAdminUser: "superadmin",
		SuperAdminPass: "AdminPass123", SuperAdminName: "Platform Super Admin",
	}
	db, err := database.Connect(cfg)
	if err != nil {
		t.Fatal(err)
	}
	// Close the pool before the test ends (Windows file locks do not apply to
	// in-memory DBs, but releasing connections keeps tests independent).
	if sqlDB, err := db.DB(); err == nil {
		// Single connection: shared-cache in-memory SQLite must be used through
		// one pooled connection to stay consistent (database.Connect sets 25).
		sqlDB.SetMaxOpenConns(1)
		t.Cleanup(func() { _ = sqlDB.Close() })
	}
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}
	if err := database.SeedRoles(db); err != nil {
		t.Fatal(err)
	}
	if err := database.EnsureSuperAdmin(db, cfg); err != nil {
		t.Fatal(err)
	}
	users := &repositories.UserRepo{DB: db}
	schools := &repositories.SchoolRepo{DB: db}
	apps := &repositories.ApplicationRepo{DB: db}
	audit := &repositories.AuditRepo{DB: db}
	tenant := &repositories.TenantRepo{DB: db}
	teacherRepo := &repositories.TeacherRepo{DB: db}
	studentRepo := &repositories.StudentRepo{DB: db}
	classRepo := &repositories.ClassRepo{DB: db}
	subjectRepo := &repositories.SubjectRepo{DB: db}
	notif := &services.NotificationService{DB: db, Sender: services.LogSender{}}
	subs := &services.SubscriptionService{DB: db, Schools: schools, Audit: audit}
	h := &handlers.Handler{
		DB: db,
		Cfg: cfg, Users: users, Schools: schools, Apps: apps, Audit: audit, Tenant: tenant,
		Auth:          &services.AuthService{DB: db, Users: users, Apps: apps, Audit: audit, Cfg: cfg, Notif: notif},
		Platform:      &services.PlatformService{DB: db, Apps: apps, Schools: schools, Audit: audit, Notif: notif, Subscriptions: subs},
		School:        &services.SchoolService{DB: db, Tenant: tenant, Users: users, Schools: schools, Audit: audit, Subscriptions: subs},
		Subscriptions: subs,
		LegacyAuth:    &services.LegacyAuthService{DB: db, Users: users, Teachers: teacherRepo, Apps: apps, Audit: audit, Cfg: cfg, Subscriptions: subs},
		LegacySchool:  &services.LegacySchoolService{DB: db, Users: users, Teachers: teacherRepo, Students: studentRepo, Classes: classRepo, Subjects: subjectRepo, Audit: audit, Cfg: cfg, UploadDir: cfg.UploadDir, Subscriptions: subs},
		LegacyNode:    &services.LegacyNodeService{DB: db, Users: users, Audit: audit, Cfg: cfg, UploadDir: cfg.UploadDir, Subscriptions: subs},
		Sessions:      &repositories.SessionRepo{DB: db},
	}
	app := &testApp{cfg: cfg, db: db, notif: notif}
	app.srv = httptest.NewServer(routes.Setup(cfg, h, users, h.LegacyAuth, &repositories.SessionRepo{DB: db}))
	t.Cleanup(app.srv.Close)
	return app
}

func (a *testApp) do(t *testing.T, method, path, token string, body interface{}) (int, map[string]interface{}) {
	t.Helper()
	a.n++
	var reader *bytes.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		reader = bytes.NewReader(b)
	} else {
		reader = bytes.NewReader(nil)
	}
	req, _ := http.NewRequest(method, a.srv.URL+path, reader)
	req.Header.Set("Content-Type", "application/json")
	// unique IP per request so the auth rate-limiter doesn't throttle the suite
	req.Header.Set("X-Forwarded-For", fmt.Sprintf("10.0.%d.%d", a.n/250, a.n%250))
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	var out map[string]interface{}
	_ = json.NewDecoder(resp.Body).Decode(&out)
	return resp.StatusCode, out
}

func data(t *testing.T, m map[string]interface{}) map[string]interface{} {
	t.Helper()
	d, ok := m["data"].(map[string]interface{})
	if !ok {
		t.Fatalf("expected data object, got %v", m)
	}
	return d
}

func registerBody(username, email, school string) map[string]interface{} {
	return map[string]interface{}{
		"fullName": "Owner " + username, "username": username, "phoneNumber": "+252612345678",
		"email": email, "password": "Passw0rd123",
		"schoolName": school, "schoolAddress": "Main road 1", "countryOrRegion": "Somaliland",
		"administrativeArea": "Somaliland", "city": "Hargeisa",
		"schoolPhoneNumber": "+252651234567", "schoolEmail": "info@" + username + ".so",
	}
}

func (a *testApp) login(t *testing.T, login, pass string) (string, map[string]interface{}) {
	t.Helper()
	code, res := a.do(t, "POST", "/api/v1/auth/login", "", map[string]interface{}{"login": login, "password": pass})
	if code != 200 {
		t.Fatalf("login %s failed: %d %v", login, code, res)
	}
	d := data(t, res)
	return d["token"].(string), d
}

func (a *testApp) registerAndApprove(t *testing.T, username, email, school string) (ownerToken string, appID float64) {
	t.Helper()
	code, res := a.do(t, "POST", "/api/v1/auth/register", "", registerBody(username, email, school))
	if code != 201 {
		t.Fatalf("register %s: %d %v", username, code, res)
	}
	appID = data(t, res)["application"].(map[string]interface{})["id"].(float64)
	adminToken, _ := a.login(t, "superadmin", "AdminPass123")
	code, res = a.do(t, "POST", fmt.Sprintf("/api/v1/platform/applications/%.0f/approve", appID), adminToken, map[string]interface{}{})
	if code != 200 {
		t.Fatalf("approve %s: %d %v", username, code, res)
	}
	ownerToken, _ = a.login(t, username, "Passw0rd123")
	return ownerToken, appID
}

func TestRegistrationValidation(t *testing.T) {
	a := setup(t)
	// missing fields
	code, res := a.do(t, "POST", "/api/v1/auth/register", "", map[string]interface{}{"email": "bad"})
	if code != 422 {
		t.Fatalf("missing fields: want 422 got %d %v", code, res)
	}
	// valid
	code, res = a.do(t, "POST", "/api/v1/auth/register", "", registerBody("owner1", "owner1@test.so", "School One"))
	if code != 201 {
		t.Fatalf("valid register: %d %v", code, res)
	}
	// duplicate email
	code, _ = a.do(t, "POST", "/api/v1/auth/register", "", registerBody("owner2", "owner1@test.so", "School Two"))
	if code != 422 {
		t.Fatalf("duplicate email: want 422 got %d", code)
	}
	// duplicate username
	code, _ = a.do(t, "POST", "/api/v1/auth/register", "", registerBody("owner1", "other@test.so", "School Two"))
	if code != 422 {
		t.Fatalf("duplicate username: want 422 got %d", code)
	}
	// invalid password
	b := registerBody("owner3", "owner3@test.so", "School Three")
	b["password"] = "short"
	code, _ = a.do(t, "POST", "/api/v1/auth/register", "", b)
	if code != 422 {
		t.Fatalf("weak password: want 422 got %d", code)
	}
	// invalid phone
	b = registerBody("owner4", "owner4@test.so", "School Four")
	b["phoneNumber"] = "abc!!"
	code, _ = a.do(t, "POST", "/api/v1/auth/register", "", b)
	if code != 422 {
		t.Fatalf("invalid phone: want 422 got %d", code)
	}
}

func TestPendingAndRejectedBlocked(t *testing.T) {
	a := setup(t)
	code, res := a.do(t, "POST", "/api/v1/auth/register", "", registerBody("pend1", "pend1@test.so", "Pending School"))
	if code != 201 {
		t.Fatalf("register: %d %v", code, res)
	}
	appID := data(t, res)["application"].(map[string]interface{})["id"].(float64)
	tok, d := a.login(t, "pend1", "Passw0rd123")
	if d["user"].(map[string]interface{})["accountStatus"] != "pending" {
		t.Fatalf("expected pending status, got %v", d["user"])
	}
	code, _ = a.do(t, "GET", "/api/v1/school/dashboard", tok, nil)
	if code != 403 {
		t.Fatalf("pending dashboard: want 403 got %d", code)
	}
	// reject
	adminToken, _ := a.login(t, "superadmin", "AdminPass123")
	code, res = a.do(t, "POST", fmt.Sprintf("/api/v1/platform/applications/%.0f/reject", appID), adminToken, map[string]interface{}{"reason": "incomplete documents"})
	if code != 200 {
		t.Fatalf("reject: %d %v", code, res)
	}
	code, _ = a.do(t, "GET", "/api/v1/school/dashboard", tok, nil)
	if code != 403 {
		t.Fatalf("rejected dashboard: want 403 got %d", code)
	}
	// owner cannot use platform admin
	code, _ = a.do(t, "GET", "/api/v1/platform/dashboard", tok, nil)
	if code != 403 {
		t.Fatalf("owner platform access: want 403 got %d", code)
	}
}

func TestApprovalIdempotentAndTenantIsolation(t *testing.T) {
	a := setup(t)
	tokenA, appA := a.registerAndApprove(t, "ownera", "ownera@test.so", "School A")
	tokenB, _ := a.registerAndApprove(t, "ownerb", "ownerb@test.so", "School B")

	// double approval must not create a second tenant
	adminToken, _ := a.login(t, "superadmin", "AdminPass123")
	code, res := a.do(t, "GET", "/api/v1/platform/schools", adminToken, nil)
	if code != 200 || len(res["data"].([]interface{})) != 2 {
		t.Fatalf("expected 2 schools before re-approve: %d %v", code, res)
	}
	code, res = a.do(t, "POST", fmt.Sprintf("/api/v1/platform/applications/%.0f/approve", appA), adminToken, map[string]interface{}{})
	if code != 200 {
		t.Fatalf("re-approve: %d %v", code, res)
	}
	code, res = a.do(t, "GET", "/api/v1/platform/schools", adminToken, nil)
	if code != 200 || len(res["data"].([]interface{})) != 2 {
		t.Fatalf("double approval created duplicate tenant: %v", res)
	}

	// School A creates class + student
	code, res = a.do(t, "POST", "/api/v1/school/classes", tokenA, map[string]interface{}{"name": "Class A1", "level": "Beginner", "isActive": true})
	if code != 201 {
		t.Fatalf("create class A: %d %v", code, res)
	}
	classA := data(t, res)["class"].(map[string]interface{})["id"].(float64)
	code, res = a.do(t, "POST", "/api/v1/school/students", tokenA, map[string]interface{}{"fullName": "Student A", "age": 10, "gender": "male", "classId": classA, "motherNumber": "0611111111", "fatherNumber": "0622222222"})
	if code != 201 {
		t.Fatalf("create student A: %d %v", code, res)
	}
	studentA := data(t, res)["student"].(map[string]interface{})["id"].(float64)

	// School B: list is empty, cross-tenant get/update/delete all 404
	code, res = a.do(t, "GET", "/api/v1/school/students", tokenB, nil)
	if code != 200 || len(res["data"].([]interface{})) != 0 {
		t.Fatalf("B must see 0 students: %d %v", code, res)
	}
	code, _ = a.do(t, "GET", fmt.Sprintf("/api/v1/school/students/%.0f", studentA), tokenB, nil)
	if code != 404 {
		t.Fatalf("B read A student: want 404 got %d", code)
	}
	code, _ = a.do(t, "PUT", fmt.Sprintf("/api/v1/school/students/%.0f", studentA), tokenB, map[string]interface{}{"fullName": "Hijacked"})
	if code != 404 {
		t.Fatalf("B update A student: want 404 got %d", code)
	}
	code, _ = a.do(t, "DELETE", fmt.Sprintf("/api/v1/school/students/%.0f", studentA), tokenB, nil)
	if code != 404 {
		t.Fatalf("B delete A student: want 404 got %d", code)
	}
	// A still sees its student intact
	code, res = a.do(t, "GET", fmt.Sprintf("/api/v1/school/students/%.0f", studentA), tokenA, nil)
	if code != 200 || data(t, res)["student"].(map[string]interface{})["fullName"] != "Student A" {
		t.Fatalf("A student damaged: %d %v", code, res)
	}
	// forged schoolId in body is ignored
	code, res = a.do(t, "POST", "/api/v1/school/students", tokenB, map[string]interface{}{"fullName": "Student B", "schoolId": 99999})
	if code != 201 {
		t.Fatalf("create student B: %d %v", code, res)
	}
	if data(t, res)["student"].(map[string]interface{})["schoolId"].(float64) == 99999 {
		t.Fatal("client-supplied schoolId was trusted!")
	}
	// school owner cannot access platform
	code, _ = a.do(t, "GET", "/api/v1/platform/applications", tokenA, nil)
	if code != 403 {
		t.Fatalf("owner platform applications: want 403 got %d", code)
	}
}

func TestTeacherScopingAndSuspension(t *testing.T) {
	a := setup(t)
	tokenA, _ := a.registerAndApprove(t, "ownerc", "ownerc@test.so", "School C")
	// owner creates teacher account
	code, res := a.do(t, "POST", "/api/v1/school/teachers", tokenA, map[string]interface{}{
		"fullName": "Teacher One", "username": "teacher1", "email": "t1@test.so",
		"phoneNumber": "+252612345678", "password": "TeachPass123", "subject": "Quran",
	})
	if code != 201 {
		t.Fatalf("create teacher: %d %v", code, res)
	}
	teacherID := data(t, res)["teacher"].(map[string]interface{})["id"].(float64)
	// class assigned to teacher + student in it
	code, res = a.do(t, "POST", "/api/v1/school/classes", tokenA, map[string]interface{}{"name": "Halaqa 1", "level": "Ibtidai", "teacherId": teacherID, "isActive": true})
	if code != 201 {
		t.Fatalf("create class: %d %v", code, res)
	}
	classID := data(t, res)["class"].(map[string]interface{})["id"].(float64)
	code, res = a.do(t, "POST", "/api/v1/school/students", tokenA, map[string]interface{}{"fullName": "Student C1", "age": 9, "gender": "female", "classId": classID})
	if code != 201 {
		t.Fatalf("create student: %d %v", code, res)
	}
	studentID := data(t, res)["student"].(map[string]interface{})["id"].(float64)

	teacherToken, _ := a.login(t, "teacher1", "TeachPass123")
	code, res = a.do(t, "GET", "/api/v1/teacher/students", teacherToken, nil)
	if code != 200 || len(res["data"].([]interface{})) != 1 {
		t.Fatalf("teacher should see own student: %d %v", code, res)
	}
	// teacher marks attendance + quran for own student
	code, _ = a.do(t, "POST", "/api/v1/teacher/attendance", teacherToken, map[string]interface{}{"studentId": studentID, "classId": classID, "date": "2026-12-13", "status": "present"})
	if code != 200 {
		t.Fatalf("teacher attendance: %d", code)
	}
	code, _ = a.do(t, "POST", "/api/v1/teacher/quran", teacherToken, map[string]interface{}{"studentId": studentID, "surah": "Al-Fatiha", "ayahFrom": "1", "ayahTo": "7", "type": "sabaq", "date": "2026-12-13"})
	if code != 201 {
		t.Fatalf("teacher quran record: %d", code)
	}
	// teacher cannot create students
	code, _ = a.do(t, "POST", "/api/v1/school/students", teacherToken, map[string]interface{}{"fullName": "Nope"})
	if code != 403 {
		t.Fatalf("teacher create student: want 403 got %d", code)
	}
	// suspend school -> owner loses access
	adminToken, _ := a.login(t, "superadmin", "AdminPass123")
	code, res = a.do(t, "GET", "/api/v1/platform/schools", adminToken, nil)
	schoolC := res["data"].([]interface{})[0].(map[string]interface{})["id"].(float64)
	code, res = a.do(t, "POST", fmt.Sprintf("/api/v1/platform/schools/%.0f/suspend", schoolC), adminToken, map[string]interface{}{})
	if code != 200 {
		t.Fatalf("suspend: %d %v", code, res)
	}
	code, _ = a.do(t, "GET", "/api/v1/school/dashboard", tokenA, nil)
	if code != 403 {
		t.Fatalf("suspended owner dashboard: want 403 got %d", code)
	}
}

func TestLocationsEndpoint(t *testing.T) {
	a := setup(t)
	code, res := a.do(t, "GET", "/api/v1/public/locations", "", nil)
	if code != 200 {
		t.Fatalf("locations: %d", code)
	}
	countries := data(t, res)["countries"].([]interface{})
	if len(countries) != 2 {
		t.Fatalf("expected 2 countries got %v", countries)
	}
	_ = os.Getenv
}
