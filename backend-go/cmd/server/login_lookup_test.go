package main

import (
	"testing"

	"quranic-academy/models"
	"quranic-academy/utils"
)

func TestSuperAdminEmailLogin(t *testing.T) {
	a := setup(t)
	for _, credentials := range []struct{ login, password string }{
		{"missing@test.so", "AdminPass123"},
		{"admin@test.so", "incorrect-password"},
	} {
		code, _ := a.do(t, "POST", "/api/v1/auth/login", "", map[string]interface{}{
			"login": credentials.login, "password": credentials.password,
		})
		if code != 401 {
			t.Fatalf("invalid credentials returned %d, want 401", code)
		}
	}

	code, res, refresh, _ := a.rawCall(t, "POST", "/api/v1/auth/login", "", "", map[string]interface{}{
		"email": "  admin@test.so  ", "password": "AdminPass123",
	})
	if code != 200 || refresh == "" {
		t.Fatalf("email login failed or missing refresh cookie (status %d)", code)
	}
	token, _ := data(t, res)["token"].(string)
	claims, err := utils.ParseToken(a.cfg.JWTSecret, token)
	if err != nil || claims.Role != models.RolePlatformSuperAdmin {
		t.Fatal("access token is invalid or has incorrect role")
	}
	code, _ = a.do(t, "GET", "/api/v1/platform/dashboard", token, nil)
	if code != 200 {
		t.Fatalf("protected platform route returned %d", code)
	}
	code, res, rotated, _ := a.rawCall(t, "POST", "/api/v1/auth/refresh", "", refresh, map[string]interface{}{})
	if code != 200 || rotated == "" || rotated == refresh {
		t.Fatalf("refresh failed to rotate (status %d)", code)
	}
	token, _ = data(t, res)["token"].(string)
	code, _ = a.do(t, "GET", "/api/v1/platform/dashboard", token, nil)
	if code != 200 {
		t.Fatalf("refreshed token rejected with status %d", code)
	}
}
