// Standard pagination component.
// Supports: previous/next, current page, total pages, total count, rows-per-page.
const RecordPagination = ({
  currentPage = 1,
  totalPages = 1,
  totalRecords = 0,
  onPageChange,
  pageSize,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
}) => {
  if (totalPages <= 1) return null;

  const startRecord = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRecord = Math.min(currentPage * pageSize, totalRecords);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4 sm:mt-5">
      <p className="text-sm text-violet-500">
        Showing <span className="font-semibold text-violet-900">{startRecord}</span>{' '}
        to{' '}
        <span className="font-semibold text-violet-900">{endRecord}</span> of{' '}
        <span className="font-semibold text-violet-900">{totalRecords}</span> records
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="min-h-[36px] px-3 text-sm text-violet-600 border border-violet-200 bg-white rounded-md outline-none transition disabled:opacity-50 disabled:cursor-not-allowed hover:bg-violet-50 focus:ring-1 focus:ring-violet-600"
        >
          Previous
        </button>
        <span className="text-xs font-medium text-violet-500">
          Page {currentPage} of {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="min-h-[36px] px-3 text-sm text-violet-600 border border-violet-200 bg-white rounded-md outline-none transition disabled:opacity-50 disabled:cursor-not-allowed hover:bg-violet-50 focus:ring-1 focus:ring-violet-600"
        >
          Next
        </button>
        {pageSize && onPageSizeChange && (
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="min-h-[36px] px-2 text-sm text-violet-900 bg-violet-50 border border-violet-200 rounded-md outline-none transition focus:border-violet-600 focus:bg-white focus:ring-1 focus:ring-violet-600"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
};

export default RecordPagination;
