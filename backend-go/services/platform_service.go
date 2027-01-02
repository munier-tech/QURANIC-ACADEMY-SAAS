package services

import (
	"errors"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"

	"quranic-academy/config"
	"quranic-academy/database"
	"quranic-academy/models"
	"quranic-academy/repositories"
	"quranic-academy/utils"
)

type PlatformService struct {
	Cfg           config.Config
	DB            *gorm.DB
	Apps          *repositories.ApplicationRepo
	Schools       *repositories.SchoolRepo
	Audit         *repositories.AuditRepo
	Notif         *NotificationService
	Subscriptions *SubscriptionService
}

func (s *PlatformService) Dashboard() (map[string]interface{}, error) {
	var totalUsers int64
	s.DB.Model(&models.User{}).Count(&totalUsers)
	return map[string]interface{}{
		"totalSchools":         s.Schools.Count(""),
		"activeSchools":        s.Schools.Count(models.SchoolActive),
		"suspendedSchools":     s.Schools.Count(models.SchoolSuspended),
		"pendingApplications":  s.Apps.Count(models.AppPending) + s.Apps.Count(models.AppUnderReview),
		"approvedApplications": s.Apps.Count(models.AppApproved),
		"rejectedApplications": s.Apps.Count(models.AppRejected),
		"totalUsers":           totalUsers,
	}, nil
}

func (s *PlatformService) enqueueWhatsApp(tx *gorm.DB, phone, typ, related, content string) error {
	if !s.Cfg.WhatsAppEnabled || s.Cfg.WhatsAppPhoneNumberID == "" || phone == "" {
		return nil
	}
	msg := models.WhatsAppMessage{
		RecipientPhone:   phone,
		NotificationType: typ,
		RelatedID:        related,
		Content:          content,
		Status:           "pending",
	}
	return tx.Create(&msg).Error
}

// Approve provisions the tenant transactionally and idempotently:
// repeated approval returns the already-provisioned school, never a duplicate.
func (s *PlatformService) Approve(applicationID uint, reviewerID uint, ip string) (*models.SchoolApplication, *models.School, error) {
	app, err := s.Apps.ByID(applicationID)
	if err != nil {
		return nil, nil, ErrNotFound
	}
	if app.Status == models.AppApproved && app.ProvisionedSchoolID != nil {
		school, err := s.Schools.ByID(*app.ProvisionedSchoolID)
		return app, school, err
	}
	if app.Status == models.AppRejected || app.Status == models.AppSuspended {
		return nil, nil, errors.New("application cannot be approved from status " + app.Status)
	}

	ownerRoleID, err := database.RoleIDByName(s.DB, models.RoleSchoolOwner)
	if err != nil {
		return nil, nil, err
	}
	var school models.School
	now := time.Now()
	err = s.DB.Transaction(func(tx *gorm.DB) error {
		// slug (unique, suffix on collision)
		base := utils.Slugify(app.SchoolName)
		slug := base
		for i := 0; ; i++ {
			var n int64
			tx.Model(&models.School{}).Where("school_slug = ?", slug).Count(&n)
			if n == 0 {
				break
			}
			slug = fmt.Sprintf("%s-%s", base, utils.RandomSuffix())
			if i > 20 {
				return errors.New("could not generate unique school slug")
			}
		}
		school = models.School{
			SchoolName: app.SchoolName, SchoolSlug: slug, SchoolAddress: app.SchoolAddress,
			Country: app.Country, AdministrativeArea: app.AdministrativeArea, City: app.City,
			SchoolPhoneNumber: app.SchoolPhoneNumber, SchoolEmail: app.SchoolEmail,
			OwnerUserID: app.ApplicantUserID, Status: models.SchoolActive,
		}
		if err := tx.Create(&school).Error; err != nil {
			return err
		}
		// Activate owner inside the tenant
		if err := tx.Model(&models.User{}).Where("id = ?", app.ApplicantUserID).Updates(map[string]interface{}{
			"school_id": school.ID, "role_id": ownerRoleID, "account_status": models.AccountActive,
		}).Error; err != nil {
			return err
		}
		// Default settings
		if err := tx.Create(&models.SchoolSetting{SchoolID: school.ID}).Error; err != nil {
			return err
		}
		// Free subscription for the new school
		if s.Subscriptions != nil {
			var freePlan models.SubscriptionPlan
			if err := tx.Where("code = ?", "free").First(&freePlan).Error; err != nil {
				return err
			}
			if err := tx.Create(&models.SchoolSubscription{
				SchoolID:  school.ID,
				PlanID:    freePlan.ID,
				Status:    models.SubscriptionActive,
				StartDate: now,
			}).Error; err != nil {
				return err
			}
		}
		// Application decision
		rid := reviewerID
		if err := tx.Model(&models.SchoolApplication{}).Where("id = ?", app.ID).Updates(map[string]interface{}{
			"status": models.AppApproved, "reviewed_by": rid, "reviewed_at": now,
			"provisioned_school_id": school.ID, "rejection_reason": "",
		}).Error; err != nil {
			return err
		}
		// Audit (same tx)
		audit := models.AuditLog{ActorUserID: &rid, SchoolID: &school.ID, Action: "application.approved", EntityType: "school", EntityID: fmt.Sprint(school.ID), Details: app.SchoolName + " provisioned", IP: ip}
		if err := tx.Create(&audit).Error; err != nil {
			return err
		}
		// Transactional outbox: approval email queued atomically with
		// provisioning; delivery happens async and cannot roll this back.
		if s.Notif != nil {
			var owner models.User
			if err := tx.First(&owner, app.ApplicantUserID).Error; err == nil {
				subj, body := ApplicationApprovedEmail(owner.FullName, school.SchoolName)
				if err := s.Notif.EnqueueOn(tx, owner.Email, "application_approved", subj, body, &owner.ID, &school.ID); err != nil {
					return err
				}
				waContent := fmt.Sprintf("Congratulations! Your Quranic Academy account has been approved.\n\nYou can now log in and access your school dashboard.")
				if err := s.enqueueWhatsApp(tx, owner.PhoneNumber, "approval", app.Reference, waContent); err != nil {
					return err
				}
			}
		}
		return nil
	})
	if err != nil {
		return nil, nil, err
	}
	out, _ := s.Apps.ByID(applicationID)
	return out, &school, nil
}

func (s *PlatformService) Reject(applicationID uint, reviewerID uint, reason, ip string) (*models.SchoolApplication, error) {
	if strings.TrimSpace(reason) == "" {
		return nil, FieldErrors{"reason": "rejection reason is required"}
	}
	app, err := s.Apps.ByID(applicationID)
	if err != nil {
		return nil, ErrNotFound
	}
	if app.Status == models.AppApproved {
		return nil, errors.New("approved application cannot be rejected; suspend the school instead")
	}
	now := time.Now()
	err = s.DB.Transaction(func(tx *gorm.DB) error {
		rid := reviewerID
		if err := tx.Model(&models.SchoolApplication{}).Where("id = ?", app.ID).Updates(map[string]interface{}{
			"status": models.AppRejected, "reviewed_by": rid, "reviewed_at": now, "rejection_reason": strings.TrimSpace(reason),
		}).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.User{}).Where("id = ?", app.ApplicantUserID).Update("account_status", models.AccountRejected).Error; err != nil {
			return err
		}
		if err := tx.Create(&models.AuditLog{ActorUserID: &rid, Action: "application.rejected", EntityType: "school_application", EntityID: app.Reference, Details: reason, IP: ip}).Error; err != nil {
			return err
		}
		if s.Notif != nil {
			var applicant models.User
			if err := tx.First(&applicant, app.ApplicantUserID).Error; err == nil {
				subj, body := ApplicationRejectedEmail(applicant.FullName, app.SchoolName, strings.TrimSpace(reason))
				if err := s.Notif.EnqueueOn(tx, applicant.Email, "application_rejected", subj, body, &applicant.ID, nil); err != nil {
					return err
				}
				waContent := fmt.Sprintf("Your Quranic Academy registration has not been approved.\nReason: %s\n\nPlease contact Quranic Academy support if you need assistance.", strings.TrimSpace(reason))
				if err := s.enqueueWhatsApp(tx, applicant.PhoneNumber, "rejection", app.Reference, waContent); err != nil {
					return err
				}
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return s.Apps.ByID(applicationID)
}

func (s *PlatformService) SetUnderReview(applicationID uint, reviewerID uint, ip string) (*models.SchoolApplication, error) {
	app, err := s.Apps.ByID(applicationID)
	if err != nil {
		return nil, ErrNotFound
	}
	if app.Status != models.AppPending && app.Status != models.AppUnderReview {
		return nil, errors.New("only pending applications can move to under_review")
	}
	rid := reviewerID
	err = s.DB.Model(&models.SchoolApplication{}).Where("id = ?", app.ID).Updates(map[string]interface{}{"status": models.AppUnderReview, "reviewed_by": rid}).Error
	if err != nil {
		return nil, err
	}
	s.Audit.Log(&rid, nil, "application.under_review", "school_application", app.Reference, "", ip)
	return s.Apps.ByID(applicationID)
}

func (s *PlatformService) SuspendSchool(schoolID uint, actorID uint, ip string) (*models.School, error) {
	school, err := s.Schools.ByID(schoolID)
	if err != nil {
		return nil, ErrNotFound
	}
	err = s.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.School{}).Where("id = ?", schoolID).Update("status", models.SchoolSuspended).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.User{}).Where("school_id = ?", schoolID).Update("account_status", models.AccountSuspended).Error; err != nil {
			return err
		}
		// Revoke every refresh session of this school's users immediately.
		now := time.Now()
		sub := tx.Model(&models.User{}).Select("id").Where("school_id = ?", schoolID)
		if err := tx.Model(&models.RefreshSession{}).Where("user_id IN (?) AND revoked_at IS NULL", sub).Update("revoked_at", now).Error; err != nil {
			return err
		}
		if err := tx.Create(&models.AuditLog{ActorUserID: &actorID, SchoolID: &schoolID, Action: "school.suspended", EntityType: "school", EntityID: fmt.Sprint(schoolID), IP: ip}).Error; err != nil {
			return err
		}
		if s.Notif != nil {
			var owner models.User
			if err := tx.First(&owner, school.OwnerUserID).Error; err == nil {
				subj, body := SchoolSuspendedEmail(owner.FullName, school.SchoolName)
				if err := s.Notif.EnqueueOn(tx, owner.Email, "school_suspended", subj, body, &owner.ID, &schoolID); err != nil {
					return err
				}
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return s.Schools.ByID(schoolID)
}

func (s *PlatformService) ActivateSchool(schoolID uint, actorID uint, ip string) (*models.School, error) {
	school, err := s.Schools.ByID(schoolID)
	if err != nil {
		return nil, ErrNotFound
	}
	err = s.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.School{}).Where("id = ?", schoolID).Update("status", models.SchoolActive).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.User{}).Where("school_id = ? AND account_status = ?", schoolID, models.AccountSuspended).Update("account_status", models.AccountActive).Error; err != nil {
			return err
		}
		if err := tx.Create(&models.AuditLog{ActorUserID: &actorID, SchoolID: &schoolID, Action: "school.activated", EntityType: "school", EntityID: fmt.Sprint(schoolID), IP: ip}).Error; err != nil {
			return err
		}
		if s.Notif != nil {
			var owner models.User
			if err := tx.First(&owner, school.OwnerUserID).Error; err == nil {
				subj, body := SchoolReactivatedEmail(owner.FullName, school.SchoolName)
				if err := s.Notif.EnqueueOn(tx, owner.Email, "school_reactivated", subj, body, &owner.ID, &schoolID); err != nil {
					return err
				}
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return s.Schools.ByID(schoolID)
}
