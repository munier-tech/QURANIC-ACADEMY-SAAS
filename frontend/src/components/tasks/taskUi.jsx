import React, { createPortal, useEffect, useMemo, useState } from 'react';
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
  'la-joojiyey': { labelKey: 'cancelled', cls: 'bg-stone-100 text-stone-600 ring-stone-200', dot: 'bg-stone-400', Icon: Ban },
  daahay: { labelKey: 'overdue', cls: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500', Icon: AlertTriangle },
};

export const statusStyle = (key) => STATUS_STYLES[key] || STATUS_STYLES.sugaya;

export const StatusBadge = ({ status }) => {
  const { t } = useTeacherLanguage();
  const s = statusStyle(status);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${s.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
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
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-emerald-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl ring-1 ring-black/5 sm:rounded-3xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}>
        <div className="relative flex items-start justify-between gap-3 bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-lg font-semibold leading-tight">{title}</h3>
              {subtitle && <p className="text-xs text-emerald-100">{subtitle}</p>}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Xir" className="rounded-xl bg-white/15 p-2 transition hover:bg-white/25">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-3 border-t border-stone-100 bg-stone-50 px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export const FIELD_CLS =
  'w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-sm font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100';

export const Button = ({ children, variant = 'primary', className = '', ...props }) => {
  const styles = {
    primary: 'bg-gradient-to-r from-emerald-700 to-teal-600 text-white shadow-lg shadow-emerald-900/20 hover:brightness-110',
    ghost: 'border-2 border-stone-300 text-stone-700 hover:bg-stone-100',
    danger: 'bg-rose-600 text-white hover:bg-rose-700',
    subtle: 'bg-stone-100 text-stone-700 hover:bg-stone-200',
  };
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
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
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            {confirmLabel}
          </Button>
        </>
      )}
    >
      <p className="text-sm leading-relaxed text-stone-600">{message}</p>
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
    <div className="rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
            placeholder={t('searchTask')}
            className={`${FIELD_CLS} pl-9`}
            aria-label={t('searchTask')}
          />
        </div>
        <select
          value={filters.planId}
          onChange={(e) => onChange({ planId: e.target.value })}
          className={`${FIELD_CLS} sm:w-56`}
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
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-stone-300 px-3 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-100"
            aria-expanded={expanded}
          >
            <CalendarDays className="h-4 w-4" />
            {t('date')}
            <ChevronDown className={`h-4 w-4 transition ${expanded ? 'rotate-180' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="rounded-xl border-2 border-stone-300 p-2.5 text-stone-600 hover:bg-stone-100"
            aria-label={t('refresh')}
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>
      {expanded && (
        <div className="mt-3 grid grid-cols-1 gap-2 border-t border-stone-100 pt-3 sm:grid-cols-3">
          <label className="text-xs font-semibold text-stone-500">
            {t('dateFrom')}
            <input type="date" value={filters.from} onChange={(e) => onChange({ from: e.target.value })} className={FIELD_CLS} />
          </label>
          <label className="text-xs font-semibold text-stone-500">
            {t('dateTo')}
            <input type="date" value={filters.to} onChange={(e) => onChange({ to: e.target.value })} className={FIELD_CLS} />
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
      <div className="space-y-2 rounded-2xl border border-stone-200 bg-white p-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-xl bg-stone-100" />
        ))}
      </div>
    );
  }

  if (!grouped.length) {
    return (
      <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-12 text-center">
        <p className="text-sm font-semibold text-stone-700">{emptyMessage}</p>
        <p className="mt-1 text-xs text-stone-500">{t('noTasksPrompt')}</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="qa-table min-w-full text-left text-sm">
          <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3 font-semibold">{t('task')}</th>
              <th className="px-4 py-3 font-semibold">{t('plan')}</th>
              <th className="px-4 py-3 font-semibold">{t('deadline')}</th>
              {showOverdueDays && <th className="px-4 py-3 font-semibold">{t('overdueDays')}</th>}
              <th className="px-4 py-3 font-semibold">{t('status')}</th>
              {showProgress && <th className="px-4 py-3 font-semibold">{t('progress')}</th>}
              <th className="px-4 py-3 text-right font-semibold">{t('action')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {grouped.map((task) => {
              const effective = task.effectiveStatus || task.status;
              const busy = busyId === task._id;
              return (
                <tr key={task._id} className="align-top transition hover:bg-emerald-50/40">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-stone-900">{task.title}</p>
                    {task.description && <p className="mt-0.5 line-clamp-2 max-w-md text-xs text-stone-500">{task.description}</p>}
                  </td>
                  <td className="px-4 py-3 text-stone-600">{task.plan?.title || '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-stone-600">{formatDate(task.dueDate)}</td>
                  {showOverdueDays && (
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 ring-1 ring-rose-200">
                        {task.daysOverdue > 0 ? `${task.daysOverdue} {t('days')}` : t('today')}
                      </span>
                    </td>
                  )}
                  <td className="px-4 py-3"><StatusBadge status={effective} /></td>
                  {showProgress && (
                    <td className="px-4 py-3">
                      <div className="h-2 w-24 overflow-hidden rounded-full bg-stone-200">
                        <div
                          className={`h-full rounded-full ${effective === 'dhamaaday' ? 'bg-emerald-500' : effective === 'daahay' ? 'bg-rose-500' : 'bg-amber-400'}`}
                          style={{ width: `${task.progress ?? (effective === 'dhamaaday' ? 100 : 0)}%` }}
                        />
                      </div>
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        title={t('markCompleted')}
                        onClick={() => onStatusChange(task, 'dhamaaday')}
                        disabled={busy || effective === 'dhamaaday'}
                        className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100 disabled:opacity-40"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title={t('markOngoing')}
                        onClick={() => onStatusChange(task, 'socda')}
                        disabled={busy || effective === 'socda'}
                        className="rounded-lg bg-amber-50 p-1.5 text-amber-700 ring-1 ring-amber-200 transition hover:bg-amber-100 disabled:opacity-40"
                      >
                        <CircleDot className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title={t('markCancelled')}
                        onClick={() => onStatusChange(task, 'la-joojiyey')}
                        disabled={busy || effective === 'la-joojiyey'}
                        className="rounded-lg bg-stone-100 p-1.5 text-stone-600 ring-1 ring-stone-300 transition hover:bg-stone-200 disabled:opacity-40"
                      >
                        <Ban className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title={t('edit')}
                        onClick={() => onEdit?.(task)}
                        className="rounded-lg bg-white p-1.5 text-stone-600 ring-1 ring-stone-200 transition hover:bg-stone-50"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title={t('delete')}
                        onClick={() => onDelete?.(task)}
                        className="rounded-lg bg-white p-1.5 text-rose-600 ring-1 ring-rose-200 transition hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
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
