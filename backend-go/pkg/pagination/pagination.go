package pagination

import (
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

const (
	DefaultPage     = 1
	DefaultPageSize = 20
	MaxPageSize     = 100
)

// Params holds normalized pagination, sorting, and search query parameters.
type Params struct {
	Page     int
	PageSize int
	SortBy   string
	SortDir  string
	Search   string
}

// Offset returns the SQL OFFSET for the current page and page size.
func (p Params) Offset() int {
	if p.Page <= 1 {
		return 0
	}
	return (p.Page - 1) * p.PageSize
}

// Meta describes the pagination state returned in every paginated list response.
type Meta struct {
	Page       int   `json:"page"`
	PageSize   int   `json:"page_size"`
	TotalItems int64 `json:"total_items"`
	TotalPages int   `json:"total_pages"`
	HasNext    bool  `json:"has_next"`
	HasPrev    bool  `json:"has_prev"`
}

// Response is the standardized JSON envelope for paginated list endpoints.
type Response[T any] struct {
	Data       []T  `json:"data"`
	Pagination Meta `json:"pagination"`
}

// NewResponse constructs a Response ensuring Data is never nil (serializes as [] instead of null).
func NewResponse[T any](items []T, meta Meta) Response[T] {
	if items == nil {
		items = []T{}
	}
	return Response[T]{
		Data:       items,
		Pagination: meta,
	}
}

// Parse extracts and clamps page, page_size/limit, sort_by, sort_dir, and search from Gin query params.
func Parse(c *gin.Context, defaultSize ...int) Params {
	defSize := DefaultPageSize
	if len(defaultSize) > 0 && defaultSize[0] >= 1 && defaultSize[0] <= MaxPageSize {
		defSize = defaultSize[0]
	}

	page := DefaultPage
	if raw := strings.TrimSpace(c.Query("page")); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil && n >= 1 {
			page = n
		}
	}

	pageSize := defSize
	rawSize := strings.TrimSpace(c.Query("page_size"))
	if rawSize == "" {
		rawSize = strings.TrimSpace(c.Query("limit"))
	}
	if rawSize != "" {
		if n, err := strconv.Atoi(rawSize); err == nil {
			if n < 1 {
				pageSize = 1
			} else if n > MaxPageSize {
				pageSize = MaxPageSize
			} else {
				pageSize = n
			}
		}
	}

	sortBy := strings.TrimSpace(c.Query("sort_by"))
	sortDir := strings.ToLower(strings.TrimSpace(c.Query("sort_dir")))
	if sortDir != "asc" && sortDir != "desc" {
		sortDir = "desc"
	}

	search := strings.TrimSpace(c.Query("search"))
	if search == "" {
		search = strings.TrimSpace(c.Query("q"))
	}

	return Params{
		Page:     page,
		PageSize: pageSize,
		SortBy:   sortBy,
		SortDir:  sortDir,
		Search:   search,
	}
}

// BuildMeta computes pagination metadata from page, pageSize, and totalItems.
func BuildMeta(page, pageSize int, totalItems int64) Meta {
	if page < 1 {
		page = DefaultPage
	}
	if pageSize < 1 {
		pageSize = DefaultPageSize
	}
	if totalItems < 0 {
		totalItems = 0
	}

	totalPages := 0
	if totalItems > 0 {
		totalPages = int((totalItems + int64(pageSize) - 1) / int64(pageSize))
	}

	return Meta{
		Page:       page,
		PageSize:   pageSize,
		TotalItems: totalItems,
		TotalPages: totalPages,
		HasNext:    page < totalPages,
		HasPrev:    page > 1 && totalPages > 0,
	}
}

// OrderClause builds an allowlisted SQL ORDER BY clause with a deterministic tie-breaker.
func OrderClause(p Params, allowed map[string]string, defaultOrder, tieBreaker string) string {
	dir := "DESC"
	if strings.EqualFold(p.SortDir, "asc") {
		dir = "ASC"
	}

	primary := defaultOrder
	if p.SortBy != "" && len(allowed) > 0 {
		if col, ok := allowed[p.SortBy]; ok && col != "" {
			primary = col + " " + dir
		}
	}
	if primary == "" {
		primary = tieBreaker
	}
	if tieBreaker == "" {
		return primary
	}
	// Avoid duplicating the tie-breaker column if it is already the primary order.
	lowerPrimary := strings.ToLower(primary)
	lowerTieCol := strings.ToLower(strings.Fields(tieBreaker)[0])
	if strings.HasPrefix(lowerPrimary, lowerTieCol+" ") || lowerPrimary == lowerTieCol {
		return primary
	}
	return primary + ", " + tieBreaker
}

// PaginateGORM counts matching rows on the already-filtered query, then loads the requested page.
func PaginateGORM[T any](db *gorm.DB, p Params, allowedSort map[string]string, defaultOrder string, out *[]T) (Meta, error) {
	var total int64
	if err := db.Count(&total).Error; err != nil {
		return Meta{}, err
	}

	meta := BuildMeta(p.Page, p.PageSize, total)
	if total == 0 {
		*out = []T{}
		return meta, nil
	}

	order := OrderClause(p, allowedSort, defaultOrder, "id DESC")
	if err := db.Order(order).Limit(p.PageSize).Offset(p.Offset()).Find(out).Error; err != nil {
		return Meta{}, err
	}
	if *out == nil {
		*out = []T{}
	}
	return meta, nil
}

// PaginateSlice slices an in-memory collection according to Params and returns Meta.
func PaginateSlice[T any](items []T, p Params) ([]T, Meta) {
	total := int64(len(items))
	meta := BuildMeta(p.Page, p.PageSize, total)
	if total == 0 {
		return []T{}, meta
	}
	start := p.Offset()
	if start >= len(items) {
		return []T{}, meta
	}
	end := start + p.PageSize
	if end > len(items) {
		end = len(items)
	}
	out := make([]T, end-start)
	copy(out, items[start:end])
	return out, meta
}
