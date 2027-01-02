package main

import (
	"context"
	"log"
	"time"

	"quranic-academy/config"
	"quranic-academy/database"
	"quranic-academy/handlers"
	"quranic-academy/repositories"
	"quranic-academy/routes"
	"quranic-academy/services"
)

func main() {
	cfg := config.Load()
	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatalf("database: %v", err)
	}
	if err := database.Migrate(db); err != nil {
		log.Fatalf("migrate: %v", err)
	}
	if err := database.SeedRoles(db); err != nil {
		log.Fatalf("seed roles: %v", err)
	}
	if err := database.EnsureSuperAdmin(db, cfg); err != nil {
		log.Fatalf("seed super admin: %v", err)
	}

	users := &repositories.UserRepo{DB: db}
	schools := &repositories.SchoolRepo{DB: db}
	apps := &repositories.ApplicationRepo{DB: db}
	audit := &repositories.AuditRepo{DB: db}
	tenant := &repositories.TenantRepo{DB: db}
	sessions := &repositories.SessionRepo{DB: db}

	notif := &services.NotificationService{DB: db, Sender: services.BuildSender(cfg)}
	done := make(chan struct{})
	go notif.StartWorker(15*time.Second, done)
	defer close(done)

	waSvc := services.NewWhatsAppService(cfg)
	waWorker := services.NewWhatsAppWorker(db, waSvc)
	waDone := make(chan struct{})
	go func() {
		waWorker.Run(context.Background())
		close(waDone)
	}()
	defer close(waDone)

	subs := &services.SubscriptionService{DB: db, Schools: schools, Audit: audit}
	h := &handlers.Handler{
		DB:           db,
		Cfg: cfg, Users: users, Schools: schools, Apps: apps, Audit: audit, Tenant: tenant,
		Auth:          &services.AuthService{DB: db, Users: users, Apps: apps, Audit: audit, Cfg: cfg, Notif: notif},
		Platform:      &services.PlatformService{Cfg: cfg, DB: db, Apps: apps, Schools: schools, Audit: audit, Notif: notif, Subscriptions: subs},
		School:        &services.SchoolService{DB: db, Tenant: tenant, Users: users, Schools: schools, Audit: audit, Subscriptions: subs},
		Subscriptions: subs,
		LegacyAuth:    &services.LegacyAuthService{DB: db, Users: users, Teachers: &repositories.TeacherRepo{DB: db}, Apps: apps, Audit: audit, Cfg: cfg, Subscriptions: subs},
		LegacySchool:  &services.LegacySchoolService{DB: db, Users: users, Teachers: &repositories.TeacherRepo{DB: db}, Students: &repositories.StudentRepo{DB: db}, Classes: &repositories.ClassRepo{DB: db}, Subjects: &repositories.SubjectRepo{DB: db}, Audit: audit, Cfg: cfg, UploadDir: cfg.UploadDir, Subscriptions: subs},
		LegacyNode:    &services.LegacyNodeService{DB: db, Users: users, Audit: audit, Cfg: cfg, UploadDir: cfg.UploadDir, Subscriptions: subs},
		Sessions:      sessions,
	}
	r := routes.Setup(cfg, h, users, h.LegacyAuth, sessions)
	log.Printf("Quranic Academy API listening on :%s (driver=%s)", cfg.Port, cfg.DBDriver)
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatalf("server: %v", err)
	}
}
