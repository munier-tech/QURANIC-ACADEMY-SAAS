import { ChevronRight } from 'lucide-react';

// Consistent page header for all record pages.
// Supports: title, subtitle, breadcrumbs, primary action, secondary actions.
const RecordPageHeader = ({
  title,
  subtitle,
  breadcrumbs = [],
  primaryAction,
  secondaryActions = [],
}) => {
  const crumbs = breadcrumbs.filter(Boolean);
  const hasBreadcrumbs = crumbs.length > 0;

  return (
    <div className="mb-4 sm:mb-5 lg:mb-6">
      {hasBreadcrumbs && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-violet-500 mb-2 sm:mb-2.5">
          {crumbs.map((crumb, i) => (
            <span key={i} className="flex items-center gap-1">
              {crumb.label}
              {i < crumbs.length - 1 && <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />}
            </span>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3 sm:items-end sm:gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold text-violet-900 tracking-tight sm:text-xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 text-sm text-violet-500 sm:text-base">{subtitle}</p>
          )}
        </div>
        <div className="flex flex-wrap items-start justify-end gap-2 sm:items-center">
          {secondaryActions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">{secondaryActions}</div>
          )}
          {primaryAction}
        </div>
      </div>
    </div>
  );
};

export default RecordPageHeader;
