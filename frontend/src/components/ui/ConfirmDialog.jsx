import { X } from 'lucide-react';

// Standard confirmation dialog for destructive actions.
// Grey-and-white styling, preserves confirmation workflow.
const ConfirmDialog = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
  disabled = false,
}) => {
  if (!isOpen) return null;

  const tone = variant === 'danger'
    ? { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', btn: 'bg-rose-600 hover:bg-rose-700 text-white', icon: 'bg-rose-100 text-rose-700 ring-rose-200' }
    : { bg: 'bg-violet-50', text: 'text-violet-700', border: 'border-violet-200', btn: 'bg-violet-800 hover:bg-violet-900 text-white', icon: 'bg-violet-100 text-violet-700 ring-violet-200' };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Backdrop */}
      <div className="fixed inset-0 bg-violet-900/60 backdrop-blur-sm" onClick={onCancel} />

      <div
        className="w-full max-w-md bg-white rounded-lg border border-violet-200 shadow-lg ring-1 ring-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className={`flex shrink-0 items-center justify-center h-10 w-10 rounded-lg ${tone.icon}`}>
              <X className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold text-violet-900">{title}</h3>
              <p className="mt-1.5 text-sm text-violet-600 leading-relaxed">{message}</p>
            </div>
          </div>
        </div>
        <div className="bg-violet-50 px-5 sm:px-6 py-3 sm:py-4 border-t border-violet-200 rounded-b-lg flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={disabled}
            className="min-h-[38px] px-4 text-sm font-medium text-violet-600 border border-violet-200 bg-white rounded-md outline-none transition disabled:opacity-50 disabled:cursor-not-allowed hover:bg-violet-100 focus:ring-1 focus:ring-violet-600"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={disabled}
            className={`min-h-[38px] px-4 text-sm font-bold text-white rounded-md outline-none transition disabled:opacity-50 disabled:cursor-not-allowed focus:ring-1 focus:ring-violet-600 ${tone.btn}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;

// Compact row-action menu (kebab / actions cell).
const ActionMenu = ({ actions, className = '' }) => {
  return (
    <div className={`flex items-center justify-end gap-1.5 ${className}`}>
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          onClick={(e) => { e.stopPropagation(); action.action(); }}
          className={`flex h-8 w-8 items-center justify-center rounded-md text-xs transition focus:outline-none focus:ring-1 focus:ring-violet-600 ${action.variant === 'danger' ? 'text-violet-600 hover:bg-violet-100 hover:text-rose-600' : 'text-violet-500 hover:bg-violet-100 hover:text-violet-900'}`}
          title={action.label}
          aria-label={action.label}
        >
          {action.icon && <action.icon className="h-3.5 w-3.5" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
};

export { ActionMenu };
