package database

import (
	"strings"
	"testing"

	"quranic-academy/config"
	"quranic-academy/models"
)

// Regression test for the users.legacy_id UNIQUE failure: records created by
// the Go API carry legacy_id='', and a plain UNIQUE index rejects the second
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
