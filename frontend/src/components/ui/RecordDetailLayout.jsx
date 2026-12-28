import { ChevronRight } from 'lucide-react';

// Consistent layout for record detail pages.
// Supports: record identity, unique identifier, status, main info, related info, actions.
const RecordDetailLayout = ({
  title,
  recordId,
  subtitle,
  status,
  breadcrumbs = [],
  actions = [],
  children,
  className = '',
}) => {
  const crumbs = breadcrumbs.filter(Boolean);

  return (
    <div className={className}>
      {crumbs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-violet-500 mb-2 sm:mb-3">
          {crumbs.map((crumb, i) => (
            <span key={i} className="flex items-center gap-1">
              {crumb.label}
              {i < crumbs.length - 1 && <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />}
            </span>
          ))}
        </div>
      )}
      <div className="mb-5 sm:mb-6">
        <div className="flex flex-wrap items-start justify-between gap-3 sm:items-center">
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold text-violet-900 tracking-tight sm:text-xl">{title}</h1>
            {recordId && (
              <p className="mt-0.5 text-xs text-violet-500 font-mono">
                ID: {recordId}
              </p>
            )}
            {subtitle && <p className="mt-1 text-sm text-violet-500 sm:text-base">{subtitle}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {status && (
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 uppercase tracking-tighter bg-violet-100 text-violet-700 ring-violet-200`}
              >
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </span>
            )}
            {actions.length > 0 && <div className="flex gap-2">{actions}</div>}
          </div>
        </div>
      </div>
      <div className="space-y-5 sm:space-y-6">{children}</div>
    </div>
  );
};

// Information card section for detail pages.
const RecordDetailSection = ({ title, children, className = '' }) => {
  return (
    <div className={`bg-white border border-violet-200 rounded-lg p-4 sm:p-5 shadow-sm mb-5 sm:mb-6 ${className}`}>
      {title && (
        <div className="mb-4 sm:mb-5">
          <h2 className="text-sm font-semibold text-violet-900 uppercase tracking-tighter">{title}</h2>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </div>
  );
};

// Single info row (label + value) for detail pages.
const RecordDetailRow = ({ label, value, className = '' }) => {
  return (
    <div className={`bg-violet-50 rounded-md p-3 ${className}`}>
      <p className="text-[10px] font-semibold text-violet-500 uppercase tracking-tighter mb-1">{label}</p>
      <p className="text-sm text-violet-900 break-words">{value}</p>
    </div>
  );
};

export { RecordDetailLayout, RecordDetailSection, RecordDetailRow };
