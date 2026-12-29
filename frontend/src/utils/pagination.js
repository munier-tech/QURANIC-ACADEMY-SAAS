export const DEFAULT_PAGE = 1
export const DEFAULT_PAGE_SIZE = 20
export const MAX_PAGE_SIZE = 100
export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100]

export const EMPTY_PAGINATION = {
  page: DEFAULT_PAGE,
  page_size: DEFAULT_PAGE_SIZE,
  total_items: 0,
  total_pages: 0,
  has_next: false,
  has_prev: false,
}

/**
 * Normalizes a backend pagination meta object into a predictable shape.
 */
export function normalizePagination(meta, fallbackPage = DEFAULT_PAGE, fallbackPageSize = DEFAULT_PAGE_SIZE) {
  if (!meta || typeof meta !== 'object') {
    return {
      ...EMPTY_PAGINATION,
      page: fallbackPage,
      page_size: fallbackPageSize,
    }
  }
  const page = Number(meta.page) >= 1 ? Number(meta.page) : fallbackPage
  const pageSize = Number(meta.page_size) >= 1 ? Math.min(Number(meta.page_size), MAX_PAGE_SIZE) : fallbackPageSize
  const totalItems = Number(meta.total_items) >= 0 ? Number(meta.total_items) : 0
  const totalPages = Number(meta.total_pages) >= 0
    ? Number(meta.total_pages)
    : (totalItems > 0 ? Math.ceil(totalItems / pageSize) : 0)

  return {
    page,
    page_size: pageSize,
    total_items: totalItems,
    total_pages: totalPages,
    has_next: typeof meta.has_next === 'boolean' ? meta.has_next : page < totalPages,
    has_prev: typeof meta.has_prev === 'boolean' ? meta.has_prev : page > 1 && totalPages > 0,
  }
}

/**
 * Extracts `{ items, pagination }` from an Axios response matching either:
 *   - Standardized envelope: `{ data: [...], pagination: { ... } }`
 *   - Legacy envelope with `legacyKey`: `{ data: [...], pagination: { ... }, [legacyKey]: [...] }`
 *   - Plain array: `[...]`
 */
export function extractPaginatedResponse(resOrBody, legacyKey) {
  const body = resOrBody?.data !== undefined && resOrBody?.status !== undefined
    ? resOrBody.data
    : resOrBody

  if (Array.isArray(body)) {
    return {
      items: body,
      pagination: normalizePagination({
        page: 1,
        page_size: body.length || DEFAULT_PAGE_SIZE,
        total_items: body.length,
        total_pages: body.length > 0 ? 1 : 0,
        has_next: false,
        has_prev: false,
      }),
    }
  }

  let items = []
  if (Array.isArray(body?.data)) {
    items = body.data
  } else if (legacyKey && Array.isArray(body?.[legacyKey])) {
    items = body[legacyKey]
  } else if (body?.data && legacyKey && Array.isArray(body.data?.[legacyKey])) {
    items = body.data[legacyKey]
  }

  return {
    items,
    pagination: normalizePagination(body?.pagination),
  }
}

/**
 * Builds clean query params omitting empty strings, null, and undefined.
 */
export function buildPaginationParams({
  page = DEFAULT_PAGE,
  pageSize = DEFAULT_PAGE_SIZE,
  search,
  sortBy,
  sortDir,
  ...extra
} = {}) {
  const params = {
    page: Math.max(1, Number(page) || DEFAULT_PAGE),
    page_size: Math.min(MAX_PAGE_SIZE, Math.max(1, Number(pageSize) || DEFAULT_PAGE_SIZE)),
  }
  if (typeof search === 'string' && search.trim() !== '') {
    params.search = search.trim()
  }
  if (sortBy) {
    params.sort_by = sortBy
    params.sort_dir = sortDir === 'asc' ? 'asc' : 'desc'
  }
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== null && v !== '') {
      params[k] = v
    }
  }
  return params
}
