package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"quranic-academy/models"
	"quranic-academy/services"
)

// rawCall performs a request with optional bearer token and/or refresh cookie,
// returning status, decoded body, the qa_refresh cookie value (if any), and
// the raw Set-Cookie header.
func (a *testApp) rawCall(t *testing.T, method, path, token, refresh string, body interface{}) (int, map[string]interface{}, string, string) {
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
	req.Header.Set("X-Forwarded-For", fmt.Sprintf("10.1.%d.%d", a.n/250, a.n%250))
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	if refresh != "" {
		req.AddCookie(&http.Cookie{Name: "qa_refresh", Value: refresh})
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	var out map[string]interface{}
	_ = json.NewDecoder(resp.Body).Decode(&out)
	cookieVal, setCookie := "", ""
	for _, c := range resp.Cookies() {
		if c.Name == "qa_refresh" {
			cookieVal = c.Value
		}
	}
	for _, hdr := range resp.Header.Values("Set-Cookie") {
		if strings.HasPrefix(hdr, "qa_refresh=") {
			setCookie = hdr
		}
	}
	return resp.StatusCode, out, cookieVal, setCookie
}

func (a *testApp) loginCookie(t *testing.T, login, pass string) (access, refresh, setCookie string, body map[string]interface{}) {
	t.Helper()
	code, res, cookie, hdr := a.rawCall(t, "POST", "/api/v1/auth/login", "", "", map[string]interface{}{"login": login, "password": pass})
	if code != 200 {
		t.Fatalf("login %s: %d %v", login, code, res)
	}
	d := data(t, res)
	access, _ = d["token"].(string)
	if access == "" {
		t.Fatalf("login %s returned no access token: %v", login, res)
	}
	return access, cookie, hdr, res
}

func TestRefreshRotationAndReuseDetection(t *testing.T) {
	a := setup(t)
	access1, refresh1, setCookie, _ := a.loginCookie(t, "superadmin", "AdminPass123")
	if refresh1 == "" {
		t.Fatal("login must set qa_refresh cookie")
	}
	if !strings.Contains(setCookie, "HttpOnly") {
		t.Fatalf("refresh cookie must be HttpOnly: %s", setCookie)
	}
	if access1 == refresh1 {
		t.Fatal("access token must differ from refresh token")
	}
	// Path=/api (not /api/v1/auth) so the same session cookie also
	// authenticates the legacy /api/* dashboards via LegacyAuthenticate.
	if !strings.Contains(setCookie, "Path=/api;") {
		t.Fatalf("refresh cookie path must be /api for legacy interop: %s", setCookie)
	}
	// Rotate: old cookie -> new access + new cookie.
	code, res, refresh2, _ := a.rawCall(t, "POST", "/api/v1/auth/refresh", "", refresh1, map[string]interface{}{})
	if code != 200 {
		t.Fatalf("refresh rotate: %d %v", code, res)
	}
	if refresh2 == "" || refresh2 == refresh1 {
		t.Fatal("refresh must rotate to a new token")
	}
	access2 := data(t, res)["token"].(string)
	code, _ = a.do(t, "GET", "/api/v1/auth/me", access2, nil)
	if code != 200 {
		t.Fatalf("new access token must work on /me: %d", code)
	}
	// Reuse of the rotated-out token must be rejected AND revoke the family.
	code, _, _, _ = a.rawCall(t, "POST", "/api/v1/auth/refresh", "", refresh1, map[string]interface{}{})
	if code != 401 {
		t.Fatalf("reused refresh token must be 401, got %d", code)
	}
	code, _, _, _ = a.rawCall(t, "POST", "/api/v1/auth/refresh", "", refresh2, map[string]interface{}{})
	if code != 401 {
		t.Fatalf("after reuse detection the whole family must be revoked (401), got %d", code)
	}
	// Missing cookie -> 401.
	code, _, _, _ = a.rawCall(t, "POST", "/api/v1/auth/refresh", "", "", map[string]interface{}{})
	if code != 401 {
		t.Fatalf("refresh without cookie must be 401, got %d", code)
	}
}

func TestLogoutRevokesRefresh(t *testing.T) {
	a := setup(t)
	_, refresh, _, _ := a.loginCookie(t, "superadmin", "AdminPass123")
	code, _, _, _ := a.rawCall(t, "POST", "/api/v1/auth/logout", "", refresh, map[string]interface{}{})
	if code != 200 {
		t.Fatalf("logout: %d", code)
	}
	code, _, _, _ = a.rawCall(t, "POST", "/api/v1/auth/refresh", "", refresh, map[string]interface{}{})
	if code != 401 {
		t.Fatalf("refresh after logout must be 401, got %d", code)
	}
}

func TestSuspendedSchoolRefreshBlocked(t *testing.T) {
	a := setup(t)
	_, appID := a.registerAndApprove(t, "susp_owner", "susp@test.so", "Susp School")
	adminToken, _ := a.login(t, "superadmin", "AdminPass123")
	// Find the provisioned school id via platform schools list.
	code, res := a.do(t, "GET", "/api/v1/platform/schools", adminToken, nil)
	if code != 200 {
		t.Fatalf("list schools: %d %v", code, res)
	}
	schools := data(t, res)["schools"].([]interface{})
	if len(schools) == 0 {
		t.Fatal("expected a provisioned school")
	}
	schoolID := schools[0].(map[string]interface{})["id"].(float64)

	_, ownerRefresh, _, _ := a.loginCookie(t, "susp_owner", "Passw0rd123")
	code, res = a.do(t, "POST", fmt.Sprintf("/api/v1/platform/schools/%.0f/suspend", schoolID), adminToken, map[string]interface{}{})
	if code != 200 {
		t.Fatalf("suspend: %d %v", code, res)
	}
	// The pre-suspension refresh cookie must no longer work.
	code, _, _, _ = a.rawCall(t, "POST", "/api/v1/auth/refresh", "", ownerRefresh, map[string]interface{}{})
	if code != 401 {
		t.Fatalf("refresh after suspension must be 401, got %d", code)
	}
	// Reactivation does not resurrect revoked sessions; a fresh login does.
	code, _ = a.do(t, "POST", fmt.Sprintf("/api/v1/platform/schools/%.0f/activate", schoolID), adminToken, map[string]interface{}{})
	if code != 200 {
		t.Fatalf("activate: %d", code)
	}
	code, _, _, _ = a.rawCall(t, "POST", "/api/v1/auth/refresh", "", ownerRefresh, map[string]interface{}{})
	if code != 401 {
		t.Fatalf("revoked pre-suspension refresh must stay revoked after reactivation, got %d", code)
	}
	_, refresh2, _, _ := a.loginCookie(t, "susp_owner", "Passw0rd123")
	code, res, _, _ = a.rawCall(t, "POST", "/api/v1/auth/refresh", "", refresh2, map[string]interface{}{})
	if code != 200 {
		t.Fatalf("fresh login after reactivation must refresh: %d %v", code, res)
	}
	_ = appID
}

func TestOutboxEnqueuedOnRegistrationApprovalRejection(t *testing.T) {
	a := setup(t)
	code, _ := a.do(t, "POST", "/api/v1/auth/register", "", registerBody("mail_owner", "mail@test.so", "Mail School"))
	if code != 201 {
		t.Fatalf("register: %d", code)
	}
	var row models.OutboxEmail
	if err := a.db.Where("event = ? AND to_email = ?", "application_received", "mail@test.so").First(&row).Error; err != nil {
		t.Fatalf("registration outbox row missing: %v", err)
	}
	if row.Status != models.OutboxPending {
		t.Fatalf("outbox row must start pending, got %q", row.Status)
	}
	sent, _ := a.notif.ProcessPending(20)
	if sent < 1 {
		t.Fatal("ProcessPending must deliver the queued registration email (log sender)")
	}
	if err := a.db.First(&row, row.ID).Error; err != nil {
		t.Fatal(err)
	}
	if row.Status != models.OutboxSent || row.Attempts != 1 || row.SentAt == nil {
		t.Fatalf("row must be sent with attempts=1: %+v", row)
	}

	// Approval enqueues application_approved.
	a.registerAndApprove(t, "mail_owner2", "mail2@test.so", "Mail School 2")
	row = models.OutboxEmail{}
	if err := a.db.Where("event = ? AND to_email = ?", "application_approved", "mail2@test.so").First(&row).Error; err != nil {
		t.Fatalf("approval outbox row missing: %v", err)
	}

	// Rejection enqueues application_rejected including the reason.
	code, res := a.do(t, "POST", "/api/v1/auth/register", "", registerBody("mail_owner3", "mail3@test.so", "Mail School 3"))
	if code != 201 {
		t.Fatalf("register3: %d", code)
	}
	appID := data(t, res)["application"].(map[string]interface{})["id"].(float64)
	adminToken, _ := a.login(t, "superadmin", "AdminPass123")
	code, _ = a.do(t, "POST", fmt.Sprintf("/api/v1/platform/applications/%.0f/reject", appID), adminToken, map[string]interface{}{"reason": "Missing documents"})
	if code != 200 {
		t.Fatalf("reject: %d", code)
	}
	row = models.OutboxEmail{}
	if err := a.db.Where("event = ? AND to_email = ?", "application_rejected", "mail3@test.so").First(&row).Error; err != nil {
		t.Fatalf("rejection outbox row missing: %v", err)
	}
	if !strings.Contains(row.Body, "Missing documents") {
		t.Fatalf("rejection email must include the reason: %q", row.Body)
	}
}

type failingSender struct{}

func (failingSender) Send(to, subject, body string) error { return errors.New("smtp down") }

func TestOutboxRetryAndFailureDoesNotBlockProvisioning(t *testing.T) {
	a := setup(t)
	// Even with a permanently failing sender, approval must succeed.
	a.notif.Sender = failingSender{}
	a.notif.MaxAttempts = 2
	_, _ = a.registerAndApprove(t, "retry_owner", "retry@test.so", "Retry School")

	var row models.OutboxEmail
	if err := a.db.Where("event = ? AND to_email = ?", "application_approved", "retry@test.so").Order("id DESC").First(&row).Error; err != nil {
		t.Fatalf("approval outbox row missing: %v", err)
	}
	sent, failed := a.notif.ProcessPending(20)
	if sent != 0 || failed == 0 {
		t.Fatalf("expected failures only, got sent=%d failed=%d", sent, failed)
	}
	if err := a.db.First(&row, row.ID).Error; err != nil {
		t.Fatal(err)
	}
	if row.Attempts != 1 || row.Status != models.OutboxPending || row.NextRetryAt == nil {
		t.Fatalf("first failure must schedule a retry: %+v", row)
	}
	// Force due and retry: attempts reach max -> failed (terminal), provisioning unaffected.
	if err := a.db.Model(&row).Update("next_retry_at", nil).Error; err != nil {
		t.Fatal(err)
	}
	a.notif.ProcessPending(20)
	if err := a.db.First(&row, row.ID).Error; err != nil {
		t.Fatal(err)
	}
	if row.Attempts != 2 || row.Status != models.OutboxFailed {
		t.Fatalf("row must be terminally failed after max attempts: %+v", row)
	}
	// The school itself is fully provisioned despite email failure.
	ownerToken, _ := a.login(t, "retry_owner", "Passw0rd123")
	code, _ := a.do(t, "GET", "/api/v1/school/dashboard", ownerToken, nil)
	if code != 200 {
		t.Fatalf("school dashboard must work despite email failure: %d", code)
	}
	_ = services.LogSender{}
}
