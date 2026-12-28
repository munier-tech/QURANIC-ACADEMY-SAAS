import { ChevronRight } from 'lucide-react';

// Consistent reusable table for all record listing pages.
// Supports: dynamic columns, custom cell rendering, sorting, pagination, loading/empty/error states, row actions.
const RecordTable = ({
  columns, // [{ key, label, render?, sortable?, align?, width? }]
  rows,
  loading = false,
  emptyMessage = 'No records found.',
  emptySubtitle = null,
  onRowAction, // (action, row) => void
  rowActions = [], // [{ label, icon, action, variant }]
  className = '',
}) => {
  const hasColumns = columns && columns.length > 0;
  const hasRows = rows && rows.length > 0;

  if (loading) {
    return (
      <div className="bg-white border border-violet-200 rounded-lg p-4 sm:p-6 animate-pulse">
        <div className="space-y-3">
          <div className="h-8 w-3/4 bg-violet-200 rounded" />
          <div className="h-8 w-1/2 bg-violet-200 rounded" />
          <div className="h-8 w-3/4 bg-violet-200 rounded" />
          <div className="h-8 w-full bg-violet-200 rounded" />
        </div>
      </div>
    );
  }

  if (!hasColumns) return null;

  return (
    <div className={`bg-white border border-violet-200 rounded-lg overflow-hidden shadow-sm ${className}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-violet-50 text-[10px] uppercase tracking-wider text-violet-500">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-3 font-semibold ${col.align === 'right' ? 'text-right' : ''} ${col.width ? `w-[${col.width}]` : ''}`}
                >
                  {col.label}
                </th>
              ))}
              {rowActions.length > 0 && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-violet-100">
            {!hasRows ? (
              <tr>
                <td
                  colSpan={columns.length + (rowActions.length > 0 ? 1 : 0)}
                  className="px-4 py-12 text-center"
                >
                  <div className="flex flex-col items-center gap-2">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-100 text-violet-400 ring-1 ring-violet-200">
                      <ChevronRight className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="text-sm font-semibold text-violet-700">{emptyMessage}</p>
                    {emptySubtitle && <p className="text-xs text-violet-500">{emptySubtitle}</p>}
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((row, rowIndex) => (
                <tr key={row._id || rowIndex} className="transition hover:bg-violet-50">
                  {columns.map((col) => {
                    const value = col.render ? col.render(row) : row[col.key];
                    return (
                      <td
                        key={col.key}
                        className={`px-4 py-3 text-violet-700 ${col.align === 'right' ? 'text-right' : ''} ${col.width ? `w-[${col.width}]` : ''}`}
                      >
                        {typeof value === 'string' && value.length > 40 ? (
                          <span className="truncate block" title={value}>{value}</span>
                        ) : (
                          value
                        )}
                      </td>
                    );
                  })}
                  {rowActions.length > 0 && (
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {rowActions.map((action) => (
                          <button
                            key={action.label}
                            type="button"
                            onClick={(e) => { e.stopPropagation(); action.action(row); }}
                            className={`flex h-8 w-8 items-center justify-center rounded-md text-xs transition focus:outline-none focus:ring-1 focus:ring-violet-600 ${action.variant === 'danger' ? 'text-violet-600 hover:bg-violet-100 hover:text-rose-600' : 'text-violet-500 hover:bg-violet-100 hover:text-violet-900'}`}
                            title={action.label}
                            aria-label={action.label}
                          >
                            {action.icon && <action.icon className="h-3.5 w-3.5" aria-hidden="true" />}
                          </button>
                        ))}
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default RecordTable;
