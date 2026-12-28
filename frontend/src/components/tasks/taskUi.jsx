import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarDays, CheckCircle2, CircleDot, Ban, AlertTriangle, Clock, X, Trash2,
  Pencil, Search, RefreshCw, ChevronDown, Loader2,
} from 'lucide-react';
import { TASK_STATUS_OPTIONS } from '../../store/tasksStore';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';

/* Somali status → colours / icon. "Daahay" is computed on the server. */
export const STATUS_STYLES = {
  sugaya: { labelKey: 'ongoing', cls: 'bg-teal-50 text-teal-700 ring-teal-200', dot: 'bg-teal-500', Icon: Clock },
  socda: { labelKey: 'socda', cls: 'bg-amber-50 text-amber-800 ring-amber-200', dot: 'bg-amber-500', Icon: CircleDot },
  dhamaaday: { labelKey: 'completed', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500', Icon: CheckCircle2 },
  'la-joojiyey': { labelKey: 'cancelled', cls: 'bg-[#F3EFFA] text-[#6E6782] ring-[#E9E4F2]', dot: 'bg-[#B8B1C7]', Icon: Ban },
  daahay: { labelKey: 'overdue', cls: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500', Icon: AlertTriangle },
};

export const statusStyle = (key) => STATUS_STYLES[key] || STATUS_STYLES.sugaya;

export const StatusBadge = ({ status }) => {
  const { t } = useTeacherLanguage();
  const s = statusStyle(status);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${s.cls}`}>
      <span className={`h-2 w-2 rounded-full ${s.dot}`} />
      {t(s.labelKey)}
    </span>
  );
};

export const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const toInputDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */
export function Modal({ title, subtitle, icon: Icon = CalendarDays, onClose, children, footer, wide = false }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#1F1B2E]/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl ring-1 ring-[#E9E4F2] sm:rounded-3xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}>
        <div className="relative flex items-start justify-between gap-3 bg-gradient-to-br from-violet-700 to-purple-900 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-xl font-bold leading-tight">{title}</h3>
              {subtitle && <p className="text-sm text-violet-100">{subtitle}</p>}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Xir" className="rounded-xl bg-white/15 p-2 transition hover:bg-white/25">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-6 text-base">{children}</div>
        {footer && <div className="flex justify-end gap-3 border-t border-[#E9E4F2] bg-[#F7F5FA] px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export const FIELD_CLS =
  'w-full min-h-[52px] rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15';

export const Button = ({ children, variant = 'primary', className = '', ...props }) => {
  const styles = {
    primary: 'bg-[#6D4AA8] text-white shadow-md shadow-[#6D4AA8]/30 hover:bg-[#5A3C8E]',
    ghost: 'border border-[#E9E4F2] bg-white text-[#1F1B2E] hover:bg-[#F3EFFA]',
    danger: 'bg-rose-600 text-white hover:bg-rose-700',
    subtle: 'bg-[#F3EFFA] text-[#1F1B2E] hover:bg-[#EDE7F8]',
  };
  return (
    <button
      type="button"
      className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

/* ------------------------------------------------------------------ */
/* Confirm dialog (destructive actions)                                */
/* ------------------------------------------------------------------ */
export function ConfirmDialog({ open, title, message, confirmLabel = 'Tirtir', onCancel, onConfirm, loading }) {
  const { t } = useTeacherLanguage();
  if (!open) return null;
  return (
    <Modal
      title={title}
      subtitle={t('taskDeleteConfirmSubtitle')}
      icon={Trash2}
      onClose={onCancel}
      footer={(
        <>
          <Button variant="ghost" onClick={onCancel} disabled={loading}>{t('cancel')}</Button>
          <Button variant="danger" onClick={onConfirm} disabled={loading}>
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Trash2 className="h-5 w-5" />}
            {confirmLabel}
          </Button>
        </>
      )}
    >
      <p className="text-base leading-relaxed text-[#6E6782]">{message}</p>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Filter bar (search + plan + dates)                                  */
/* ------------------------------------------------------------------ */
export function FilterBar({ plans, filters, onChange, onRefresh, refreshing, extra }) {
  const { t } = useTeacherLanguage();
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="rounded-2xl border border-[#E9E4F2] bg-white p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6D4AA8]" />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
            placeholder={t('searchTask')}
            className={`${FIELD_CLS} pl-12`}
            aria-label={t('searchTask')}
          />
        </div>
        <select
          value={filters.planId}
          onChange={(e) => onChange({ planId: e.target.value })}
          className={`${FIELD_CLS} sm:w-64`}
          aria-label={t('selectPlan')}
        >
          <option value="">{t('allPlans')}</option>
          {plans.map((p) => (
            <option key={p._id} value={p._id}>{p.title}</option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex min-h-[52px] items-center gap-2 rounded-xl border border-[#E9E4F2] bg-white px-4 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#F3EFFA]"
            aria-expanded={expanded}
          >
            <CalendarDays className="h-5 w-5" />
            {t('date')}
            <ChevronDown className={`h-5 w-5 transition ${expanded ? 'rotate-180' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex min-h-[52px] items-center justify-center rounded-xl border border-[#E9E4F2] bg-white p-3 text-[#6D4AA8] transition hover:bg-[#F3EFFA]"
            aria-label={t('refresh')}
          >
            <RefreshCw className={`h-5 w-5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>
      {expanded && (
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#E9E4F2] pt-4 sm:grid-cols-3">
          <label className="block text-sm font-semibold text-[#1F1B2E]">
            {t('dateFrom')}
            <input type="date" value={filters.from} onChange={(e) => onChange({ from: e.target.value })} className={`${FIELD_CLS} mt-1`} />
          </label>
          <label className="block text-sm font-semibold text-[#1F1B2E]">
            {t('dateTo')}
            <input type="date" value={filters.to} onChange={(e) => onChange({ to: e.target.value })} className={`${FIELD_CLS} mt-1`} />
          </label>
          <div className="flex items-end">{extra}</div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Task table                                                          */
/* ------------------------------------------------------------------ */
export function TaskTable({
  tasks, loading, onStatusChange, onEdit, onDelete, busyId,
  showProgress = true, showOverdueDays = false, emptyMessage = 'Ma jiraan hawlaha ku habboon shaandhaynta.',
}) {
  const { t } = useTeacherLanguage();
  const grouped = useMemo(() => tasks, [tasks]);

  if (loading) {
    return (
      <div className="space-y-2 rounded-2xl border border-[#E9E4F2] bg-white p-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-[#F3EFFA]" />
        ))}
      </div>
    );
  }

  if (!grouped.length) {
    return (
      <div className="rounded-2xl border border-dashed border-[#E9E4F2] bg-white px-6 py-16 text-center">
        <p className="text-lg font-semibold text-[#1F1B2E]">{emptyMessage}</p>
        <p className="mt-2 text-base text-[#6E6782]">{t('noTasksPrompt')}</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E9E4F2] bg-white">
      <div className="overflow-x-auto">
        <table className="qa-table min-w-full text-left text-base">
          <thead className="bg-[#F3EFFA] text-sm uppercase tracking-wide text-[#6E6782]">
            <tr>
              <th className="px-4 py-4 font-bold">{t('task')}</th>
              <th className="px-4 py-4 font-bold">{t('plan')}</th>
              <th className="px-4 py-4 font-bold">{t('deadline')}</th>
              {showOverdueDays && <th className="px-4 py-4 font-bold">{t('overdueDays')}</th>}
              <th className="px-4 py-4 font-bold">{t('status')}</th>
              {showProgress && <th className="px-4 py-4 font-bold">{t('progress')}</th>}
              <th className="px-4 py-4 text-right font-bold">{t('action')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E9E4F2]">
            {grouped.map((task) => {
              const effective = task.effectiveStatus || task.status;
              const busy = busyId === task._id;
              return (
                <tr key={task._id} className="align-top transition hover:bg-[#F3EFFA]/60">
                  <td className="px-4 py-4">
                    <p className="text-base font-semibold text-[#1F1B2E]">{task.title}</p>
                    {task.description && <p className="mt-1 line-clamp-2 max-w-md text-sm text-[#6E6782]">{task.description}</p>}
                  </td>
                  <td className="px-4 py-4 text-base text-[#6E6782]">{task.plan?.title || '—'}</td>
                  <td className="whitespace-nowrap px-4 py-4 text-base text-[#6E6782]">{formatDate(task.dueDate)}</td>
                  {showOverdueDays && (
                    <td className="whitespace-nowrap px-4 py-4">
                      <span className="rounded-full bg-rose-50 px-3 py-1 text-sm font-bold text-rose-700 ring-1 ring-rose-200">
                        {task.daysOverdue > 0 ? `${task.daysOverdue} ${t('days')}` : t('today')}
                      </span>
                    </td>
                  )}
                  <td className="px-4 py-4"><StatusBadge status={effective} /></td>
                  {showProgress && (
                    <td className="px-4 py-4">
                      <div className="h-2.5 w-28 overflow-hidden rounded-full bg-[#F3EFFA]">
                        <div
                          className={`h-full rounded-full ${effective === 'dhamaaday' ? 'bg-emerald-500' : effective === 'daahay' ? 'bg-rose-500' : 'bg-amber-400'}`}
                          style={{ width: `${task.progress ?? (effective === 'dhamaaday' ? 100 : 0)}%` }}
                        />
                      </div>
                    </td>
                  )}
                  <td className="px-4 py-4">
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        title={t('markCompleted')}
                        onClick={() => onStatusChange(task, 'dhamaaday')}
                        disabled={busy || effective === 'dhamaaday'}
                        className="rounded-lg bg-emerald-50 p-2 text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100 disabled:opacity-40"
                      >
                        <CheckCircle2 className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        title={t('markOngoing')}
                        onClick={() => onStatusChange(task, 'socda')}
                        disabled={busy || effective === 'socda'}
                        className="rounded-lg bg-amber-50 p-2 text-amber-700 ring-1 ring-amber-200 transition hover:bg-amber-100 disabled:opacity-40"
                      >
                        <CircleDot className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        title={t('markCancelled')}
                        onClick={() => onStatusChange(task, 'la-joojiyey')}
                        disabled={busy || effective === 'la-joojiyey'}
                        className="rounded-lg bg-[#F3EFFA] p-2 text-[#6E6782] ring-1 ring-[#E9E4F2] transition hover:bg-[#EDE7F8] disabled:opacity-40"
                      >
                        <Ban className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        title={t('edit')}
                        onClick={() => onEdit?.(task)}
                        className="rounded-lg bg-white p-2 text-[#6D4AA8] ring-1 ring-[#E9E4F2] transition hover:bg-[#F3EFFA]"
                      >
                        <Pencil className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        title={t('delete')}
                        onClick={() => onDelete?.(task)}
                        className="rounded-lg bg-white p-2 text-rose-600 ring-1 ring-rose-200 transition hover:bg-rose-50"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export const STATUS_SELECT_OPTIONS = TASK_STATUS_OPTIONS;