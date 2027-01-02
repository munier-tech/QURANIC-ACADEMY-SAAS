package database

import (
	"strings"
	"testing"

	"quranic-academy/config"
	"quranic-academy/models"
)

func TestSeedSubscriptionPlansCorrectsFreeTeacherLimitOnly(t *testing.T) {
	dbName := strings.NewReplacer("/", "_", " ", "_").Replace(t.Name())
	cfg := config.Config{
		DBDriver: "sqlite", SQLitePath: "file:" + dbName + "?mode=memory&cache=shared",
	}
	db, err := Connect(cfg)
	if err != nil {
		t.Fatal(err)
	}
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
		t.Cleanup(func() { _ = sqlDB.Close() })
	}
	if err := Migrate(db); err != nil {
		t.Fatal(err)
	}

	// Simulate a pre-existing Free plan that already had Super Admin edits, and
	// a Pro plan with custom settings. Seeding must correct only Free.MaxTeachers.
	if err := db.Model(&models.SubscriptionPlan{}).Where("code = ?", "free").Updates(map[string]interface{}{
		"max_students": 120, "max_teachers": 5, "max_admins": 2,
		"features": "custom_free", "is_active": false,
	}).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Model(&models.SubscriptionPlan{}).Where("code = ?", "pro").Updates(map[string]interface{}{
		"name": "Custom Pro", "max_teachers": 7, "features": "custom_pro",
	}).Error; err != nil {
		t.Fatal(err)
	}
	if err := seedSubscriptionPlans(db); err != nil {
		t.Fatal(err)
	}

	var free, pro models.SubscriptionPlan
	if err := db.Where("code = ?", "free").First(&free).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Where("code = ?", "pro").First(&pro).Error; err != nil {
		t.Fatal(err)
	}
	if free.MaxTeachers != 1 {
		t.Fatalf("free maxTeachers = %d, want 1", free.MaxTeachers)
	}
	if free.MaxStudents != 120 || free.MaxAdmins != 2 || free.Features != "custom_free" || free.IsActive {
		t.Fatalf("seed overwrote other Free plan settings: %+v", free)
	}
	if pro.MaxTeachers != 7 || pro.Name != "Custom Pro" || pro.Features != "custom_pro" {
		t.Fatalf("seed overwrote Pro plan settings: %+v", pro)
	}
}

// Regression test for the users.legacy_id UNIQUE failure: records created by
// the Go API carry legacy_id=”, and a plain UNIQUE index rejects the second
// such row. Uniqueness must apply only to migrated (non-empty) legacy ids.
func TestLegacyIDPartialUniqueIndex(t *testing.T) {
	dbName := strings.NewReplacer("/", "_", " ", "_").Replace(t.Name())
	cfg := config.Config{
		DBDriver: "sqlite", SQLitePath: "file:" + dbName + "?mode=memory&cache=shared",
	}
	db, err := Connect(cfg)
	if err != nil {
		t.Fatal(err)
	}
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
		t.Cleanup(func() { _ = sqlDB.Close() })
	}
	if err := Migrate(db); err != nil {
		t.Fatal(err)
	}
	// Idempotent: a second Migrate (old-index DROP + CREATE IF NOT EXISTS) is a no-op.
	if err := Migrate(db); err != nil {
		t.Fatalf("second Migrate: %v", err)
	}

	role := models.Role{Name: models.RoleTeacher, Scope: "school"}
	if err := db.Create(&role).Error; err != nil {
		t.Fatal(err)
	}
	mkUser := func(username, legacyID string) error {
		return db.Create(&models.User{
			FullName: username, Username: username,
			Email: username + "@test.so", PasswordHash: "x",
			RoleID: role.ID, AccountStatus: models.AccountActive,
			LegacyID: legacyID,
		}).Error
	}

	if err := mkUser("empty1", ""); err != nil {
		t.Fatalf("first empty legacy_id: %v", err)
	}
	if err := mkUser("empty2", ""); err != nil {
		t.Fatalf("second empty legacy_id must be allowed, got: %v", err)
	}
	if err := mkUser("legacy1", "507f1f77bcf86cd799439011"); err != nil {
		t.Fatalf("first non-empty legacy_id: %v", err)
	}
	if err := mkUser("legacy2", "507f1f77bcf86cd799439011"); err == nil {
		t.Fatal("duplicate non-empty legacy_id must be rejected")
	}
}
