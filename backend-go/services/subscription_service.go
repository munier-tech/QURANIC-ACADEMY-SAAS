package services

import (
	"errors"
	"fmt"
	"sort"
	"strings"
	"time"

	"gorm.io/gorm"

	"quranic-academy/models"
	"quranic-academy/repositories"
)

var (
	ErrPlanLimit            = errors.New("plan limit reached")
	ErrFeatureNotEnabled    = errors.New("feature not enabled on this plan")
	ErrSubscriptionInactive = errors.New("school subscription is not active")
	ErrPlanInactive         = errors.New("plan is inactive")
	ErrUnavailable          = errors.New("subscription service unavailable")
)

func (s *SubscriptionService) ensureDB() error {
	if s == nil || s.DB == nil {
		return ErrUnavailable
	}
	return nil
}

type SubscriptionService struct {
	DB      *gorm.DB
	Schools *repositories.SchoolRepo
	Audit   *repositories.AuditRepo
}

type PlanCreateInput struct {
	Code        string   `json:"code"`
	Name        string   `json:"name"`
	Description string   `json:"description"`
	PriceMinor  int64    `json:"priceMinor"`
	Currency    string   `json:"currency"`
	MaxStudents int      `json:"maxStudents"`
	MaxTeachers int      `json:"maxTeachers"`
	MaxAdmins   int      `json:"maxAdmins"`
	Features    []string `json:"features"`
	IsActive    bool     `json:"isActive"`
}

type PlanUpdateInput struct {
	Name        *string   `json:"name"`
	Description *string   `json:"description"`
	PriceMinor  *int64    `json:"priceMinor"`
	Currency    *string   `json:"currency"`
	MaxStudents *int      `json:"maxStudents"`
	MaxTeachers *int      `json:"maxTeachers"`
	MaxAdmins   *int      `json:"maxAdmins"`
	Features    *[]string `json:"features"`
	IsActive    *bool     `json:"isActive"`
}

type SubscriptionUpdateInput struct {
	PlanID    uint       `json:"planId"`
	Status    string     `json:"status"`
	StartDate *time.Time `json:"startDate"`
	EndDate   *time.Time `json:"endDate"`
}

func normalizeFeatures(in []string) string {
	seen := map[string]bool{}
	out := make([]string, 0, len(in))
	for _, f := range in {
		f = strings.TrimSpace(strings.ToLower(f))
		if f == "" || seen[f] {
			continue
		}
		seen[f] = true
		out = append(out, f)
	}
	sort.Strings(out)
	return strings.Join(out, ",")
}

func featuresList(features string) []string {
	parts := strings.Split(features, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if p != "" {
			out = append(out, p)
		}
	}
	sort.Strings(out)
	return out
}

func hasFeature(features, feature string) bool {
	for _, f := range featuresList(features) {
		if f == feature {
			return true
		}
	}
	return false
}

func (s *SubscriptionService) current(a Actor) (*models.SchoolSubscription, *models.SubscriptionPlan, error) {
	if err := s.ensureDB(); err != nil {
		return nil, nil, err
	}
	if a.SchoolID == 0 {
		return nil, nil, ErrForbidden
	}
	var sub models.SchoolSubscription
	if err := s.DB.Preload("Plan").Where("school_id = ?", a.SchoolID).First(&sub).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil, ErrSubscriptionInactive
		}
		return nil, nil, err
	}
	if sub.Plan == nil {
		if err := s.DB.Preload("Plan").First(&sub, sub.ID).Error; err != nil {
			return nil, nil, ErrSubscriptionInactive
		}
	}
	return &sub, sub.Plan, nil
}

func (s *SubscriptionService) subscriptionExpired(sub *models.SchoolSubscription) bool {
	return sub.EndDate != nil && time.Now().After(*sub.EndDate)
}

func (s *SubscriptionService) activeSubscription(sub *models.SchoolSubscription, plan *models.SubscriptionPlan) error {
	if sub == nil || plan == nil {
		return ErrSubscriptionInactive
	}
	if sub.Status != models.SubscriptionActive || sub.Status == models.SubscriptionExpired {
		return ErrSubscriptionInactive
	}
	if !plan.IsActive {
		return ErrPlanInactive
	}
	if s.subscriptionExpired(sub) {
		return ErrSubscriptionInactive
	}
	return nil
}

func (s *SubscriptionService) adminRoleIDs() ([]uint, error) {
	var ids []uint
	for _, name := range []string{models.RoleSchoolAdministrator, models.RoleSchoolAdmin} {
		var id uint
		if err := s.DB.Model(&models.Role{}).Where("name = ?", name).Select("id").Scan(&id).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				continue
			}
			return nil, err
		}
		if id != 0 {
			ids = append(ids, id)
		}
	}
	return ids, nil
}

func (s *SubscriptionService) counts(schoolID uint) (students, teachers, admins int64, err error) {
	if err = s.DB.Model(&models.Student{}).Where("school_id = ?", schoolID).Count(&students).Error; err != nil {
		return 0, 0, 0, err
	}
	if err = s.DB.Model(&models.Teacher{}).Where("school_id = ?", schoolID).Count(&teachers).Error; err != nil {
		return 0, 0, 0, err
	}
	ids, err := s.adminRoleIDs()
	if err != nil {
		return 0, 0, 0, err
	}
	if len(ids) == 0 {
		return students, teachers, 0, nil
	}
	if err = s.DB.Model(&models.User{}).Where("school_id = ? AND role_id IN ?", schoolID, ids).Count(&admins).Error; err != nil {
		return 0, 0, 0, err
	}
	return students, teachers, admins, nil
}

func (s *SubscriptionService) usageFor(a Actor) (map[string]interface{}, error) {
	sub, plan, err := s.current(a)
	if err != nil {
		return nil, err
	}
	if err := s.activeSubscription(sub, plan); err != nil {
		// Return the entitlement/status even when the subscription is no longer
		// usable, so the UI can explain the block instead of showing empty data.
		students, teachers, admins, cntErr := s.counts(a.SchoolID)
		if cntErr != nil {
			return nil, cntErr
		}
		return buildUsage(sub, plan, students, teachers, admins), nil
	}
	students, teachers, admins, err := s.counts(a.SchoolID)
	if err != nil {
		return nil, err
	}
	return buildUsage(sub, plan, students, teachers, admins), nil
}

// UsageForSchool loads a school entitlement for platform-admin views.
func (s *SubscriptionService) UsageForSchool(schoolID uint) (map[string]interface{}, error) {
	if err := s.ensureDB(); err != nil {
		return nil, err
	}
	var sub models.SchoolSubscription
	if err := s.DB.Preload("Plan").Where("school_id = ?", schoolID).First(&sub).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if sub.Plan == nil {
		if err := s.DB.Preload("Plan").First(&sub, sub.ID).Error; err != nil {
			return nil, ErrNotFound
		}
	}
	students, teachers, admins, err := s.counts(schoolID)
	if err != nil {
		return nil, err
	}
	entry := buildUsage(&sub, sub.Plan, students, teachers, admins)
	if sub.School == nil {
		if s.Schools != nil {
			if school, err := s.Schools.ByID(schoolID); err == nil {
				sub.School = school
			}
		}
	}
	if sub.School != nil {
		entry["schoolId"] = sub.SchoolID
		entry["schoolName"] = sub.School.SchoolName
		entry["schoolSlug"] = sub.School.SchoolSlug
	}
	return entry, nil
}

func buildUsage(sub *models.SchoolSubscription, plan *models.SubscriptionPlan, students, teachers, admins int64) map[string]interface{} {
	remaining := func(limit, used int64) int64 {
		if limit < 0 {
			return 0
		}
		n := limit - used
		if n < 0 {
			return 0
		}
		return n
	}
	features := featuresList(plan.Features)
	featureMap := make(map[string]bool, len(features))
	for _, f := range features {
		featureMap[f] = true
	}
	maxStudents := int64(plan.MaxStudents)
	maxTeachers := int64(plan.MaxTeachers)
	maxAdmins := int64(plan.MaxAdmins)
	return map[string]interface{}{
		"subscriptionId":    sub.ID,
		"planId":            plan.ID,
		"planCode":          plan.Code,
		"planName":          plan.Name,
		"planDescription":   plan.Description,
		"priceMinor":        plan.PriceMinor,
		"currency":          plan.Currency,
		"status":            sub.Status,
		"isActive":          sub.Status == models.SubscriptionActive && plan.IsActive && !(sub.EndDate != nil && time.Now().After(*sub.EndDate)),
		"startDate":         sub.StartDate,
		"endDate":           sub.EndDate,
		"maxStudents":       maxStudents,
		"maxTeachers":       maxTeachers,
		"maxAdmins":         maxAdmins,
		"students":          students,
		"teachers":          teachers,
		"additionalAdmins":  admins,
		"totalAdmins":       admins + 1,
		"studentsRemaining": remaining(maxStudents, students),
		"teachersRemaining": remaining(maxTeachers, teachers),
		"adminsRemaining":   remaining(maxAdmins, admins),
		"studentsAtLimit":   students >= maxStudents,
		"teachersAtLimit":   teachers >= maxTeachers,
		"adminsAtLimit":     admins >= maxAdmins,
		"features":          features,
		"featureMap":        featureMap,
	}
}

// EnsureCapacity verifies that adding delta records of kind is allowed by the
// school's current plan. Kind is one of student, teacher, administrator.
// Schools with no subscription record at all are not subject to limits.
func (s *SubscriptionService) EnsureCapacity(a Actor, kind string, delta int) error {
	if err := s.ensureDB(); err != nil {
		return err
	}
	if delta <= 0 {
		return nil
	}
	// If the school has no subscription record at all, no limits are enforced.
	var cnt int64
	s.DB.Model(&models.SchoolSubscription{}).Where("school_id = ?", a.SchoolID).Count(&cnt)
	if cnt == 0 {
		return nil
	}
	sub, plan, err := s.current(a)
	if err != nil {
		return err
	}
	if err := s.activeSubscription(sub, plan); err != nil {
		return err
	}
	students, teachers, admins, err := s.counts(a.SchoolID)
	if err != nil {
		return err
	}
	used, limit := int64(0), int64(0)
	switch kind {
	case "student":
		used, limit = students, int64(plan.MaxStudents)
	case "teacher":
		used, limit = teachers, int64(plan.MaxTeachers)
	case "administrator":
		used, limit = admins, int64(plan.MaxAdmins)
	default:
		return fmt.Errorf("unknown capacity kind %q", kind)
	}
	if used+int64(delta) > limit {
		return fmt.Errorf("%w: %s limit reached: %d of %d", ErrPlanLimit, kind, used, limit)
	}
	return nil
}

// EnsureFeature returns an error when the current plan does not include feature.
func (s *SubscriptionService) EnsureFeature(a Actor, feature string) error {
	if err := s.ensureDB(); err != nil {
		return err
	}
	sub, plan, err := s.current(a)
	if err != nil {
		return err
	}
	if err := s.activeSubscription(sub, plan); err != nil {
		return err
	}
	if !hasFeature(plan.Features, feature) {
		return fmt.Errorf("%w: %s requires a plan that includes %s", ErrFeatureNotEnabled, feature, feature)
	}
	return nil
}

func (s *SubscriptionService) ListPlans() ([]models.SubscriptionPlan, error) {
	if err := s.ensureDB(); err != nil {
		return nil, err
	}
	var plans []models.SubscriptionPlan
	if err := s.DB.Order("id ASC").Find(&plans).Error; err != nil {
		return nil, err
	}
	return plans, nil
}

func (s *SubscriptionService) CreatePlan(in PlanCreateInput) (*models.SubscriptionPlan, error) {
	if err := s.ensureDB(); err != nil {
		return nil, err
	}
	code := strings.ToLower(strings.TrimSpace(in.Code))
	name := strings.TrimSpace(in.Name)
	if code == "" || name == "" {
		return nil, FieldErrors{"code": "code is required", "name": "name is required"}
	}
	if in.MaxStudents <= 0 || in.MaxTeachers <= 0 || in.MaxAdmins < 0 {
		return nil, FieldErrors{"maxStudents": "must be greater than zero", "maxTeachers": "must be greater than zero", "maxAdmins": "must be zero or greater"}
	}
	cur := strings.ToUpper(strings.TrimSpace(in.Currency))
	if cur == "" {
		cur = "USD"
	}
	plan := models.SubscriptionPlan{
		Code: code, Name: name, Description: strings.TrimSpace(in.Description),
		PriceMinor: in.PriceMinor, Currency: cur,
		MaxStudents: in.MaxStudents, MaxTeachers: in.MaxTeachers, MaxAdmins: in.MaxAdmins,
		Features: normalizeFeatures(in.Features), IsActive: in.IsActive,
	}
	if err := s.DB.Create(&plan).Error; err != nil {
		return nil, err
	}
	return &plan, nil
}

func (s *SubscriptionService) UpdatePlan(id uint, in PlanUpdateInput) (*models.SubscriptionPlan, error) {
	if err := s.ensureDB(); err != nil {
		return nil, err
	}
	var plan models.SubscriptionPlan
	if err := s.DB.First(&plan, id).Error; err != nil {
		return nil, ErrNotFound
	}
	if in.Name != nil {
		if strings.TrimSpace(*in.Name) == "" {
			return nil, FieldErrors{"name": "required"}
		}
		plan.Name = strings.TrimSpace(*in.Name)
	}
	if in.Description != nil {
		plan.Description = strings.TrimSpace(*in.Description)
	}
	if in.PriceMinor != nil {
		plan.PriceMinor = *in.PriceMinor
	}
	if in.Currency != nil {
		cur := strings.ToUpper(strings.TrimSpace(*in.Currency))
		if cur == "" {
			cur = "USD"
		}
		plan.Currency = cur
	}
	if in.MaxStudents != nil {
		if *in.MaxStudents <= 0 {
			return nil, FieldErrors{"maxStudents": "must be greater than zero"}
		}
		plan.MaxStudents = *in.MaxStudents
	}
	if in.MaxTeachers != nil {
		if *in.MaxTeachers <= 0 {
			return nil, FieldErrors{"maxTeachers": "must be greater than zero"}
		}
		plan.MaxTeachers = *in.MaxTeachers
	}
	if in.MaxAdmins != nil {
		if *in.MaxAdmins < 0 {
			return nil, FieldErrors{"maxAdmins": "must be zero or greater"}
		}
		plan.MaxAdmins = *in.MaxAdmins
	}
	if in.Features != nil {
		plan.Features = normalizeFeatures(*in.Features)
	}
	if in.IsActive != nil {
		plan.IsActive = *in.IsActive
	}
	if err := s.DB.Save(&plan).Error; err != nil {
		return nil, err
	}
	return &plan, nil
}

func (s *SubscriptionService) DeactivatePlan(id uint) error {
	if err := s.ensureDB(); err != nil {
		return err
	}
	return s.DB.Model(&models.SubscriptionPlan{}).Where("id = ?", id).Update("is_active", false).Error
}

func (s *SubscriptionService) ChangeSchoolSubscription(schoolID uint, in SubscriptionUpdateInput) (*models.SchoolSubscription, error) {
	if err := s.ensureDB(); err != nil {
		return nil, err
	}
	if in.PlanID == 0 {
		return nil, FieldErrors{"planId": "planId is required"}
	}
	var plan models.SubscriptionPlan
	if err := s.DB.First(&plan, in.PlanID).Error; err != nil {
		return nil, ErrNotFound
	}
	if !plan.IsActive {
		return nil, ErrPlanInactive
	}
	status := strings.ToLower(strings.TrimSpace(in.Status))
	if status == "" {
		status = models.SubscriptionActive
	}
	switch status {
	case models.SubscriptionActive, models.SubscriptionSuspended, models.SubscriptionCanceled, models.SubscriptionExpired:
	default:
		return nil, FieldErrors{"status": "invalid subscription status"}
	}
	start := time.Now()
	if in.StartDate != nil {
		start = *in.StartDate
	}
	var out models.SchoolSubscription
	var subID uint
	err := s.DB.Transaction(func(tx *gorm.DB) error {
		var sub models.SchoolSubscription
		err := tx.Where("school_id = ?", schoolID).First(&sub).Error
		if err == nil {
			sub.PlanID = plan.ID
			sub.Status = status
			sub.StartDate = start
			sub.EndDate = in.EndDate
			subID = sub.ID
			return tx.Save(&sub).Error
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		sub = models.SchoolSubscription{SchoolID: schoolID, PlanID: plan.ID, Status: status, StartDate: start, EndDate: in.EndDate}
		if err := tx.Create(&sub).Error; err != nil {
			return err
		}
		subID = sub.ID
		return nil
	})
	if err != nil {
		return nil, err
	}
	_ = s.DB.Preload("Plan").First(&out, subID)
	return &out, nil
}

// ListSubscriptions returns each school's current entitlement with usage.
func (s *SubscriptionService) ListSubscriptions() ([]map[string]interface{}, error) {
	if err := s.ensureDB(); err != nil {
		return nil, err
	}
	var subs []models.SchoolSubscription
	if err := s.DB.Preload("Plan").Preload("School").Order("school_subscriptions.school_id ASC").Find(&subs).Error; err != nil {
		return nil, err
	}
	out := make([]map[string]interface{}, 0, len(subs))
	for i := range subs {
		sub := &subs[i]
		plan := sub.Plan
		if plan == nil {
			if err := s.DB.Preload("Plan").First(sub, sub.ID).Error; err != nil {
				continue
			}
			plan = sub.Plan
		}
		if plan == nil {
			continue
		}
		if sub.School == nil {
			school, err := s.Schools.ByID(sub.SchoolID)
			if err != nil {
				continue
			}
			sub.School = school
		}
		students, teachers, admins, err := s.counts(sub.SchoolID)
		if err != nil {
			continue
		}
		owner := ""
		var ow models.User
		if err := s.DB.Preload("Role").First(&ow, sub.School.OwnerUserID).Error; err == nil {
			owner = ow.FullName
		}
		entry := buildUsage(sub, plan, students, teachers, admins)
		entry["schoolId"] = sub.SchoolID
		entry["schoolName"] = sub.School.SchoolName
		entry["schoolSlug"] = sub.School.SchoolSlug
		entry["owner"] = owner
		out = append(out, entry)
	}
	return out, nil
}
