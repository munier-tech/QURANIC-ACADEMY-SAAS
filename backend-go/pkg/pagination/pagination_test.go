package pagination

import (
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestParseDefaultsAndClamping(t *testing.T) {
	gin.SetMode(gin.TestMode)

	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest("GET", "/items", nil)
	p := Parse(c)
	if p.Page != 1 || p.PageSize != 20 || p.SortDir != "desc" || p.Search != "" {
		t.Fatalf("unexpected defaults: %+v", p)
	}

	c2, _ := gin.CreateTestContext(httptest.NewRecorder())
	c2.Request = httptest.NewRequest("GET", "/items?page=-3&limit=500&sort_by=name&sort_dir=ASC&search=%20ali%20", nil)
	p2 := Parse(c2)
	if p2.Page != 1 || p2.PageSize != MaxPageSize || p2.SortBy != "name" || p2.SortDir != "asc" || p2.Search != "ali" {
		t.Fatalf("unexpected clamped params: %+v", p2)
	}

	c3, _ := gin.CreateTestContext(httptest.NewRecorder())
	c3.Request = httptest.NewRequest("GET", "/items?page=3&page_size=15", nil)
	p3 := Parse(c3)
	if p3.Page != 3 || p3.PageSize != 15 || p3.Offset() != 30 {
		t.Fatalf("unexpected offset params: %+v offset=%d", p3, p3.Offset())
	}
}

func TestBuildMetaAndSlice(t *testing.T) {
	meta := BuildMeta(2, 10, 25)
	if meta.TotalPages != 3 || !meta.HasNext || !meta.HasPrev {
		t.Fatalf("unexpected meta: %+v", meta)
	}

	emptyMeta := BuildMeta(1, 20, 0)
	if emptyMeta.TotalPages != 0 || emptyMeta.HasNext || emptyMeta.HasPrev {
		t.Fatalf("unexpected empty meta: %+v", emptyMeta)
	}

	items := []int{1, 2, 3, 4, 5}
	page, m := PaginateSlice(items, Params{Page: 2, PageSize: 2})
	if len(page) != 2 || page[0] != 3 || page[1] != 4 || m.TotalItems != 5 || m.TotalPages != 3 {
		t.Fatalf("unexpected slice result: %v %+v", page, m)
	}

	oob, _ := PaginateSlice(items, Params{Page: 10, PageSize: 2})
	if oob == nil || len(oob) != 0 {
		t.Fatalf("expected non-nil empty slice for out-of-bounds page, got %v", oob)
	}
}

func TestOrderClauseAllowlist(t *testing.T) {
	allowed := map[string]string{"name": "full_name", "created_at": "created_at"}
	if got := OrderClause(Params{SortBy: "name", SortDir: "asc"}, allowed, "created_at DESC", "id DESC"); got != "full_name ASC, id DESC" {
		t.Fatalf("unexpected order clause: %q", got)
	}
	if got := OrderClause(Params{SortBy: "DROP TABLE", SortDir: "asc"}, allowed, "created_at DESC", "id DESC"); got != "created_at DESC, id DESC" {
		t.Fatalf("unsafe sort_by was not rejected: %q", got)
	}
}
