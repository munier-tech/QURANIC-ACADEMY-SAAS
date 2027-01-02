package main

import (
	"fmt"
	"testing"

	"quranic-academy/database"
	"quranic-academy/models"
	"quranic-academy/utils"
)

// TestTeacherOnlyRegistration enforces the one-owner rule: a school has a
// single school_owner (created only via platform-approved registration).
// The school's user-registration interface can create teachers only, only
// the owner can call it, the school always comes from the owner's record,
// and privileged role requests/public signup/promotion are rejected.
func TestTeacherOnlyRegistration(t *testing.T) {
	a := setup(t)
	ownerToken, _ := a.registerAndApprove(t, "regowner", "regowner@test.so", "Reg School")
	_, ownerLogin := a.login(t, "regowner", "Passw0rd123")
	owner := ownerLogin["user"].(map[string]interface{})
	ownerSchoolID := owner["schoolId"].(float64)

	// Pro keeps this test focused on cross-school overrides instead of the Free one-teacher cap.
	admin, _ := a.login(t, "superadmin", "AdminPass123")
	a.assignPlan(t, admin, a.schoolID(t, ownerToken), a.planByCode(t, admin, "pro")["id"].(float64))

	// 1. Owner registers a teacher without any role field.
	code, res := a.do(t, "POST", "/api/auth/signUp", ownerToken, map[string]interface{}{
		"username": "regteacher", "email": "regteacher@test.so", "password": "Passw0rd123",
	})
	if code != 201 {
		t.Fatalf("owner creates teacher (no role field): %d %v", code, res)
	}
	created := res["user"].(map[string]interface{})
	if created["role"] != "teacher" {
		t.Fatalf("created user role: want teacher got %v", created["role"])
	}
	teacherID := fmt.Sprintf("%v", created["_id"])

	// The new account logs in as a teacher of the owner's school, and a
	// Teacher profile exists for it.
	teacherToken, td := a.login(t, "regteacher", "Passw0rd123")
	tu := td["user"].(map[string]interface{})
	if tu["role"] != "teacher" || tu["schoolId"].(float64) != ownerSchoolID {
		t.Fatalf("teacher login identity: %v", tu)
	}
	var profCount int64
	a.db.Model(&models.Teacher{}).Where("school_id = ? AND email = ?", uint(ownerSchoolID), "regteacher@test.so").Count(&profCount)
	if profCount != 1 {
		t.Fatalf("teacher profile count: want 1 got %d", profCount)
	}

	// 2. Owner cannot register another admin: every privileged role is
	// rejected and no usable account is created.
	for _, role := range []string{"super_admin", "admin", "school_owner", "school_admin", "platform_super_admin"} {
		uname := "bad" + role
		code, _ := a.do(t, "POST", "/api/auth/signUp", ownerToken, map[string]interface{}{
			"username": uname, "email": uname + "@test.so", "password": "Passw0rd123", "role": role,
		})
		if code == 201 {
			t.Fatalf("privileged role %q must be rejected, got 201", role)
		}
		code, _ = a.do(t, "POST", "/api/v1/auth/login", "", map[string]interface{}{"login": uname, "password": "Passw0rd123"})
		if code == 200 {
			t.Fatalf("account with privileged role %q must not exist/login", role)
		}
	}

	// 3. Public signup cannot create teacher or admin accounts.
	for _, role := range []string{"teacher", "super_admin"} {
		uname := "pub" + role
		code, _ := a.do(t, "POST", "/api/auth/signUp", "", map[string]interface{}{
			"username": uname, "email": uname + "@test.so", "password": "Passw0rd123", "role": role,
		})
		if code != 403 {
			t.Fatalf("public signup role %q: want 403 got %d", role, code)
		}
	}

	// A school_admin fixture (direct DB insert) also cannot register users:
	// creation is exclusive to the single school_owner.
	adminRoleID, err := database.RoleIDByName(a.db, models.RoleSchoolAdmin)
	if err != nil {
		t.Fatal(err)
	}
	hash, _ := utils.HashPassword("Passw0rd123")
	sid := uint(ownerSchoolID)
	sa := models.User{
		FullName: "Second Admin", Username: "regadmin", Email: "regadmin@test.so",
		PasswordHash: hash, RoleID: adminRoleID, SchoolID: &sid, AccountStatus: models.AccountActive,
	}
	if err := a.db.Create(&sa).Error; err != nil {
		t.Fatal(err)
	}
	saToken, _ := a.login(t, "regadmin", "Passw0rd123")
	code, _ = a.do(t, "POST", "/api/auth/signUp", saToken, map[string]interface{}{
		"username": "sateacher", "email": "sateacher@test.so", "password": "Passw0rd123", "role": "teacher",
	})
	if code != 403 {
		t.Fatalf("school_admin creating teacher via signUp: want 403 got %d", code)
	}
	code, _ = a.do(t, "POST", "/api/v1/school/teachers", saToken, map[string]interface{}{
		"fullName": "SA Teacher", "username": "sateacher2", "email": "sateacher2@test.so",
		"phoneNumber": "+252612345679", "password": "Passw0rd123", "subject": "Quran",
	})
	if code != 403 {
		t.Fatalf("school_admin creating teacher via platform endpoint: want 403 got %d", code)
	}

	// 4. A teacher cannot register users through either interface.
	code, _ = a.do(t, "POST", "/api/auth/signUp", teacherToken, map[string]interface{}{
		"username": "tcreated", "email": "tcreated@test.so", "password": "Passw0rd123", "role": "teacher",
	})
	if code != 403 {
		t.Fatalf("teacher creating user via signUp: want 403 got %d", code)
	}
	code, _ = a.do(t, "POST", "/api/v1/school/teachers", teacherToken, map[string]interface{}{
		"fullName": "T Created", "username": "tcreated2", "email": "tcreated2@test.so",
		"phoneNumber": "+252612345679", "password": "Passw0rd123", "subject": "Quran",
	})
	if code != 403 {
		t.Fatalf("teacher creating user via platform endpoint: want 403 got %d", code)
	}

	// 5. Platform super admin (no school) cannot use school registration.
	adminToken, _ := a.login(t, "superadmin", "AdminPass123")
	code, _ = a.do(t, "POST", "/api/auth/signUp", adminToken, map[string]interface{}{
		"username": "platcreated", "email": "platcreated@test.so", "password": "Passw0rd123", "role": "teacher",
	})
	if code != 403 {
		t.Fatalf("platform admin creating school user: want 403 got %d", code)
	}

	// 6. Promotion via user update is rejected; role stays teacher.
	code, _ = a.do(t, "PUT", "/api/auth/update/"+teacherID, ownerToken, map[string]interface{}{
		"role": "super_admin",
	})
	if code == 200 {
		t.Fatalf("promotion via update must be rejected, got 200")
	}
	_, td2 := a.login(t, "regteacher", "Passw0rd123")
	if td2["user"].(map[string]interface{})["role"] != "teacher" {
		t.Fatalf("teacher role changed after promotion attempt: %v", td2["user"])
	}

	// 7. Client-supplied schoolId cannot cross schools: the account lands
	// in the owner's school regardless.
	_, _ = a.registerAndApprove(t, "regownerb", "regownerb@test.so", "Reg School B")
	_, ownerBLogin := a.login(t, "regownerb", "Passw0rd123")
	schoolB := uint(ownerBLogin["user"].(map[string]interface{})["schoolId"].(float64))
	code, _ = a.do(t, "POST", "/api/auth/signUp", ownerToken, map[string]interface{}{
		"username": "xschool", "email": "xschool@test.so", "password": "Passw0rd123",
		"role": "teacher", "schoolId": float64(schoolB),
	})
	if code != 201 {
		t.Fatalf("owner creates teacher with foreign schoolId field: %d", code)
	}
	_, xd := a.login(t, "xschool", "Passw0rd123")
	if xd["user"].(map[string]interface{})["schoolId"].(float64) != ownerSchoolID {
		t.Fatalf("cross-school override: teacher school = %v, want owner school %v", xd["user"], ownerSchoolID)
	}

	// 8. The school still has exactly one school_owner.
	var owners int64
	a.db.Table("users").Joins("JOIN roles ON roles.id = users.role_id").
		Where("users.school_id = ? AND roles.name = ?", sid, models.RoleSchoolOwner).Count(&owners)
	if owners != 1 {
		t.Fatalf("school_owner count: want 1 got %d", owners)
	}
}
