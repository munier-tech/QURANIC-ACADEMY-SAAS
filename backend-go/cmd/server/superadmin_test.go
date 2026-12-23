package main

import (
	"testing"

	"quranic-academy/config"
	"quranic-academy/database"
	"quranic-academy/models"
)

func TestSuperAdminEnvAliases(t *testing.T) {
	t.Setenv("SUPERADMIN_EMAIL", "root@qa.so")
	t.Setenv("SUPER_ADMIN_EMAIL", "legacy@qa.so")
	t.Setenv("SUPERADMIN_PASSWORD", "NewNamePass123")
	t.Setenv("SUPER_ADMIN_PASSWORD", "LegacyPass123")
	t.Setenv("SUPERADMIN_NAME", "Root Admin")
	t.Setenv("SUPERADMIN_USERNAME", "rootadmin")
	t.Setenv("SUPER_ADMIN_USERNAME", "legacyuser")
	t.Setenv("SUPERADMIN_RESET_PASSWORD", "true")

	cfg := config.Load()
	if cfg.SuperAdminEmail != "root@qa.so" {
		t.Fatalf("SUPERADMIN_EMAIL must win over SUPER_ADMIN_EMAIL, got %q", cfg.SuperAdminEmail)
	}
	if cfg.SuperAdminPass != "NewNamePass123" {
		t.Fatal("SUPERADMIN_PASSWORD must win over SUPER_ADMIN_PASSWORD")
	}
	if cfg.SuperAdminName != "Root Admin" {
		t.Fatalf("SUPERADMIN_NAME mismatch: %q", cfg.SuperAdminName)
	}
	if cfg.SuperAdminUser != "rootadmin" {
		t.Fatalf("SUPERADMIN_USERNAME must win, got %q", cfg.SuperAdminUser)
	}
	if !cfg.SuperAdminReset {
		t.Fatal("SUPERADMIN_RESET_PASSWORD=true must parse")
	}
	// Fallback: with SUPERADMIN_* unset, SUPER_ADMIN_* still works.
	t.Setenv("SUPERADMIN_EMAIL", "")
	t.Setenv("SUPER_ADMIN_EMAIL", "legacy@qa.so")
	cfg = config.Load()
	if cfg.SuperAdminEmail != "legacy@qa.so" {
		t.Fatalf("SUPER_ADMIN_EMAIL fallback broken: %q", cfg.SuperAdminEmail)
	}
}

func countSuperAdmins(t *testing.T, a *testApp) int64 {
	t.Helper()
	var role models.Role
	if err := a.db.Where("name = ?", models.RolePlatformSuperAdmin).First(&role).Error; err != nil {
		t.Fatal(err)
	}
	var n int64
	a.db.Model(&models.User{}).Where("role_id = ?", role.ID).Count(&n)
	return n
}

func TestBootstrapIdempotentAndReset(t *testing.T) {
	a := setup(t) // creates admin@test.so / AdminPass123 via EnsureSuperAdmin
	if got := countSuperAdmins(t, a); got != 1 {
		t.Fatalf("expected exactly 1 Super Admin after setup, got %d", got)
	}
	// Rerun bootstrap (server-startup path) with a DIFFERENT password: must be a no-op.
	cfg2 := a.cfg
	cfg2.SuperAdminPass = "ChangedPass123"
	if err := database.EnsureSuperAdmin(a.db, cfg2); err != nil {
		t.Fatal(err)
	}
	if got := countSuperAdmins(t, a); got != 1 {
		t.Fatalf("rerun must not duplicate Super Admin, got %d", got)
	}
	a.login(t, "admin@test.so", "AdminPass123") // original password still works
	code, _, _, _ := a.rawCall(t, "POST", "/api/v1/auth/login", "", "", map[string]interface{}{"login": "admin@test.so", "password": "ChangedPass123"})
	if code != 401 {
		t.Fatalf("changed env password must NOT take effect without reset flag: %d", code)
	}
	// Explicit reset (bootstrap CLI path) rotates the password.
	user, created, err := database.BootstrapSuperAdmin(a.db, cfg2, true)
	if err != nil {
		t.Fatal(err)
	}
	if created {
		t.Fatal("reset must not create a new account")
	}
	if user.SchoolID != nil {
		t.Fatal("Super Admin must not be associated with a school tenant")
	}
	if user.Role.Name != "" && user.Role.Name != models.RolePlatformSuperAdmin {
		t.Fatalf("unexpected role %q", user.Role.Name)
	}
	if got := countSuperAdmins(t, a); got != 1 {
		t.Fatalf("reset must keep exactly 1 Super Admin, got %d", got)
	}
	code, _, _, _ = a.rawCall(t, "POST", "/api/v1/auth/login", "", "", map[string]interface{}{"login": "admin@test.so", "password": "AdminPass123"})
	if code != 401 {
		t.Fatalf("old password must fail after reset: %d", code)
	}
	a.login(t, "admin@test.so", "ChangedPass123") // new password works
	a.login(t, "superadmin", "ChangedPass123")    // ...by username too
}

func TestPlatformRouteAccessByRole(t *testing.T) {
	a := setup(t)
	adminToken, adminData := a.login(t, "superadmin", "AdminPass123")
	adminUser := adminData["user"].(map[string]interface{})
	if adminUser["role"] != models.RolePlatformSuperAdmin {
		t.Fatalf("superadmin role = %v", adminUser["role"])
	}
	if adminUser["schoolId"] != nil {
		t.Fatalf("superadmin must have no school tenant, got %v", adminUser["schoolId"])
	}
	for _, path := range []string{"/api/v1/platform/dashboard", "/api/v1/platform/applications", "/api/v1/platform/schools", "/api/v1/platform/users", "/api/v1/platform/audit-logs"} {
		code, _ := a.do(t, "GET", path, adminToken, nil)
		if code != 200 {
			t.Fatalf("superadmin GET %s: %d", path, code)
		}
	}
	code, _ := a.do(t, "GET", "/api/v1/school/dashboard", adminToken, nil)
	if code != 403 {
		t.Fatalf("superadmin must be platform-only (school dashboard 403), got %d", code)
	}

	ownerToken, _ := a.registerAndApprove(t, "plat_owner", "plat@test.so", "Plat School")
	code, _ = a.do(t, "GET", "/api/v1/platform/dashboard", ownerToken, nil)
	if code != 403 {
		t.Fatalf("school owner must be rejected from platform dashboard, got %d", code)
	}
	code, _ = a.do(t, "GET", "/api/v1/platform/applications", ownerToken, nil)
	if code != 403 {
		t.Fatalf("school owner must be rejected from platform applications, got %d", code)
	}

	code, res := a.do(t, "POST", "/api/v1/school/teachers", ownerToken, map[string]interface{}{
		"fullName": "Plat Teacher", "username": "plat_teacher", "email": "plat_teacher@test.so",
		"phoneNumber": "+252612345678", "password": "TeachPass123", "subject": "Quran",
	})
	if code != 201 {
		t.Fatalf("create teacher: %d %v", code, res)
	}
	teacherToken, teacherData := a.login(t, "plat_teacher", "TeachPass123")
	if teacherData["user"].(map[string]interface{})["role"] != models.RoleTeacher {
		t.Fatalf("teacher role = %v", teacherData["user"])
	}
	code, _ = a.do(t, "GET", "/api/v1/platform/dashboard", teacherToken, nil)
	if code != 403 {
		t.Fatalf("teacher must be rejected from platform dashboard, got %d", code)
	}
	code, _ = a.do(t, "GET", "/api/v1/platform/schools", teacherToken, nil)
	if code != 403 {
		t.Fatalf("teacher must be rejected from platform schools, got %d", code)
	}
	// Sanity: teacher still reaches their own tenant dashboard.
	code, _ = a.do(t, "GET", "/api/v1/teacher/dashboard", teacherToken, nil)
	if code != 200 {
		t.Fatalf("teacher dashboard must work: %d", code)
	}
}
