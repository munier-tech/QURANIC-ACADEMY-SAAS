package services

import (
	"testing"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"

	"quranic-academy/models"
	"quranic-academy/repositories"
)

// TestMapLegacyRole verifies the legacy role mapping table.
// Supported roles map to their Go equivalents; anything else must be
// rejected (ok=false) and must never silently become a real role.
func TestMapLegacyRole(t *testing.T) {
	cases := []struct {
		legacy  string
		want    string
		wantOK  bool
	}{
		// Supported legacy roles.
		{"super_admin", models.RoleSchoolOwner, true},
		{"superadmin", models.RoleSchoolOwner, true},
		{"Super_Admin", models.RoleSchoolOwner, true},
		{"admin", models.RoleSchoolAdmin, true},
		{"teacher", models.RoleTeacher, true},
		{"Teacher", models.RoleTeacher, true},
		{"platform_super_admin", models.RolePlatformSuperAdmin, true},
		{" teacher ", models.RoleTeacher, true},
		// Canonical Go role names pass through unchanged (the restored
		// dashboards and platform tooling may send either vocabulary).
		{"school_owner", models.RoleSchoolOwner, true},
		{"school_admin", models.RoleSchoolAdmin, true},

		// Unknown or invalid roles must be rejected.
		{"", "", false},
		{"student", "", false},
		{"owner", "", false},
		{"super_adminx", "", false},
		{"platform-super-admin", "", false},
		{"root", "", false},
		{"null", "", false},
	}

	for _, tc := range cases {
		got, ok := mapLegacyRole(tc.legacy)
		if ok != tc.wantOK {
			t.Errorf("mapLegacyRole(%q): ok = %v, want %v", tc.legacy, ok, tc.wantOK)
		}
		if got != tc.want {
			t.Errorf("mapLegacyRole(%q) = %q, want %q", tc.legacy, got, tc.want)
		}
	}
}

// TestValidateRegisterRejectsUnknownRole verifies that sign-up validation
// rejects unsupported roles instead of assigning them a default role.
func TestValidateRegisterRejectsUnknownRole(t *testing.T) {
	// In-memory SQLite so the duplicate username/email checks can run.
	db, err := gorm.Open(sqlite.Open("file:legacyrole_validate?mode=memory&cache=shared"), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	sqlDB, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	sqlDB.SetMaxOpenConns(1) // one connection keeps the in-memory DB consistent
	t.Cleanup(func() { _ = sqlDB.Close() })
	if err := db.AutoMigrate(&models.Role{}, &models.User{}); err != nil {
		t.Fatal(err)
	}

	svc := &LegacyAuthService{DB: db, Users: &repositories.UserRepo{DB: db}}

	valid := LegacyRegisterInput{
		Username: "teacher1", Password: "Passw0rd123",
		Email: "teacher1@test.so", Role: "teacher",
	}
	if fe := svc.validateRegister(valid); len(fe) != 0 {
		t.Fatalf("valid input rejected: %v", fe)
	}

	for _, badRole := range []string{"student", "owner", "root", "super_adminx"} {
		in := valid
		in.Role = badRole
		in.Username = "userx1"
		in.Email = "userx1@test.so"
		fe := svc.validateRegister(in)
		if fe["role"] == "" {
			t.Errorf("role %q: expected validation error, got none (all errors: %v)", badRole, fe)
		}
	}
}
