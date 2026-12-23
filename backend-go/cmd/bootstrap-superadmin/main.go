// Command bootstrap-superadmin creates the platform Super Admin if absent
// (idempotent: rerunning never duplicates the account or overwrites its
// password), or rotates its password when SUPERADMIN_RESET_PASSWORD=true.
//
// Usage (from backend-go/):
//
//	# .env or environment: DATABASE_URL (or DB_DRIVER/SQLITE_PATH for dev),
//	# SUPERADMIN_NAME, SUPERADMIN_EMAIL, SUPERADMIN_USERNAME, SUPERADMIN_PASSWORD
//	go run ./cmd/bootstrap-superadmin
//
//	# Secure password reset (rotates only, account/role/tenant untouched):
//	SUPERADMIN_PASSWORD='<new-password>' SUPERADMIN_RESET_PASSWORD=true \
//	  go run ./cmd/bootstrap-superadmin
//
// The password is read from the environment only and is never printed.
package main

import (
	"fmt"
	"log"
	"os"

	"quranic-academy/config"
	"quranic-academy/database"
)

func main() {
	cfg := config.Load()
	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatalf("database: %v", err)
	}
	if sqlDB, err := db.DB(); err == nil {
		defer sqlDB.Close()
	}
	if err := database.Migrate(db); err != nil {
		log.Fatalf("migrate: %v", err)
	}
	if err := database.SeedRoles(db); err != nil {
		log.Fatalf("seed roles: %v", err)
	}
	user, created, err := database.BootstrapSuperAdmin(db, cfg, cfg.SuperAdminReset)
	if err != nil {
		log.Fatalf("bootstrap: %v", err)
	}
	if user == nil {
		fmt.Fprintln(os.Stderr, "No Super Admin exists and SUPERADMIN_PASSWORD is not set.")
		fmt.Fprintln(os.Stderr, "Set SUPERADMIN_PASSWORD (and optionally SUPERADMIN_NAME / SUPERADMIN_EMAIL / SUPERADMIN_USERNAME) in backend-go/.env or the environment, then rerun.")
		os.Exit(1)
	}
	status := "already exists (password unchanged)"
	if created {
		status = "created"
	} else if cfg.SuperAdminReset && cfg.SuperAdminPass != "" {
		status = "password rotated"
	}
	fmt.Printf("Super Admin %s\n  username: %s\n  email:    %s\n  role:     platform_super_admin\n  school:   (none — platform level)\n  status:   active\n", status, user.Username, user.Email)
	fmt.Println("Log in at: <frontend-origin>/login  (then /platform/dashboard)")
}
