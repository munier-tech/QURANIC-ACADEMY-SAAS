import { X } from 'lucide-react';

// Consistent form layout for create and edit pages.
// Supports: title, subtitle, breadcrumbs, sections, fields, validation messages, save/cancel actions.
const RecordFormLayout = ({
  title,
  subtitle,
  breadcrumbs = [],
  children,
  onCancel,
  onSave,
  saveLabel = 'Save',
  cancelLabel = 'Cancel',
  isLoading = false,
  savingLabel = 'Savingâ€¦',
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
              {i < crumbs.length - 1 && <X className="h-3 w-3 shrink-0" aria-hidden="true" />}
            </span>
          ))}
        </div>
      )}
      <div className="mb-4 sm:mb-5">
        <h1 className="text-lg font-bold text-violet-900 tracking-tight sm:text-xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-violet-500 sm:text-base">{subtitle}</p>}
      </div>
      <form onSubmit={onSave} className={`space-y-5 sm:space-y-6 ${className}`}>
        {children}
        <div className="mt-6 flex flex-col sm:flex-row sm:items-end justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[38px] px-4 text-sm font-medium text-violet-600 border border-violet-200 bg-white rounded-md outline-none transition hover:bg-violet-50 hover:border-violet-300 focus:ring-1 focus:ring-violet-600"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="min-h-[38px] px-5 text-sm font-bold text-white bg-violet-800 rounded-md outline-none transition disabled:opacity-50 disabled:cursor-not-allowed hover:bg-violet-900 focus:ring-1 focus:ring-violet-600"
          >
            {isLoading ? savingLabel : saveLabel}
          </button>
        </div>
      </form>
    </div>
  );
};

// Reusable form section wrapper.
const RecordFormSection = ({ title, children, className = '' }) => {
  return (
    <div className={`bg-white border border-violet-200 rounded-lg p-4 sm:p-5 shadow-sm mb-5 sm:mb-6 ${className}`}>
      {title && (
        <div className="mb-3 sm:mb-4">
          <h2 className="text-sm font-semibold text-violet-900 uppercase tracking-tighter">{title}</h2>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </div>
  );
};

// Reusable form field wrapper.
const RecordFormField = ({ label, required, children, helper, error, className = '' }) => {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label className="text-sm font-medium text-violet-700">
        {label}
        {required && <span className="text-rose-600 ml-0.5" aria-label="required">*</span>}
      </label>
      <div className="relative">{children}</div>
      {error && <p className="text-xs text-rose-600">{error}</p>}
      {helper && !error && <p className="text-xs text-violet-500">{helper}</p>}
    </div>
  );
};

// Standard input styling for forms.
const formInputCls =
  'w-full min-h-[38px] px-3 py-1.5 text-sm text-violet-900 bg-violet-50 border border-violet-200 rounded-md outline-none transition focus:border-violet-600 focus:bg-white focus:ring-1 focus:ring-violet-600';

const RecordInput = ({ className = '', ...props }) => (
  <input className={`${formInputCls} ${className}`} {...props} />
);

const RecordSelect = ({ className = '', ...props }) => (
  <select className={`${formInputCls} ${className}`} {...props} />
);

const RecordTextarea = ({ className = '', ...props }) => (
  <textarea
    className={`${formInputCls} min-h-[80px] resize-none ${className}`}
    {...props}
  />
);

export { RecordFormLayout, RecordFormSection, RecordFormField, RecordInput, RecordSelect, RecordTextarea };
