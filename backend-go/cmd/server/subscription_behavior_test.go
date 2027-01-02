package main

import (
	"fmt"
	"strings"
	"testing"
)

func TestUserManagementAndPermissions(t *testing.T) {
	a := setup(t)
	owner, _ := a.registerAndApprove(t, "mgowner", "mgowner@test.so", "Mg School")
	admin, _ := a.login(t, "superadmin", "AdminPass123")
	a.assignPlan(t, admin, a.schoolID(t, owner), a.planByCode(t, admin, "pro")["id"].(float64))
	_, teacherUserID := a.createTeacherWithUser(t, owner, "mgteacher", "mgteacher@test.so")
	admin1ID := a.createAdmin(t, owner, "mgadmin1", "mgadmin1@test.so")
	_ = admin1ID
	admin2ID := a.createAdmin(t, owner, "mgadmin2", "mgadmin2@test.so")

	_, ownerLogin := a.login(t, "mgowner", testPassword)
	ownerID := ownerLogin["user"].(map[string]interface{})["id"].(float64)
	teacherToken, _ := a.login(t, "mgteacher", testTeacherPassword)
	admin1Token, _ := a.login(t, "mgadmin1", testPassword)

	// Teachers cannot manage the directory at all.
	code, _ := a.do(t, "GET", "/api/v1/school/users", teacherToken, nil)
	if code != 403 {
		t.Fatalf("teacher list users: want 403 got %d", code)
	}
	code, _ = a.do(t, "POST", "/api/v1/school/users", teacherToken, map[string]interface{}{
		"fullName": "Nope", "username": "nopeteacher", "email": "nopeteacher@test.so",
		"password": testPassword, "role": "teacher",
	})
	if code != 401 && code != 403 {
		t.Fatalf("deactivated teacher login: want 401/403 got %d", code)
	}

	// An additional administrator can update teachers, but not roles or admins.
	code, res := a.do(t, "PATCH", fmt.Sprintf("/api/v1/school/users/%.0f", teacherUserID), admin1Token, map[string]interface{}{
		"fullName": "Admin Updated Teacher", "email": "adminupdated@test.so",
		"phoneNumber": "+252612345677",
	})
	if code != 200 {
		t.Fatalf("admin update teacher: %d %v", code, res)
	}
	if got := a.userByID(t, admin1Token, teacherUserID)["fullName"]; got != "Admin Updated Teacher" {
		t.Fatalf("teacher not updated: %v", got)
	}
	code, res = a.do(t, "POST", "/api/v1/school/users", admin1Token, map[string]interface{}{
		"fullName": "Admin Attempt", "username": "mgadminx", "email": "mgadminx@test.so",
		"password": testPassword, "role": "school_administrator",
	})
	if code != 403 {
		t.Fatalf("admin create admin: want 403 got %d %v", code, res)
	}
	code, _ = a.do(t, "PATCH", fmt.Sprintf("/api/v1/school/users/%.0f", ownerID), admin1Token, map[string]interface{}{"fullName": "Hijacked"})
	if code != 403 {
		t.Fatalf("admin update owner: want 403 got %d", code)
	}
	code, _ = a.do(t, "PATCH", fmt.Sprintf("/api/v1/school/users/%.0f", admin2ID), admin1Token, map[string]interface{}{"fullName": "Hijacked"})
	if code != 403 {
		t.Fatalf("admin update admin: want 403 got %d", code)
	}
	code, _ = a.do(t, "DELETE", fmt.Sprintf("/api/v1/school/users/%.0f", admin2ID), admin1Token, nil)
	if code != 403 {
		t.Fatalf("admin delete admin: want 403 got %d", code)
	}

	// Admins may deactivate teachers, and the suspended account cannot log in.
	code, res = a.do(t, "DELETE", fmt.Sprintf("/api/v1/school/users/%.0f", teacherUserID), admin1Token, nil)
	if code != 200 {
		t.Fatalf("admin deactivate teacher: %d %v", code, res)
	}
	if code, _ := a.tryLogin(t, "mgteacher", testTeacherPassword); code != 401 && code != 403 {
		t.Fatalf("deactivated teacher login: want 401/403 got %d", code)
	}

	// Owner can update via PUT, promote/demote, and deactivate; self is protected.
	_, teacher2UserID := a.createTeacherWithUser(t, owner, "mgteacher2", "mgteacher2@test.so")
	code, res = a.do(t, "PUT", fmt.Sprintf("/api/v1/school/users/%.0f", teacher2UserID), owner, map[string]interface{}{
		"fullName": "Owner Updated Teacher", "email": "ownerupdated@test.so",
		"phoneNumber": "+252612345676",
	})
	if code != 200 {
		t.Fatalf("owner update teacher: %d %v", code, res)
	}
	if got := a.userByID(t, owner, teacher2UserID)["fullName"]; got != "Owner Updated Teacher" {
		t.Fatalf("teacher not updated: %v", got)
	}
	code, _ = a.do(t, "PATCH", fmt.Sprintf("/api/v1/school/users/%.0f", ownerID), owner, map[string]interface{}{"role": "school_administrator"})
	if code != 403 {
		t.Fatalf("owner change own role: want 403 got %d", code)
	}
	code, _ = a.do(t, "PATCH", fmt.Sprintf("/api/v1/school/users/%.0f", ownerID), owner, map[string]interface{}{"accountStatus": "suspended"})
	if code != 403 {
		t.Fatalf("owner suspend self: want 403 got %d", code)
	}
	code, res = a.do(t, "PATCH", fmt.Sprintf("/api/v1/school/users/%.0f", teacher2UserID), owner, map[string]interface{}{"role": "school_administrator"})
	if code != 200 {
		t.Fatalf("owner promote teacher: %d %v", code, res)
	}
	if got := a.userByID(t, owner, teacher2UserID)["role"]; got != "school_administrator" {
		t.Fatalf("teacher role after promotion: %v", got)
	}
	code, _ = a.do(t, "DELETE", fmt.Sprintf("/api/v1/school/users/%.0f", ownerID), owner, nil)
	if code != 403 {
		t.Fatalf("owner delete self: want 403 got %d", code)
	}
	code, res = a.do(t, "DELETE", fmt.Sprintf("/api/v1/school/users/%.0f", admin2ID), owner, nil)
	if code != 200 {
		t.Fatalf("owner deactivate admin: %d %v", code, res)
	}
	if code, _ := a.tryLogin(t, "mgadmin2", testPassword); code != 401 && code != 403 {
		t.Fatalf("deactivated admin login: want 401/403 got %d", code)
	}
	code, res = a.do(t, "PATCH", fmt.Sprintf("/api/v1/school/users/%.0f", ownerID), owner, map[string]interface{}{"fullName": "Owner Renamed"})
	if code != 200 {
		t.Fatalf("owner update own profile: %d %v", code, res)
	}
	if code, _ := a.tryLogin(t, "mgowner", testPassword); code != 200 {
		t.Fatalf("owner login after profile update: %d", code)
	}
}

func TestTenantIsolationForUsersAndSubscriptions(t *testing.T) {
	a := setup(t)
	ownerA, _ := a.registerAndApprove(t, "isoula", "isoula@test.so", "Isolated A")
	ownerB, _ := a.registerAndApprove(t, "isoulb", "isoulb@test.so", "Isolated B")
	adminA := a.createAdmin(t, ownerA, "isoadmina", "isoadmina@test.so")
	adminB := a.createAdmin(t, ownerB, "isoadminb", "isoadminb@test.so")
	schoolA := a.schoolID(t, ownerA)
	schoolB := a.schoolID(t, ownerB)

	code, res := a.do(t, "GET", "/api/v1/school/users", ownerB, nil)
	if code != 200 {
		t.Fatalf("B users list: %d %v", code, res)
	}
	foundB, foundA := false, false
	for _, raw := range res["data"].([]interface{}) {
		u := raw.(map[string]interface{})
		if u["id"].(float64) == adminB {
			foundB = true
		}
		if u["id"].(float64) == adminA {
			foundA = true
		}
	}
	if !foundB || foundA {
		t.Fatalf("B users leaked A data: foundB=%v foundA=%v", foundB, foundA)
	}
	code, _ = a.do(t, "PATCH", fmt.Sprintf("/api/v1/school/users/%.0f", adminA), ownerB, map[string]interface{}{"fullName": "Hijacked"})
	if code != 404 {
		t.Fatalf("B update A admin: want 404 got %d", code)
	}
	code, _ = a.do(t, "DELETE", fmt.Sprintf("/api/v1/school/users/%.0f", adminA), ownerB, nil)
	if code != 404 {
		t.Fatalf("B delete A admin: want 404 got %d", code)
	}

	code, res = a.do(t, "POST", "/api/v1/school/users", ownerB, map[string]interface{}{
		"fullName": "B Teacher", "username": "isotbteacher", "email": "isotbteacher@test.so",
		"phoneNumber": "+252612345678", "password": testTeacherPassword, "role": "teacher",
		"schoolId": schoolA,
	})
	if code != 201 {
		t.Fatalf("B create teacher with foreign schoolId: %d %v", code, res)
	}
	if got := data(t, res)["user"].(map[string]interface{})["schoolId"].(float64); got != float64(schoolB) {
		t.Fatalf("cross-school tenant leak: schoolId=%v want %d", got, schoolB)
	}

	code, _ = a.do(t, "GET", fmt.Sprintf("/api/v1/platform/schools/%d/subscription", schoolA), ownerB, nil)
	if code != 403 {
		t.Fatalf("B read A subscription: want 403 got %d", code)
	}
	code, _ = a.do(t, "GET", "/api/v1/platform/subscriptions", ownerB, nil)
	if code != 403 {
		t.Fatalf("B list platform subscriptions: want 403 got %d", code)
	}
}

func TestLegacyCreationPathsEnforceLimits(t *testing.T) {
	a := setup(t)
	owner, _ := a.registerAndApprove(t, "legacyowner", "legacyowner@test.so", "Legacy Limits")
	classID := a.createClass(t, owner, "Legacy Class")
	a.bulkStudents(t, owner, classID, 100)
	code, res := a.do(t, "POST", "/api/v1/school/teachers", owner, map[string]interface{}{
		"fullName": "Legacy Teacher 0", "username": "legacyteacher0",
		"email": "legacyteacher0@test.so", "phoneNumber": "+252612345678",
		"password": testTeacherPassword, "subject": "Quran",
	})
	if code != 201 {
		t.Fatalf("seed teacher: %d %v", code, res)
	}
	code, res = a.do(t, "POST", "/api/v1/school/teachers", owner, map[string]interface{}{
		"fullName": "Legacy Teacher 1", "username": "legacyteacher1",
		"email": "legacyteacher1@test.so", "phoneNumber": "+252612345678",
		"password": testTeacherPassword, "subject": "Quran",
	})
	assertLimit(t, code, res)
	a.createAdmin(t, owner, "legacyadmin", "legacyadmin@test.so")

	code, res = a.do(t, "POST", "/api/teachers/create", owner, map[string]interface{}{
		"name": "Legacy Create Teacher", "number": "0611234567",
		"email": "legacycreate@test.so", "subject": "Quran",
	})
	assertLimit(t, code, res)

	code, res = a.do(t, "POST", "/api/auth/signUpAs", owner, map[string]interface{}{
		"username": "legacysignup", "email": "legacysignup@test.so",
		"password": testPassword, "fullName": "Legacy Signup Teacher", "role": "teacher",
	})
	assertLimit(t, code, res)

	code, res = a.do(t, "POST", "/api/students/create", owner, map[string]interface{}{
		"fullname": "Legacy Single Student", "age": 10, "gender": "male",
		"classId": classID, "guardianName": "Parent", "guardianType": "mother",
		"guardianPhone": "0610000001", "registrationDate": "2026-12-01",
		"monthlyFee": map[string]interface{}{"amount": 10},
	})
	assertLimit(t, code, res)

	code, res = a.do(t, "POST", "/api/students/create-multiple", owner, map[string]interface{}{
		"classId": classID,
		"students": []map[string]interface{}{{
			"fullname": "Legacy Bulk Student", "age": 10, "gender": "male",
			"motherNumber": "0610000002", "fatherNumber": "0620000002",
		}},
	})
	assertLimit(t, code, res)

	code, res = a.do(t, "POST", "/api/v1/school/students", owner, map[string]interface{}{
		"fullName": "Legacy V1 Student", "age": 10, "gender": "male", "classId": classID,
		"motherNumber": "0610000003", "fatherNumber": "0620000003",
	})
	assertLimit(t, code, res)

	code, res = a.do(t, "POST", "/api/auth/signUpAs", owner, map[string]interface{}{
		"username": "legacyadminsignup", "email": "legacyadminsignup@test.so",
		"password": testPassword, "fullName": "Legacy Admin Signup", "role": "school_administrator",
	})
	assertLimit(t, code, res)
}

func TestUpgradeDowngradeAndRetention(t *testing.T) {
	a := setup(t)
	owner, _ := a.registerAndApprove(t, "upgradeowner", "upgradeowner@test.so", "Upgrade School")
	classID := a.createClass(t, owner, "Upgrade Class")
	a.createStudent(t, owner, classID, "Upgrade One")
	a.createStudent(t, owner, classID, "Upgrade Two")

	trial := a.createPlan(t, "trial", "Trial", 10, 3, 2, []string{"student_records", "attendance", "quran_subcis"})
	admin, _ := a.login(t, "superadmin", "AdminPass123")
	a.assignPlan(t, admin, a.schoolID(t, owner), trial)
	usage := a.usage(t, owner)
	if usage["maxStudents"].(float64) != 10 || usage["students"].(float64) != 2 {
		t.Fatalf("trial assignment: %v", usage)
	}
	if got := a.bulkStudents(t, owner, classID, 8); got != 8 {
		t.Fatalf("bulk created %d", got)
	}
	code, res := a.do(t, "POST", "/api/v1/school/students", owner, map[string]interface{}{
		"fullName": "Trial 11", "age": 10, "gender": "male", "classId": classID,
		"motherNumber": "0617777777", "fatherNumber": "0627777777",
	})
	assertLimit(t, code, res)

	proID := a.planByCode(t, admin, "pro")["id"].(float64)
	a.assignPlan(t, admin, a.schoolID(t, owner), proID)
	usage = a.usage(t, owner)
	if usage["maxStudents"].(float64) != 500 || usage["students"].(float64) != 10 {
		t.Fatalf("upgrade to Pro: %v", usage)
	}
	a.createStudent(t, owner, classID, "Upgrade After Pro")
	usage = a.usage(t, owner)
	if usage["students"].(float64) != 11 || usage["maxStudents"].(float64) != 500 {
		t.Fatalf("post-upgrade usage: %v", usage)
	}

	freeID := a.planByCode(t, admin, "free")["id"].(float64)
	a.assignPlan(t, admin, a.schoolID(t, owner), freeID)
	usage = a.usage(t, owner)
	if usage["maxStudents"].(float64) != 100 || usage["students"].(float64) != 11 || usage["isActive"] != true {
		t.Fatalf("downgrade to Free: %v", usage)
	}
	a.createStudent(t, owner, classID, "Upgrade After Free")
	usage = a.usage(t, owner)
	if usage["students"].(float64) != 12 {
		t.Fatalf("post-downgrade usage: %v", usage)
	}

	// Pro -> Free keeps all records and blocks only new records past the new cap.
	owner2, _ := a.registerAndApprove(t, "downgradeowner", "downgradeowner@test.so", "Downgrade School")
	classID2 := a.createClass(t, owner2, "Downgrade Class")
	a.assignPlan(t, admin, a.schoolID(t, owner2), proID)
	a.bulkStudents(t, owner2, classID2, 200)
	a.assignPlan(t, admin, a.schoolID(t, owner2), freeID)
	usage = a.usage(t, owner2)
	if usage["students"].(float64) != 200 || usage["maxStudents"].(float64) != 100 || usage["isActive"] != true {
		t.Fatalf("Pro->Free retention usage: %v", usage)
	}
	code, res = a.do(t, "POST", "/api/v1/school/students", owner2, map[string]interface{}{
		"fullName": "Downgrade 201", "age": 10, "gender": "male", "classId": classID2,
		"motherNumber": "0616666666", "fatherNumber": "0626666666",
	})
	assertLimit(t, code, res)
	code, res = a.do(t, "GET", "/api/v1/school/students", owner2, nil)
	if code != 200 {
		t.Fatalf("list students after downgrade: %d %v", code, res)
	}
	if pg := res["pagination"].(map[string]interface{}); pg["total_items"].(float64) != 200 {
		t.Fatalf("students not retained after downgrade: total=%v", pg["total_items"])
	}
	oldStudentID := res["data"].([]interface{})[0].(map[string]interface{})["id"].(float64)
	code, res = a.do(t, "GET", fmt.Sprintf("/api/v1/school/students/%.0f", oldStudentID), owner2, nil)
	if code != 200 {
		t.Fatalf("old student missing after downgrade: %d %v", code, res)
	}
}

func TestPlanEditingFreeProAndRetention(t *testing.T) {
	a := setup(t)
	owner, _ := a.registerAndApprove(t, "planeditowner", "planeditowner@test.so", "Plan Edit School")
	classID := a.createClass(t, owner, "Plan Edit Class")
	admin, _ := a.login(t, "superadmin", "AdminPass123")
	schoolID := a.schoolID(t, owner)

	freeID := a.planByCode(t, admin, "free")["id"].(float64)
	proID := a.planByCode(t, admin, "pro")["id"].(float64)
	code, res := a.do(t, "PUT", fmt.Sprintf("/api/v1/platform/plans/%.0f", freeID), admin, map[string]interface{}{
		"maxStudents": 120, "maxTeachers": 2, "maxAdmins": 2,
		"features": []string{"student_records", "attendance", "quran_subcis", "basic_reports", "advanced_reports"},
		"isActive": true,
	})
	if code != 200 {
		t.Fatalf("edit Free plan: %d %v", code, res)
	}
	free := a.planByCode(t, admin, "free")
	if free["maxStudents"].(float64) != 120 || free["maxTeachers"].(float64) != 2 || free["maxAdmins"].(float64) != 2 {
		t.Fatalf("edited Free limits: %v", free)
	}
	if !strings.Contains(fmt.Sprint(free["features"]), "advanced_reports") {
		t.Fatalf("edited Free features missing advanced_reports: %v", free["features"])
	}

	first := a.createStudent(t, owner, classID, "Plan Edit One")
	second := a.createStudent(t, owner, classID, "Plan Edit Two")
	_, teacherUserID := a.createTeacherWithUser(t, owner, "planeditteacher", "planeditteacher@test.so")
	a.assignPlan(t, admin, schoolID, freeID)
	usage := a.usage(t, owner)
	if usage["maxStudents"].(float64) != 120 || usage["maxTeachers"].(float64) != 2 || usage["maxAdmins"].(float64) != 2 {
		t.Fatalf("edited Free usage: %v", usage)
	}
	if usage["students"].(float64) != 2 || usage["teachers"].(float64) != 1 {
		t.Fatalf("edited Free usage counts: %v", usage)
	}

	a.assignPlan(t, admin, schoolID, proID)
	usage = a.usage(t, owner)
	if usage["maxStudents"].(float64) != 500 || usage["maxTeachers"].(float64) != 10 || usage["maxAdmins"].(float64) != 5 {
		t.Fatalf("Pro usage after upgrade: %v", usage)
	}

	a.assignPlan(t, admin, schoolID, freeID)
	usage = a.usage(t, owner)
	if usage["maxStudents"].(float64) != 120 || usage["maxTeachers"].(float64) != 2 || usage["maxAdmins"].(float64) != 2 {
		t.Fatalf("edited Free usage after downgrade: %v", usage)
	}
	if usage["students"].(float64) != 2 || usage["teachers"].(float64) != 1 {
		t.Fatalf("downgrade lost records: %v", usage)
	}
	for _, id := range []float64{first, second} {
		code, res = a.do(t, "GET", fmt.Sprintf("/api/v1/school/students/%.0f", id), owner, nil)
		if code != 200 {
			t.Fatalf("existing student %.0f missing after downgrade: %d %v", id, code, res)
		}
	}
	_ = a.userByID(t, owner, teacherUserID)
}

func TestPlanManagementAndFeatureGating(t *testing.T) {
	a := setup(t)
	owner, _ := a.registerAndApprove(t, "planowner", "planowner@test.so", "Plan School")
	classID := a.createClass(t, owner, "Plan Class")
	studentID := a.createStudent(t, owner, classID, "Plan Student")
	admin, _ := a.login(t, "superadmin", "AdminPass123")
	schoolID := a.schoolID(t, owner)

	managed := a.createPlan(t, "managed", "Managed", 20, 3, 1, []string{"student_records", "attendance"})
	code, res := a.do(t, "PUT", fmt.Sprintf("/api/v1/platform/plans/%.0f", managed), admin, map[string]interface{}{
		"name": "Managed 2", "maxStudents": 15,
		"features": []string{"student_records", "attendance", "quran_subcis"},
	})
	if code != 200 {
		t.Fatalf("update plan: %d %v", code, res)
	}
	if got := data(t, res)["plan"].(map[string]interface{})["maxStudents"].(float64); got != 15 {
		t.Fatalf("plan maxStudents not updated: %v", got)
	}
	a.assignPlan(t, admin, schoolID, managed)
	usage := a.usage(t, owner)
	if usage["maxStudents"].(float64) != 15 || usage["planCode"] != "managed" {
		t.Fatalf("assigned managed plan: %v", usage)
	}
	code, res = a.do(t, "POST", "/api/v1/school/quran", owner, map[string]interface{}{
		"studentId": studentID, "surah": "Al-Fatiha", "ayahFrom": 1, "ayahTo": 7,
		"type": "sabaq", "date": "2026-12-13",
	})
	if code != 201 {
		t.Fatalf("quran on managed plan: %d %v", code, res)
	}

	code, res = a.do(t, "POST", fmt.Sprintf("/api/v1/platform/plans/%.0f/deactivate", managed), admin, nil)
	if code != 200 {
		t.Fatalf("deactivate plan: %d %v", code, res)
	}
	code, res = a.do(t, "POST", "/api/v1/school/teachers", owner, map[string]interface{}{
		"fullName": "Inactive Plan Teacher", "username": "inactiveplanteacher",
		"email": "inactiveplanteacher@test.so", "phoneNumber": "+252612345678",
		"password": testTeacherPassword, "subject": "Quran",
	})
	assertInactive(t, code, res, "PLAN_INACTIVE")

	noQuran := a.createPlan(t, "noquran", "No Quran", 10, 2, 1, []string{"student_records", "attendance"})
	a.assignPlan(t, admin, schoolID, noQuran)
	usage = a.usage(t, owner)
	for _, f := range usage["features"].([]interface{}) {
		if f == "quran_subcis" {
			t.Fatalf("noquran plan unexpectedly has quran_subcis: %v", usage["features"])
		}
	}
	code, res = a.do(t, "POST", "/api/v1/school/quran", owner, map[string]interface{}{
		"studentId": studentID, "surah": "Al-Baqarah", "ayahFrom": 1, "ayahTo": 5,
		"type": "sabaq", "date": "2026-12-14",
	})
	assertFeature(t, code, res)

	code, res = a.do(t, "PUT", fmt.Sprintf("/api/v1/platform/plans/%.0f", noQuran), admin, map[string]interface{}{
		"features": []string{"student_records", "attendance", "quran_subcis"},
	})
	if code != 200 {
		t.Fatalf("add quran feature: %d %v", code, res)
	}
	code, res = a.do(t, "POST", "/api/v1/school/quran", owner, map[string]interface{}{
		"studentId": studentID, "surah": "Al-Imran", "ayahFrom": 1, "ayahTo": 3,
		"type": "sabaq", "date": "2026-12-15",
	})
	if code != 201 {
		t.Fatalf("quran after enabling feature: %d %v", code, res)
	}
}

func TestSubscriptionInactiveStates(t *testing.T) {
	a := setup(t)
	owner, _ := a.registerAndApprove(t, "inactiveowner", "inactiveowner@test.so", "Inactive School")
	classID := a.createClass(t, owner, "Inactive Class")
	studentID := a.createStudent(t, owner, classID, "Inactive Student")
	admin, _ := a.login(t, "superadmin", "AdminPass123")
	schoolID := a.schoolID(t, owner)
	freeID := a.planByCode(t, admin, "free")["id"].(float64)

	code, res := a.do(t, "PUT", fmt.Sprintf("/api/v1/platform/schools/%d/subscription", schoolID), admin, map[string]interface{}{
		"planId": freeID, "status": "suspended",
	})
	if code != 200 {
		t.Fatalf("suspend subscription: %d %v", code, res)
	}
	usage := a.usage(t, owner)
	if usage["isActive"] != false {
		t.Fatalf("suspended subscription should be inactive: %v", usage)
	}
	code, res = a.do(t, "POST", "/api/v1/school/teachers", owner, map[string]interface{}{
		"fullName": "Suspended Teacher", "username": "suspendedteacher",
		"email": "suspendedteacher@test.so", "phoneNumber": "+252612345678",
		"password": testTeacherPassword, "subject": "Quran",
	})
	assertInactive(t, code, res, "SUBSCRIPTION_INACTIVE")
	code, res = a.do(t, "POST", "/api/v1/school/students", owner, map[string]interface{}{
		"fullName": "Suspended Student", "age": 10, "gender": "male", "classId": classID,
		"motherNumber": "0615555555", "fatherNumber": "0625555555",
	})
	assertInactive(t, code, res, "SUBSCRIPTION_INACTIVE")
	code, res = a.do(t, "GET", fmt.Sprintf("/api/v1/school/students/%.0f", studentID), owner, nil)
	if code != 200 {
		t.Fatalf("existing student missing while suspended: %d %v", code, res)
	}

	code, res = a.do(t, "PUT", fmt.Sprintf("/api/v1/platform/schools/%d/subscription", schoolID), admin, map[string]interface{}{
		"planId": freeID, "status": "active",
	})
	if code != 200 {
		t.Fatalf("reactivate subscription: %d %v", code, res)
	}
	if code, res := a.do(t, "POST", "/api/v1/school/teachers", owner, map[string]interface{}{
		"fullName": "Reactivated Teacher", "username": "reactivatedteacher",
		"email": "reactivatedteacher@test.so", "phoneNumber": "+252612345678",
		"password": testTeacherPassword, "subject": "Quran",
	}); code != 201 {
		t.Fatalf("create after reactivation: %d %v", code, res)
	}

	inactivePlan := a.createPlan(t, "inactiveplan", "Inactive Plan", 10, 2, 1, []string{"student_records", "attendance"})
	a.assignPlan(t, admin, schoolID, inactivePlan)
	code, res = a.do(t, "POST", fmt.Sprintf("/api/v1/platform/plans/%.0f/deactivate", inactivePlan), admin, nil)
	if code != 200 {
		t.Fatalf("deactivate inactive plan: %d %v", code, res)
	}
	code, res = a.do(t, "POST", "/api/v1/school/teachers", owner, map[string]interface{}{
		"fullName": "Plan Inactive Teacher", "username": "planinactiveteacher",
		"email": "planinactiveteacher@test.so", "phoneNumber": "+252612345678",
		"password": testTeacherPassword, "subject": "Quran",
	})
	assertInactive(t, code, res, "PLAN_INACTIVE")
	usage = a.usage(t, owner)
	if usage["isActive"] != false {
		t.Fatalf("inactive plan usage should be inactive: %v", usage)
	}
	code, res = a.do(t, "POST", "/api/v1/school/students", owner, map[string]interface{}{
		"fullName": "Plan Inactive Student", "age": 10, "gender": "male", "classId": classID,
		"motherNumber": "0614444444", "fatherNumber": "0624444444",
	})
	assertInactive(t, code, res, "PLAN_INACTIVE")
	code, res = a.do(t, "GET", fmt.Sprintf("/api/v1/school/students/%.0f", studentID), owner, nil)
	if code != 200 {
		t.Fatalf("existing student missing with inactive plan: %d %v", code, res)
	}
}
