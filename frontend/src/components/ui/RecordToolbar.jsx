import { Search, RefreshCw, X } from 'lucide-react';

// Reusable search and filtering toolbar.
// Supports: search input, dropdown filters, date filters, status filters, clear filters, refresh.
// Does not force unnecessary filters onto pages that don't need them.
const RecordToolbar = ({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Searchâ€¦',
  filters = [], // array of { label, value, onChange, options, placeholder }
  dateRange = null,
  onDateRangeChange,
  statusFilter,
  onStatusChange,
  statusOptions = [],
  onClearFilters,
  onRefresh,
  hasFilters = false,
}) => {
  const showSearch = searchValue !== undefined && onSearchChange !== undefined;
  const hasDateRange = dateRange !== undefined && onDateRangeChange !== undefined;
  const hasStatus = statusFilter !== undefined && onStatusChange !== undefined && statusOptions.length > 0;
  const anyFilters = hasFilters || hasDateRange || hasStatus || (filters && filters.length > 0);
  const isFiltered = showSearch && searchValue.trim() !== '';

  return (
    <div className="bg-white border border-violet-200 rounded-lg p-3 sm:p-4 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
        {/* Search */}
        {showSearch && (
          <div className="relative flex-1 sm:w-64">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-violet-400" aria-hidden="true" />
            </div>
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={searchValue || ''}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 text-sm text-violet-900 bg-violet-50 border border-violet-200 rounded-md outline-none transition focus:border-violet-600 focus:bg-white focus:ring-1 focus:ring-violet-600"
            />
            {isFiltered && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2 top-1/2 -tranviolet-y-1/2 p-1 text-violet-400 hover:text-violet-600"
                aria-label="Clear search"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}

        {/* Dropdown filters */}
        {filters && filters.length > 0 && (
          <div className="flex flex-wrap gap-2 sm:gap-3">
            {filters.map((filter) => (
              <div key={filter.label} className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-violet-500 uppercase tracking-tighter">{filter.label}</label>
                <select
                  value={filter.value || ''}
                  onChange={(e) => filter.onChange(e.target.value)}
                  className="min-h-[38px] w-[150px] text-sm text-violet-900 bg-violet-50 border border-violet-200 rounded-md outline-none transition focus:border-violet-600 focus:bg-white focus:ring-1 focus:ring-violet-600"
                >
                  <option value="">{filter.placeholder || 'All'}</option>
                  {filter.options && filter.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}

        {/* Date range */}
        {hasDateRange && (
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-semibold text-violet-500 uppercase tracking-tighter">Date range</label>
            <div className="flex gap-2">
              <input
                type="date"
                value={dateRange?.startDate || ''}
                onChange={(e) => onDateRangeChange({ ...dateRange, startDate: e.target.value })}
                className="min-h-[38px] text-sm text-violet-900 bg-violet-50 border border-violet-200 rounded-md outline-none transition focus:border-violet-600 focus:bg-white focus:ring-1 focus:ring-violet-600"
              />
              <input
                type="date"
                value={dateRange?.endDate || ''}
                onChange={(e) => onDateRangeChange({ ...dateRange, endDate: e.target.value })}
                className="min-h-[38px] text-sm text-violet-900 bg-violet-50 border border-violet-200 rounded-md outline-none transition focus:border-violet-600 focus:bg-white focus:ring-1 focus:ring-violet-600"
              />
            </div>
          </div>
        )}

        {/* Status filter */}
        {hasStatus && (
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-semibold text-violet-500 uppercase tracking-tighter">Status</label>
            <select
              value={statusFilter || ''}
              onChange={(e) => onStatusChange(e.target.value)}
              className="min-h-[38px] text-sm text-violet-900 bg-violet-50 border border-violet-200 rounded-md outline-none transition focus:border-violet-600 focus:bg-white focus:ring-1 focus:ring-violet-600"
            >
              <option value="all">All statuses</option>
              {statusOptions.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-end gap-2">
          {anyFilters && onClearFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="min-h-[38px] px-3 text-sm font-medium text-violet-600 border border-violet-200 bg-white rounded-md outline-none transition hover:bg-violet-50 hover:border-violet-300 focus:ring-1 focus:ring-violet-600"
            >
              Clear filters
            </button>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="flex h-[38px] w-[38px] items-center justify-center text-violet-500 border border-violet-200 bg-white rounded-md outline-none transition hover:bg-violet-50 focus:ring-1 focus:ring-violet-600"
              aria-label="Refresh"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default RecordToolbar;
