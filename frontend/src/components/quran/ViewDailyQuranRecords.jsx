import React, { useState, useEffect, useCallback, useMemo, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiCalendar, FiUsers, FiBook, FiSearch, FiDownload, FiPrinter,
  FiRefreshCw, FiChevronDown, FiUserCheck, FiUserX, FiUserMinus,
  FiGrid, FiList, FiAlertCircle, FiX, FiClock, FiEdit2, FiTrash2, FiSave
} from 'react-icons/fi';
import { useDailyQuranStore } from '../../store/dailyQuranStore';
import useClassesStore from '../../store/classesStore';
import useStudentsStore from '../../store/studentsStore';
import DateRangeFilter from '../common/DateRangeFilter';
import RecordExportActions from '../common/RecordExportActions';
import axios from '../../config/axios';
import { tr, useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { toast } from 'react-hot-toast';

/* ------------------------------------------------------------------ */
/* Module-scope label bag for the small presentational components      */
/* ------------------------------------------------------------------ */

const translations = {
  lessonDetails: 'Lesson details',
  extraDetails: 'Additional details',
  date: 'Date',
  class: 'Class',
  surah: 'Surah',
  notes: 'Notes',
  createdBy: 'Created by',
  createdAt: 'Created at',
  updatedAt: 'Updated at',
  none: 'None',
  status: 'Status',
  fromVerse: 'From verse',
  toVerse: 'To verse',
  save: 'Save',
  cancel: 'Cancel',
  edit: 'Edit',
  editRecord: 'Edit record',
  delete: 'Delete',
  selectRecord: 'Select record',
  selectedCount: 'Selected',
  unknownStudent: 'Unknown student',
  viewDetails: 'View details',
  student: 'Student',
};

/* ------------------------------------------------------------------ */
/* Shared style constants                                              */
/* ------------------------------------------------------------------ */

const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const heroCls = 'relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12';
const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6';
const fieldCls = 'min-h-[48px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm';

/* ------------------------------------------------------------------ */
/* Status config                                                       */
/* ------------------------------------------------------------------ */

const statusConfig = {
  gartay: {
    label: 'Gartay',
    icon: FiUserCheck,
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    soft: 'bg-emerald-100 text-emerald-700',
    tile: 'bg-emerald-50 ring-emerald-200 text-emerald-800',
    accent: 'border-l-emerald-500',
    bar: 'bg-emerald-500',
  },
  'garan waayay': {
    label: 'Garan Waayay',
    icon: FiUserX,
    badge: 'bg-rose-50 text-rose-700 ring-rose-200',
    soft: 'bg-rose-100 text-rose-700',
    tile: 'bg-rose-50 ring-rose-200 text-rose-800',
    accent: 'border-l-rose-500',
    bar: 'bg-rose-500',
  },
  majoogo: {
    label: 'Majoogo',
    icon: FiUserMinus,
    badge: 'bg-amber-50 text-amber-800 ring-amber-200',
    soft: 'bg-amber-100 text-amber-800',
    tile: 'bg-amber-50 ring-amber-200 text-amber-800',
    accent: 'border-l-amber-500',
    bar: 'bg-amber-500',
  },
};

const fallbackStatus = {
  label: '-',
  icon: FiUserMinus,
  badge: 'bg-slate-100 text-slate-600 ring-slate-200',
  soft: 'bg-slate-100 text-slate-600',
  tile: 'bg-slate-50 ring-slate-200 text-slate-700',
  accent: 'border-l-slate-300',
  bar: 'bg-slate-400',
};

const STATUS_KEYS = ['gartay', 'garan waayay', 'majoogo'];

const LOAD_TOAST_ID = 'daily-quran-records-load';
const EDIT_TOAST_ID = 'daily-quran-records-edit';
const DELETE_TOAST_ID = 'daily-quran-records-delete';
const BULK_DELETE_TOAST_ID = 'daily-quran-records-bulk-delete';
const STUDENT_REPORT_PAGE_SIZE = 20;

const printStatusColors = {
  gartay: { bg: '#dcfce7', color: '#166534' },
  'garan waayay': { bg: '#fee2e2', color: '#991b1b' },
  majoogo: { bg: '#fef9c3', color: '#854d0e' },
};

const PRINT_PAGE_HEIGHT_MM = 184;
const PRINT_PAGE_WIDTH_MM = 273;
const PRINT_PAGE_HEIGHT_PX = (PRINT_PAGE_HEIGHT_MM / 25.4) * 96;
const PRINT_MIN_SCALE = 0.3;

const printCss = `
  #quran-print-root {
    position: fixed; left: -10000px; top: 0;
    width: ${PRINT_PAGE_WIDTH_MM}mm;
    visibility: hidden; pointer-events: none;
    font-family: Arial, Helvetica, sans-serif;
    color: #000;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  #quran-print-root .pr-page { height: ${PRINT_PAGE_HEIGHT_MM}mm; overflow: hidden; }
  #quran-print-root .pr-inner { transform-origin: top left; }
  #quran-print-root .pr-title { font-size: 20px; font-weight: bold; margin: 0 0 4px; }
  #quran-print-root .pr-meta { font-size: 12px; margin: 2px 0; color: #333; }
  #quran-print-root .pr-stats { display: flex; flex-wrap: wrap; gap: 10px; margin: 10px 0 14px; font-size: 12px; }
  #quran-print-root .pr-stat { border: 1px solid #999; padding: 6px 12px; border-radius: 4px; text-align: center; }
  #quran-print-root .pr-stat b { display: block; font-size: 16px; }
  #quran-print-root table { width: 100%; border-collapse: collapse; font-size: 11px; }
  #quran-print-root tr { page-break-inside: avoid; break-inside: avoid; }
  #quran-print-root th, #quran-print-root td { border: 1px solid #777; padding: 5px 7px; text-align: left; vertical-align: top; }
  #quran-print-root th { background: #e5e7eb !important; font-weight: bold; }
  #quran-print-root .pr-badge { display: inline-block; padding: 2px 8px; border-radius: 10px; font-weight: bold; font-size: 10px; }
  #quran-print-root .pr-footer { margin-top: 14px; font-size: 10px; color: #555; }
  @media print {
    @page { size: A4 landscape; margin: 12mm; }
    body > *:not(#quran-print-root) { display: none !important; }
    html, body { height: auto !important; overflow: visible !important; background: #fff !important; }
    #quran-print-root { position: static; left: auto; top: auto; width: 100%; visibility: visible; pointer-events: auto; }
  }
`;

/* ------------------------------------------------------------------ */
/* Pure helpers                                                        */
/* ------------------------------------------------------------------ */

const getStatusConfig = (status) => {
  const normalized = String(status || '').trim().toLowerCase();
  const translatedStatusKeys = {
    gartay: 'quranPdfGartay',
    'garan waayay': 'quranPdfGaranwaayay',
    garanwaayay: 'quranPdfGaranwaayay',
    majoogo: 'quranReportAbsent',
    absent: 'attendanceReportAbsent',
    present: 'attendanceReportPresent',
    late: 'attendanceReportLate',
    excused: 'attendanceReportExcused',
    fasax: 'attendanceReportExcused',
  };
  const key = translatedStatusKeys[normalized];
  const config = statusConfig[normalized] || statusConfig[status] || fallbackStatus;
  return { ...config, label: key ? tr(key) : (config === fallbackStatus ? status || '-' : config.label) };
};

const todayLocal = () => {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().split('T')[0];
};

const isEmpty = (v) => v === undefined || v === null || v === '';

const getRecordValue = (record, key, fallback = '') => {
  if (!isEmpty(record?.[key])) return record[key];
  if (!isEmpty(record?.session?.[key])) return record.session[key];
  return fallback;
};

const formatDate = (dateString) => {
  try {
    return new Date(dateString).toLocaleDateString('so-SO', { year: 'numeric', month: 'long', day: 'numeric' });
  } catch {
    return dateString || '-';
  }
};

const formatDateTime = (dateString) => {
  if (!dateString) return '-';
  try {
    return new Date(dateString).toLocaleString('so-SO', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return dateString || '-';
  }
};

const formatStudentReportDate = (dateString, language) => {
  if (!dateString) return '—';
  const locale = language === 'ar' ? 'ar' : language === 'so' ? 'so-SO' : 'en-US';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateString) ? new Date(`${dateString}T12:00:00`) : new Date(dateString);
  return Number.isNaN(date.getTime()) ? dateString : date.toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' });
};

const formatStudentReportDateTime = (dateString, language) => {
  const locale = language === 'ar' ? 'ar' : language === 'so' ? 'so-SO' : 'en-US';
  const date = new Date(dateString);
  return Number.isNaN(date.getTime()) ? dateString : date.toLocaleString(locale, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const getStudentReportSummary = (records) => {
  const summary = { total: records.length, passed: 0, failed: 0, absent: 0, excused: 0, pending: 0 };
  records.forEach((record) => {
    const attendance = record.attendanceStatus;
    const status = record.status;
    if (attendance === 'excused' || status === 'fasax') summary.excused += 1;
    else if (attendance === 'absent' || status === 'absent' || status === 'majoogo') summary.absent += 1;
    else if (status === 'gartay') summary.passed += 1;
    else if (status === 'garan waayay') summary.failed += 1;
    else summary.pending += 1;
  });
  const assessed = summary.total - summary.absent - summary.excused;
  return { ...summary, assessed, percentage: assessed ? Math.round((summary.passed / assessed) * 100) : 0 };
};

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

const surahRangeText = (record) => {
  const startSurah = getRecordValue(record, 'surah', '');
  const endSurah = getRecordValue(record, 'endSurah', '') || startSurah;
  const from = getRecordValue(record, 'fromVerse', '');
  const to = getRecordValue(record, 'toVerse', '');
  if (!startSurah && !endSurah && isEmpty(from) && isEmpty(to)) return '-';
  return `${startSurah || '-'}${isEmpty(from) ? '' : `: ${from}`} → ${endSurah || '-'}${isEmpty(to) ? '' : `: ${to}`}`;
};

const convertToCSV = (data) => {
  const headers = Object.keys(data[0] || {});
  return [headers.join(','), ...data.map((row) => headers.map((h) => JSON.stringify(row[h] ?? '')).join(','))].join('\n');
};

/* ------------------------------------------------------------------ */
/* Presentational components                                           */
/* ------------------------------------------------------------------ */

const StatusBadge = ({ status }) => {
  const config = getStatusConfig(status);
  const Icon = config.icon;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${config.badge}`}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {config.label}
    </span>
  );
};

const StatusAvatar = ({ status }) => {
  const config = getStatusConfig(status);
  const Icon = config.icon;
  return (
    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${config.soft}`}>
      <Icon className="h-5 w-5" aria-hidden="true" />
    </div>
  );
};

const CountTile = ({ status, value }) => {
  const config = getStatusConfig(status);
  const Icon = config.icon;
  return (
    <div className={`rounded-2xl p-4 ring-1 ${config.tile}`}>
      <div className="flex items-center gap-1.5 text-xs font-semibold">
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{config.label}</span>
      </div>
      <p className="mt-1 text-3xl font-extrabold leading-none">{value}</p>
    </div>
  );
};

const RateTile = ({ label, value, barClass, textClass }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4">
    <div className="flex items-baseline justify-between gap-2">
      <span className="truncate text-sm font-semibold text-slate-600">{label}</span>
      <span className={`text-2xl font-extrabold ${textClass}`}>{value}%</span>
    </div>
    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full ${barClass}`} style={{ width: `${Math.min(100, Math.max(0, Number(value)))}%` }} />
    </div>
  </div>
);

const DetailList = ({ title, icon: Icon, iconClass, rows }) => (
  <div>
    <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900">
      <Icon className={`h-4 w-4 ${iconClass}`} aria-hidden="true" />
      {title}
    </h4>
    <dl className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
      {rows.map(([label, value]) => (
        <React.Fragment key={label}>
          <dt className="text-slate-500">{label}</dt>
          <dd className="break-words font-semibold text-slate-900">{value}</dd>
        </React.Fragment>
      ))}
    </dl>
  </div>
);

const RecordDetails = ({ record }) => (
  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
    <DetailList
      title={translations.lessonDetails}
      icon={FiBook}
      iconClass="text-emerald-600"
      rows={[
        [translations.date, formatDate(record.date)],
        [translations.class, record.class?.name || 'N/A'],
        [translations.surah, surahRangeText(record)],
      ]}
    />
    <DetailList
      title={translations.extraDetails}
      icon={FiClock}
      iconClass="text-emerald-600"
      rows={[
        [translations.notes, record.notes || translations.none],
        [translations.createdBy, record.createdBy?.username || '-'],
        [translations.createdAt, formatDateTime(record.createdAt)],
        [translations.updatedAt, formatDateTime(record.updatedAt)],
      ]}
    />
  </div>
);

const inputCls = fieldCls;

const RecordEditForm = ({ record, onChange, onSave, onCancel, saving }) => (
  <div className="space-y-4">
    <div>
      <span className="mb-1.5 block text-sm font-semibold text-slate-700">{translations.status}</span>
      <div className="grid grid-cols-3 gap-2">
        {STATUS_KEYS.map((key) => {
          const config = getStatusConfig(key);
          const Icon = config.icon;
          const active = record.status === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange('status', key)}
              aria-pressed={active}
              className={`flex min-h-[48px] items-center justify-center gap-1 rounded-2xl border-2 px-2 text-xs font-bold transition sm:text-sm ${
                active
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-lg shadow-emerald-500/30'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-emerald-50'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{config.label}</span>
            </button>
          );
        })}
      </div>
    </div>

    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <label className="block sm:col-span-2">
        <span className="mb-1.5 block text-sm font-semibold text-slate-700">{translations.surah}</span>
        <input type="text" value={record.surah} onChange={(e) => onChange('surah', e.target.value)} placeholder={translations.surah} className={inputCls} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-slate-700">{translations.fromVerse}</span>
        <input type="text" inputMode="numeric" value={record.fromVerse} onChange={(e) => onChange('fromVerse', e.target.value)} placeholder="1" className={inputCls} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-slate-700">{translations.toVerse}</span>
        <input type="text" inputMode="numeric" value={record.toVerse} onChange={(e) => onChange('toVerse', e.target.value)} placeholder="7" className={inputCls} />
      </label>
      <label className="block sm:col-span-2">
        <span className="mb-1.5 block text-sm font-semibold text-slate-700">{translations.notes}</span>
        <input type="text" value={record.notes} onChange={(e) => onChange('notes', e.target.value)} placeholder={translations.notes} className={inputCls} />
      </label>
    </div>

    <div className="flex gap-2">
      <button
        type="button"
        onClick={onSave}
        disabled={saving}
        className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:opacity-50"
      >
        {saving ? <FiRefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> : <FiSave className="h-4 w-4" aria-hidden="true" />}
        {translations.save}
      </button>
      <button
        type="button"
        onClick={onCancel}
        disabled={saving}
        className="min-h-[48px] rounded-2xl bg-slate-200 px-6 text-sm font-semibold text-slate-700 transition hover:bg-slate-300 disabled:opacity-50"
      >
        {translations.cancel}
      </button>
    </div>
  </div>
);

const RowActions = ({ onEdit, onDelete, busy }) => (
  <div className="flex items-center gap-0.5">
    <button
      type="button"
      onClick={onEdit}
      aria-label={translations.editRecord}
      title={translations.edit}
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-emerald-700 transition hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
    >
      <FiEdit2 className="h-4 w-4" aria-hidden="true" />
    </button>
    <button
      type="button"
      onClick={onDelete}
      disabled={busy}
      aria-label={translations.delete}
      title={translations.delete}
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
    >
      {busy ? <FiRefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> : <FiTrash2 className="h-4 w-4" aria-hidden="true" />}
    </button>
  </div>
);

const Expandable = ({ open, children }) => (
  <AnimatePresence initial={false}>
    {open && (
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: 'auto', opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="overflow-hidden"
      >
        {children}
      </motion.div>
    )}
  </AnimatePresence>
);

const RecordCard = ({ record, expanded, onToggle, editing, editForm, onChange, onSave, onCancel, onEdit, onDelete, saving, deleting, selected, onSelect, showRecordExport = true }) => {
  const config = getStatusConfig(record.status);

  return (
    <div
      className={`overflow-hidden rounded-2xl border-l-4 bg-white shadow-sm ring-1 ring-slate-200 ${config.accent} ${
        selected ? 'ring-2 ring-emerald-400' : ''
      }`}
    >
      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
        <input
          type="checkbox"
          checked={selected}
          onChange={onSelect}
          aria-label={`${translations.selectRecord} ${record.student?.fullname || ''}`}
          className="h-5 w-5 cursor-pointer rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
        />
        <span className="text-xs text-slate-500">
          {selected ? translations.selectedCount : translations.selectRecord}
        </span>
      </div>
      <button
        type="button"
        onClick={editing ? undefined : onToggle}
        aria-expanded={expanded}
        disabled={editing}
        className="flex w-full items-start gap-3 p-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 sm:p-4"
      >
        <StatusAvatar status={record.status} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-bold text-slate-900">
                {record.student?.fullname || translations.unknownStudent}
              </p>
              <p className="truncate text-xs text-slate-500">
                ID: {record.student?.studentId || 'N/A'}
              </p>
            </div>
            <StatusBadge status={record.status} />
          </div>

          <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-700">
            <FiBook className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span className="truncate">{surahRangeText(record)}</span>
          </p>

          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
            <span className="truncate">{record.createdBy?.username || '-'}</span>
            <span className="flex items-center gap-1 font-semibold text-emerald-600">
              {translations.viewDetails}
              <FiChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
            </span>
          </div>
        </div>
      </button>

      {!editing && (
        <div className="flex items-center justify-end gap-1 border-t border-slate-100 px-3 pb-2 sm:px-4">
          {showRecordExport && <RecordExportActions
            title="Faah-faahinta Quraanka Maalinlaha"
            fileName={`daily-quran-${record.student?.fullname || 'student'}-${formatDate(record.date)}`}
            fields={[
              { label: translations.date, value: formatDate(record.date) },
              { label: translations.student, value: record.student?.fullname || translations.unknownStudent },
              { label: translations.class, value: record.class?.name || '—' },
              { label: translations.status, value: getStatusConfig(record.status).label },
              { label: translations.surah, value: surahRangeText(record) },
              { label: translations.notes, value: getRecordValue(record, 'notes', '') || '—' },
            ]}
          />}
          <RowActions onEdit={onEdit} onDelete={onDelete} busy={deleting} />
        </div>
      )}

      {editing ? (
        <div className="border-t border-emerald-100 bg-emerald-50/60 p-3 sm:p-4">
          <RecordEditForm record={editForm} onChange={onChange} onSave={onSave} onCancel={onCancel} saving={saving} />
        </div>
      ) : (
        <Expandable open={expanded}>
          <div className="border-t border-slate-100 bg-slate-50 p-3 sm:p-4">
            <RecordDetails record={record} />
          </div>
        </Expandable>
      )}
    </div>
  );
};

const EmptyState = ({ icon: Icon, text, action }) => (
  <div className="px-4 py-12 text-center sm:py-16">
    <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-500 ring-1 ring-emerald-200">
      <Icon className="h-7 w-7" aria-hidden="true" />
    </span>
    <p className="mx-auto mt-4 max-w-sm text-sm font-semibold text-slate-700">{text}</p>
    {action}
  </div>
);

/* ------------------------------------------------------------------ */
/* Print-only report                                                   */
/* ------------------------------------------------------------------ */

const PrintReport = ({ records, stats, selectedClass, selectedPeriod, translations }) => {
  const innerRef = useRef(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const prev = { transform: el.style.transform, width: el.style.width };
    el.style.transform = 'none';
    el.style.width = `${PRINT_PAGE_WIDTH_MM}mm`;
    const naturalHeight = el.offsetHeight;
    el.style.transform = prev.transform;
    el.style.width = prev.width;
    const next = naturalHeight > PRINT_PAGE_HEIGHT_PX
      ? Math.max(PRINT_MIN_SCALE, Math.floor((PRINT_PAGE_HEIGHT_PX / naturalHeight) * 1000) / 1000)
      : 1;
    setScale(next);
  }, [records, stats, selectedClass, selectedPeriod]);

  return (
    <div id="quran-print-root">
      <div className="pr-page">
        <div ref={innerRef} className="pr-inner" style={{ transform: `scale(${scale})`, width: scale < 1 ? `${100 / scale}%` : '100%' }}>
          <h1 className="pr-title">{translations.heading}</h1>
          <p className="pr-meta">
            <b>{translations.class}:</b> {selectedClass ? `${selectedClass.name} - ${selectedClass.subject}` : 'N/A'}
            {'   |   '}
            <b>{translations.date}:</b> {selectedPeriod}
          </p>
          <div className="pr-stats">
            <div className="pr-stat"><b>{stats.total}</b>{translations.totalSessions}</div>
            <div className="pr-stat"><b>{stats.students}</b>{translations.totalStudents}</div>
            <div className="pr-stat"><b>{stats.gartay}</b>{getStatusConfig('gartay').label}</div>
            <div className="pr-stat"><b>{stats.garanWaayay}</b>{getStatusConfig('garan waayay').label}</div>
            <div className="pr-stat"><b>{stats.majoogo}</b>{getStatusConfig('majoogo').label}</div>
            <div className="pr-stat"><b>{stats.comprehensionRate}%</b>{translations.comprehensionRate}</div>
            <div className="pr-stat"><b>{stats.attendanceRate}%</b>{translations.attendanceRate}</div>
          </div>
          <table className="qa-table">
            <thead>
              <tr>
                <th style={{ width: '5%' }}>#</th>
                <th style={{ width: '24%' }}>{translations.student}</th>
                <th style={{ width: '12%' }}>ID</th>
                <th style={{ width: '14%' }}>{translations.status}</th>
                <th style={{ width: '16%' }}>{translations.surah}</th>
                <th style={{ width: '12%' }}>{translations.verses}</th>
                <th style={{ width: '17%' }}>{translations.notes}</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record, index) => {
                const colors = printStatusColors[record.status] || { bg: '#f3f4f6', color: '#374151' };
                return (
                  <tr key={record._id || index}>
                    <td>{index + 1}</td>
                    <td>{record.student?.fullname || translations.unknownStudent}</td>
                    <td>{record.student?.studentId || 'N/A'}</td>
                    <td><span className="pr-badge" style={{ background: colors.bg, color: colors.color }}>{getStatusConfig(record.status).label}</span></td>
                    <td>{surahRangeText(record)}</td>
                    <td>{getRecordValue(record, 'notes', '') || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="pr-footer">{translations.printedOn}: {formatDateTime(new Date().toISOString())}</p>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const ViewDailyQuranRecords = ({ reportMode = 'both' }) => {
  const { t, language } = useTeacherLanguage();
  const translations = {
    heading: t('quranReportTitle'),
    subtitle: t('quranReportDescription'),
    selectClass: t('quranClassPlaceholder'),
    selectDate: t('quranDateLabel'),
    searchLabel: t('searchLabel'),
    searchRecords: t('searchRecords'),
    noRecords: t('noRecords'),
    noMatches: t('noMatches'),
    clearFilters: t('clearFilters'),
    loading: t('loadingLabel'),
    loadError: t('loadError'),
    retry: t('retry'),
    refresh: t('saveChanges'),
    print: t('recordPrint'),
    exportShort: t('recordExport'),
    totalSessions: t('higaadTotal'),
    totalStudents: t('quranStudentCount'),
    date: t('date'),
    class: t('class'),
    student: t('student'),
    lesson: t('lessonDetails'),
    status: t('statusLabel'),
    notes: t('notesLabel'),
    createdBy: t('createdByLabel'),
    actions: t('actionsLabel'),
    viewDetails: t('viewDetails'),
    all: t('allLabel'),
    filterByStatus: t('filterLabel'),
    noClassSelected: t('noClassSelected'),
    noDateSelected: t('noDateSelected'),
    attendanceRate: t('quranReportCompleted'),
    comprehensionRate: t('quranReportAchievement'),
    lessonDetails: t('quranReportStarting'),
    extraDetails: t('quranReportEnding'),
    surah: t('surah'),
    fromVerse: t('fromVerse'),
    toVerse: t('toVerse'),
    verses: t('quranStudentCount'),
    none: t('noneLabel'),
    createdAt: t('createdAt'),
    updatedAt: t('updatedAt'),
    noData: t('recordNoData'),
    exported: t('quranSaveSuccess'),
    unknownStudent: t('recordUnknownStudent'),
    printedOn: t('recordPrintedOn'),
    edit: t('recordEdit'),
    save: t('recordSave'),
    cancel: t('recordCancel'),
    delete: t('recordDelete'),
    editRecord: t('recordEdit'),
    deleteConfirm: t('recordDeleteConfirm'),
    updateSuccess: t('recordUpdateSuccess'),
    updateError: t('recordUpdateError'),
    deleteSuccess: t('recordDeleteSuccess'),
    deleteError: t('recordDeleteError'),
    deleteSelected: t('selectAllLabel'),
    deleteAll: t('deleteLabel'),
    deleteSelectedConfirm: t('recordDeleteConfirm'),
    deleteAllConfirm: t('recordDeleteConfirm'),
    selectAll: t('selectAllLabel'),
    selectRecord: t('selectRecordLabel'),
    selectedCount: t('selectRecordLabel'),
    clearSelection: t('clearSelectionLabel'),
  };

  // Mode-specific hero title + subtitle:
  //  - class  → "Warbixinta Classka" / class description
  //  - student → "Warbixinta Ardayga" / student description
  //  - both   → class report title (main panel is the class view) + class description
  const isStudentMode = reportMode === 'student';
  const heroTitle = isStudentMode
    ? t('quranReportTitle')
    : (t('quranClassReport') || translations.heading);
  const heroSubtitle = isStudentMode
    ? t('quranReportDescription')
    : (t('quranClassReportDescription') || translations.subtitle);

  const reportStatusLabel = (record) => {
    if (record.attendanceStatus === 'excused' || record.status === 'fasax') return t('quranReportExcused');
    if (record.attendanceStatus === 'absent' || record.status === 'absent' || record.status === 'majoogo') return t('quranReportAbsent');
    if (record.status === 'gartay') return t('quranPdfGartay');
    if (record.status === 'garan waayay') return t('quranPdfGaranwaayay');
    if (record.status === 'present') return t('quranReportPresent');
    if (record.status === 'late') return t('quranReportLate');
    return getStatusConfig(record.status).label;
  };

  const [selectedClassId, setSelectedClassId] = useState('');
  const [classDateRange, setClassDateRange] = useState(() => {
    const date = todayLocal();
    return { startDate: date, endDate: date, label: `Daily: ${date} – ${date}` };
  });
  const selectedDate = classDateRange.endDate;
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentDateRange, setStudentDateRange] = useState(null);
  const [studentRecords, setStudentRecords] = useState([]);
  const [studentReportPage, setStudentReportPage] = useState(1);
  const [studentReportLoading, setStudentReportLoading] = useState(false);
  const [studentReportError, setStudentReportError] = useState('');
  const [studentReportClassId, setStudentReportClassId] = useState('');
  const [schoolProfile, setSchoolProfile] = useState({ name: 'Madarasadda Quranic Academy Al-xakiim' });
  const [studentReportExporting, setStudentReportExporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedRecords, setExpandedRecords] = useState({});
  const [viewMode, setViewMode] = useState('table');

  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const {
    classSessionsByDate, getClassSessionsByDate, getClassSessions, getStudentSessions,
    updateDailyQuran, deleteDailyQuran, deleteBulkDailyQuran, loading, error,
  } = useDailyQuranStore();
  const { classes, fetchClasses } = useClassesStore();
  const { students, fetchStudents } = useStudentsStore();

  useEffect(() => {
    fetchClasses();
    fetchStudents();
    axios.get('/settings/school-profile')
      .then(({ data }) => setSchoolProfile(data?.profile || { name: 'Madarasadda Quranic Academy Al-xakiim' }))
      .catch(() => {});
  }, [fetchClasses, fetchStudents]);

  const loadRecords = useCallback(async () => {
    if (!selectedClassId || !classDateRange.startDate || !classDateRange.endDate) return;
    try {
      toast.loading(translations.loading, { id: LOAD_TOAST_ID });
      const result = classDateRange.startDate === classDateRange.endDate
        ? await getClassSessionsByDate(selectedClassId, classDateRange.startDate)
        : await getClassSessions(selectedClassId, classDateRange.startDate, classDateRange.endDate);
      toast.dismiss(LOAD_TOAST_ID);
      if (result && result.success === false) toast.error(result.error || translations.loadError);
    } catch (err) {
      console.error('Error loading records:', err);
      toast.dismiss(LOAD_TOAST_ID);
      toast.error(translations.loadError);
    }
  }, [selectedClassId, classDateRange, getClassSessions, getClassSessionsByDate]);

  const applyStudentDateRange = async (range) => {
    setStudentDateRange(range);
    setStudentReportPage(1);
    if (!selectedStudentId) {
      setStudentRecords([]);
      setStudentReportError('Fadlan dooro ardayga marka hore');
      return;
    }
    setStudentReportLoading(true);
    setStudentRecords([]);
    setStudentReportError('');
    try {
      const result = await getStudentSessions(selectedStudentId, range.startDate, range.endDate);
      if (result.success) {
        const uniqueRecords = Array.from(new Map((result.data || []).map((record) => [record._id, record])).values());
        setStudentRecords(uniqueRecords);
      } else {
        setStudentRecords([]);
        setStudentReportError(t('couldNotLoadReport'));
      }
    } catch (requestError) {
      setStudentRecords([]);
      setStudentReportError(t('couldNotLoadReport'));
    } finally {
      setStudentReportLoading(false);
    }
  };

  const exportStudentReportPdf = async () => {
    const student = students.find((item) => item._id === selectedStudentId);
    if (!student || !studentDateRange || studentReportLoading || studentReportExporting) return;
    setStudentReportExporting(true);
    let pageRoot;
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
      const summary = getStudentReportSummary(studentRecords);
      const generatedAt = new Date();
      const missedDates = [...new Set(studentRecords
        .filter((record) => ['majoogo', 'absent'].includes(record.status) || record.attendanceStatus === 'absent')
        .map((record) => record.date).filter(Boolean))].sort();
      const recordPages = [];
      let currentPageRows = [];
      let currentPageHeight = 0;
      let firstRecordIndex = 0;
      const getCellValues = (record) => {
        const startSurah = getRecordValue(record, 'surah', '—');
        const endSurah = getRecordValue(record, 'endSurah', '') || startSurah;
        const startRange = `${startSurah}${isEmpty(getRecordValue(record, 'fromVerse')) ? '' : `: ${getRecordValue(record, 'fromVerse')}`}`;
        const endRange = `${endSurah}${isEmpty(getRecordValue(record, 'toVerse')) ? '' : `: ${getRecordValue(record, 'toVerse')}`}`;
        return [
          formatStudentReportDate(record.date, language),
          startRange,
          endRange,
          record.teacher?.fullname || record.createdBy?.fullname || record.teacherName || '—',
          reportStatusLabel(record),
        ];
      };
      studentRecords.forEach((record) => {
        const values = getCellValues(record);
        const maxLines = Math.max(...values.map((value, index) => {
          const charactersPerLine = [24, 39, 39, 23, 18][index];
          return Math.ceil(String(value).length / charactersPerLine);
        }));
        const rowHeight = Math.max(34, maxLines * 17 + 14);
        if (currentPageRows.length && (currentPageHeight + rowHeight > 420 || currentPageRows.length >= 10)) {
          recordPages.push({ records: currentPageRows, startIndex: firstRecordIndex });
          firstRecordIndex += currentPageRows.length;
          currentPageRows = [];
          currentPageHeight = 0;
        }
        currentPageRows.push(record);
        currentPageHeight += rowHeight;
      });
      if (currentPageRows.length || !recordPages.length) {
        recordPages.push({ records: currentPageRows, startIndex: firstRecordIndex });
      }
      const missedDatePages = [];
      for (let index = 0; index < missedDates.length; index += 16) {
        missedDatePages.push(missedDates.slice(index, index + 16));
      }
      if (!missedDatePages.length) missedDatePages.push([]);
      const pageCount = recordPages.length + missedDatePages.length;
      const logo = schoolProfile.logoUrl
        ? `<div style="width:68px;height:68px;flex:none;position:relative"><img crossorigin="anonymous" src="${escapeHtml(schoolProfile.logoUrl)}" alt="" style="width:68px;height:68px;object-fit:contain;border-radius:50%;" /><span style="display:none;width:68px;height:68px;border-radius:50%;background:#e6f4ec;color:#176b43;align-items:center;justify-content:center;font-size:24px;font-weight:700;">ML</span></div>`
        : '<div style="width:68px;height:68px;border-radius:50%;background:#e6f4ec;color:#176b43;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;">ML</div>';
      const rowsFor = (pageRows, startIndex) => pageRows.map((record, index) => {
        const cells = [String(startIndex + index + 1), ...getCellValues(record)];
        return `<tr style="background:${index % 2 ? '#f4f7f5' : '#fff'}">${cells.map((value) => `<td style="padding:8px 6px;border:1px solid #d7e1da;vertical-align:top;overflow-wrap:anywhere;line-height:1.35">${escapeHtml(value)}</td>`).join('')}</tr>`;
      }).join('');
      const header = () => `<header style="display:flex;align-items:center;gap:18px;border-bottom:3px solid #176b43;padding-bottom:16px;margin-bottom:18px;">${logo}<div style="flex:1;text-align:center"><div style="font-size:23px;font-weight:700;color:#174f37">${escapeHtml(schoolProfile.name || 'Madarasadda Quranic Academy Al-xakiim')}</div><div style="font-size:12px;color:#52635a;margin-top:5px">${escapeHtml([schoolProfile.address, schoolProfile.phone, schoolProfile.email].filter(Boolean).join(' · '))}</div><div style="font-size:19px;font-weight:700;color:#176b43;margin-top:8px">${escapeHtml(t('quranPdfTitle'))}</div></div></header><section style="display:grid;grid-template-columns:1fr 1fr;gap:8px 22px;background:#f3f8f5;border:1px solid #d6e5dc;border-radius:7px;padding:12px 15px;margin-bottom:16px;font-size:13px"><div><b>${escapeHtml(t('quranReportStudent'))}:</b> ${escapeHtml(student.fullname || t('quranReportUnknownStudent'))}</div><div><b>${escapeHtml(t('quranReportClass'))}:</b> ${escapeHtml(student.class?.name || classes.find((item) => item._id === (student.class?._id || student.class))?.name || '—')}</div><div><b>${escapeHtml(t('quranReportPeriod'))}:</b> ${escapeHtml(studentDateRange.label)}</div><div><b>${escapeHtml(t('quranPdfGenerated'))}:</b> ${escapeHtml(formatStudentReportDateTime(generatedAt.toISOString(), language))}</div></section>`;
      const table = (pageRows, startIndex) => `<table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:10px"><thead><tr style="background:#176b43;color:white">${[[t('quranReportNumber'), '5%'], [t('date'), '15%'], [t('quranReportStarting'), '25%'], [t('quranReportEnding'), '25%'], [t('quranReportTeacher'), '15%'], [t('quranReportStatus'), '15%']].map(([label, width]) => `<th style="width:${width};padding:9px 6px;border:1px solid #155c3b;text-align:start">${escapeHtml(label)}</th>`).join('')}</tr></thead><tbody>${rowsFor(pageRows, startIndex)}</tbody></table>`;
      const pageHtml = (content, pageNumber) => `<div dir="${language === 'ar' ? 'rtl' : 'ltr'}" style="box-sizing:border-box;width:1123px;height:794px;padding:34px 46px 42px;background:#fff;color:#26352c;font:13px Arial,'Noto Sans Arabic',sans-serif;position:relative;overflow:hidden;">${header()}${content}<footer style="position:absolute;left:46px;right:46px;bottom:14px;border-top:1px solid #d7e1da;padding-top:8px;display:flex;justify-content:space-between;color:#637168;font-size:10px"><span>${escapeHtml(schoolProfile.name || 'Madarasadda Quranic Academy Al-xakiim')}${schoolProfile.website ? ` · ${escapeHtml(schoolProfile.website)}` : ''}</span><span>${escapeHtml(t('quranPdfPage'))} ${pageNumber} ${escapeHtml(t('quranPdfOf'))} ${pageCount}</span></footer></div>`;
      const capturePage = async (pdf, content, pageNumber) => {
        pageRoot.innerHTML = pageHtml(content, pageNumber);
        await Promise.all([...pageRoot.querySelectorAll('img')].map((image) => new Promise((resolve) => {
          const showFallback = () => {
            image.style.display = 'none';
            const fallback = image.nextElementSibling;
            if (fallback) fallback.style.display = 'flex';
            resolve();
          };
          if (image.complete) {
            if (!image.naturalWidth) showFallback();
            else resolve();
          } else {
            image.addEventListener('load', resolve, { once: true });
            image.addEventListener('error', showFallback, { once: true });
          }
        })));
        if (document.fonts?.ready) await document.fonts.ready;
        const image = await html2canvas(pageRoot.firstElementChild, { scale: 1.5, useCORS: true, backgroundColor: '#ffffff', logging: false });
        if (pageNumber > 1) pdf.addPage();
        pdf.addImage(image.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, 297, 210, undefined, 'FAST');
      };

      pageRoot = document.createElement('div');
      pageRoot.style.cssText = 'position:fixed;left:-12000px;top:0;z-index:-1;';
      document.body.appendChild(pageRoot);
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
      for (let index = 0; index < recordPages.length; index += 1) {
        const { records: pageRows, startIndex } = recordPages[index];
        const content = `<div style="margin-bottom:10px;font-size:12px;font-weight:700;color:#176b43">${escapeHtml(t('quranPdfRows'))} (${studentRecords.length})</div>${pageRows.length ? table(pageRows, startIndex) : `<div style="padding:28px;text-align:center;color:#66756c;border:1px solid #d7e1da">${escapeHtml(t('quranPdfNoRecords'))}</div>`}`;
        await capturePage(pdf, content, index + 1);
      }
      for (let index = 0; index < missedDatePages.length; index += 1) {
        const dateRows = missedDatePages[index];
        const metrics = [
          [t('quranReportTotalRecords'), summary.total, t('quranPdfGartay'), summary.passed],
          [t('quranPdfGaranwaayay'), summary.failed, t('quranReportAbsent'), summary.absent],
          [t('quranReportExcused'), summary.excused, t('quranReportAchievement'), `${summary.percentage}%`],
          [t('quranPdfMissedDates'), t('quranPdfMissedListValue'), t('quranPdfMissedCount'), missedDates.length],
        ];
        const summaryHtml = `${index === 0 ? `<h2 style="font-size:18px;color:#176b43;margin:8px 0 12px">${escapeHtml(t('quranPdfSummary'))}</h2><table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px"><tbody>${metrics.map((row, rowIndex) => `<tr style="background:${rowIndex % 2 ? '#f4f7f5' : '#fff'}">${row.map((value, cellIndex) => `<${cellIndex % 2 ? 'td' : 'th'} style="text-align:start;width:25%;padding:9px;border:1px solid #d7e1da;color:${cellIndex % 2 ? '#26352c' : '#27553d'}">${escapeHtml(value)}</${cellIndex % 2 ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</tbody></table>` : `<h2 style="font-size:18px;color:#176b43;margin:8px 0 12px">${escapeHtml(t('quranPdfMissedDates'))}</h2>`}<h3 style="font-size:14px;color:#27553d;margin:8px 0">${escapeHtml(t('quranPdfMissedDates'))}</h3><table style="width:100%;border-collapse:collapse;font-size:12px"><tbody>${Array.from({ length: Math.ceil(dateRows.length / 2) }, (_, rowIndex) => `<tr style="background:${rowIndex % 2 ? '#f4f7f5' : '#fff'}">${dateRows.slice(rowIndex * 2, rowIndex * 2 + 2).map((date) => `<td style="width:50%;padding:8px;border:1px solid #d7e1da">${escapeHtml(formatStudentReportDate(date, language))}</td>`).join('')}${dateRows.length % 2 && rowIndex === Math.floor(dateRows.length / 2) ? '<td style="width:50%;padding:8px;border:1px solid #d7e1da">—</td>' : ''}</tr>`).join('') || `<tr><td style="padding:8px;border:1px solid #d7e1da">—</td></tr>`}</tbody></table>`;
        await capturePage(pdf, summaryHtml, recordPages.length + index + 1);
      }
      const filename = `${(student.fullname || 'student').normalize('NFKD').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '') || 'student'}-warbixinta-xifdinta.pdf`;
      pdf.save(filename);
      toast.success(t('quranPdfDownloadSuccess'));
    } catch (exportError) {
      console.error('Failed to export student Quran report:', exportError);
      toast.error(t('quranPdfDownloadError'));
    } finally {
      pageRoot?.remove();
      setStudentReportExporting(false);
    }
  };

  useEffect(() => { loadRecords(); }, [loadRecords]);

  useEffect(() => {
    setExpandedRecords({});
    setEditingId(null);
    setEditValues(null);
    setSelectedIds([]);
  }, [selectedClassId, classDateRange]);

  const records = useMemo(() => classSessionsByDate || [], [classSessionsByDate]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((record) => {
      const matchesSearch = !q || record.student?.fullname?.toLowerCase().includes(q) || record.student?.studentId?.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || record.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [records, searchQuery, statusFilter]);

  const stats = useMemo(() => {
    const total = records.length;
    const gartay = records.filter((r) => r.status === 'gartay').length;
    const garanWaayay = records.filter((r) => r.status === 'garan waayay').length;
    const majoogo = records.filter((r) => r.status === 'majoogo').length;
    return {
      total, gartay, garanWaayay, majoogo,
      students: new Set(records.map((r) => r.student?._id)).size,
      comprehensionRate: total > 0 ? ((gartay / total) * 100).toFixed(1) : '0.0',
      attendanceRate: total > 0 ? (((gartay + garanWaayay) / total) * 100).toFixed(1) : '0.0',
    };
  }, [records]);

  const countByStatus = { all: stats.total, gartay: stats.gartay, 'garan waayay': stats.garanWaayay, majoogo: stats.majoogo };

  const selectedClass = classes.find((cls) => cls._id === selectedClassId);
  const selectedReportStudent = students.find((student) => student._id === selectedStudentId);
  const selectedReportClassName = selectedReportStudent?.class?.name || classes.find((cls) => cls._id === (selectedReportStudent?.class?._id || selectedReportStudent?.class))?.name || '—';
  const studentReportPageCount = Math.max(1, Math.ceil(studentRecords.length / STUDENT_REPORT_PAGE_SIZE));
  const visibleStudentRecords = studentRecords.slice((studentReportPage - 1) * STUDENT_REPORT_PAGE_SIZE, studentReportPage * STUDENT_REPORT_PAGE_SIZE);
  const hasActiveFilters = searchQuery.trim() !== '' || statusFilter !== 'all';

  const toggleRecordExpansion = (id) => setExpandedRecords((prev) => ({ ...prev, [id]: !prev[id] }));
  const clearFilters = () => { setSearchQuery(''); setStatusFilter('all'); };

  const startEdit = (record) => {
    setEditingId(record._id);
    setEditValues({
      status: record.status || 'majoogo',
      surah: getRecordValue(record, 'surah', ''),
      fromVerse: getRecordValue(record, 'fromVerse', ''),
      toVerse: getRecordValue(record, 'toVerse', ''),
      notes: getRecordValue(record, 'notes', ''),
    });
    setExpandedRecords((prev) => ({ ...prev, [record._id]: true }));
  };

  const cancelEdit = () => { if (savingEdit) return; setEditingId(null); setEditValues(null); };
  const changeEdit = (field, value) => setEditValues((prev) => (prev ? { ...prev, [field]: value } : prev));

  const saveEdit = async (record) => {
    if (!editValues || savingEdit) return;
    setSavingEdit(true);
    toast.loading('Cusboonaysiinaya diiwaanka...', { id: EDIT_TOAST_ID });
    try {
      const result = await updateDailyQuran(record._id, {
        status: editValues.status, surah: editValues.surah || '', fromVerse: editValues.fromVerse || '',
        toVerse: editValues.toVerse || '', notes: editValues.notes || '', date: record.date || selectedDate,
      });
      toast.dismiss(EDIT_TOAST_ID);
      if (result?.success) {
        toast.success(translations.updateSuccess);
        setEditingId(null); setEditValues(null); await loadRecords();
      } else {
        toast.error(result?.error || translations.updateError);
      }
    } catch (err) {
      console.error('Error updating record:', err);
      toast.dismiss(EDIT_TOAST_ID);
      toast.error(err?.message || translations.updateError);
    } finally { setSavingEdit(false); }
  };

  const toggleSelected = (id) => setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const allVisibleSelected = filteredRecords.length > 0 && filteredRecords.every((r) => selectedIds.includes(r._id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      const visible = new Set(filteredRecords.map((r) => r._id));
      setSelectedIds((prev) => prev.filter((id) => !visible.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredRecords.map((r) => r._id)])));
    }
  };

  const deleteSelected = async () => {
    if (bulkDeleting || selectedIds.length === 0) return;
    if (!window.confirm(`${translations.deleteSelectedConfirm} (${selectedIds.length})`)) return;
    setBulkDeleting(true);
    toast.loading(`Tirtiraya ${selectedIds.length} diiwaan...`, { id: BULK_DELETE_TOAST_ID });
    try {
      const result = await deleteBulkDailyQuran(selectedIds);
      toast.dismiss(BULK_DELETE_TOAST_ID);
      if (result?.success) {
        toast.success(`${result.deletedCount ?? selectedIds.length} diiwaan ayaa la tirtiray`);
        setSelectedIds([]); setEditingId(null); setEditValues(null); await loadRecords();
      } else {
        toast.error(result?.error || translations.deleteError);
      }
    } catch (err) {
      console.error('Error deleting selected records:', err);
      toast.dismiss(BULK_DELETE_TOAST_ID);
      toast.error(err?.message || translations.deleteError);
    } finally { setBulkDeleting(false); }
  };

  const deleteDay = async () => {
    if (bulkDeleting || records.length === 0) return;
    if (!window.confirm(translations.deleteAllConfirm)) return;
    const ids = records.map((r) => r._id);
    setBulkDeleting(true);
    toast.loading(`Tirtiraya ${ids.length} diiwaan...`, { id: BULK_DELETE_TOAST_ID });
    try {
      const result = await deleteBulkDailyQuran(ids);
      toast.dismiss(BULK_DELETE_TOAST_ID);
      if (result?.success) {
        toast.success(`${result.deletedCount ?? ids.length} diiwaan ayaa la tirtiray`);
        setSelectedIds([]); setEditingId(null); setEditValues(null); await loadRecords();
      } else {
        toast.error(result?.error || translations.deleteError);
      }
    } catch (err) {
      console.error('Error deleting day records:', err);
      toast.dismiss(BULK_DELETE_TOAST_ID);
      toast.error(err?.message || translations.deleteError);
    } finally { setBulkDeleting(false); }
  };

  const removeRecord = async (record) => {
    if (!record?._id || deletingId) return;
    if (!window.confirm(translations.deleteConfirm)) return;
    setDeletingId(record._id);
    toast.loading('Tirtiraya diiwaanka...', { id: DELETE_TOAST_ID });
    try {
      const result = await deleteDailyQuran(record._id);
      toast.dismiss(DELETE_TOAST_ID);
      if (result?.success) {
        toast.success(translations.deleteSuccess);
        if (editingId === record._id) { setEditingId(null); setEditValues(null); }
        await loadRecords();
      } else {
        toast.error(result?.error || translations.deleteError);
      }
    } catch (err) {
      console.error('Error deleting record:', err);
      toast.dismiss(DELETE_TOAST_ID);
      toast.error(err?.message || translations.deleteError);
    } finally { setDeletingId(null); }
  };

  const handlePrint = () => {
    if (filteredRecords.length === 0) { toast.error(translations.noData); return; }
    setTimeout(() => window.print(), 100);
  };

  const handleExport = () => {
    if (filteredRecords.length === 0) { toast.error(translations.noData); return; }
    const data = filteredRecords.map((record) => ({
      'Student Name': record.student?.fullname,
      'Student ID': record.student?.studentId,
      Status: getStatusConfig(record.status).label,
      Date: formatDate(record.date),
      Class: record.class?.name,
      'Surah range': surahRangeText(record),
      Notes: getRecordValue(record, 'notes', ''),
      'Created By': record.createdBy?.username,
    }));
    const blob = new Blob(['\uFEFF' + convertToCSV(data)], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `quran_records_${classDateRange.startDate}_${classDateRange.endDate}.csv`;
    a.click(); window.URL.revokeObjectURL(url);
    toast.success(translations.exported);
  };

  const inputClass = fieldCls;

  const renderResults = () => {
    if (loading) {
      return (
        <div className="px-4 py-12 text-center" role="status">
          <FiRefreshCw className="mx-auto h-8 w-8 animate-spin text-emerald-600" aria-hidden="true" />
          <p className="mt-4 text-slate-600">{translations.loading}</p>
        </div>
      );
    }

    if (!selectedClassId) return <EmptyState icon={FiUsers} text={translations.noClassSelected} />;
    if (!selectedDate) return <EmptyState icon={FiCalendar} text={translations.noDateSelected} />;

    if (error && records.length === 0) {
      return (
        <EmptyState
          icon={FiAlertCircle}
          text={typeof error === 'string' ? error : translations.loadError}
          action={
            <button type="button" onClick={loadRecords} className="mt-4 min-h-[48px] rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110">
              {translations.retry}
            </button>
          }
        />
      );
    }

    if (records.length === 0) return <EmptyState icon={FiBook} text={translations.noRecords} />;

    if (filteredRecords.length === 0) {
      return (
        <EmptyState
          icon={FiSearch}
          text={translations.noMatches}
          action={
            <button type="button" onClick={clearFilters} className="mt-4 min-h-[48px] rounded-2xl bg-slate-200 px-6 text-sm font-semibold text-slate-700 transition hover:bg-slate-300">
              {translations.clearFilters}
            </button>
          }
        />
      );
    }

    const cards = (
      <div
        className={
          viewMode === 'grid'
            ? 'grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:p-4 xl:grid-cols-3'
            : 'space-y-3 p-3 sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0 sm:p-4 md:hidden'
        }
      >
        {filteredRecords.map((record) => {
          const editing = editingId === record._id && editValues !== null;
          return (
            <RecordCard
              key={record._id}
              record={record}
              expanded={!!expandedRecords[record._id]}
              onToggle={() => toggleRecordExpansion(record._id)}
              editing={editing}
              editForm={editing ? editValues : null}
              onChange={changeEdit}
              onSave={() => saveEdit(record)}
              onCancel={cancelEdit}
              onEdit={() => startEdit(record)}
              onDelete={() => removeRecord(record)}
              saving={savingEdit}
              deleting={deletingId === record._id}
              selected={selectedIds.includes(record._id)}
              onSelect={() => toggleSelected(record._id)}
              showRecordExport={reportMode !== 'class'}
            />
          );
        })}
      </div>
    );

    if (viewMode === 'grid') return cards;

    return (
      <>
        {cards}
        <div className="hidden overflow-x-auto md:block">
          <table className="qa-table w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="w-10 px-4 py-3 lg:px-6">
                  <input type="checkbox" checked={allVisibleSelected} onChange={toggleSelectAll} aria-label={translations.selectAll} className="h-5 w-5 cursor-pointer rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" />
                </th>
                {[translations.student, translations.status, translations.lesson, translations.createdBy, translations.actions].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 text-left font-semibold lg:px-6">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.map((record) => {
                const expanded = !!expandedRecords[record._id];
                const editing = editingId === record._id && editValues !== null;
                return (
                  <React.Fragment key={record._id}>
                    <tr className="cursor-pointer transition-colors hover:bg-emerald-50/40" onClick={() => { if (!editing) toggleRecordExpansion(record._id); }}>
                      <td className="w-10 px-4 py-3 lg:px-6" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" checked={selectedIds.includes(record._id)} onChange={() => toggleSelected(record._id)} aria-label={`${translations.selectRecord} ${record.student?.fullname || ''}`} className="h-5 w-5 cursor-pointer rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" />
                      </td>
                      <td className="px-4 py-3 lg:px-6">
                        <div className="flex items-center gap-3">
                          <StatusAvatar status={record.status} />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-slate-900">{record.student?.fullname || translations.unknownStudent}</div>
                            <div className="text-xs text-slate-500">ID: {record.student?.studentId || 'N/A'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 lg:px-6"><StatusBadge status={record.status} /></td>
                      <td className="px-4 py-3 text-sm text-slate-700 lg:px-6"><div className="font-medium">{surahRangeText(record)}</div></td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600 lg:px-6">{record.createdBy?.username || 'System'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm lg:px-6">
                        <div className="flex items-center gap-2">
                          <button type="button" aria-expanded={expanded} className="flex items-center gap-1 font-semibold text-emerald-600 hover:text-emerald-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">
                            <FiChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                            {translations.viewDetails}
                          </button>
                          <span onClick={(e) => e.stopPropagation()}>
                            {reportMode !== 'class' && <RecordExportActions
                              title="Faah-faahinta Quraanka Maalinlaha"
                              fileName={`daily-quran-${record.student?.fullname || 'student'}-${formatDate(record.date)}`}
                              fields={[
                                { label: translations.date, value: formatDate(record.date) },
                                { label: translations.student, value: record.student?.fullname || translations.unknownStudent },
                                { label: translations.class, value: record.class?.name || '—' },
                                { label: translations.status, value: getStatusConfig(record.status).label },
                                { label: translations.surah, value: surahRangeText(record) },
                                { label: translations.notes, value: getRecordValue(record, 'notes', '') || '—' },
                              ]}
                            />}
                            <RowActions onEdit={() => (editing ? cancelEdit() : startEdit(record))} onDelete={() => removeRecord(record)} busy={deletingId === record._id} />
                          </span>
                        </div>
                      </td>
                    </tr>
                    {expanded && (
                      <tr>
                        <td colSpan={6} className={editing ? 'bg-emerald-50/60 px-4 py-4 lg:px-6' : 'bg-slate-50 px-4 py-4 lg:px-6'}>
                          {editing ? (
                            <div onClick={(e) => e.stopPropagation()}>
                              <RecordEditForm record={editValues} onChange={changeEdit} onSave={() => saveEdit(record)} onCancel={cancelEdit} saving={savingEdit} />
                            </div>
                          ) : (
                            <RecordDetails record={record} />
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </>
    );
  };

  return (
    <div className="min-h-screen w-full bg-slate-50">
      <style>{printCss}</style>

      {reportMode !== 'student' && typeof document !== 'undefined' &&
        createPortal(
          <PrintReport records={filteredRecords} stats={stats} selectedClass={selectedClass} selectedPeriod={classDateRange.label} translations={translations} />,
          document.body
        )}

      {/* Full-bleed hero — mode-specific title */}
      <header className={heroCls}>
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
              <FiBook className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                {heroTitle}
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-emerald-100 sm:text-base">
                {heroSubtitle}
              </p>
            </div>
          </div>

          {reportMode !== 'student' && (
            <div className="hidden shrink-0 items-center gap-1 rounded-full bg-white/15 p-1 ring-1 ring-white/30 backdrop-blur md:flex" role="group" aria-label="View mode">
              {[['table', FiList, 'Table'], ['grid', FiGrid, 'Grid']].map(([mode, Icon, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  aria-label={label}
                  aria-pressed={viewMode === mode}
                  className={`rounded-full p-2 transition ${viewMode === mode ? 'bg-white text-emerald-950' : 'text-white/80 hover:bg-white/15'}`}
                >
                  <Icon className="h-5 w-5" />
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">

          {reportMode !== 'student' && (
            <>
              {/* Floating filters card */}
              <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="class-select" className="mb-1.5 block text-sm font-semibold text-slate-700">
                      {translations.selectClass}
                    </label>
                    <select id="class-select" value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)} className={inputClass}>
                      <option value="">{translations.selectClass}</option>
                      {classes.map((cls) => (
                        <option key={cls._id} value={cls._id}>{cls.name} - {cls.subject}</option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="search-input" className="mb-1.5 block text-sm font-semibold text-slate-700">
                      {translations.searchLabel}
                    </label>
                    <div className="relative">
                      <FiSearch className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
                      <input
                        id="search-input"
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={translations.searchRecords}
                        className={`${inputClass} pl-11 ${searchQuery ? 'pr-11' : ''}`}
                      />
                      {searchQuery && (
                        <button type="button" onClick={() => setSearchQuery('')} aria-label={translations.clearFilters} className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                          <FiX />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <DateRangeFilter title="Class Daily Quran Report Period" onApply={setClassDateRange} disabled={loading} languageAware={reportMode !== 'both'} />
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-3">
                  <button
                    type="button"
                    onClick={loadRecords}
                    disabled={loading || !selectedClassId || !selectedDate}
                    className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-2 text-xs font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-row sm:gap-2 sm:px-5 sm:text-sm"
                  >
                    <FiRefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                    {translations.refresh}
                  </button>
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl bg-slate-900 px-2 text-xs font-semibold text-white transition hover:bg-slate-800 sm:flex-row sm:gap-2 sm:px-5 sm:text-sm"
                  >
                    <FiPrinter className="h-4 w-4" aria-hidden="true" />
                    {translations.print}
                  </button>
                  <button
                    type="button"
                    onClick={handleExport}
                    className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl bg-slate-200 px-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-300 sm:flex-row sm:gap-2 sm:px-5 sm:text-sm"
                  >
                    <FiDownload className="h-4 w-4" aria-hidden="true" />
                    {translations.exportShort}
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelected}
                    disabled={selectedIds.length === 0 || bulkDeleting}
                    className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl bg-rose-600 px-2 text-xs font-semibold text-white shadow-lg shadow-rose-500/30 transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-row sm:gap-2 sm:px-5 sm:text-sm"
                  >
                    {bulkDeleting ? <FiRefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> : <FiTrash2 className="h-4 w-4" aria-hidden="true" />}
                    {translations.deleteSelected}
                    {selectedIds.length > 0 && <span className="rounded-full bg-white/25 px-2 text-xs">{selectedIds.length}</span>}
                  </button>
                  <button
                    type="button"
                    onClick={deleteDay}
                    disabled={records.length === 0 || bulkDeleting || classDateRange.startDate !== classDateRange.endDate}
                    className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl border border-rose-200 bg-rose-50 px-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-row sm:gap-2 sm:px-5 sm:text-sm"
                  >
                    <FiTrash2 className="h-4 w-4" aria-hidden="true" />
                    {translations.deleteAll}
                  </button>
                </div>

                {selectedIds.length > 0 && (
                  <div className="mt-3 flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
                    <span>{selectedIds.length} {translations.selectedCount}</span>
                    <button type="button" onClick={() => setSelectedIds([])} className="font-semibold text-rose-700 underline hover:text-rose-900">
                      {translations.clearSelection}
                    </button>
                  </div>
                )}
              </section>

              {/* Summary */}
              {selectedClass && records.length > 0 && !loading && (
                <section className="space-y-3" aria-label="Summary">
                  <div className="rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 p-4 text-white shadow-lg shadow-emerald-500/30 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                      <div className="min-w-0">
                        <h2 className="text-lg font-bold sm:text-xl">{selectedClass.name} - {selectedClass.subject}</h2>
                        <p className="mt-1 flex items-center gap-2 text-sm text-emerald-100">
                          <FiCalendar aria-hidden="true" /> {classDateRange.label}
                        </p>
                      </div>
                      <div className="flex gap-6">
                        <div>
                          <p className="text-2xl font-extrabold leading-none">{stats.total}</p>
                          <p className="mt-1 text-xs text-emerald-100">{translations.totalSessions}</p>
                        </div>
                        <div>
                          <p className="text-2xl font-extrabold leading-none">{stats.students}</p>
                          <p className="mt-1 text-xs text-emerald-100">{translations.totalStudents}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:gap-3">
                    <CountTile status="gartay" value={stats.gartay} />
                    <CountTile status="garan waayay" value={stats.garanWaayay} />
                    <CountTile status="majoogo" value={stats.majoogo} />
                  </div>

                  <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:gap-3">
                    <RateTile label={translations.comprehensionRate} value={stats.comprehensionRate} barClass="bg-emerald-500" textClass="text-emerald-700" />
                    <RateTile label={translations.attendanceRate} value={stats.attendanceRate} barClass="bg-emerald-500" textClass="text-emerald-700" />
                  </div>
                </section>
              )}

              {/* Results table card */}
              <section className={`${cardCls} overflow-hidden p-0 sm:p-0`}>
                {selectedClassId && records.length > 0 && !loading && (
                  <div className="border-b border-slate-200 p-3 sm:px-5">
                    <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label={translations.filterByStatus}>
                      {['all', ...STATUS_KEYS].map((key) => {
                        const active = statusFilter === key;
                        const label = key === 'all' ? translations.all : getStatusConfig(key).label;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setStatusFilter(key)}
                            aria-pressed={active}
                            className={`flex min-h-[40px] shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition ${
                              active ? 'border-emerald-600 bg-emerald-600 text-white shadow-lg shadow-emerald-500/30' : 'border-slate-200 bg-white text-slate-700 hover:bg-emerald-50'
                            }`}
                          >
                            {label}
                            <span className={`rounded-full px-2 py-0.5 text-xs ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>{countByStatus[key]}</span>
                          </button>
                        );
                      })}
                    </div>

                    {reportMode === 'class' && filteredRecords.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
                        <p className="text-sm font-semibold text-slate-700">{t('quranReportTotalRecords')}: {filteredRecords.length}</p>
                        <RecordExportActions
                          title={t('quranPdfTitle')}
                          subtitle={`${t('quranReportClass')}: ${selectedClass?.name || '—'} · ${t('quranReportPeriod')}: ${classDateRange.label}`}
                          fileName={`daily-quran-class-${selectedClass?.name || 'report'}-${classDateRange.startDate}-${classDateRange.endDate}`}
                          direction={language === 'ar' ? 'rtl' : 'ltr'}
                          screenshotLabel={language === 'so' ? 'Sawir' : language === 'ar' ? 'لقطة شاشة' : 'Screenshot'}
                          generatedLabel={t('quranPdfGenerated')}
                          locale={language === 'ar' ? 'ar' : language === 'so' ? 'so-SO' : 'en-US'}
                          fields={[
                            { label: t('quranReportClass'), value: selectedClass?.name || '—' },
                            { label: t('quranReportPeriod'), value: classDateRange.label },
                            { label: t('quranReportTotalRecords'), value: filteredRecords.length },
                          ]}
                          dataTable={{
                            headers: [t('quranReportNumber'), t('quranReportStudent'), 'ID', t('date'), t('quranReportStatus'), t('quranReportStarting'), t('quranReportTeacher')],
                            rows: filteredRecords.map((record, index) => [
                              index + 1,
                              record.student?.fullname || t('quranReportUnknownStudent'),
                              record.student?.studentId || '—',
                              formatStudentReportDate(record.date, language),
                              reportStatusLabel(record),
                              surahRangeText(record),
                              record.teacher?.fullname || record.createdBy?.fullname || record.createdBy?.username || '—',
                            ]),
                          }}
                        />
                      </div>
                    )}

                    {hasActiveFilters && (
                      <div className="mt-2 flex items-center justify-between text-sm text-slate-600">
                        <span>{filteredRecords.length} / {records.length}</span>
                        <button type="button" onClick={clearFilters} className="font-semibold text-emerald-600 hover:text-emerald-800">{translations.clearFilters}</button>
                      </div>
                    )}
                  </div>
                )}

                {renderResults()}
              </section>
            </>
          )}

          {/* Student report section */}
          {reportMode !== 'class' && (
            <section className={`${reportMode === 'student' ? `${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14` : 'rounded-3xl border border-slate-200 bg-white p-4 shadow-md sm:p-6'}`}>
              <div className="mb-5 flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-2xl font-extrabold text-emerald-950">{t('quranReportTitle')}</h2>
                  <p className="mt-1 text-base text-slate-700">{t('quranReportDescription')}</p>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 shadow-sm">
                  <p className="mb-2 text-sm font-bold uppercase tracking-wide text-emerald-900">{t('quranReportActions')}</p>
                  <button type="button" onClick={exportStudentReportPdf} disabled={!selectedStudentId || !studentDateRange || studentReportLoading || studentReportExporting} className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">
                    <FiDownload aria-hidden="true" /> {studentReportExporting ? t('quranReportPreparingPdf') : t('quranReportExportPdf')}
                  </button>
                </div>
              </div>

              <label htmlFor="daily-quran-report-class" className="mb-1.5 block text-sm font-semibold text-slate-700">{t('quranReportClass')}</label>
              <select id="daily-quran-report-class" value={studentReportClassId} onChange={(event) => { setStudentReportClassId(event.target.value); setSelectedStudentId(''); setStudentDateRange(null); setStudentRecords([]); setStudentReportPage(1); setStudentReportError(''); }} className={`${inputClass} mb-4 md:max-w-md`}>
                <option value="">{t('quranReportAllClasses')}</option>
                {classes.map((cls) => <option key={cls._id} value={cls._id}>{cls.name}</option>)}
              </select>

              <label htmlFor="daily-quran-student" className="mb-1.5 block text-sm font-semibold text-slate-700">{t('quranReportStudent')}</label>
              <select
                id="daily-quran-student"
                value={selectedStudentId}
                onChange={(event) => { setSelectedStudentId(event.target.value); setStudentDateRange(null); setStudentRecords([]); setStudentReportPage(1); setStudentReportError(''); }}
                className={`${inputClass} mb-4 md:max-w-md`}
              >
                <option value="">{t('quranReportSelectStudent')}</option>
                {students.filter((student) => student.educationCategory !== 'HIGAAD' && (!studentReportClassId || String(student.class?._id || student.class) === studentReportClassId)).map((student) => (
                  <option key={student._id} value={student._id}>{student.fullname}{student.class?.name ? ` — ${student.class.name}` : ''}</option>
                ))}
              </select>

              <DateRangeFilter title={t('quranReportPeriod')} onApply={applyStudentDateRange} disabled={studentReportLoading || !selectedStudentId} languageAware />

              {studentReportLoading && <p className="mt-4 text-base font-semibold text-emerald-800" role="status">{t('loadingReport')}</p>}
              {studentReportError && <p className="mt-4 text-sm font-medium text-rose-600" role="alert">{studentReportError}</p>}

              {studentDateRange && selectedStudentId && !studentReportLoading && !studentReportError && (
                <div className="mt-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                      <p className="text-sm font-bold text-emerald-800">{t('quranReportStudent')}</p>
                      <p className="mt-1 break-words text-3xl font-black leading-tight text-emerald-950 sm:text-4xl">
                        {students.find((student) => student._id === selectedStudentId)?.fullname || t('quranReportUnknownStudent')}
                      </p>
                      <p className="mt-1 text-base font-semibold text-emerald-800">{t('quranReportClass')}: {selectedReportClassName} · {studentDateRange.label}</p>
                    </div>
                    <p className="text-base font-semibold text-emerald-900">{studentRecords.length} {t('quranReportRecordCount')}</p>
                  </div>

                  {(() => {
                    const summary = getStudentReportSummary(studentRecords);
                    const items = [
                      [t('quranReportTotalRecords'), summary.total],
                      [t('quranReportCompleted'), summary.passed],
                      [t('quranReportIncomplete'), summary.failed],
                      [t('quranReportAbsent'), summary.absent],
                      [t('quranReportExcused'), summary.excused],
                      [t('quranReportAchievement'), `${summary.percentage}%`],
                    ];
                    return (
                      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
                        {items.map(([label, value]) => (
                          <div key={label} className="rounded-2xl border border-slate-200 bg-emerald-50/60 p-3 text-sm">
                            <span className="text-slate-600">{label}</span>
                            <div className="mt-1 text-xl font-extrabold text-emerald-800">{value}</div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                  {studentRecords.length === 0 ? (
                    <p className="py-3 text-base text-slate-600">{t('quranReportNoRecords')}</p>
                  ) : (
                    <>
                      <div className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
                        <div className="overflow-x-auto">
                          <table className="qa-table w-full text-sm">
                            <thead className="bg-emerald-800 text-white">
                              <tr>
                                <th className="px-4 py-3 text-start text-xs font-semibold uppercase">{t('quranReportNumber')}</th>
                                <th className="px-4 py-3 text-start text-xs font-semibold uppercase">{t('date')}</th>
                                <th className="px-4 py-3 text-start text-xs font-semibold uppercase">{t('quranReportStarting')}</th>
                                <th className="px-4 py-3 text-start text-xs font-semibold uppercase">{t('quranReportEnding')}</th>
                                <th className="px-4 py-3 text-start text-xs font-semibold uppercase">{t('quranReportTeacher')}</th>
                                <th className="px-4 py-3 text-start text-xs font-semibold uppercase">{t('quranReportStatus')}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {visibleStudentRecords.map((record, index) => (
                                <tr key={record._id || index} className="hover:bg-emerald-50/40">
                                  <td className="px-4 py-3 text-sm text-slate-500">{(studentReportPage - 1) * STUDENT_REPORT_PAGE_SIZE + index + 1}</td>
                                  <td className="px-4 py-3 text-sm">{formatStudentReportDate(record.date, language)}</td>
                                  <td className="px-4 py-3 text-sm">{getRecordValue(record, 'surah', '—')}{!isEmpty(getRecordValue(record, 'fromVerse')) ? `: ${getRecordValue(record, 'fromVerse')}` : ''}</td>
                                  <td className="px-4 py-3 text-sm">{getRecordValue(record, 'endSurah', '') || getRecordValue(record, 'surah', '—')}{!isEmpty(getRecordValue(record, 'toVerse')) ? `: ${getRecordValue(record, 'toVerse')}` : ''}</td>
                                  <td className="px-4 py-3 text-sm">{record.teacher?.fullname || record.createdBy?.fullname || record.teacherName || '—'}</td>
                                  <td className="px-4 py-3 text-sm">{reportStatusLabel(record)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {studentReportPageCount > 1 && (
                        <nav className="mt-4 flex flex-wrap items-center justify-between gap-3" aria-label={t('quranReportPagination')}>
                          <p className="text-sm text-slate-600">
                            {t('quranReportPage')} {studentReportPage} / {studentReportPageCount} · {(studentReportPage - 1) * STUDENT_REPORT_PAGE_SIZE + 1}–{Math.min(studentReportPage * STUDENT_REPORT_PAGE_SIZE, studentRecords.length)} / {studentRecords.length}
                          </p>
                          <div className="flex gap-2">
                            <button type="button" onClick={() => setStudentReportPage((page) => Math.max(1, page - 1))} disabled={studentReportPage === 1} className="min-h-[40px] rounded-2xl bg-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-50">
                              {t('quranReportPrevious')}
                            </button>
                            <button type="button" onClick={() => setStudentReportPage((page) => Math.min(studentReportPageCount, page + 1))} disabled={studentReportPage === studentReportPageCount} className="min-h-[40px] rounded-2xl bg-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-50">
                              {t('quranReportNext')}
                            </button>
                          </div>
                        </nav>
                      )}
                    </>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
};

export default ViewDailyQuranRecords;