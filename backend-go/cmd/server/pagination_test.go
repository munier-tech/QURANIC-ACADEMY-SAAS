package main

import (
	"fmt"
	"testing"
)

func TestPaginationEnvelopeAndPaging(t *testing.T) {
	a := setup(t)
	token, _ := a.registerAndApprove(t, "pagowner", "pag@test.so", "Pagination School")

	code, res := a.do(t, "POST", "/api/v1/school/classes", token, map[string]interface{}{
		"name": "Halaqa P1", "level": "Beginner", "isActive": true,
	})
	if code != 201 {
		t.Fatalf("create class: %d %v", code, res)
	}
	classID := data(t, res)["class"].(map[string]interface{})["id"].(float64)

	for i := 1; i <= 5; i++ {
		code, res = a.do(t, "POST", "/api/v1/school/students", token, map[string]interface{}{
			"fullName": fmt.Sprintf("Student %d", i),
			"age":      10 + i,
			"gender":   "male",
			"classId":  classID,
		})
		if code != 201 {
			t.Fatalf("create student %d: %d %v", i, code, res)
		}
	}

	// Page 1 of 3 (page_size=2)
	code, res = a.do(t, "GET", "/api/v1/school/students?page=1&page_size=2&sort_by=full_name&sort_dir=asc", token, nil)
	if code != 200 {
		t.Fatalf("v1 page 1: %d %v", code, res)
	}
	items1 := res["data"].([]interface{})
	pg1 := res["pagination"].(map[string]interface{})
	if len(items1) != 2 || pg1["total_items"].(float64) != 5 || pg1["total_pages"].(float64) != 3 || pg1["has_next"] != true || pg1["has_prev"] != false {
		t.Fatalf("unexpected v1 page 1: items=%d pg=%v", len(items1), pg1)
	}

	// Page 3 of 3 (1 remaining item)
	code, res = a.do(t, "GET", "/api/v1/school/students?page=3&page_size=2&sort_by=full_name&sort_dir=asc", token, nil)
	if code != 200 {
		t.Fatalf("v1 page 3: %d %v", code, res)
	}
	items3 := res["data"].([]interface{})
	pg3 := res["pagination"].(map[string]interface{})
	if len(items3) != 1 || pg3["has_next"] != false || pg3["has_prev"] != true {
		t.Fatalf("unexpected v1 page 3: items=%d pg=%v", len(items3), pg3)
	}

	// Out-of-range page returns empty array, never null
	code, res = a.do(t, "GET", "/api/v1/school/students?page=99&page_size=2", token, nil)
	if code != 200 {
		t.Fatalf("v1 page 99: %d %v", code, res)
	}
	items99, ok := res["data"].([]interface{})
	if !ok || len(items99) != 0 {
		t.Fatalf("expected empty slice on out-of-range page, got %T %v", res["data"], res["data"])
	}

	// Legacy endpoint returns standardized {data, pagination} + backward-compatible key
	code, res = a.do(t, "GET", "/api/students/getAll?page=2&limit=2", token, nil)
	if code != 200 {
		t.Fatalf("legacy page 2: %d %v", code, res)
	}
	legData := res["data"].([]interface{})
	legStudents := res["students"].([]interface{})
	legPg := res["pagination"].(map[string]interface{})
	if len(legData) != 2 || len(legStudents) != 2 || legPg["total_items"].(float64) != 5 || legPg["has_next"] != true || legPg["has_prev"] != true {
		t.Fatalf("unexpected legacy page 2: data=%d students=%d pg=%v", len(legData), len(legStudents), legPg)
	}
}
