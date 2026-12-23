package services

import (
	"encoding/json"
	"fmt"
	"math"
	"regexp"
	"sort"
	"strings"
	"time"

	"gorm.io/gorm"

	"quranic-academy/models"
)

// ---- shared helpers for the integrated LUQMAAN modules ---------------------

func lqRound2(f float64) float64 { return math.Round(f*100) / 100 }

func lqTimeField(m map[string]interface{}, keys ...string) (time.Time, bool) {
	for _, k := range keys {
		if v, ok := m[k]; ok && v != nil {
			if t, ok2 := parseFlexibleDate(lnStr(v)); ok2 {
				return t, true
			}
		}
	}
	return time.Time{}, false
}

func lqUintPtr(v uint) *uint {
	if v == 0 {
		return nil
	}
	return &v
}

func lqStrPtr(v string) *string {
	if v == "" {
		return nil
	}
	s := v
	return &s
}

func (s *LegacyNodeService) lqSettingRow(schoolID uint, key string) (*models.SystemSetting, error) {
	var row models.SystemSetting
	err := s.DB.Where("school_id = ? AND key = ?", schoolID, key).First(&row).Error
	if err == gorm.ErrRecordNotFound {
		return &models.SystemSetting{SchoolID: schoolID, Key: key}, nil
	}
	if err != nil {
		return nil, err
	}
	return &row, nil
}

func (s *LegacyNodeService) lqSaveSetting(row *models.SystemSetting) error {
	if row.ID == 0 {
		return s.DB.Create(row).Error
	}
	return s.DB.Save(row).Error
}

// ---- Settings: language / school profile / exam settings -------------------

func (s *LegacyNodeService) NodeGetLanguage(actor LegacyActor) (string, error) {
	row, err := s.lqSettingRow(actor.SchoolID, "language")
	if err != nil {
		return "", err
	}
	lang := row.DefaultLanguage
	if lang == "" {
		lang = "so"
	}
	// SchoolSetting.Language (platform settings) is the fallback source.
	if row.ID == 0 && actor.SchoolID > 0 {
		var ss models.SchoolSetting
		if err := s.DB.First(&ss, actor.SchoolID).Error; err == nil && (ss.Language == "en" || ss.Language == "ar" || ss.Language == "so") {
			lang = ss.Language
		}
	}
	return lang, nil
}

func (s *LegacyNodeService) NodeUpdateLanguage(actor LegacyActor, lang string) (string, error) {
	if lang != "en" && lang != "ar" && lang != "so" {
		return "", ErrValidation
	}
	row, err := s.lqSettingRow(actor.SchoolID, "language")
	if err != nil {
		return "", err
	}
	row.DefaultLanguage = lang
	if err := s.lqSaveSetting(row); err != nil {
		return "", err
	}
	if actor.SchoolID > 0 {
		var ss models.SchoolSetting
		if err := s.DB.First(&ss, actor.SchoolID).Error; err == nil {
			ss.Language = lang
			_ = s.DB.Save(&ss).Error
		}
	}
	return lang, nil
}

var lqSchoolProfileKeys = []string{
	"name", "address", "phone", "email", "website", "logoUrl", "country", "city",
	"gobol", "phone1", "phone2", "phone3", "phone4", "zaadNumber", "eDahabNumber", "defaultMonthlyFee",
}

func (s *LegacyNodeService) NodeGetSchoolProfile(actor LegacyActor) (map[string]interface{}, error) {
	out := map[string]interface{}{}
	for _, k := range lqSchoolProfileKeys {
		out[k] = ""
	}
	out["name"] = "Madarasadda Quranic Academy"
	if actor.SchoolID > 0 {
		var sch models.School
		if err := s.DB.First(&sch, actor.SchoolID).Error; err == nil {
			out["name"] = sch.SchoolName
			out["address"] = sch.SchoolAddress
			out["country"] = sch.Country
			out["city"] = sch.City
			out["gobol"] = sch.AdministrativeArea
			out["phone"] = sch.SchoolPhoneNumber
			out["email"] = sch.SchoolEmail
		}
	}
	row, err := s.lqSettingRow(actor.SchoolID, "school-profile")
	if err != nil {
		return nil, err
	}
	if row.ProfileJSON != "" {
		var stored map[string]interface{}
		if err := json.Unmarshal([]byte(row.ProfileJSON), &stored); err == nil {
			for _, k := range lqSchoolProfileKeys {
				if v, ok := stored[k]; ok {
					if sv, isStr := v.(string); isStr && sv != "" {
						out[k] = sv
					} else if !isStr && v != nil {
						out[k] = v
					}
				}
			}
		}
	}
	return out, nil
}

func (s *LegacyNodeService) NodeUpdateSchoolProfile(actor LegacyActor, fields map[string]interface{}) (map[string]interface{}, error) {
	row, err := s.lqSettingRow(actor.SchoolID, "school-profile")
	if err != nil {
		return nil, err
	}
	stored := map[string]interface{}{}
	if row.ProfileJSON != "" {
		_ = json.Unmarshal([]byte(row.ProfileJSON), &stored)
	}
	for _, k := range lqSchoolProfileKeys {
		if v, ok := fields[k]; ok {
			stored[k] = lnStr(v)
		}
	}
	b, _ := json.Marshal(stored)
	row.ProfileJSON = string(b)
	if err := s.lqSaveSetting(row); err != nil {
		return nil, err
	}
	return s.NodeGetSchoolProfile(actor)
}

func (s *LegacyNodeService) NodeUpdateExamSettings(actor LegacyActor, fields map[string]interface{}) (map[string]interface{}, error) {
	row, err := s.lqSettingRow(actor.SchoolID, "exam-settings")
	if err != nil {
		return nil, err
	}
	b, _ := json.Marshal(fields)
	row.SettingsJSON = string(b)
	if err := s.lqSaveSetting(row); err != nil {
		return nil, err
	}
	out := map[string]interface{}{}
	_ = json.Unmarshal(b, &out)
	return out, nil
}

func (s *LegacyNodeService) NodeGetExamSettings(actor LegacyActor) (map[string]interface{}, error) {
	row, err := s.lqSettingRow(actor.SchoolID, "exam-settings")
	if err != nil {
		return nil, err
	}
	out := map[string]interface{}{}
	if row.SettingsJSON != "" {
		_ = json.Unmarshal([]byte(row.SettingsJSON), &out)
	}
	return out, nil
}

// ---- Academic years ----------------------------------------------------------

var lqAcademicYearNameRe = regexp.MustCompile(`^\d{4}[\/_]\d{4}$`)

func (s *LegacyNodeService) AcademicYearView(y models.AcademicYear) map[string]interface{} {
	return map[string]interface{}{
		"_id": idStr(y.ID), "name": y.Name, "startDate": y.StartDate, "endDate": y.EndDate,
		"isActive": y.IsActive, "createdAt": y.CreatedAt, "updatedAt": y.UpdatedAt,
	}
}

func (s *LegacyNodeService) lqActivateOnlyYear(schoolID uint, keepID uint) error {
	if err := s.DB.Model(&models.AcademicYear{}).
		Where("school_id = ? AND id <> ?", schoolID, keepID).
		Update("is_active", false).Error; err != nil {
		return err
	}
	return s.DB.Model(&models.AcademicYear{}).Where("id = ?", keepID).Update("is_active", true).Error
}

func (s *LegacyNodeService) NodeListAcademicYears(actor LegacyActor, activeOnly *bool) ([]models.AcademicYear, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	q := s.DB.Where("school_id = ?", actor.SchoolID).Order("start_date DESC, id DESC")
	if activeOnly != nil {
		q = q.Where("is_active = ?", *activeOnly)
	}
	var list []models.AcademicYear
	err := q.Find(&list).Error
	return list, err
}

func (s *LegacyNodeService) NodeGetAcademicYear(actor LegacyActor, id uint) (*models.AcademicYear, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var y models.AcademicYear
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&y).Error; err != nil {
		return nil, ErrNotFound
	}
	return &y, nil
}

func (s *LegacyNodeService) NodeActiveAcademicYear(actor LegacyActor) (*models.AcademicYear, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var y models.AcademicYear
	if err := s.DB.Where("school_id = ? AND is_active = ?", actor.SchoolID, true).First(&y).Error; err != nil {
		return nil, nil
	}
	return &y, nil
}

func (s *LegacyNodeService) NodeCreateAcademicYear(actor LegacyActor, fields map[string]interface{}) (*models.AcademicYear, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	name := strings.TrimSpace(lnStrField(fields, "name"))
	start, ok1 := lqTimeField(fields, "startDate")
	end, ok2 := lqTimeField(fields, "endDate")
	if name == "" || !ok1 || !ok2 {
		return nil, ErrValidation
	}
	if end.Before(start) {
		return nil, ErrValidation
	}
	if !lqAcademicYearNameRe.MatchString(name) {
		return nil, ErrValidation
	}
	var exists int64
	s.DB.Model(&models.AcademicYear{}).Where("school_id = ? AND name = ?", actor.SchoolID, name).Count(&exists)
	if exists > 0 {
		return nil, ErrConflict
	}
	y := models.AcademicYear{SchoolID: actor.SchoolID, Name: name, StartDate: start, EndDate: end, IsActive: lnBool(fields["isActive"])}
	if err := s.DB.Create(&y).Error; err != nil {
		return nil, err
	}
	if y.IsActive {
		if err := s.lqActivateOnlyYear(actor.SchoolID, y.ID); err != nil {
			return nil, err
		}
		y.IsActive = true
	}
	return &y, nil
}

func (s *LegacyNodeService) NodeUpdateAcademicYear(actor LegacyActor, id uint, fields map[string]interface{}) (*models.AcademicYear, error) {
	y, err := s.NodeGetAcademicYear(actor, id)
	if err != nil {
		return nil, err
	}
	if v, ok := fields["name"]; ok {
		name := strings.TrimSpace(lnStr(v))
		if name == "" || !lqAcademicYearNameRe.MatchString(name) {
			return nil, ErrValidation
		}
		if name != y.Name {
			var n int64
			s.DB.Model(&models.AcademicYear{}).Where("school_id = ? AND name = ? AND id <> ?", actor.SchoolID, name, y.ID).Count(&n)
			if n > 0 {
				return nil, ErrConflict
			}
			y.Name = name
		}
	}
	if t, ok := lqTimeField(fields, "startDate"); ok {
		y.StartDate = t
	}
	if t, ok := lqTimeField(fields, "endDate"); ok {
		y.EndDate = t
	}
	if y.EndDate.Before(y.StartDate) {
		return nil, ErrValidation
	}
	if err := s.DB.Save(y).Error; err != nil {
		return nil, err
	}
	if v, ok := fields["isActive"]; ok {
		if lnBool(v) {
			if err := s.lqActivateOnlyYear(actor.SchoolID, y.ID); err != nil {
				return nil, err
			}
			y.IsActive = true
		} else {
			y.IsActive = false
			_ = s.DB.Model(y).Update("is_active", false).Error
		}
	}
	return y, nil
}

func (s *LegacyNodeService) NodeActivateAcademicYear(actor LegacyActor, id uint) (*models.AcademicYear, error) {
	y, err := s.NodeGetAcademicYear(actor, id)
	if err != nil {
		return nil, err
	}
	if err := s.lqActivateOnlyYear(actor.SchoolID, y.ID); err != nil {
		return nil, err
	}
	y.IsActive = true
	return y, nil
}

func (s *LegacyNodeService) NodeDeleteAcademicYear(actor LegacyActor, id uint) error {
	y, err := s.NodeGetAcademicYear(actor, id)
	if err != nil {
		return err
	}
	if y.IsActive {
		return ErrConflict
	}
	return s.DB.Delete(y).Error
}

// ---- Payment accounts / exchange rates / currencies / expenses ---------------

func (s *LegacyNodeService) lqSlshRate(schoolID uint) *float64 {
	var r models.ExchangeRate
	if err := s.DB.Where("school_id = ? AND currency = 'SLSH'", schoolID).
		Order("effective_date DESC, id DESC").First(&r).Error; err != nil {
		return nil
	}
	return &r.RatePerUsd
}

func (s *LegacyNodeService) lqToBaseUsd(amount float64, currency string, slshRate *float64) interface{} {
	switch strings.ToUpper(currency) {
	case "USD", "":
		return lqRound2(amount)
	case "SLSH":
		if slshRate == nil || *slshRate == 0 {
			return nil
		}
		return lqRound2(amount / *slshRate)
	default:
		if slshRate == nil || *slshRate == 0 {
			return nil
		}
		return lqRound2(amount / *slshRate)
	}
}

func (s *LegacyNodeService) PaymentAccountView(a models.PaymentAccount, withBalance bool) map[string]interface{} {
	out := map[string]interface{}{
		"_id": idStr(a.ID), "name": a.Name, "currency": a.Currency, "provider": a.Provider,
		"branch": a.Branch, "accountNumber": a.AccountNumber, "description": a.Description,
		"openingBalance": a.OpeningBalance, "isActive": a.IsActive,
		"createdBy": idStrPtr(a.CreatedBy), "updatedBy": idStrPtr(a.UpdatedBy),
		"createdAt": a.CreatedAt, "updatedAt": a.UpdatedAt,
	}
	if withBalance {
		native := s.lqAccountBalance(a)
		out["balance"] = native
		out["nativeBalance"] = native
		out["baseBalance"] = s.lqToBaseUsd(native, a.Currency, s.lqSlshRate(a.SchoolID))
	}
	return out
}

func (s *LegacyNodeService) lqAccountBalance(a models.PaymentAccount) float64 {
	var payments []models.FeePayment
	s.DB.Where("school_id = ? AND receiving_account = ? AND is_voided = ?", a.SchoolID, a.ID, false).Find(&payments)
	received := 0.0
	for _, p := range payments {
		amt := p.AmountAccountCurrency
		if amt == 0 {
			amt = p.Amount
		}
		received += amt
	}
	var expenses []models.Expense
	s.DB.Where("school_id = ? AND account_id = ? AND is_voided = ?", a.SchoolID, a.ID, false).Find(&expenses)
	spent := 0.0
	for _, e := range expenses {
		spent += e.Amount
	}
	return lqRound2(a.OpeningBalance + received - spent)
}

func (s *LegacyNodeService) NodeListPaymentAccounts(actor LegacyActor, activeOnly bool) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	q := s.DB.Where("school_id = ?", actor.SchoolID).Order("created_at DESC, id DESC")
	if activeOnly {
		q = q.Where("is_active = ?", true)
	}
	var list []models.PaymentAccount
	if err := q.Find(&list).Error; err != nil {
		return nil, err
	}
	out := make([]map[string]interface{}, 0, len(list))
	for _, a := range list {
		out = append(out, s.PaymentAccountView(a, true))
	}
	return out, nil
}

func (s *LegacyNodeService) NodeGetPaymentAccount(actor LegacyActor, id uint) (*models.PaymentAccount, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var a models.PaymentAccount
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&a).Error; err != nil {
		return nil, ErrNotFound
	}
	return &a, nil
}

func (s *LegacyNodeService) NodeCreatePaymentAccount(actor LegacyActor, fields map[string]interface{}) (*models.PaymentAccount, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	name := strings.TrimSpace(lnStrField(fields, "name"))
	currency := strings.ToUpper(strings.TrimSpace(lnStrField(fields, "currency")))
	if name == "" || currency == "" {
		return nil, ErrValidation
	}
	var exists int64
	s.DB.Model(&models.PaymentAccount{}).
		Where("school_id = ? AND lower(name) = ? AND currency = ?", actor.SchoolID, strings.ToLower(name), currency).Count(&exists)
	if exists > 0 {
		return nil, ErrConflict
	}
	a := models.PaymentAccount{
		SchoolID: actor.SchoolID, Name: name, Currency: currency,
		Provider: lnStrField(fields, "provider"), Branch: lnStrField(fields, "branch"),
		AccountNumber: lnStrField(fields, "accountNumber"), Description: lnStrField(fields, "description"),
		OpeningBalance: lnFloat(fields["openingBalance"]),
		IsActive:       true,
		CreatedBy:      &actor.User.ID, UpdatedBy: &actor.User.ID,
	}
	if v, ok := fields["isActive"]; ok {
		a.IsActive = lnBool(v)
	}
	if err := s.DB.Create(&a).Error; err != nil {
		return nil, err
	}
	return &a, nil
}

func (s *LegacyNodeService) NodeUpdatePaymentAccount(actor LegacyActor, id uint, fields map[string]interface{}) (*models.PaymentAccount, error) {
	a, err := s.NodeGetPaymentAccount(actor, id)
	if err != nil {
		return nil, err
	}
	if v, ok := fields["name"]; ok {
		a.Name = lnStr(v)
	}
	if v, ok := fields["currency"]; ok {
		a.Currency = strings.ToUpper(lnStr(v))
	}
	if v, ok := fields["provider"]; ok {
		a.Provider = lnStr(v)
	}
	if v, ok := fields["branch"]; ok {
		a.Branch = lnStr(v)
	}
	if v, ok := fields["accountNumber"]; ok {
		a.AccountNumber = lnStr(v)
	}
	if v, ok := fields["description"]; ok {
		a.Description = lnStr(v)
	}
	if v, ok := fields["openingBalance"]; ok {
		a.OpeningBalance = lnFloat(v)
	}
	if v, ok := fields["isActive"]; ok {
		a.IsActive = lnBool(v)
	}
	a.UpdatedBy = &actor.User.ID
	if err := s.DB.Save(a).Error; err != nil {
		return nil, err
	}
	return a, nil
}

func (s *LegacyNodeService) NodeTogglePaymentAccount(actor LegacyActor, id uint) (*models.PaymentAccount, error) {
	a, err := s.NodeGetPaymentAccount(actor, id)
	if err != nil {
		return nil, err
	}
	a.IsActive = !a.IsActive
	a.UpdatedBy = &actor.User.ID
	if err := s.DB.Save(a).Error; err != nil {
		return nil, err
	}
	return a, nil
}

func (s *LegacyNodeService) NodeDeletePaymentAccount(actor LegacyActor, id uint) error {
	a, err := s.NodeGetPaymentAccount(actor, id)
	if err != nil {
		return err
	}
	var n int64
	s.DB.Model(&models.FeePayment{}).Where("school_id = ? AND receiving_account = ? AND is_voided = ?", actor.SchoolID, id, false).Count(&n)
	if n > 0 {
		return ErrConflict
	}
	s.DB.Model(&models.Expense{}).Where("school_id = ? AND account_id = ? AND is_voided = ?", actor.SchoolID, id, false).Count(&n)
	if n > 0 {
		return ErrConflict
	}
	return s.DB.Delete(a).Error
}

func (s *LegacyNodeService) NodeExchangeRates(actor LegacyActor) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	out := []map[string]interface{}{{"currency": "USD", "ratePerUsd": 1.0, "effectiveDate": nil}}
	var r models.ExchangeRate
	if err := s.DB.Where("school_id = ? AND currency = 'SLSH'", actor.SchoolID).
		Order("effective_date DESC, id DESC").First(&r).Error; err == nil {
		out = append(out, map[string]interface{}{"currency": "SLSH", "ratePerUsd": r.RatePerUsd, "effectiveDate": r.EffectiveDate})
	} else {
		out = append(out, map[string]interface{}{"currency": "SLSH", "ratePerUsd": nil, "effectiveDate": nil})
	}
	return out, nil
}

func (s *LegacyNodeService) NodeSaveExchangeRate(actor LegacyActor, fields map[string]interface{}) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	code := strings.ToUpper(strings.TrimSpace(lnStrField(fields, "currency")))
	if code == "" {
		return nil, ErrValidation
	}
	rate := lnFloat(fields["ratePerUsd"])
	if rate <= 0 {
		return nil, ErrValidation
	}
	eff := time.Now()
	if t, ok := lqTimeField(fields, "effectiveDate"); ok {
		eff = t
	}
	if code == "USD" {
		rate = 1
	}
	r := models.ExchangeRate{SchoolID: actor.SchoolID, Currency: code, RatePerUsd: rate, EffectiveDate: eff, CreatedBy: &actor.User.ID}
	if err := s.DB.Create(&r).Error; err != nil {
		return nil, err
	}
	return map[string]interface{}{
		"_id": idStr(r.ID), "currency": r.Currency, "ratePerUsd": r.RatePerUsd,
		"effectiveDate": r.EffectiveDate, "createdBy": idStrPtr(r.CreatedBy),
		"createdAt": r.CreatedAt, "updatedAt": r.UpdatedAt,
	}, nil
}

func (s *LegacyNodeService) CurrencyView(c models.CurrencyConfig) map[string]interface{} {
	var providers []string
	if c.Providers != "" {
		_ = json.Unmarshal([]byte(c.Providers), &providers)
	}
	if providers == nil {
		providers = []string{}
	}
	return map[string]interface{}{
		"_id": idStr(c.ID), "code": c.Code, "name": c.Name, "providers": providers,
		"isActive": c.IsActive, "createdAt": c.CreatedAt, "updatedAt": c.UpdatedAt,
	}
}

func (s *LegacyNodeService) NodeListCurrencies(actor LegacyActor) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var count int64
	s.DB.Model(&models.CurrencyConfig{}).Where("school_id = ?", actor.SchoolID).Count(&count)
	if count == 0 {
		defaults := []models.CurrencyConfig{
			{SchoolID: actor.SchoolID, Code: "SLSH", Name: "Somaliland Shillings", Providers: `["Somaliland Shillings"]`, IsActive: true},
			{SchoolID: actor.SchoolID, Code: "USD", Name: "Dollar", Providers: `["Dollar"]`, IsActive: true},
		}
		if err := s.DB.Create(&defaults).Error; err != nil {
			return nil, err
		}
	}
	var list []models.CurrencyConfig
	if err := s.DB.Where("school_id = ? AND is_active = ?", actor.SchoolID, true).Order("code asc").Find(&list).Error; err != nil {
		return nil, err
	}
	out := make([]map[string]interface{}, 0, len(list))
	for _, c := range list {
		out = append(out, s.CurrencyView(c))
	}
	return out, nil
}

func (s *LegacyNodeService) NodeCreateCurrency(actor LegacyActor, fields map[string]interface{}) (*models.CurrencyConfig, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	code := strings.ToUpper(strings.TrimSpace(lnStrField(fields, "code", "currency")))
	name := lnStrField(fields, "name")
	if code == "" || name == "" {
		return nil, ErrValidation
	}
	var exists int64
	s.DB.Model(&models.CurrencyConfig{}).Where("school_id = ? AND code = ?", actor.SchoolID, code).Count(&exists)
	if exists > 0 {
		return nil, ErrConflict
	}
	providers := []string{}
	if v, ok := fields["providers"]; ok {
		switch x := v.(type) {
		case []interface{}:
			for _, e := range x {
				providers = append(providers, lnStr(e))
			}
		case string:
			if x != "" {
				providers = []string{x}
			}
		}
	}
	pb, _ := json.Marshal(providers)
	c := models.CurrencyConfig{SchoolID: actor.SchoolID, Code: code, Name: name, Providers: string(pb), IsActive: true}
	if err := s.DB.Create(&c).Error; err != nil {
		return nil, err
	}
	return &c, nil
}

var lqExpenseCategories = map[string]bool{
	"Kiro": true, "Koronto": true, "Mushahar": true, "Biyo": true, "Alaab": true, "Kharash Kale": true,
}

func (s *LegacyNodeService) ExpenseView(e models.Expense) map[string]interface{} {
	var account interface{}
	var acc models.PaymentAccount
	if err := s.DB.Where("school_id = ? AND id = ?", e.SchoolID, e.AccountID).First(&acc).Error; err == nil {
		account = map[string]interface{}{"_id": idStr(acc.ID), "name": acc.Name, "currency": acc.Currency}
	} else {
		account = idStr(e.AccountID)
	}
	return map[string]interface{}{
		"_id": idStr(e.ID), "account": account, "currency": e.Currency, "amount": e.Amount,
		"category": e.Category, "date": e.Date, "description": e.Description,
		"isVoided": e.IsVoided, "voidedBy": idStrPtr(e.VoidedBy), "voidNote": e.VoidNote,
		"createdBy": idStrPtr(e.CreatedBy), "createdAt": e.CreatedAt, "updatedAt": e.UpdatedAt,
	}
}

func (s *LegacyNodeService) NodeCreateExpense(actor LegacyActor, fields map[string]interface{}) (*models.Expense, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	accID := lnID(fields, "account", "accountId")
	category := lnStrField(fields, "category")
	amount := lnFloat(fields["amount"])
	if accID == 0 || !lqExpenseCategories[category] || amount <= 0 {
		return nil, ErrValidation
	}
	date := time.Now()
	if t, ok := lqTimeField(fields, "date"); ok {
		date = t
	}
	acc, err := s.NodeGetPaymentAccount(actor, accID)
	if err != nil {
		return nil, ErrValidation
	}
	if !acc.IsActive {
		return nil, ErrValidation
	}
	if s.lqAccountBalance(*acc) < amount {
		return nil, ErrValidation
	}
	e := models.Expense{
		SchoolID: actor.SchoolID, AccountID: accID, Currency: acc.Currency, Amount: amount,
		Category: category, Date: date, Description: lnStrField(fields, "description"),
		CreatedBy: &actor.User.ID,
	}
	if err := s.DB.Create(&e).Error; err != nil {
		return nil, err
	}
	return &e, nil
}

func (s *LegacyNodeService) NodeListExpenses(actor LegacyActor, q map[string]string) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	query := s.DB.Where("school_id = ? AND is_voided = ?", actor.SchoolID, false)
	if q["category"] != "" {
		query = query.Where("category = ?", q["category"])
	}
	if accID := parseIDValue(q["account"]); accID != 0 {
		query = query.Where("account_id = ?", accID)
	}
	if q["startDate"] != "" {
		if t, ok := parseFlexibleDate(q["startDate"]); ok {
			query = query.Where("date >= ?", t)
		}
	}
	if q["endDate"] != "" {
		if t, ok := parseFlexibleDate(q["endDate"]); ok {
			query = query.Where("date <= ?", t.Add(24*time.Hour-time.Second))
		}
	}
	var list []models.Expense
	if err := query.Order("date DESC, id DESC").Find(&list).Error; err != nil {
		return nil, err
	}
	out := []map[string]interface{}{}
	currency := strings.ToUpper(q["currency"])
	search := strings.ToLower(q["search"])
	for _, e := range list {
		v := s.ExpenseView(e)
		if currency != "" && e.Currency != currency {
			continue
		}
		if search != "" {
			accName := ""
			if m, ok := v["account"].(map[string]interface{}); ok {
				accName = lnStr(m["name"])
			}
			hay := strings.ToLower(e.Description + " " + e.Category + " " + accName)
			if !strings.Contains(hay, search) {
				continue
			}
		}
		out = append(out, v)
	}
	return out, nil
}

func (s *LegacyNodeService) NodeUpdateExpense(actor LegacyActor, id uint, fields map[string]interface{}) (*models.Expense, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var e models.Expense
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&e).Error; err != nil {
		return nil, ErrNotFound
	}
	if e.IsVoided {
		return nil, ErrValidation
	}
	accID := e.AccountID
	if v := lnID(fields, "account", "accountId"); v != 0 {
		accID = v
	}
	acc, err := s.NodeGetPaymentAccount(actor, accID)
	if err != nil || !acc.IsActive {
		return nil, ErrValidation
	}
	amount := e.Amount
	if v, ok := fields["amount"]; ok {
		amount = lnFloat(v)
	}
	if amount <= 0 {
		return nil, ErrValidation
	}
	available := s.lqAccountBalance(*acc)
	if e.AccountID == accID {
		available += e.Amount
	}
	if amount > available {
		return nil, ErrValidation
	}
	e.AccountID = accID
	e.Currency = acc.Currency
	e.Amount = amount
	if v, ok := fields["category"]; ok && lqExpenseCategories[lnStr(v)] {
		e.Category = lnStr(v)
	}
	if t, ok := lqTimeField(fields, "date"); ok {
		e.Date = t
	}
	if v, ok := fields["description"]; ok {
		e.Description = lnStr(v)
	}
	if err := s.DB.Save(&e).Error; err != nil {
		return nil, err
	}
	return &e, nil
}

func (s *LegacyNodeService) NodeVoidExpense(actor LegacyActor, id uint, note string) error {
	if err := s.requireSchool(actor); err != nil {
		return err
	}
	var e models.Expense
	if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, id).First(&e).Error; err != nil {
		return ErrNotFound
	}
	if e.IsVoided {
		return ErrValidation
	}
	e.IsVoided = true
	e.VoidedBy = &actor.User.ID
	if note == "" {
		note = "La tirtiray"
	}
	e.VoidNote = note
	return s.DB.Save(&e).Error
}

// ---- Dashboard aggregations ----------------------------------------------------

var lqShiftLabels = map[string]string{
	"gelin-hore": "Gelin hore", "gelin-dambe": "Gelin dambe", "habeen": "Habeen",
}

var lqTaskLabels = map[string]string{
	"sugaya": "Sugaya", "socda": "Socda", "dhamaaday": "Dhamaaday", "la-joojiyey": "La joojiyey", "daahay": "Daahay",
}

func lqResolveDay(dateStr string) (string, error) {
	if dateStr == "" {
		return time.Now().Format("2006-01-02"), nil
	}
	if t, ok := parseFlexibleDate(dateStr); ok {
		return t.Format("2006-01-02"), nil
	}
	return "", ErrValidation
}

func lqResolveShift(shiftStr string) (string, error) {
	s := strings.ToLower(strings.TrimSpace(shiftStr))
	if s == "" || s == "all" || s == "dhamaan" {
		return "", nil
	}
	if _, ok := lqShiftLabels[s]; !ok {
		return "", ErrValidation
	}
	return s, nil
}

func (s *LegacyNodeService) lqClassesForShift(actor LegacyActor, shift string) ([]models.Class, error) {
	q := s.DB.Where("school_id = ?", actor.SchoolID).Order("name asc, id asc")
	if shift != "" {
		q = q.Where("shift = ?", shift)
	}
	var list []models.Class
	err := q.Find(&list).Error
	return list, err
}

func lqShiftLabel(shift string) string {
	if shift == "" {
		return "Aan la qoondeyn"
	}
	if l, ok := lqShiftLabels[shift]; ok {
		return l
	}
	return "Aan la qoondeyn"
}

func (s *LegacyNodeService) lqStudentCountInClass(schoolID, classID uint) int {
	var n int64
	s.DB.Model(&models.Student{}).Where("school_id = ? AND class_id = ?", schoolID, classID).Count(&n)
	return int(n)
}

var lqAttendanceLabels = map[string]string{
	"present": "Xaadir", "absent": "Maqan", "late": "Jaray", "excused": "Fasax",
}

func (s *LegacyNodeService) lqAttendanceSection(actor LegacyActor, classes []models.Class, day string) (map[string]interface{}, map[string]interface{}) {
	summary := map[string]interface{}{"absent": 0, "late": 0, "excused": 0, "present": 0, "recordedClasses": 0}
	classIDs := make([]uint, 0, len(classes))
	classByID := map[uint]models.Class{}
	for _, c := range classes {
		classIDs = append(classIDs, c.ID)
		classByID[c.ID] = c
	}
	students := []map[string]interface{}{}
	if len(classIDs) == 0 {
		return summary, map[string]interface{}{"summary": summary, "students": students, "classes": []map[string]interface{}{}}
	}
	var rows []models.Attendance
	s.DB.Where("school_id = ? AND date = ? AND class_id IN ?", actor.SchoolID, day, classIDs).Find(&rows)
	counts := map[string]int{"present": 0, "absent": 0, "late": 0, "excused": 0}
	recorded := map[uint]bool{}
	for _, r := range rows {
		if _, ok := counts[r.Status]; ok {
			counts[r.Status]++
		}
		if r.ClassID != nil {
			recorded[*r.ClassID] = true
		}
		if r.Status != "absent" && r.Status != "late" {
			continue
		}
		var st models.Student
		_ = s.DB.First(&st, r.StudentID).Error
		cls := classByID[0]
		if r.ClassID != nil {
			cls = classByID[*r.ClassID]
		}
		guardianName := st.GuardianName
		if guardianName == "" {
			parts := []string{}
			if st.FatherNumber != "" {
				parts = append(parts, st.FatherNumber)
			}
			if st.MotherNumber != "" {
				parts = append(parts, st.MotherNumber)
			}
			guardianName = strings.Join(parts, " / ")
		}
		guardianPhone := st.GuardianPhone
		if guardianPhone == "" {
			guardianPhone = st.FatherNumber
		}
		if guardianPhone == "" {
			guardianPhone = st.MotherNumber
		}
		name := st.FullName
		if name == "" {
			name = "Arday la waayay"
		}
		students = append(students, map[string]interface{}{
			"id":           fmt.Sprintf("%d-%d", r.ID, r.StudentID),
			"attendanceId": idStr(r.ID),
			"classId":      idStr(cls.ID), "className": cls.Name, "classLevel": cls.Level,
			"shift": func() interface{} {
				if cls.Shift == "" {
					return nil
				}
				return cls.Shift
			}(),
			"shiftLabel": lqShiftLabel(cls.Shift),
			"studentId":  idStr(st.ID), "code": st.StudentCode, "name": name,
			"guardianName": guardianName, "guardianType": st.GuardianType, "guardianPhone": guardianPhone,
			"status": r.Status, "statusLabel": lqAttendanceLabels[r.Status], "note": r.Note,
		})
	}
	sort.SliceStable(students, func(i, j int) bool {
		if students[i]["status"] != students[j]["status"] {
			return students[i]["status"] == "absent"
		}
		return lnStr(students[i]["name"]) < lnStr(students[j]["name"])
	})
	summary["absent"] = counts["absent"]
	summary["late"] = counts["late"]
	summary["excused"] = counts["excused"]
	summary["present"] = counts["present"]
	summary["recordedClasses"] = len(recorded)
	classViews := make([]map[string]interface{}, 0, len(classes))
	for _, c := range classes {
		classViews = append(classViews, map[string]interface{}{
			"classId": idStr(c.ID), "name": c.Name, "level": c.Level,
			"shift": func() interface{} {
				if c.Shift == "" {
					return nil
				}
				return c.Shift
			}(),
			"shiftLabel":   lqShiftLabel(c.Shift),
			"studentCount": s.lqStudentCountInClass(actor.SchoolID, c.ID),
			"recorded":     recorded[c.ID],
		})
	}
	return summary, map[string]interface{}{"summary": summary, "students": students, "classes": classViews}
}

func (s *LegacyNodeService) lqClassWork(actor LegacyActor, classes []models.Class, day string) (map[string]interface{}, []map[string]interface{}) {
	summary := map[string]interface{}{"completed": 0, "incomplete": 0, "totalClasses": 0}
	if len(classes) == 0 {
		return summary, []map[string]interface{}{}
	}
	classIDs := make([]uint, 0, len(classes))
	for _, c := range classes {
		classIDs = append(classIDs, c.ID)
	}
	dayStart, _ := parseFlexibleDate(day)
	dayEnd := dayStart.Add(24 * time.Hour)
	doneSet := func(ids []uint) map[uint]bool {
		m := map[uint]bool{}
		for _, id := range ids {
			m[id] = true
		}
		return m
	}
	var attRows []models.Attendance
	s.DB.Where("school_id = ? AND date = ? AND class_id IN ?", actor.SchoolID, day, classIDs).Find(&attRows)
	attDone := map[uint]bool{}
	for _, r := range attRows {
		if r.ClassID != nil {
			attDone[*r.ClassID] = true
		}
	}
	var dqRows []models.DailyQuranRecord
	s.DB.Where("school_id = ? AND class_id IN ? AND date >= ? AND date < ?", actor.SchoolID, classIDs, dayStart, dayEnd).Find(&dqRows)
	quranDone := map[uint]bool{}
	for _, r := range dqRows {
		if r.ClassID != nil {
			quranDone[*r.ClassID] = true
		}
	}
	var hgRows []models.HigaadRecord
	s.DB.Where("school_id = ? AND class_id IN ? AND date >= ? AND date < ?", actor.SchoolID, classIDs, dayStart, dayEnd).Find(&hgRows)
	higaadDone := map[uint]bool{}
	for _, r := range hgRows {
		higaadDone[r.ClassID] = true
	}
	var halaqas []models.Halaqa
	s.DB.Where("school_id = ? AND class_id IN ?", actor.SchoolID, classIDs).Find(&halaqas)
	halaqaClass := map[uint]uint{}
	halaqaClasses := map[uint]bool{}
	halaqaIDs := []uint{}
	for _, h := range halaqas {
		halaqaIDs = append(halaqaIDs, h.ID)
		if h.ClassID != nil {
			halaqaClass[h.ID] = *h.ClassID
			var n int64
			s.DB.Model(&models.HalaqaStudent{}).Where("halaqa_id = ?", h.ID).Count(&n)
			if n > 0 {
				halaqaClasses[*h.ClassID] = true
			}
		}
	}
	subcisDone := map[uint]bool{}
	if len(halaqaIDs) > 0 {
		var lessonRows []models.LessonRecord
		s.DB.Where("school_id = ? AND type = 'subcis' AND halaqa_id IN ? AND date >= ? AND date < ?", actor.SchoolID, halaqaIDs, dayStart, dayEnd).Find(&lessonRows)
		for _, r := range lessonRows {
			if r.HalaqaID != nil {
				if cid, ok := halaqaClass[*r.HalaqaID]; ok {
					subcisDone[cid] = true
				}
			} else if r.ClassID != nil {
				subcisDone[*r.ClassID] = true
			}
		}
	}
	var studs []models.Student
	s.DB.Where("school_id = ? AND class_id IN ?", actor.SchoolID, classIDs).Find(&studs)
	quranClasses := map[uint]bool{}
	higaadClasses := map[uint]bool{}
	for _, st := range studs {
		if st.ClassID == nil {
			continue
		}
		if st.EducationCategory == "HIGAAD" {
			higaadClasses[*st.ClassID] = true
		} else {
			quranClasses[*st.ClassID] = true
		}
	}
	_ = doneSet
	work := make([]map[string]interface{}, 0, len(classes))
	completed := 0
	for _, cls := range classes {
		modules := []map[string]interface{}{{"key": "attendance", "label": "Xaadiriska"}}
		if quranClasses[cls.ID] {
			modules = append(modules, map[string]interface{}{"key": "quran", "label": "Cashar maalinle"})
		}
		if halaqaClasses[cls.ID] {
			modules = append(modules, map[string]interface{}{"key": "subcis", "label": "Subcis"})
		}
		if higaadClasses[cls.ID] {
			modules = append(modules, map[string]interface{}{"key": "higaad", "label": "Hingaad"})
		}
		completedKeys := []string{}
		missing := []map[string]interface{}{}
		isDone := func(key string) bool {
			switch key {
			case "attendance":
				return attDone[cls.ID]
			case "quran":
				return quranDone[cls.ID]
			case "subcis":
				return subcisDone[cls.ID]
			case "higaad":
				return higaadDone[cls.ID]
			}
			return true
		}
		for _, m := range modules {
			if isDone(lnStr(m["key"])) {
				completedKeys = append(completedKeys, lnStr(m["key"]))
			} else {
				missing = append(missing, m)
			}
		}
		isComplete := len(missing) == 0
		if isComplete {
			completed++
		}
		work = append(work, map[string]interface{}{
			"classId": idStr(cls.ID), "name": cls.Name, "level": cls.Level,
			"shift": func() interface{} {
				if cls.Shift == "" {
					return nil
				}
				return cls.Shift
			}(),
			"shiftLabel":          lqShiftLabel(cls.Shift),
			"studentCount":        s.lqStudentCountInClass(actor.SchoolID, cls.ID),
			"modules":             modules,
			"missingModules":      missing,
			"completedModuleKeys": completedKeys,
			"isComplete":          isComplete,
		})
	}
	summary["completed"] = completed
	summary["incomplete"] = len(work) - completed
	summary["totalClasses"] = len(work)
	return summary, work
}

func (s *LegacyNodeService) lqTaskCounts(actor LegacyActor) (map[string]int, int) {
	var tasks []models.Task
	s.DB.Where("school_id = ?", actor.SchoolID).Find(&tasks)
	counts := map[string]int{"sugaya": 0, "socda": 0, "dhamaaday": 0, "la-joojiyey": 0}
	overdue := 0
	now := time.Now()
	for _, t := range tasks {
		if _, ok := counts[t.Status]; ok {
			counts[t.Status]++
		}
		if (t.Status == "sugaya" || t.Status == "socda") &&
			t.DueDate.Add(24*time.Hour).Truncate(24*time.Hour).Before(now.Truncate(24*time.Hour)) {
			overdue++
		}
	}
	return counts, overdue
}

func (s *LegacyNodeService) NodeDashboardOverview(actor LegacyActor, dateStr, shiftStr string) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	day, err := lqResolveDay(dateStr)
	if err != nil {
		return nil, err
	}
	shift, err := lqResolveShift(shiftStr)
	if err != nil {
		return nil, err
	}
	classes, err := s.lqClassesForShift(actor, shift)
	if err != nil {
		return nil, err
	}
	_, attSection := s.lqAttendanceSection(actor, classes, day)
	workSummary, work := s.lqClassWork(actor, classes, day)
	counts, overdueCount := s.lqTaskCounts(actor)

	// Overdue preview (5 soonest).
	var overdueTasks []models.Task
	s.DB.Where("school_id = ? AND status IN ?", actor.SchoolID, []string{"sugaya", "socda"}).
		Order("due_date asc").Find(&overdueTasks)
	preview := []map[string]interface{}{}
	nowDay := time.Now().Truncate(24 * time.Hour)
	for _, t := range overdueTasks {
		if len(preview) >= 5 {
			break
		}
		if !t.DueDate.Add(24 * time.Hour).Truncate(24 * time.Hour).Before(nowDay) {
			continue
		}
		planTitle := ""
		var plan models.TaskPlan
		if err := s.DB.First(&plan, t.PlanID).Error; err == nil {
			planTitle = plan.Title
		}
		preview = append(preview, map[string]interface{}{
			"_id": idStr(t.ID), "title": t.Title, "plan": planTitle,
			"dueDate": t.DueDate, "status": t.Status, "statusLabel": lqTaskLabels[t.Status],
		})
	}
	attSummary := attSection["summary"].(map[string]interface{})
	attStudents := attSection["students"].([]map[string]interface{})
	previewStudents := attStudents
	if len(previewStudents) > 25 {
		previewStudents = previewStudents[:25]
	}
	progress := 0
	if total := workSummary["totalClasses"].(int); total > 0 {
		progress = int(math.Round(float64(workSummary["completed"].(int)) / float64(total) * 100))
	}
	shiftOut := shift
	if shiftOut == "" {
		shiftOut = "all"
	}
	shiftLabel := "Dhamaan"
	if shift != "" {
		shiftLabel = lqShiftLabels[shift]
	}
	totalTasks := counts["sugaya"] + counts["socda"] + counts["dhamaaday"] + counts["la-joojiyey"]
	return map[string]interface{}{
		"date": day, "shift": shiftOut, "shiftLabel": shiftLabel,
		"cards": map[string]interface{}{
			"actionableTasks": counts["sugaya"] + counts["socda"],
			"overdueTasks":    overdueCount,
			"classes":         len(classes),
			"absentStudents":  attSummary["absent"],
			"classWork": map[string]interface{}{
				"completed": workSummary["completed"], "incomplete": workSummary["incomplete"],
				"totalClasses": workSummary["totalClasses"], "progress": progress,
			},
		},
		"taskStats": map[string]interface{}{
			"sugaya": counts["sugaya"], "socda": counts["socda"], "dhamaaday": counts["dhamaaday"],
			"la-joojiyey": counts["la-joojiyey"], "daahay": overdueCount, "total": totalTasks,
		},
		"labels": lqTaskLabels,
		"attendance": map[string]interface{}{
			"summary": attSummary, "classes": attSection["classes"],
			"students": previewStudents, "totalRows": len(attStudents),
		},
		"classWork":      map[string]interface{}{"summary": workSummary, "classes": work},
		"overduePreview": preview,
	}, nil
}

func (s *LegacyNodeService) NodeDashboardAttendance(actor LegacyActor, dateStr, shiftStr, status string) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	day, err := lqResolveDay(dateStr)
	if err != nil {
		return nil, err
	}
	shift, err := lqResolveShift(shiftStr)
	if err != nil {
		return nil, err
	}
	classes, err := s.lqClassesForShift(actor, shift)
	if err != nil {
		return nil, err
	}
	_, section := s.lqAttendanceSection(actor, classes, day)
	students := section["students"].([]map[string]interface{})
	valid := map[string]bool{"absent": true, "late": true, "excused": true, "present": true}
	if valid[status] {
		filtered := []map[string]interface{}{}
		for _, st := range students {
			if st["status"] == status {
				filtered = append(filtered, st)
			}
		}
		students = filtered
	}
	shiftOut := shift
	if shiftOut == "" {
		shiftOut = "all"
	}
	shiftLabel := "Dhamaan"
	if shift != "" {
		shiftLabel = lqShiftLabels[shift]
	}
	return map[string]interface{}{
		"date": day, "shift": shiftOut, "shiftLabel": shiftLabel,
		"summary": section["summary"], "classes": section["classes"], "students": students,
	}, nil
}

func (s *LegacyNodeService) NodeDashboardClassWork(actor LegacyActor, dateStr, shiftStr string) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	day, err := lqResolveDay(dateStr)
	if err != nil {
		return nil, err
	}
	shift, err := lqResolveShift(shiftStr)
	if err != nil {
		return nil, err
	}
	classes, err := s.lqClassesForShift(actor, shift)
	if err != nil {
		return nil, err
	}
	summary, work := s.lqClassWork(actor, classes, day)
	shiftOut := shift
	if shiftOut == "" {
		shiftOut = "all"
	}
	shiftLabel := "Dhamaan"
	if shift != "" {
		shiftLabel = lqShiftLabels[shift]
	}
	return map[string]interface{}{
		"date": day, "shift": shiftOut, "shiftLabel": shiftLabel,
		"summary": summary, "classes": work,
	}, nil
}

func (s *LegacyNodeService) lqDebtRows(actor LegacyActor, month, year int) []map[string]interface{} {
	rows := []map[string]interface{}{}
	dedupe := map[string]bool{}
	push := func(source string, feeID uint, st *models.Student, cls *models.Class, amount, paidAmount float64, dueDate *time.Time, paid bool) {
		if st == nil || st.ID == 0 {
			return
		}
		if !st.IsActive || st.Status == "inactive" {
			return
		}
		if st.MonthlyFeeExempt {
			return
		}
		paidClamped := paidAmount
		if paidClamped > amount {
			paidClamped = amount
		}
		if paidClamped < 0 {
			paidClamped = 0
		}
		if paid && paidClamped == 0 {
			paidClamped = amount
		}
		remaining := amount - paidClamped
		if remaining <= 0 {
			return
		}
		key := fmt.Sprintf("%d:%d:%d", st.ID, month, year)
		if source == "family-fee" && dedupe[key] {
			return
		}
		dedupe[key] = true
		className, classLevel, classID := "", "", interface{}(nil)
		if cls != nil && cls.ID != 0 {
			className, classLevel, classID = cls.Name, cls.Level, idStr(cls.ID)
		}
		status := "unpaid"
		statusLabel := "Lama bixin"
		if paidClamped > 0 {
			status = "partial"
			statusLabel = "Qayb ahaan"
		}
		guardianPhone := st.GuardianPhone
		if guardianPhone == "" {
			guardianPhone = st.FatherNumber
		}
		if guardianPhone == "" {
			guardianPhone = st.MotherNumber
		}
		rows = append(rows, map[string]interface{}{
			"id": idStr(feeID), "source": source, "studentId": idStr(st.ID),
			"code": st.StudentCode, "studentName": st.FullName,
			"className": className, "classLevel": classLevel, "classId": classID,
			"month": month, "year": year, "amount": amount, "paidAmount": paidClamped,
			"remaining": remaining, "balance": remaining,
			"status": status, "statusLabel": statusLabel,
			"paid": paid, "isVoided": false, "dueDate": dueDate,
			"guardianName": st.GuardianName, "guardianType": st.GuardianType, "guardianPhone": guardianPhone,
		})
	}
	var fees []models.FeeRecord
	q := s.DB.Where("school_id = ? AND is_voided = ?", actor.SchoolID, false)
	if month > 0 && year > 0 {
		q = q.Where("month = ? AND year = ?", month, year)
	}
	q.Find(&fees)
	for _, f := range fees {
		var st models.Student
		if err := s.DB.Where("school_id = ? AND id = ?", actor.SchoolID, f.StudentID).First(&st).Error; err != nil {
			continue
		}
		var cls *models.Class
		if f.ClassID != nil {
			var c models.Class
			if err := s.DB.First(&c, *f.ClassID).Error; err == nil {
				cls = &c
			}
		}
		if cls == nil && st.ClassID != nil {
			var c models.Class
			if err := s.DB.First(&c, *st.ClassID).Error; err == nil {
				cls = &c
			}
		}
		paidAmt := f.PaidAmount
		push("fee", f.ID, &st, cls, f.Amount, paidAmt, f.DueDate, f.Paid)
	}
	var fams []models.FamilyFee
	fq := s.DB.Where("school_id = ?", actor.SchoolID)
	if month > 0 && year > 0 {
		fq = fq.Where("month = ? AND year = ?", month, year)
	}
	fq.Find(&fams)
	for _, ff := range fams {
		var links []models.FamilyFeeStudent
		s.DB.Where("family_fee_id = ?", ff.ID).Find(&links)
		for _, l := range links {
			var st models.Student
			if err := s.DB.First(&st, l.StudentID).Error; err != nil {
				continue
			}
			var cls *models.Class
			if st.ClassID != nil {
				var c models.Class
				if err := s.DB.First(&c, *st.ClassID).Error; err == nil {
					cls = &c
				}
			}
			push("family-fee", ff.ID, &st, cls, ff.TotalAmount, ff.PaidAmount, ff.DueDate, ff.Paid)
		}
	}
	return rows
}

func (s *LegacyNodeService) NodeDashboardMonthlyFees(actor LegacyActor) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	now := time.Now()
	month, year := int(now.Month()), now.Year()
	rows := s.lqDebtRows(actor, month, year)
	sort.SliceStable(rows, func(i, j int) bool {
		return lnFloat(rows[i]["remaining"]) > lnFloat(rows[j]["remaining"])
	})
	total := 0.0
	partial, unpaid := 0, 0
	for _, r := range rows {
		total += lnFloat(r["remaining"])
		if r["status"] == "partial" {
			partial++
		} else {
			unpaid++
		}
	}
	return map[string]interface{}{
		"month": month, "year": year,
		"periodLabel": time.Date(year, time.Month(month), 1, 0, 0, 0, 0, time.Local).Format("January 2006"),
		"summary": map[string]interface{}{
			"debtors": len(rows), "totalOutstanding": lqRound2(total),
			"partialPayments": partial, "fullyUnpaid": unpaid,
		},
		"fees": rows,
	}, nil
}

func (s *LegacyNodeService) NodeShiftSummary(actor LegacyActor) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	var classes []models.Class
	s.DB.Where("school_id = ?", actor.SchoolID).Order("name asc").Find(&classes)
	buckets := map[string][]map[string]interface{}{
		"gelin-hore": {}, "gelin-dambe": {}, "habeen": {}, "unassigned": {},
	}
	for _, c := range classes {
		b := "unassigned"
		if _, ok := buckets[c.Shift]; ok && c.Shift != "" {
			b = c.Shift
		}
		buckets[b] = append(buckets[b], map[string]interface{}{
			"classId": idStr(c.ID), "name": c.Name, "level": c.Level,
			"studentCount": s.lqStudentCountInClass(actor.SchoolID, c.ID),
		})
	}
	return map[string]interface{}{"total": len(classes), "labels": lqShiftLabels, "buckets": buckets}, nil
}

// ---- Finance dashboard + debt report -------------------------------------------

func (s *LegacyNodeService) NodeFinanceDashboard(actor LegacyActor, month, year int, classID uint) (map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	if month == 0 || year == 0 {
		now := time.Now()
		month, year = int(now.Month()), now.Year()
	}
	rate := s.lqSlshRate(actor.SchoolID)
	toBase := func(amount float64, currency string) float64 {
		v := s.lqToBaseUsd(amount, currency, rate)
		if v == nil {
			return 0
		}
		return v.(float64)
	}
	feeQ := s.DB.Where("school_id = ? AND month = ? AND year = ? AND is_voided = ?", actor.SchoolID, month, year, false)
	if classID != 0 {
		feeQ = feeQ.Where("class_id = ?", classID)
	}
	var fees []models.FeeRecord
	feeQ.Find(&fees)

	payQ := s.DB.Where("school_id = ? AND is_voided = ?", actor.SchoolID, false)
	if classID != 0 {
		var ids []uint
		s.DB.Model(&models.Student{}).Where("school_id = ? AND class_id = ?", actor.SchoolID, classID).Pluck("id", &ids)
		payQ = payQ.Where("student_id IN ?", ids)
	}
	var payments []models.FeePayment
	payQ.Find(&payments)
	inMonth := func(t time.Time) bool { return int(t.Month()) == month && t.Year() == year }

	expected, outstanding, unpaid, partial := 0.0, 0.0, 0.0, 0.0
	expectedStudents := map[uint]bool{}
	outstandingStudents := map[uint]bool{}
	unpaidStudents := map[uint]bool{}
	partialStudents := map[uint]bool{}
	for _, f := range fees {
		paidAmt := f.PaidAmount
		if f.Paid && paidAmt == 0 {
			paidAmt = f.Amount
		}
		remaining := f.Amount - paidAmt
		expected += toBase(f.Amount, f.Currency)
		expectedStudents[f.StudentID] = true
		if remaining > 0.0001 {
			outstanding += toBase(remaining, f.Currency)
			outstandingStudents[f.StudentID] = true
		}
		if paidAmt <= 0.0001 {
			unpaid += toBase(f.Amount, f.Currency)
			unpaidStudents[f.StudentID] = true
		}
		if paidAmt > 0.0001 && remaining > 0.0001 {
			partial += toBase(remaining, f.Currency)
			partialStudents[f.StudentID] = true
		}
	}
	received := 0.0
	receivedStudents := map[uint]bool{}
	for _, p := range payments {
		if !inMonth(p.Date) {
			continue
		}
		received += p.AmountUsd
		receivedStudents[p.StudentID] = true
	}
	var waivedStudents int64
	s.DB.Model(&models.Student{}).Where("school_id = ? AND monthly_fee_exempt = ?", actor.SchoolID, true).Count(&waivedStudents)
	var expenses []models.Expense
	s.DB.Where("school_id = ? AND is_voided = ?", actor.SchoolID, false).Find(&expenses)
	expensesBase := 0.0
	expCount := 0
	for _, e := range expenses {
		if !inMonth(e.Date) {
			continue
		}
		expensesBase += toBase(e.Amount, e.Currency)
		expCount++
	}
	var rateVal interface{}
	if rate != nil {
		rateVal = *rate
	}
	var classOut interface{}
	if classID != 0 {
		classOut = idStr(classID)
	}
	return map[string]interface{}{
		"success": true, "month": month, "year": year, "classId": classOut,
		"baseCurrency": "USD", "ratePerUsd": rateVal,
		"cards": map[string]interface{}{
			"expected":    map[string]interface{}{"amount": lqRound2(expected), "students": len(expectedStudents)},
			"received":    map[string]interface{}{"amount": lqRound2(received), "students": len(receivedStudents)},
			"expenses":    map[string]interface{}{"amount": lqRound2(expensesBase), "students": expCount},
			"waived":      map[string]interface{}{"amount": 0.0, "students": int(waivedStudents)},
			"outstanding": map[string]interface{}{"amount": lqRound2(outstanding), "students": len(outstandingStudents)},
			"discounts":   map[string]interface{}{"amount": 0.0, "students": 0},
			"unpaid":      map[string]interface{}{"amount": lqRound2(unpaid), "students": len(unpaidStudents)},
			"partial":     map[string]interface{}{"amount": lqRound2(partial), "students": len(partialStudents)},
		},
	}, nil
}

func (s *LegacyNodeService) NodeDebtReportRecords(actor LegacyActor) ([]map[string]interface{}, error) {
	if err := s.requireSchool(actor); err != nil {
		return nil, err
	}
	// All months: individual fees first, family-fee fallbacks deduped per student-month.
	var fees []models.FeeRecord
	s.DB.Where("school_id = ? AND is_voided = ?", actor.SchoolID, false).Find(&fees)
	feeKeys := map[string]bool{}
	records := []map[string]interface{}{}
	for _, f := range fees {
		feeKeys[fmt.Sprintf("%d:%d:%d", f.StudentID, f.Month, f.Year)] = true
		var st models.Student
		_ = s.DB.First(&st, f.StudentID).Error
		paidAmt := f.PaidAmount
		if paidAmt == 0 && f.Paid {
			paidAmt = f.Amount
		}
		balance := f.Amount - paidAmt
		if balance < 0 {
			balance = 0
		}
		var classVal interface{} = idStrPtr(f.ClassID)
		if st.ClassID != nil && f.ClassID == nil {
			classVal = idStr(*st.ClassID)
		}
		stu := map[string]interface{}{"_id": idStr(st.ID), "fullname": st.FullName, "studentId": st.StudentCode, "guardianName": st.GuardianName, "guardianPhone": st.GuardianPhone}
		if st.ClassID != nil {
			stu["class"] = idStr(*st.ClassID)
		}
		records = append(records, map[string]interface{}{
			"_id": idStr(f.ID), "source": "fee", "student": stu, "class": classVal,
			"month": f.Month, "year": f.Year, "amount": f.Amount, "paidAmount": paidAmt,
			"balance": balance, "paid": balance == 0, "dueDate": f.DueDate, "paidDate": f.PaidDate,
			"note": f.Note,
		})
	}
	var fams []models.FamilyFee
	s.DB.Where("school_id = ?", actor.SchoolID).Find(&fams)
	for _, ff := range fams {
		var links []models.FamilyFeeStudent
		s.DB.Where("family_fee_id = ?", ff.ID).Find(&links)
		for _, l := range links {
			if feeKeys[fmt.Sprintf("%d:%d:%d", l.StudentID, ff.Month, ff.Year)] {
				continue
			}
			var st models.Student
			if err := s.DB.First(&st, l.StudentID).Error; err != nil {
				continue
			}
			balance := ff.TotalAmount - ff.PaidAmount
			if balance < 0 {
				balance = 0
			}
			stu := map[string]interface{}{"_id": idStr(st.ID), "fullname": st.FullName, "studentId": st.StudentCode, "guardianName": st.GuardianName, "guardianPhone": st.GuardianPhone}
			if st.ClassID != nil {
				stu["class"] = idStr(*st.ClassID)
			}
			records = append(records, map[string]interface{}{
				"_id": idStr(ff.ID), "source": "family-fee", "student": stu, "class": idStrPtr(st.ClassID),
				"month": ff.Month, "year": ff.Year, "amount": ff.TotalAmount, "paidAmount": ff.PaidAmount,
				"balance": balance, "paid": balance == 0, "dueDate": ff.DueDate, "paidDate": ff.PaidDate,
				"note": ff.Note,
			})
		}
	}
	return records, nil
}
