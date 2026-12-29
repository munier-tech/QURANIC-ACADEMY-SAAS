import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useT } from '../../store/langStore';
import { PAGE_SIZE_OPTIONS } from '../../utils/pagination';

/**
 * Standardized localized pagination bar.
 * Accepts either the backend `pagination` meta object or individual props:
 *   <RecordPagination pagination={pagination} onPageChange={setPage} onPageSizeChange={setPageSize} />
 */
const RecordPagination = ({
  pagination,
  currentPage,
  totalPages,
  totalRecords,
  pageSize,
  hasNext,
  hasPrev,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
  showWhenSinglePage = false,
  loading = false,
  className = '',
}) => {
  const t = useT();

  const page = Number(pagination?.page ?? currentPage ?? 1);
  const size = Number(pagination?.page_size ?? pageSize ?? 20);
  const total = Number(pagination?.total_items ?? totalRecords ?? 0);
  const pages = Number(
    pagination?.total_pages ?? totalPages ?? (total > 0 ? Math.ceil(total / size) : 0),
  );
  const canPrev = typeof pagination?.has_prev === 'boolean'
    ? pagination.has_prev
    : (typeof hasPrev === 'boolean' ? hasPrev : page > 1 && pages > 0);
  const canNext = typeof pagination?.has_next === 'boolean'
    ? pagination.has_next
    : (typeof hasNext === 'boolean' ? hasNext : page < pages);

  if (total === 0 && !showWhenSinglePage) return null;
  if (pages <= 1 && !showWhenSinglePage && !onPageSizeChange) return null;

  const startRecord = total === 0 ? 0 : (page - 1) * size + 1;
  const endRecord = total === 0 ? 0 : Math.min(page * size, total);

  return (
    <nav
      aria-label={t('pg_nav_label')}
      className={`flex flex-col gap-3 border-t border-slate-100 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 ${className}`}
    >
      <p className="text-sm text-slate-500 dark:text-slate-400">
        {t('pg_showing')}{' '}
        <span className="font-semibold text-slate-900 dark:text-slate-100">{startRecord}</span>{' '}
        {t('pg_to')}{' '}
        <span className="font-semibold text-slate-900 dark:text-slate-100">{endRecord}</span>{' '}
        {t('pg_of')}{' '}
        <span className="font-semibold text-slate-900 dark:text-slate-100">{total}</span>{' '}
        {t('pg_records')}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange?.(page - 1)}
          disabled={!canPrev || loading}
          aria-label={t('pg_previous')}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 outline-none transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-emerald-500/60 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          <span>{t('pg_previous')}</span>
        </button>

        <span className="px-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          {t('pg_page')}{' '}
          <span className="font-semibold text-slate-900 dark:text-slate-100">{pages === 0 ? 0 : page}</span>{' '}
          {t('pg_of')}{' '}
          <span className="font-semibold text-slate-900 dark:text-slate-100">{pages}</span>
        </span>

        <button
          type="button"
          onClick={() => onPageChange?.(page + 1)}
          disabled={!canNext || loading}
          aria-label={t('pg_next')}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 outline-none transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-emerald-500/60 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <span>{t('pg_next')}</span>
          <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
        </button>

        {onPageSizeChange && (
          <label className="ms-1 inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="sr-only sm:not-sr-only">{t('pg_per_page')}</span>
            <select
              value={size}
              disabled={loading}
              aria-label={t('pg_per_page')}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="min-h-[36px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/30 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </nav>
  );
};

export default RecordPagination;
