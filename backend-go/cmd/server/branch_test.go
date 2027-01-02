package main

import (
	"fmt"
	"testing"
)

func branchBody(name, code string) map[string]interface{} {
	return map[string]interface{}{"name": name, "code": code, "address": "123 Main St", "phone": "+252610000000", "description": "Test branch", "isActive": true}
}

func TestBranchCRUDAndIsolation(t *testing.T) {
	a := setup(t)
	tokenA, _ := a.registerAndApprove(t, "ownerA", "ownera@test.so", "School A")
	tokenB, _ := a.registerAndApprove(t, "ownerB", "ownerb@test.so", "School B")

	code, res := a.do(t, "POST", "/api/v1/school/branches", tokenA, branchBody("Main", "MAIN"))
	if code != 201 {
		t.Fatalf("create branch A: %d %v", code, res)
	}
	branchA1 := data(t, res)["branch"].(map[string]interface{})["id"].(float64)

	code, res = a.do(t, "POST", "/api/v1/school/branches", tokenA, branchBody("North", "NORTH"))
	if code != 201 {
		t.Fatalf("create branch A2: %d %v", code, res)
	}
	branchA2 := data(t, res)["branch"].(map[string]interface{})["id"].(float64)

	code, _ = a.do(t, "POST", "/api/v1/school/branches", tokenA, branchBody("Dup", "MAIN"))
	if code != 422 {
		t.Fatalf("dup branch code: want 422 got %d %v", code, res)
	}

	code, res = a.do(t, "GET", "/api/v1/school/branches", tokenA, nil)
	if code != 200 {
		t.Fatalf("list branches A: %d %v", code, res)
	}
	got := res["data"].([]interface{})
	if len(got) != 2 {
		t.Fatalf("expected 2 branches for A, got %d", len(got))
	}

	code, res = a.do(t, "GET", fmt.Sprintf("/api/v1/school/branches/%.0f", branchA1), tokenA, nil)
	if code != 200 {
		t.Fatalf("get branch A: %d %v", code, res)
	}
	if data(t, res)["branch"].(map[string]interface{})["code"] != "MAIN" {
		t.Fatalf("branch code mismatch")
	}

	code, res = a.do(t, "PUT", fmt.Sprintf("/api/v1/school/branches/%.0f", branchA1), tokenA, map[string]interface{}{"name": "Main Renamed", "code": "MAIN", "address": "New Ave", "phone": "+252611111111", "description": "updated", "isActive": true})
	if code != 200 {
		t.Fatalf("update branch A: %d %v", code, res)
	}

	code, res = a.do(t, "POST", fmt.Sprintf("/api/v1/school/branches/%.0f/toggle", branchA1), tokenA, nil)
	if code != 200 {
		t.Fatalf("toggle branch A: %d %v", code, res)
	}
	if data(t, res)["branch"].(map[string]interface{})["isActive"] != false {
		t.Fatalf("branch should be inactive after toggle")
	}

	code, _ = a.do(t, "DELETE", fmt.Sprintf("/api/v1/school/branches/%.0f", branchA2), tokenA, nil)
	if code != 200 {
		t.Fatalf("delete branch A2: %d %v", code, res)
	}

	code, res = a.do(t, "GET", "/api/v1/school/branches", tokenB, nil)
	if code != 200 {
		t.Fatalf("list branches B: %d %v", code, res)
	}
	if len(res["data"].([]interface{})) != 0 {
		t.Fatalf("B should see 0 branches")
	}

	code, _ = a.do(t, "GET", fmt.Sprintf("/api/v1/school/branches/%.0f", branchA1), tokenB, nil)
	if code != 404 {
		t.Fatalf("B get A branch: want 404 got %d", code)
	}

	code, _ = a.do(t, "DELETE", fmt.Sprintf("/api/v1/school/branches/%.0f", branchA1), tokenB, nil)
	if code != 404 {
		t.Fatalf("B delete A branch: want 404 got %d", code)
	}
}

func TestBranchOnClassAndTeacher(t *testing.T) {
	a := setup(t)
	tokenA, _ := a.registerAndApprove(t, "ownerC", "ownerc@test.so", "School C")

	code, res := a.do(t, "POST", "/api/v1/school/branches", tokenA, branchBody("East", "EAST"))
	if code != 201 {
		t.Fatalf("create branch: %d %v", code, res)
	}
	branchID := data(t, res)["branch"].(map[string]interface{})["id"].(float64)

	code, res = a.do(t, "POST", "/api/v1/school/classes", tokenA, map[string]interface{}{"name": "Class C1", "level": "Beginner", "isActive": true, "branchId": branchID})
	if code != 201 {
		t.Fatalf("create class with branch: %d %v", code, res)
	}
	_ = data(t, res)["class"].(map[string]interface{})["id"].(float64)

	code, res = a.do(t, "GET", "/api/v1/school/classes?branch="+fmt.Sprintf("%.0f", branchID), tokenA, nil)
	if code != 200 {
		t.Fatalf("list classes by branch: %d %v", code, res)
	}
	cls := res["data"].([]interface{})
	if len(cls) != 1 {
		t.Fatalf("expected 1 class for branch, got %d", len(cls))
	}

	code, res = a.do(t, "POST", "/api/v1/school/teachers", tokenA, map[string]interface{}{"fullName": "Teacher C1", "username": "teacherc1", "email": "teacherc1@test.so", "phoneNumber": "+252612222222", "password": "Passw0rd123", "subject": "Quran", "branchId": branchID})
	if code != 201 {
		t.Fatalf("create teacher with branch: %d %v", code, res)
	}

	code, res = a.do(t, "GET", "/api/v1/school/teachers?branch="+fmt.Sprintf("%.0f", branchID), tokenA, nil)
	if code != 200 {
		t.Fatalf("list teachers by branch: %d %v", code, res)
	}
	tchs := res["data"].([]interface{})
	if len(tchs) != 1 {
		t.Fatalf("expected 1 teacher for branch, got %d", len(tchs))
	}

	code, _ = a.do(t, "DELETE", fmt.Sprintf("/api/v1/school/branches/%.0f", branchID), tokenA, nil)
	if code != 422 {
		t.Fatalf("delete branch with class: want 422 got %d %v", code, res)
	}

	code, _ = a.do(t, "POST", "/api/v1/school/classes", tokenA, map[string]interface{}{"name": "Class C2", "level": "Beginner", "isActive": true, "branchId": 99999})
	if code != 422 {
		t.Fatalf("class invalid branch: want 422 got %d %v", code, res)
	}
}

func TestBranchTeacherEditAndSafeDelete(t *testing.T) {
	a := setup(t)
	token, _ := a.registerAndApprove(t, "branchteacher", "branchteacher@test.so", "Branch Teacher School")
	otherToken, _ := a.registerAndApprove(t, "branchteacherother", "branchteacherother@test.so", "Other Branch Teacher School")
	code, res := a.do(t, "POST", "/api/v1/school/branches", token, branchBody("North", "north-1"))
	if code != 201 {
		t.Fatalf("create branch: %d %v", code, res)
	}
	branchID := data(t, res)["branch"].(map[string]interface{})["id"].(float64)
	code, _ = a.do(t, "POST", "/api/v1/school/teachers", otherToken, map[string]interface{}{
		"fullName": "Foreign Branch Teacher", "username": "foreignbranchteacher", "email": "foreignbranchteacher@test.so",
		"password": "Passw0rd123", "branchId": branchID,
	})
	if code != 422 {
		t.Fatalf("teacher assigned to another school's branch: want 422 got %d", code)
	}

	code, res = a.do(t, "POST", "/api/v1/school/teachers", token, map[string]interface{}{
		"fullName": "Branch Teacher", "username": "branchteacher1", "email": "branchteacher1@test.so",
		"phoneNumber": "+252610000001", "password": "Passw0rd123", "subject": "Quran", "branchId": branchID,
	})
	if code != 201 {
		t.Fatalf("create teacher: %d %v", code, res)
	}
	teacherID := data(t, res)["teacher"].(map[string]interface{})["id"].(float64)

	code, _ = a.do(t, "DELETE", fmt.Sprintf("/api/v1/school/branches/%.0f", branchID), token, nil)
	if code != 422 {
		t.Fatalf("delete branch assigned to teacher: want 422 got %d", code)
	}

	code, res = a.do(t, "PUT", fmt.Sprintf("/api/v1/school/teachers/%.0f", teacherID), token, map[string]interface{}{
		"fullName": "Branch Teacher Updated", "email": "branchteacher1@test.so", "phoneNumber": "+252610000002", "subject": "Hifdh", "branchId": nil,
	})
	if code != 200 {
		t.Fatalf("update teacher assignment: %d %v", code, res)
	}

	code, _ = a.do(t, "DELETE", fmt.Sprintf("/api/v1/school/branches/%.0f", branchID), token, nil)
	if code != 200 {
		t.Fatalf("delete unassigned branch: want 200 got %d", code)
	}
}

func TestBranchValidationAndCodeNormalization(t *testing.T) {
	a := setup(t)
	token, _ := a.registerAndApprove(t, "branchvalidate", "branchvalidate@test.so", "Branch Validation School")

	code, res := a.do(t, "POST", "/api/v1/school/branches", token, branchBody("North", " north-1 "))
	if code != 201 {
		t.Fatalf("create normalized branch: %d %v", code, res)
	}
	branchID := data(t, res)["branch"].(map[string]interface{})["id"].(float64)
	if got := data(t, res)["branch"].(map[string]interface{})["code"]; got != "NORTH-1" {
		t.Fatalf("expected normalized code NORTH-1, got %v", got)
	}
	code, res = a.do(t, "POST", "/api/v1/school/branches", token, branchBody("South", "SOUTH"))
	if code != 201 {
		t.Fatalf("create second branch: %d %v", code, res)
	}

	code, _ = a.do(t, "POST", "/api/v1/school/branches", token, branchBody("Invalid", "bad code"))
	if code != 422 {
		t.Fatalf("invalid code: want 422 got %d", code)
	}
	code, _ = a.do(t, "PUT", fmt.Sprintf("/api/v1/school/branches/%.0f", branchID), token, branchBody(" ", "VALID"))
	if code != 422 {
		t.Fatalf("blank name update: want 422 got %d", code)
	}
	code, _ = a.do(t, "PUT", fmt.Sprintf("/api/v1/school/branches/%.0f", branchID), token, branchBody("North", "south"))
	if code != 422 {
		t.Fatalf("duplicate code update: want 422 got %d", code)
	}
}

func TestHistoricalBranchSnapshot(t *testing.T) {
	a := setup(t)
	tokenA, _ := a.registerAndApprove(t, "ownerD", "ownerd@test.so", "School D")

	code, res := a.do(t, "POST", "/api/v1/school/branches", tokenA, branchBody("North", "NORTH"))
	if code != 201 {
		t.Fatalf("create branch N: %d %v", code, res)
	}
	branchN := data(t, res)["branch"].(map[string]interface{})["id"].(float64)

	code, res = a.do(t, "POST", "/api/v1/school/branches", tokenA, branchBody("South", "SOUTH"))
	if code != 201 {
		t.Fatalf("create branch S: %d %v", code, res)
	}
	branchS := data(t, res)["branch"].(map[string]interface{})["id"].(float64)

	code, res = a.do(t, "POST", "/api/v1/school/classes", tokenA, map[string]interface{}{"name": "Class N", "level": "L1", "isActive": true, "branchId": branchN})
	if code != 201 {
		t.Fatalf("create class N: %d %v", code, res)
	}
	classN := data(t, res)["class"].(map[string]interface{})["id"].(float64)

	code, res = a.do(t, "POST", "/api/v1/school/classes", tokenA, map[string]interface{}{"name": "Class S", "level": "L1", "isActive": true, "branchId": branchS})
	if code != 201 {
		t.Fatalf("create class S: %d %v", code, res)
	}
	classS := data(t, res)["class"].(map[string]interface{})["id"].(float64)

	code, res = a.do(t, "POST", "/api/v1/school/students", tokenA, map[string]interface{}{"fullName": "Student N", "age": 10, "gender": "male", "classId": classN, "motherNumber": "0611111111", "fatherNumber": "0622222222"})
	if code != 201 {
		t.Fatalf("create student N: %d %v", code, res)
	}
	studentN := data(t, res)["student"].(map[string]interface{})["id"].(float64)

	code, res = a.do(t, "POST", "/api/v1/school/students", tokenA, map[string]interface{}{"fullName": "Student S", "age": 10, "gender": "male", "classId": classS, "motherNumber": "0633333333", "fatherNumber": "0644444444"})
	if code != 201 {
		t.Fatalf("create student S: %d %v", code, res)
	}
	studentS := data(t, res)["student"].(map[string]interface{})["id"].(float64)

	code, res = a.do(t, "POST", "/api/v1/school/attendance", tokenA, map[string]interface{}{"studentId": studentN, "date": "2026-01-05", "status": "present"})
	if code != 200 {
		t.Fatalf("mark attendance N: %d %v", code, res)
	}
	code, res = a.do(t, "POST", "/api/v1/school/attendance", tokenA, map[string]interface{}{"studentId": studentS, "date": "2026-01-05", "status": "present"})
	if code != 200 {
		t.Fatalf("mark attendance S: %d %v", code, res)
	}

	code, res = a.do(t, "GET", "/api/v1/school/attendance?date=2026-01-05&branch="+fmt.Sprintf("%.0f", branchN), tokenA, nil)
	if code != 200 {
		t.Fatalf("list attendance branch N: %d %v", code, res)
	}
	attN := res["data"].([]interface{})
	if len(attN) != 1 {
		t.Fatalf("expected 1 attendance for branch N, got %d", len(attN))
	}
	if attN[0].(map[string]interface{})["branchId"] == nil {
		t.Fatalf("attendance N should have snapshot branchId")
	}

	code, res = a.do(t, "GET", "/api/v1/school/attendance?date=2026-01-05&branch="+fmt.Sprintf("%.0f", branchS), tokenA, nil)
	if code != 200 {
		t.Fatalf("list attendance branch S: %d %v", code, res)
	}
	attS := res["data"].([]interface{})
	if len(attS) != 1 {
		t.Fatalf("expected 1 attendance for branch S, got %d", len(attS))
	}

	code, res = a.do(t, "POST", "/api/v1/school/quran", tokenA, map[string]interface{}{"studentId": studentN, "surah": "Al-Fatiha", "ayahFrom": 1, "ayahTo": 7, "type": "sabaq", "date": "2026-01-05"})
	if code != 201 {
		t.Fatalf("create quran N: %d %v", code, res)
	}
	code, res = a.do(t, "GET", "/api/v1/school/quran?branch="+fmt.Sprintf("%.0f", branchN), tokenA, nil)
	if code != 200 {
		t.Fatalf("list quran branch N: %d %v", code, res)
	}
	qN := res["data"].([]interface{})
	if len(qN) != 1 {
		t.Fatalf("expected 1 quran record for branch N, got %d", len(qN))
	}

	code, res = a.do(t, "PUT", fmt.Sprintf("/api/v1/school/classes/%.0f", classN), tokenA, map[string]interface{}{"name": "Class N", "level": "L1", "isActive": true, "branchId": branchS})
	if code != 200 {
		t.Fatalf("reassign class N to S: %d %v", code, res)
	}
	code, res = a.do(t, "GET", "/api/v1/school/attendance?date=2026-01-05&branch="+fmt.Sprintf("%.0f", branchN), tokenA, nil)
	if code != 200 {
		t.Fatalf("list attendance branch N after reassign: %d %v", code, res)
	}
	attN2 := res["data"].([]interface{})
	if len(attN2) != 1 {
		t.Fatalf("historical record should remain under branch N, got %d", len(attN2))
	}
}
