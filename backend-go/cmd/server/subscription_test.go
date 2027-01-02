package main

import (
	"fmt"
	"testing"
)

const testPassword = "Passw0rd123"
const testTeacherPassword = "TeachPass123"

func (a *testApp) schoolID(t *testing.T, token string) uint {
	t.Helper()
	code, res := a.do(t, "GET", "/api/v1/school/profile", token, nil)
	if code != 200 {
		t.Fatalf("school profile: %d %v", code, res)
	}
	s, ok := data(t, res)["school"].(map[string]interface{})
	if !ok {
		t.Fatalf("school profile missing school: %v", res)
	}
	return uint(s["id"].(float64))
}

func (a *testApp) planByCode(t *testing.T, token, code string) map[string]interface{} {
	t.Helper()
	code2, res := a.do(t, "GET", "/api/v1/platform/plans", token, nil)
	if code2 != 200 {
		t.Fatalf("list plans: %d %v", code2, res)
	}
	for _, raw := range data(t, res)["plans"].([]interface{}) {
		p := raw.(map[string]interface{})
		if p["code"] == code {
			return p
		}
	}
	t.Fatalf("plan %q not found in %v", code, res)
	return nil
}

func (a *testApp) assignPlan(t *testing.T, token string, schoolID uint, planID float64) {
	t.Helper()
	code, res := a.do(t, "PUT", fmt.Sprintf("/api/v1/platform/schools/%d/subscription", schoolID), token, map[string]interface{}{"planId": planID})
	if code != 200 {
		t.Fatalf("assign plan %.0f to school %d: %d %v", planID, schoolID, code, res)
	}
}

func (a *testApp) createPlan(t *testing.T, code, name string, maxStudents, maxTeachers, maxAdmins int, features []string) float64 {
	t.Helper()
	admin, _ := a.login(t, "superadmin", "AdminPass123")
	body := map[string]interface{}{
		"code": code, "name": name, "maxStudents": maxStudents,
		"maxTeachers": maxTeachers, "maxAdmins": maxAdmins, "features": features,
		"isActive": true,
	}
	code2, res := a.do(t, "POST", "/api/v1/platform/plans", admin, body)
	if code2 != 201 {
		t.Fatalf("create plan %s: %d %v", code, code2, res)
	}
	return data(t, res)["plan"].(map[string]interface{})["id"].(float64)
}

func (a *testApp) usage(t *testing.T, token string) map[string]interface{} {
	t.Helper()
	code, res := a.do(t, "GET", "/api/v1/school/subscription", token, nil)
	if code != 200 {
		t.Fatalf("usage: %d %v", code, res)
	}
	return data(t, res)["subscription"].(map[string]interface{})
}

func errorCode(res map[string]interface{}) string {
	if err, ok := res["error"].(map[string]interface{}); ok {
		if code, ok := err["code"].(string); ok {
			return code
		}
	}
	if code, ok := res["code"].(string); ok {
		return code
	}
	return ""
}

func assertLimit(t *testing.T, code int, res map[string]interface{}) {
	t.Helper()
	if code != 409 {
		t.Fatalf("want 409 PLAN_LIMIT_REACHED, got %d %v", code, res)
	}
	if got := errorCode(res); got != "PLAN_LIMIT_REACHED" {
		t.Fatalf("want PLAN_LIMIT_REACHED, got %q in %v", got, res)
	}
}

func assertFeature(t *testing.T, code int, res map[string]interface{}) {
	t.Helper()
	if code != 403 {
		t.Fatalf("want 403 FEATURE_NOT_ENABLED, got %d %v", code, res)
	}
	if got := errorCode(res); got != "FEATURE_NOT_ENABLED" {
		t.Fatalf("want FEATURE_NOT_ENABLED, got %q in %v", got, res)
	}
}

func assertInactive(t *testing.T, code int, res map[string]interface{}, want string) {
	t.Helper()
	if code != 403 {
		t.Fatalf("want 403 %s, got %d %v", want, code, res)
	}
	if got := errorCode(res); got != want {
		t.Fatalf("want %s, got %q in %v", want, got, res)
	}
}

func (a *testApp) createClass(t *testing.T, token, name string) float64 {
	t.Helper()
	code, res := a.do(t, "POST", "/api/v1/school/classes", token, map[string]interface{}{
		"name": name, "level": "Beginner", "isActive": true,
	})
	if code != 201 {
		t.Fatalf("create class %s: %d %v", name, code, res)
	}
	return data(t, res)["class"].(map[string]interface{})["id"].(float64)
}

func (a *testApp) createStudent(t *testing.T, token string, classID float64, name string) float64 {
	t.Helper()
	code, res := a.do(t, "POST", "/api/v1/school/students", token, map[string]interface{}{
		"fullName": name, "age": 10, "gender": "male", "classId": classID,
		"motherNumber": "0611111111", "fatherNumber": "0622222222",
	})
	if code != 201 {
		t.Fatalf("create student %s: %d %v", name, code, res)
	}
	return data(t, res)["student"].(map[string]interface{})["id"].(float64)
}

func (a *testApp) bulkStudents(t *testing.T, token string, classID float64, n int) int {
	t.Helper()
	students := make([]map[string]interface{}, n)
	for i := 0; i < n; i++ {
		students[i] = map[string]interface{}{
			"fullname":     fmt.Sprintf("Bulk %06d", i),
			"age":          10,
			"gender":       "male",
			"motherNumber": fmt.Sprintf("061%07d", i),
			"fatherNumber": fmt.Sprintf("062%07d", i),
		}
	}
	code, res := a.do(t, "POST", "/api/students/create-multiple", token, map[string]interface{}{
		"classId": classID, "students": students,
	})
	if code != 201 {
		t.Fatalf("bulk create %d students: %d %v", n, code, res)
	}
	created, ok := res["students"].([]interface{})
	if !ok {
		t.Fatalf("bulk response missing students: %v", res)
	}
	if len(created) != n {
		t.Fatalf("bulk created %d, want %d", len(created), n)
	}
	return len(created)
}

func (a *testApp) createTeacherWithUser(t *testing.T, token, username, email string) (float64, float64) {
	t.Helper()
	code, res := a.do(t, "POST", "/api/v1/school/teachers", token, map[string]interface{}{
		"fullName": "Teacher " + username, "username": username, "email": email,
		"phoneNumber": "+252612345678", "password": testTeacherPassword, "subject": "Quran",
	})
	if code != 201 {
		t.Fatalf("create teacher %s: %d %v", username, code, res)
	}
	d := data(t, res)
	return d["teacher"].(map[string]interface{})["id"].(float64), d["user"].(map[string]interface{})["id"].(float64)
}

func (a *testApp) createTeacher(t *testing.T, token, username, email string) float64 {
	t.Helper()
	teacherID, _ := a.createTeacherWithUser(t, token, username, email)
	return teacherID
}

func (a *testApp) tryLogin(t *testing.T, login, pass string) (int, map[string]interface{}) {
	t.Helper()
	code, res := a.do(t, "POST", "/api/v1/auth/login", "", map[string]interface{}{"login": login, "password": pass})
	return code, res
}

func (a *testApp) userByID(t *testing.T, token string, id float64) map[string]interface{} {
	t.Helper()
	code, res := a.do(t, "GET", "/api/v1/school/users", token, nil)
	if code != 200 {
		t.Fatalf("list users: %d %v", code, res)
	}
	for _, raw := range res["data"].([]interface{}) {
		u := raw.(map[string]interface{})
		if u["id"].(float64) == id {
			return u
		}
	}
	t.Fatalf("user %.0f not found in %v", id, res["data"])
	return nil
}

func (a *testApp) teacherByID(t *testing.T, token string, id float64) map[string]interface{} {
	t.Helper()
	code, res := a.do(t, "GET", "/api/v1/school/teachers", token, nil)
	if code != 200 {
		t.Fatalf("list teachers: %d %v", code, res)
	}
	for _, raw := range res["data"].([]interface{}) {
		teach := raw.(map[string]interface{})
		if teach["id"].(float64) == id || teach["userId"].(float64) == id {
			return teach
		}
	}
	t.Fatalf("teacher %.0f not found in %v", id, res["data"])
	return nil
}

func (a *testApp) createAdmin(t *testing.T, token, username, email string) float64 {
	t.Helper()
	code, res := a.do(t, "POST", "/api/v1/school/users", token, map[string]interface{}{
		"fullName": "Admin " + username, "username": username, "email": email,
		"phoneNumber": "+252612345679", "password": testPassword,
		"role": "school_administrator",
	})
	if code != 201 {
		t.Fatalf("create admin %s: %d %v", username, code, res)
	}
	return data(t, res)["user"].(map[string]interface{})["id"].(float64)
}

func TestFreePlanLimits(t *testing.T) {
	a := setup(t)
	owner, _ := a.registerAndApprove(t, "freeowner", "freeowner@test.so", "Free School")
	classID := a.createClass(t, owner, "Free Class")

	if got := a.bulkStudents(t, owner, classID, 100); got != 100 {
		t.Fatalf("bulk created %d", got)
	}
	code, res := a.do(t, "POST", "/api/v1/school/students", owner, map[string]interface{}{
		"fullName": "Student 101", "age": 10, "gender": "male", "classId": classID,
		"motherNumber": "0619999999", "fatherNumber": "0629999999",
	})
	assertLimit(t, code, res)

	if code, res := a.do(t, "POST", "/api/v1/school/teachers", owner, map[string]interface{}{
		"fullName": "Free Teacher 0", "username": "freet0",
		"email": "freet0@test.so", "phoneNumber": "+252612345678",
		"password": testTeacherPassword, "subject": "Quran",
	}); code != 201 {
		t.Fatalf("free teacher 0: %d %v", code, res)
	}
	code, res = a.do(t, "POST", "/api/v1/school/teachers", owner, map[string]interface{}{
		"fullName": "Free Teacher 1", "username": "freet1", "email": "freet1@test.so",
		"phoneNumber": "+252612345678", "password": testTeacherPassword, "subject": "Quran",
	})
	assertLimit(t, code, res)

	if a.createAdmin(t, owner, "freeadmin1", "freeadmin1@test.so") == 0 {
		t.Fatal("free admin creation failed")
	}
	code, res = a.do(t, "POST", "/api/v1/school/users", owner, map[string]interface{}{
		"fullName": "Free Admin 2", "username": "freeadmin2", "email": "freeadmin2@test.so",
		"phoneNumber": "+252612345679", "password": testPassword, "role": "school_administrator",
	})
	assertLimit(t, code, res)

	usage := a.usage(t, owner)
	if usage["students"].(float64) != 100 || usage["maxStudents"].(float64) != 100 {
		t.Fatalf("student usage: %v", usage)
	}
	if usage["teachers"].(float64) != 1 || usage["maxTeachers"].(float64) != 1 {
		t.Fatalf("teacher usage: %v", usage)
	}
	if usage["additionalAdmins"].(float64) != 1 || usage["maxAdmins"].(float64) != 1 {
		t.Fatalf("admin usage: %v", usage)
	}
}

func TestProPlanLimits(t *testing.T) {
	a := setup(t)
	owner, _ := a.registerAndApprove(t, "proowner", "proowner@test.so", "Pro School")
	classID := a.createClass(t, owner, "Pro Class")
	admin, _ := a.login(t, "superadmin", "AdminPass123")
	proID := a.planByCode(t, admin, "pro")["id"].(float64)
	a.assignPlan(t, admin, a.schoolID(t, owner), proID)

	if got := a.bulkStudents(t, owner, classID, 500); got != 500 {
		t.Fatalf("bulk created %d", got)
	}
	code, res := a.do(t, "POST", "/api/v1/school/students", owner, map[string]interface{}{
		"fullName": "Student 501", "age": 10, "gender": "male", "classId": classID,
		"motherNumber": "0618888888", "fatherNumber": "0628888888",
	})
	assertLimit(t, code, res)

	for i := 0; i < 10; i++ {
		if code, res := a.do(t, "POST", "/api/v1/school/teachers", owner, map[string]interface{}{
			"fullName": fmt.Sprintf("Pro Teacher %d", i), "username": fmt.Sprintf("proteacher%d", i),
			"email": fmt.Sprintf("proteacher%d@test.so", i), "phoneNumber": "+252612345678",
			"password": testTeacherPassword, "subject": "Quran",
		}); code != 201 {
			t.Fatalf("pro teacher %d: %d %v", i, code, res)
		}
	}
	code, res = a.do(t, "POST", "/api/v1/school/teachers", owner, map[string]interface{}{
		"fullName": "Pro Teacher 11", "username": "proteacher11", "email": "proteacher11@test.so",
		"phoneNumber": "+252612345678", "password": testTeacherPassword, "subject": "Quran",
	})
	assertLimit(t, code, res)

	for i := 0; i < 5; i++ {
		if code, res := a.do(t, "POST", "/api/v1/school/users", owner, map[string]interface{}{
			"fullName": fmt.Sprintf("Pro Admin %d", i), "username": fmt.Sprintf("proadmin%d", i),
			"email": fmt.Sprintf("proadmin%d@test.so", i), "phoneNumber": "+252612345679",
			"password": testPassword, "role": "school_administrator",
		}); code != 201 {
			t.Fatalf("pro admin %d: %d %v", i, code, res)
		}
	}
	code, res = a.do(t, "POST", "/api/v1/school/users", owner, map[string]interface{}{
		"fullName": "Pro Admin 6", "username": "proadmin6", "email": "proadmin6@test.so",
		"phoneNumber": "+252612345679", "password": testPassword, "role": "school_administrator",
	})
	assertLimit(t, code, res)

	usage := a.usage(t, owner)
	if usage["students"].(float64) != 500 || usage["maxStudents"].(float64) != 500 {
		t.Fatalf("student usage: %v", usage)
	}
	if usage["teachers"].(float64) != 10 || usage["maxTeachers"].(float64) != 10 {
		t.Fatalf("teacher usage: %v", usage)
	}
	if usage["additionalAdmins"].(float64) != 5 || usage["maxAdmins"].(float64) != 5 {
		t.Fatalf("admin usage: %v", usage)
	}
}
