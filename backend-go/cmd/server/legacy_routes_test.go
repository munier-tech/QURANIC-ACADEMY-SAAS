package main

import (
	"fmt"
	"testing"
)

// TestLegacyNodeRoutes exercises the restored Node/Express contract
// (/api/auth, /api/teachers, /api/students, /api/classes, /api/subjects,
// /api/attendance, /api/exams, /api/fees, /api/salaries, /api/finance,
// /api/dailyQuran) end to end against a real owner + teacher, asserting the
// raw Node response shapes the original Luqmaan frontend consumes.
func TestLegacyNodeRoutes(t *testing.T) {
	a := setup(t)

	// Public diagnostics.
	code, res := a.do(t, "GET", "/api/health", "", nil)
	if code != 200 || res["status"] != "healthy" {
		t.Fatalf("health: %d %v", code, res)
	}
	// Unauthenticated protected route must be rejected.
	code, _ = a.do(t, "GET", "/api/teachers/get", "", nil)
	if code != 401 {
		t.Fatalf("unauthenticated teachers/get: want 401, got %d", code)
	}

	ownerToken, _ := a.registerAndApprove(t, "legowner", "legowner@test.so", "Legacy School")

	// Pro is needed because this flow creates two teacher accounts; Free is capped at one.
	admin, _ := a.login(t, "superadmin", "AdminPass123")
	a.assignPlan(t, admin, a.schoolID(t, ownerToken), a.planByCode(t, admin, "pro")["id"].(float64))

	// Legacy login returns the Node shape with display role super_admin.
	code, res = a.do(t, "POST", "/api/auth/login", "", map[string]interface{}{
		"email": "legowner@test.so", "password": "Passw0rd123",
	})
	if code != 200 {
		t.Fatalf("legacy login: %d %v", code, res)
	}
	user, _ := res["user"].(map[string]interface{})
	if user == nil || user["role"] != "school_owner" {
		t.Fatalf("legacy login user role: %v", res["user"])
	}
	if _, ok := user["_id"].(string); !ok {
		t.Fatalf("legacy login user _id must be a string: %v", user["_id"])
	}
	legacyToken, _ := res["token"].(string)
	if legacyToken == "" {
		t.Fatal("legacy login must return an access token")
	}

	// WhoAmI via the cookie-session access token.
	code, res = a.do(t, "GET", "/api/auth/WhoAmI", legacyToken, nil)
	if code != 200 {
		t.Fatalf("WhoAmI: %d %v", code, res)
	}
	if res["user"].(map[string]interface{})["username"] != "legowner" {
		t.Fatalf("WhoAmI username: %v", res["user"])
	}

	// Class create: Node returns classData (frontend also reads class).
	code, res = a.do(t, "POST", "/api/classes/create", legacyToken, map[string]interface{}{
		"name": "Fasalka 1", "level": "1",
	})
	if code != 201 {
		t.Fatalf("create class: %d %v", code, res)
	}
	classObj, _ := res["classData"].(map[string]interface{})
	classIDStr, _ := classObj["_id"].(string)
	if classIDStr == "" || res["class"] == nil {
		t.Fatalf("create class shape: %v", res)
	}

	// Teacher create (JSON body; multipart also supported).
	code, res = a.do(t, "POST", "/api/teachers/create", legacyToken, map[string]interface{}{
		"name": "Macalin Axmed", "number": "0611000001", "email": "t1@legschool.so",
		"subject": "Quran", "assignedClasses": []interface{}{classIDStr},
	})
	if code != 201 {
		t.Fatalf("create teacher: %d %v", code, res)
	}
	teacherObj, _ := res["teacher"].(map[string]interface{})
	teacherIDStr, _ := teacherObj["_id"].(string)
	if teacherIDStr == "" || teacherObj["name"] != "Macalin Axmed" {
		t.Fatalf("create teacher shape: %v", res)
	}

	// Student create + populated detail.
	code, res = a.do(t, "POST", "/api/students/create", legacyToken, map[string]interface{}{
		"fullname": "Arday Cali", "age": 10, "gender": "male",
		"motherNumber": "0611000002", "fatherNumber": "0611000003", "classId": classIDStr,
		"guardianName": "Waalid Cali", "guardianType": "father", "guardianPhone": "0611000004",
		"registrationDate": "2026-09-01",
		"monthlyFee":       map[string]interface{}{"exempt": true},
	})
	if code != 201 {
		t.Fatalf("create student: %d %v", code, res)
	}
	studentObj, _ := res["student"].(map[string]interface{})
	studentIDStr, _ := studentObj["_id"].(string)
	if studentIDStr == "" {
		t.Fatalf("create student shape: %v", res)
	}
	code, res = a.do(t, "GET", "/api/students/getId/"+studentIDStr, legacyToken, nil)
	if code != 200 {
		t.Fatalf("get student: %d %v", code, res)
	}
	detail, _ := res["student"].(map[string]interface{})
	if _, ok := detail["examRecords"]; !ok {
		t.Fatalf("student detail must populate examRecords: %v", detail)
	}
	if cls, _ := detail["class"].(map[string]interface{}); cls == nil || cls["name"] != "Fasalka 1" {
		t.Fatalf("student detail class: %v", detail["class"])
	}

	// Subject create (superset: bare fields + subject key) and list.
	code, res = a.do(t, "POST", "/api/subjects/create", legacyToken, map[string]interface{}{
		"name": "Quran", "code": "QUR",
	})
	if code != 201 {
		t.Fatalf("create subject: %d %v", code, res)
	}
	subjObj, _ := res["subject"].(map[string]interface{})
	subjectIDStr, _ := subjObj["_id"].(string)
	if subjectIDStr == "" || res["_id"] == nil {
		t.Fatalf("create subject shape: %v", res)
	}
	code, res = a.do(t, "GET", "/api/subjects", legacyToken, nil)
	if code != 200 || res["count"] == nil {
		t.Fatalf("list subjects: %d %v", code, res)
	}

	// Attendance create + flat list (frontend attendanceStore shape).
	code, res = a.do(t, "POST", "/api/attendance/create", legacyToken, map[string]interface{}{
		"classId": classIDStr, "date": "2026-09-01",
		"students": []interface{}{map[string]interface{}{"student": studentIDStr, "status": "present"}},
	})
	if code != 201 {
		t.Fatalf("create attendance: %d %v", code, res)
	}
	if res["attendance"] == nil {
		t.Fatalf("attendance create shape: %v", res)
	}
	code, res = a.do(t, "GET", "/api/attendance/getAll", legacyToken, nil)
	if code != 200 {
		t.Fatalf("attendance getAll: %d %v", code, res)
	}
	if arr, _ := res["attendance"].([]interface{}); len(arr) < 1 {
		t.Fatalf("attendance getAll must list rows: %v", res)
	}

	// Exam create (+duplicate rejection) — frontend reads data.exam.
	examBody := map[string]interface{}{
		"studentId": studentIDStr, "classId": classIDStr, "teacher": teacherIDStr,
		"subjectId": subjectIDStr, "examType": "oral", "date": "2026-09-02",
		"obtainedMarks": 8, "totalMarks": 10,
	}
	code, res = a.do(t, "POST", "/api/exams/create", legacyToken, examBody)
	if code != 201 {
		t.Fatalf("create exam: %d %v", code, res)
	}
	if res["exam"] == nil || res["data"] == nil {
		t.Fatalf("exam create shape: %v", res)
	}
	code, res = a.do(t, "POST", "/api/exams/create", legacyToken, examBody)
	if code != 400 || res["success"] != false {
		t.Fatalf("duplicate exam: want 400 success:false, got %d %v", code, res)
	}

	// Daily Quran create (+duplicate rejection) — frontend reads data.data.
	dailyBody := map[string]interface{}{
		"studentId": studentIDStr, "classId": classIDStr, "date": "2026-09-03",
		"status": "gartay", "surah": "Al-Fatiha", "fromVerse": "1", "toVerse": "7",
	}
	code, res = a.do(t, "POST", "/api/dailyQuran/create", legacyToken, dailyBody)
	if code != 201 {
		t.Fatalf("create daily quran: %d %v", code, res)
	}
	if d, _ := res["data"].(map[string]interface{}); d == nil || d["status"] != "gartay" {
		t.Fatalf("daily quran shape: %v", res)
	}
	code, res = a.do(t, "POST", "/api/dailyQuran/create", legacyToken, dailyBody)
	if code != 400 || res["success"] != false {
		t.Fatalf("duplicate daily quran: want 400, got %d %v", code, res)
	}

	// Fees: create, duplicate-is-200, statistics.
	feeBody := map[string]interface{}{
		"studentId": studentIDStr, "classId": classIDStr, "month": 9, "year": 2026, "amount": 100,
	}
	code, res = a.do(t, "POST", "/api/fees/create", legacyToken, feeBody)
	if code != 201 {
		t.Fatalf("create fee: %d %v", code, res)
	}
	code, res = a.do(t, "POST", "/api/fees/create", legacyToken, feeBody)
	if code != 200 {
		t.Fatalf("duplicate fee: want 200, got %d %v", code, res)
	}
	code, res = a.do(t, "GET", "/api/fees/statistics?month=9&year=2026", legacyToken, nil)
	if code != 200 {
		t.Fatalf("fee statistics: %d %v", code, res)
	}
	if st, _ := res["statistics"].(map[string]interface{}); st == nil || st["totalFees"].(float64) < 1 {
		t.Fatalf("fee statistics shape: %v", res)
	}

	// Salary create + finance summary.
	code, res = a.do(t, "POST", "/api/salaries/create", legacyToken, map[string]interface{}{
		"teacherId": teacherIDStr, "amount": 500, "bonus": 50, "deductions": 10, "month": 9, "year": 2026,
	})
	if code != 201 {
		t.Fatalf("create salary: %d %v", code, res)
	}
	if sr, _ := res["salaryRecord"].(map[string]interface{}); sr == nil || sr["totalAmount"].(float64) != 540 {
		t.Fatalf("salary shape: %v", res)
	}
	code, res = a.do(t, "GET", "/api/finance/summary?month=9&year=2026", legacyToken, nil)
	if code != 200 {
		t.Fatalf("finance summary: %d %v", code, res)
	}
	if res["summary"] == nil {
		t.Fatalf("finance summary shape: %v", res)
	}

	// Tenant isolation: a second school's owner cannot read this student.
	otherToken, _ := a.registerAndApprove(t, "legowner2", "legowner2@test.so", "Other School")
	code, _ = a.do(t, "GET", "/api/students/getId/"+studentIDStr, otherToken, nil)
	if code != 404 {
		t.Fatalf("cross-tenant student read: want 404, got %d", code)
	}

	// Teacher account (created by owner via signUp) sees only assigned class
	// data and cannot create students.
	code, res = a.do(t, "POST", "/api/auth/signUp", legacyToken, map[string]interface{}{
		"username": "legteacher", "password": "Passw0rd123", "email": "t1@legschool.so", "role": "teacher",
	})
	if code != 201 {
		t.Fatalf("teacher signup by owner: %d %v", code, res)
	}
	code, res = a.do(t, "POST", "/api/auth/login", "", map[string]interface{}{
		"email": "t1@legschool.so", "password": "Passw0rd123",
	})
	if code != 200 {
		t.Fatalf("teacher legacy login: %d %v", code, res)
	}
	teacherToken, _ := res["token"].(string)
	code, res = a.do(t, "GET", "/api/classes/getAll", teacherToken, nil)
	if code != 200 {
		t.Fatalf("teacher classes: %d %v", code, res)
	}
	found := false
	for _, c := range res["classes"].([]interface{}) {
		if c.(map[string]interface{})["_id"] == classIDStr {
			found = true
		}
	}
	if !found {
		t.Fatalf("teacher must see assigned class: %v", res)
	}
	code, _ = a.do(t, "POST", "/api/students/create", teacherToken, map[string]interface{}{
		"fullname": "Should Fail", "motherNumber": "1", "fatherNumber": "2", "classId": classIDStr,
	})
	if code != 403 {
		t.Fatalf("teacher creating student: want 403, got %d", code)
	}
	// Platform Super Admin must NOT receive school-level financial access:
	// every financial endpoint rejects the platform token, while the platform
	// dashboard itself remains available.
	platformToken, _ := a.login(t, "superadmin", "AdminPass123")
	for _, p := range []string{
		"/api/fees/statistics?month=9&year=2026",
		"/api/fees/getAll",
		"/api/family-fees/getAll",
		"/api/salaries/getAll",
		"/api/salaries/statistics",
		"/api/finance/summary?month=9&year=2026",
		"/api/finance/getAll",
		"/api/finance/yearly-breakdown?year=2026",
	} {
		code, _ = a.do(t, "GET", p, platformToken, nil)
		if code != 403 {
			t.Fatalf("platform token on %s: want 403, got %d", p, code)
		}
	}
	code, _ = a.do(t, "GET", "/api/v1/platform/dashboard", platformToken, nil)
	if code != 200 {
		t.Fatalf("platform dashboard for platform token: %d", code)
	}
	// Owner bearer token from the platform login also authenticates legacy routes.
	code, _ = a.do(t, "GET", fmt.Sprintf("/api/classes/getId/%s", classIDStr), ownerToken, nil)
	if code != 200 {
		t.Fatalf("platform token on legacy route: %d", code)
	}
}

// TestStudentRegistrationContract validates the current Quranic Academy
// student-registration endpoint (/api/students/create) requires every
// mandatory field while keeping optional fields optional, and enforces
// the fee contract (No Fee needs no amount; Monthly Fee needs an amount).
func TestStudentRegistrationContract(t *testing.T) {
	a := setup(t)

	ownerToken, _ := a.registerAndApprove(t, "regowner", "regowner@test.so", "Reg School")
	token := ownerToken

	// Create a class for the student.
	code, res := a.do(t, "POST", "/api/classes/create", token, map[string]interface{}{
		"name": "Fasalka Reg", "level": "1",
	})
	if code != 201 {
		t.Fatalf("create class: %d %v", code, res)
	}
	classObj, _ := res["classData"].(map[string]interface{})
	classIDStr, _ := classObj["_id"].(string)
	if classIDStr == "" {
		t.Fatalf("no class id: %v", res)
	}

	base := func(name string) map[string]interface{} {
		return map[string]interface{}{
			"fullname": name, "age": 10, "gender": "male", "classId": classIDStr,
			"guardianName": "Waalid Cusub", "guardianType": "father", "guardianPhone": "0611000004",
			"registrationDate": "2026-09-01",
			"monthlyFee":       map[string]interface{}{"exempt": true},
		}
	}

	// 1. Missing full name.
	b := base("N1")
	delete(b, "fullname")
	b["fullname"] = ""
	code, _ = a.do(t, "POST", "/api/students/create", token, b)
	if code != 400 {
		t.Fatalf("missing fullname: want 400 got %d", code)
	}

	// 2. Missing gender.
	b = base("N2")
	delete(b, "gender")
	b["gender"] = ""
	code, _ = a.do(t, "POST", "/api/students/create", token, b)
	if code != 400 {
		t.Fatalf("missing gender: want 400 got %d", code)
	}

	// 3. Missing class.
	b = base("N3")
	delete(b, "classId")
	b["classId"] = ""
	code, _ = a.do(t, "POST", "/api/students/create", token, b)
	if code != 400 {
		t.Fatalf("missing class: want 400 got %d", code)
	}

	// 4. Missing guardian name.
	b = base("N4")
	delete(b, "guardianName")
	b["guardianName"] = ""
	code, _ = a.do(t, "POST", "/api/students/create", token, b)
	if code != 400 {
		t.Fatalf("missing guardianName: want 400 got %d", code)
	}

	// 5. Missing guardian type.
	b = base("N5")
	delete(b, "guardianType")
	b["guardianType"] = ""
	code, _ = a.do(t, "POST", "/api/students/create", token, b)
	if code != 400 {
		t.Fatalf("missing guardianType: want 400 got %d", code)
	}

	// 6. Missing guardian phone.
	b = base("N6")
	delete(b, "guardianPhone")
	b["guardianPhone"] = ""
	code, _ = a.do(t, "POST", "/api/students/create", token, b)
	if code != 400 {
		t.Fatalf("missing guardianPhone: want 400 got %d", code)
	}

	// 7. Missing registration date.
	b = base("N7")
	delete(b, "registrationDate")
	b["registrationDate"] = ""
	code, _ = a.do(t, "POST", "/api/students/create", token, b)
	if code != 400 {
		t.Fatalf("missing registrationDate: want 400 got %d", code)
	}

	// 8. Missing fee type entirely.
	b = base("N8")
	delete(b, "monthlyFee")
	delete(b, "monthlyFeeExempt")
	code, _ = a.do(t, "POST", "/api/students/create", token, b)
	if code != 400 {
		t.Fatalf("missing fee type: want 400 got %d", code)
	}

	// 9. Monthly fee selected but no amount (amount <= 0).
	b = base("N9")
	b["monthlyFee"] = map[string]interface{}{"exempt": false, "amount": 0}
	code, _ = a.do(t, "POST", "/api/students/create", token, b)
	if code != 400 {
		t.Fatalf("monthly fee no amount: want 400 got %d", code)
	}

	// 10. No Fee (exempt) without amount -> must succeed.
	b = base("N10")
	b["monthlyFee"] = map[string]interface{}{"exempt": true}
	code, res = a.do(t, "POST", "/api/students/create", token, b)
	if code != 201 {
		t.Fatalf("no fee without amount: want 201 got %d %v", code, res)
	}
	studentObj, _ := res["student"].(map[string]interface{})
	studentIDStr, _ := studentObj["_id"].(string)
	if studentIDStr == "" {
		t.Fatalf("no fee student shape: %v", res)
	}

	// 11. Monthly fee with valid amount -> must succeed.
	b = base("N11")
	b["monthlyFee"] = map[string]interface{}{"exempt": false, "amount": 15}
	code, res = a.do(t, "POST", "/api/students/create", token, b)
	if code != 201 {
		t.Fatalf("monthly fee with amount: want 201 got %d %v", code, res)
	}
	studentObj2, _ := res["student"].(map[string]interface{})
	studentIDStr2, _ := studentObj2["_id"].(string)
	if studentIDStr2 == "" {
		t.Fatalf("monthly fee student shape: %v", res)
	}

	// 12. Optional fields truly optional: create with only required fields + optional mother/father.
	b = base("N12")
	delete(b, "motherNumber")
	delete(b, "fatherNumber")
	delete(b, "address")
	delete(b, "previousMadrasah")
	delete(b, "notes")
	delete(b, "profileImage")
	b["monthlyFee"] = map[string]interface{}{"exempt": true}
	code, _ = a.do(t, "POST", "/api/students/create", token, b)
	if code != 201 {
		t.Fatalf("optional fields omitted: want 201 got %d %v", code, res)
	}

	// 13. Tenant isolation: second owner cannot read this student.
	otherToken, _ := a.registerAndApprove(t, "regowner2", "regowner2@test.so", "Other School")
	code, _ = a.do(t, "GET", "/api/students/getId/"+studentIDStr, otherToken, nil)
	if code != 404 {
		t.Fatalf("cross-tenant student read: want 404 got %d", code)
	}

	// 14. Verify persistence: owner can read their own student.
	code, res = a.do(t, "GET", "/api/students/getId/"+studentIDStr, token, nil)
	if code != 200 {
		t.Fatalf("owner read own student: want 200 got %d", code)
	}
	detail, _ := res["student"].(map[string]interface{})
	if detail["guardianName"] != "Waalid Cusub" {
		t.Fatalf("guardianName not persisted: %v", detail)
	}
	if detail["registrationDate"] == nil {
		t.Fatalf("registrationDate not persisted: %v", detail)
	}
}
