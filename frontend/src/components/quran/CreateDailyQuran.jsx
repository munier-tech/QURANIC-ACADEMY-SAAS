import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  FiCalendar, FiCheck, FiX, FiClock, FiUsers, FiBook, FiEye, FiPrinter,
  FiSave, FiChevronDown, FiChevronLeft, FiChevronRight, FiRotateCw,
  FiDownload, FiLoader, FiSearch, FiInfo, FiAlertCircle, FiPhone
} from 'react-icons/fi';
import useClassesStore from '../../store/classesStore';
import useStudentsStore from '../../store/studentsStore';
import { useDailyQuranStore } from '../../store/dailyQuranStore';
import { toast } from 'react-hot-toast';
import QuranVerseFields from '../common/QuranVerseFields';
import { validateQuranVerseRange } from '../../utils/quranVerseValidation';
import { guardHoliday } from '../../utils/holidayGuard';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';

/* ------------------------------------------------------------------ */
/* Text                                                                */
/* ------------------------------------------------------------------ */

const SO_TRANSLATIONS = {
  heading: 'Abuur Cashar Quraan Maalinle',
  subheading: 'Deji casharrada quraanka maalinle ee ardayda fasalka',
  selectClass: 'Dooro Fasalka',
  searchClass: 'Raadi fasalka...',
  selectDate: 'Dooro Taariikhda',
  studentName: 'Magaca Ardayga',
  studentId: 'Lambarka Ardayga',
  phone: 'Taleefoonka',
  status: 'Heerka Casharka',
  gartay: 'Gartay',
  garanWaayay: 'Garan Waayay',
  majoogo: 'Majoogo',
  submitAll: 'Diiwaan Geli Dhammaan',
  submitSingle: 'Diiwaan Geli',
  loading: 'Soo dejinaya...',
  saving: 'Keydinaya...',
  noClasses: 'Ma jiro fasallo la heli karo',
  noClassesHint: 'Fadlan hubi in aad leedahay fasallo ama internet-kaaga iska hubi.',
  noStudents: 'Fasalkan ma laha arday',
  noStudentsHint: 'Fasalkan ma laha arday diiwaan gashan.',
  error: 'Qalad ayaa dhacay',
  creating: 'Diiwaangeli...',
  totalStudents: 'Wadarta Ardayda',
  passed: 'Gartay',
  failed: 'Garan Waayay',
  absent: 'Majoogo',
  alreadySaved: 'Hore u diiwaan gashan',
  refresh: 'Cusboonaysii',
  selectAll: 'Dooro Dhammaan',
  viewSessions: 'Eeg Casharrada',
  printReport: 'Daabac Warbixinta',
  reportTitle: 'Warbixinta Casharrada Quraanka Maalinle',
  class: 'Fasalka',
  date: 'Taariikhda',
  generatedOn: 'Lagu sameeyay',
  downloadPDF: 'Soo dejiso PDF',
  print: 'Daabac',
  close: 'Xidh',
  cancel: 'Jooji',
  edit: 'Wax ka beddel',
  success: 'Guul',
  lesson: 'Casharka',
  lessonTitle: 'Faahfaahin Casharka Quraanka',
  lessonHint: 'Waxaa loo isticmaali doonaa ardayda aan lahayn qoraal u gaar ah.',
  surah: 'Suura',
  from: 'Laga bilaabo',
  to: 'Ilaa',
  notes: 'Qoraal dheeraad ah',
  unsaved: 'isbeddel aan la keydin',
  savedBadge: 'La keydiyay',
  unsavedBadge: 'Aan la keydin',
  noSessionsForDate: 'Ma jiro casharro diiwaan gashan taariikhdan',
  loadingDateData: 'Soo dejineynaa xogta taariikhdan...',
  loadFailed: 'Khalad ayaa dhacay markii la soo gelinayay casharrada',
  retry: 'Isku day mar kale',
  discardConfirm: 'Isbeddelada aan la keydin waa la tirtiri doonaa. Sii wad?',
  popupBlocked: 'Fadlan oggolow daaqadaha furmaya (pop-ups) si aad u daabacdo',
  noData: 'Ma jiro xog la daabici karo',
  today: 'Maanta', yesterday: 'Shalay', daysAgo: '{count} maalin',
  noClassesFound: 'Fasallo lama helin', loadingStudents: 'Ardayda fasalka waa la soo gelinayaa…',
  allSaved: 'Dhammaan ardayda: {status}', updateLesson: 'Casharka maalinlaha waa la cusboonaysiiyay',
  addLesson: 'Casharka maalinlaha waa lagu daray', fillRequired: 'Fadlan buuxi dhammaan goobaha loo baahan yahay',
  studentsSaved: '{count} arday ayaa loo diiwaangeliyay',
};

let translations = SO_TRANSLATIONS;

const EXTRA_TRANSLATIONS = {
  so: { refreshing: 'Xogta waa la cusboonaysiiyay', updatingRecord: 'Cusboonaysiinaya diiwaanka', savingRecord: 'Diiwaangelinaya', lessonUpdated: 'Casharka maalinle waa la cusboonaysiiyay', lessonAdded: 'Casharka maalinle waa lagu daray', preparingPdf: 'Diyaarinaya PDF-ka...', pdfDownloaded: 'Warbixinta PDF waa la soo dejiyay.', pdfFailed: 'Khalad ayaa dhacay markii la sameeyay PDF', classLoadFailed: 'Khalad ayaa dhacay markii la soo gelinayay fasallada', studentsLoadFailed: 'Khalad ayaa dhacay markii laga soo saaray ardayda', noClassesSearch: 'Fasallo lama helin.', classStudentsLoading: 'Ardayda fasalka waa la soo gelinayaa…', classStudents: 'Ardayda Fasalka', days: '{count} maalin' },
  en: { refreshing: 'Data refreshed', updatingRecord: 'Updating record', savingRecord: 'Saving record', lessonUpdated: 'Daily lesson updated', lessonAdded: 'Daily lesson added', preparingPdf: 'Preparing PDF…', pdfDownloaded: 'PDF report downloaded', pdfFailed: 'Could not create the PDF', classLoadFailed: 'Could not load classes', studentsLoadFailed: 'Could not load students', noClassesSearch: 'No classes found', classStudentsLoading: 'Loading students in this class…', classStudents: 'Students in class', days: '{count} days' },
  ar: { refreshing: 'تم تحديث البيانات', updatingRecord: 'جارٍ تحديث السجل', savingRecord: 'جارٍ حفظ السجل', lessonUpdated: 'تم تحديث الدرس اليومي', lessonAdded: 'تمت إضافة الدرس اليومي', preparingPdf: 'جارٍ إعداد ملف PDF...', pdfDownloaded: 'تم تنزيل تقرير PDF', pdfFailed: 'تعذر إنشاء ملف PDF', classLoadFailed: 'تعذر تحميل الفصول', studentsLoadFailed: 'تعذر تحميل الطلاب', noClassesSearch: 'لم يتم العثور على فصول', classStudentsLoading: 'جارٍ تحميل طلاب هذا الفصل...', classStudents: 'طلاب الفصل', days: 'قبل {count} يومًا' },
};

const EN_TRANSLATIONS = {
  heading: 'Create daily Quran lesson', subheading: 'Set the daily Quran lesson for students in the class',
  selectClass: 'Select class', searchClass: 'Search classes…', selectDate: 'Select date',
  studentName: 'Student name', studentId: 'Student ID', phone: 'Phone', status: 'Lesson status',
  gartay: 'Completed', garanWaayay: 'Incomplete', majoogo: 'Absent', submitAll: 'Save all records',
  submitSingle: 'Save record', loading: 'Loading…', saving: 'Saving…', noClasses: 'No classes available',
  noClassesHint: 'Check that classes are set up and that you are connected to the internet.',
  noStudents: 'This class has no students', noStudentsHint: 'No students are registered in this class.',
  error: 'An error occurred', creating: 'Saving…', totalStudents: 'Total students', passed: 'Completed',
  failed: 'Incomplete', absent: 'Absent', alreadySaved: 'Already recorded', refresh: 'Refresh',
  selectAll: 'Select all', viewSessions: 'View lessons', printReport: 'Print report',
  reportTitle: 'Daily Quran lesson report', class: 'Class', date: 'Date', generatedOn: 'Generated on',
  downloadPDF: 'Download PDF', print: 'Print', close: 'Close', cancel: 'Cancel', edit: 'Edit',
  success: 'Success', lesson: 'Lesson', lessonTitle: 'Quran lesson details',
  lessonHint: 'Used for students without an individual lesson note.', surah: 'Surah', from: 'From', to: 'To',
  notes: 'Additional notes', unsaved: 'unsaved changes', savedBadge: 'Saved', unsavedBadge: 'Unsaved',
  noSessionsForDate: 'No lessons recorded for this date', loadingDateData: 'Loading lesson data for this date…',
  loadFailed: 'Could not load lessons', retry: 'Try again',
  discardConfirm: 'Unsaved changes will be discarded. Continue?',
  popupBlocked: 'Allow pop-ups to print the report.', noData: 'There is no data to print.',
  today: 'Today', yesterday: 'Yesterday', daysAgo: '{count} days ago',
  noClassesFound: 'No classes found', loadingStudents: 'Loading students in this class…',
  allSaved: 'All students: {status}', updateLesson: 'Daily lesson updated', addLesson: 'Daily lesson added',
  fillRequired: 'Complete all required fields', studentsSaved: '{count} students were recorded',
};

const AR_TRANSLATIONS = {
  heading: 'إنشاء درس القرآن اليومي', subheading: 'إعداد درس القرآن اليومي لطلاب الفصل',
  selectClass: 'اختر الفصل', searchClass: 'ابحث عن فصل…', selectDate: 'اختر التاريخ',
  studentName: 'اسم الطالب', studentId: 'رقم الطالب', phone: 'الهاتف', status: 'حالة الدرس',
  gartay: 'أتمّ', garanWaayay: 'غير مكتمل', majoogo: 'غائب', submitAll: 'حفظ جميع السجلات',
  submitSingle: 'حفظ السجل', loading: 'جارٍ التحميل…', saving: 'جارٍ الحفظ…', noClasses: 'لا توجد فصول متاحة',
  noClassesHint: 'تحقق من إعداد الفصول ومن اتصالك بالإنترنت.',
  noStudents: 'لا يوجد طلاب في هذا الفصل', noStudentsHint: 'لا يوجد طلاب مسجلون في هذا الفصل.',
  error: 'حدث خطأ', creating: 'جارٍ التسجيل…', totalStudents: 'إجمالي الطلاب', passed: 'أتمّ',
  failed: 'غير مكتمل', absent: 'غائب', alreadySaved: 'تم تسجيله مسبقًا', refresh: 'تحديث',
  selectAll: 'تحديد الكل', viewSessions: 'عرض الدروس', printReport: 'طباعة التقرير',
  reportTitle: 'تقرير دروس القرآن اليومية', class: 'الفصل', date: 'التاريخ', generatedOn: 'أُنشئ في',
  downloadPDF: 'تنزيل PDF', print: 'طباعة', close: 'إغلاق', cancel: 'إلغاء', edit: 'تعديل',
  success: 'نجاح', lesson: 'الدرس', lessonTitle: 'تفاصيل درس القرآن',
  lessonHint: 'يُستخدم للطلاب الذين لا يملكون ملاحظة درس فردية.', surah: 'السورة', from: 'من', to: 'إلى',
  notes: 'ملاحظات إضافية', unsaved: 'تغييرات غير محفوظة', savedBadge: 'محفوظ', unsavedBadge: 'غير محفوظ',
  noSessionsForDate: 'لم يتم تسجيل دروس لهذا التاريخ', loadingDateData: 'جارٍ تحميل بيانات الدروس لهذا التاريخ…',
  loadFailed: 'تعذر تحميل الدروس', retry: 'حاول مرة أخرى',
  discardConfirm: 'سيتم تجاهل التغييرات غير المحفوظة. هل تريد المتابعة؟',
  popupBlocked: 'اسمح بالنوافذ المنبثقة لطباعة التقرير.', noData: 'لا توجد بيانات للطباعة.',
  today: 'اليوم', yesterday: 'أمس', daysAgo: 'قبل {count} يومًا',
  noClassesFound: 'لم يتم العثور على فصول', loadingStudents: 'جارٍ تحميل طلاب هذا الفصل…',
  allSaved: 'جميع الطلاب: {status}', updateLesson: 'تم تحديث الدرس اليومي', addLesson: 'تمت إضافة الدرس اليومي',
  fillRequired: 'أكمل جميع الحقول المطلوبة', studentsSaved: 'تم تسجيل {count} طالبًا',
};

const STATUS_KEYS = ['gartay', 'garan waayay', 'majoogo'];

// Full class strings so Tailwind can detect them at build time.
const STATUS = {
  gartay: {
    label: translations.gartay,
    icon: FiCheck,
    text: 'text-emerald-700',
    accent: 'border-l-emerald-500',
    active: 'bg-emerald-500 border-emerald-500 text-white shadow-md shadow-emerald-500/30',
    idle: 'bg-white border-slate-200 text-slate-700 hover:bg-emerald-50 active:bg-emerald-100',
    badge: 'bg-emerald-100 text-emerald-800 ring-emerald-300',
    rpt: 'g'
  },
  'garan waayay': {
    label: translations.garanWaayay,
    icon: FiX,
    text: 'text-rose-700',
    accent: 'border-l-rose-500',
    active: 'bg-rose-500 border-rose-500 text-white shadow-md shadow-rose-500/30',
    idle: 'bg-white border-slate-200 text-slate-700 hover:bg-rose-50 active:bg-rose-100',
    badge: 'bg-rose-100 text-rose-800 ring-rose-300',
    rpt: 'r'
  },
  majoogo: {
    label: translations.majoogo,
    icon: FiClock,
    text: 'text-amber-700',
    accent: 'border-l-amber-400',
    active: 'bg-amber-400 border-amber-400 text-amber-950 shadow-md shadow-amber-400/40',
    idle: 'bg-white border-slate-200 text-slate-700 hover:bg-amber-50 active:bg-amber-100',
    badge: 'bg-amber-100 text-amber-900 ring-amber-300',
    rpt: 'y'
  }
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const toLocalISO = (d) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

const dedupeById = (items = []) => {
  if (!Array.isArray(items)) return [];
  const seen = new Set();
  return items.filter((item) => {
    const id = item?._id ? String(item._id) : item?.student ? String(item.student) : '';
    if (!id) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};

const todayLocal = () => toLocalISO(new Date());

// Separate id for each form, so a save in progress never replaces another
// form's loading toast (e.g. updating a record vs. creating new ones).
const SINGLE_TOAST_ID = 'daily-quran-save-single';
const BULK_TOAST_ID = 'daily-quran-save-bulk';
const PDF_TOAST_ID = 'daily-quran-pdf';

const saveLoadingMessage = (isUpdate, name) =>
  `${isUpdate ? translations.updatingRecord : translations.savingRecord}${name ? ` ${name}` : ''}...`;
const shiftDate = (iso, days) => {
  const [y, m, d] = iso.split('-').map(Number);
  return toLocalISO(new Date(y, m - 1, d + days));
};

// Returns YYYY-MM-DD for any date value coming from the form or the API
const normalizeDate = (value) => {
  if (!value) return '';
  if (
    typeof value === 'string' &&
    (/^\d{4}-\d{2}-\d{2}$/.test(value) || /^\d{4}-\d{2}-\d{2}T00:00:00(\.000)?Z$/.test(value))
  ) {
    return value.slice(0, 10);
  }
  const d = new Date(value);
  return isNaN(d.getTime()) ? '' : toLocalISO(d);
};

const formatDateForDisplay = (value) => {
  const n = normalizeDate(value);
  if (!n) return value || '-';
  const [y, m, d] = n.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('so-SO', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Print / PDF report styles: intentionally unchanged
const REPORT_CSS = `
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
.rpt{font-family:Arial,sans-serif;color:#111827;font-size:12px;line-height:1.4}
.rpt h1{font-size:22px;color:#1a56db;margin:0 0 4px}
.rpt .sub{color:#4b5563;font-size:14px;margin:0}
.rpt .head{text-align:center;border-bottom:2px solid #111827;padding-bottom:14px;margin-bottom:18px}
.rpt .meta{display:flex;justify-content:space-between;gap:16px;background:#f9fafb;border-radius:8px;padding:12px;margin-bottom:18px}
.rpt .meta div div{margin:3px 0}
.rpt .meta b{color:#374151;margin-right:6px}
.rpt .stats{display:flex;gap:10px;margin-bottom:18px}
.rpt .stat{flex:1;text-align:center;border-radius:8px;padding:10px;border:1px solid}
.rpt .stat strong{display:block;font-size:22px}
.rpt .g{background:#d1fae5;border-color:#10b981}
.rpt .r{background:#fee2e2;border-color:#ef4444}
.rpt .y{background:#fef3c7;border-color:#f59e0b}
.rpt .b{background:#dbeafe;border-color:#3b82f6}
.rpt table{width:100%;border-collapse:collapse}
.rpt th{background:#f3f4f6;text-align:left}
.rpt th,.rpt td{border:1px solid #d1d5db;padding:7px 8px;vertical-align:top}
.rpt tr:nth-child(even) td{background:#f9fafb}
.rpt .tag{font-weight:bold;padding:2px 7px;border-radius:4px;white-space:nowrap}
.rpt .tag.g{color:#065f46}.rpt .tag.r{color:#991b1b}.rpt .tag.y{color:#92400e}
.rpt .foot{margin-top:24px;padding-top:12px;border-top:1px solid #d1d5db;text-align:center;color:#6b7280;font-size:11px}
`;

const inputCls =
  'w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 transition ' +
  'focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-100 sm:text-sm';

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6';

/* ------------------------------------------------------------------ */
/* Small components (outside the page so they are not re-created)      */
/* ------------------------------------------------------------------ */

const Field = ({ label, className = '', children }) => (
  <label className={`block ${className}`}>
    <span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>
    {children}
  </label>
);

const Stat = ({ label, value, tone, className = '' }) => (
  <div className={`rounded-2xl p-4 ring-1 ${tone} ${className}`}>
    <div className="text-sm font-semibold opacity-80">{label}</div>
    <div className="mt-1 text-3xl font-extrabold tracking-tight">{value}</div>
  </div>
);

const StatusSegmented = ({ value, onChange, compact = false }) => (
  <div role="radiogroup" aria-label={translations.status} className="grid grid-cols-3 gap-1.5">
    {STATUS_KEYS.map((key) => {
      const cfg = STATUS[key];
      const Icon = cfg.icon;
      const active = value === key;
      return (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={active}
          onClick={() => onChange(key)}
          className={`flex items-center justify-center rounded-xl border font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
            compact
              ? 'min-h-[38px] gap-1 px-2 text-xs'
              : 'min-h-[48px] flex-col gap-0.5 px-1 text-xs min-[400px]:flex-row min-[400px]:gap-1.5 sm:text-sm'
          } ${active ? cfg.active : cfg.idle}`}
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{cfg.label}</span>
        </button>
      );
    })}
  </div>
);

const SaveBadge = ({ record }) =>
  record.dirty ? (
    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
      {translations.unsavedBadge}
    </span>
  ) : record.sessionId ? (
    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
      {translations.savedBadge}
    </span>
  ) : null;

const StatusBadge = ({ status }) => {
  const cfg = STATUS[status] || STATUS.majoogo;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ring-1 ${cfg.badge}`}>
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {cfg.label}
    </span>
  );
};

// One student = one compact line. All fields live in the modal.
const StudentListRow = ({ record, index, lessonSummary, onOpen }) => {
  const cfg = STATUS[record.status] || STATUS.majoogo;
  return (
    <li
      className={`flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border-l-4 bg-white p-3 shadow-sm ring-1 ring-slate-200 sm:px-4 ${cfg.accent}`}
    >
      <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-sm font-bold text-white">
          {record.name?.charAt(0) || '?'}
        </span>
        <div className="min-w-0">
          <p className="truncate font-bold text-slate-900">
            <span className="mr-1.5 text-slate-400">{index + 1}.</span>
            {record.name}
          </p>
          <p className="truncate text-xs text-slate-500">
            ID: {record.studentId || '-'}
            {record.phone && (
              <>
                {' · '}
                <a href={`tel:${record.phone}`} className="inline-flex items-center gap-1 font-medium text-emerald-600">
                  <FiPhone className="h-3 w-3" aria-hidden="true" />
                  {record.phone}
                </a>
              </>
            )}
          </p>
        </div>
      </div>

      <p
        className="order-last flex w-full items-center gap-2 truncate text-sm text-slate-600 md:order-none md:w-auto md:flex-1"
        title={lessonSummary}
      >
        <FiBook className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
        <span className="truncate">{lessonSummary}</span>
      </p>

      <div className="flex items-center gap-2">
        <StatusBadge status={record.status} />
        <SaveBadge record={record} />
      </div>

      <button
        type="button"
        onClick={onOpen}
        className="ml-auto inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-600 px-4 text-sm font-semibold text-white shadow-md shadow-emerald-500/25 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300"
      >
        <FiSave className="h-4 w-4" aria-hidden="true" />
        {record.sessionId ? translations.edit : translations.submitSingle}
      </button>
    </li>
  );
};

// The draft lives inside the modal, so closing without saving changes nothing.
const StudentModal = ({ record, lesson, className, dateLabel, saving, onClose, onSave }) => {
  const [draft, setDraft] = useState(() => ({
    status: record.status,
    surah: record.surah || lesson.surah,
    fromVerse: record.fromVerse || lesson.fromVerse,
    toVerse: record.toVerse || lesson.toVerse,
    notes: record.notes
  }));

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, saving]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={record.name}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-w-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center gap-3 bg-gradient-to-r from-emerald-700 to-amber-600 px-5 py-4 text-white">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20 text-lg font-bold ring-1 ring-white/30">
            {record.name?.charAt(0) || '?'}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold sm:text-xl">{record.name}</h2>
            <p className="truncate text-sm text-emerald-100">
              {[className, dateLabel].filter(Boolean).join(' · ')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label={translations.close}
            className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/15 disabled:opacity-50"
          >
            <FiX size={24} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          <div>
            <span className="mb-2 block text-sm font-semibold text-slate-700">{translations.status}</span>
            <StatusSegmented value={draft.status} onChange={(status) => setDraft((d) => ({ ...d, status }))} />
          </div>

          <div className="rounded-2xl bg-emerald-50/70 p-4 ring-1 ring-emerald-200">
            <span className="mb-3 flex items-center gap-2 text-sm font-bold text-emerald-900">
              <FiBook aria-hidden="true" />
              {translations.lesson}
            </span>
            <QuranVerseFields
              surah={draft.surah}
              fromVerse={draft.fromVerse}
              toVerse={draft.toVerse}
              onChange={(field, value) => setDraft((d) => ({ ...d, [field]: value }))}
              surahLabel={translations.surah}
              fromLabel={translations.from}
              toLabel={translations.to}
            />
          </div>

          <Field label={translations.notes}>
            <input
              type="text"
              value={draft.notes}
              onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
              placeholder={lesson.notes || translations.notes}
              className={inputCls}
            />
          </Field>
        </div>

        {/* Footer */}
        <div className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-slate-50 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex sm:justify-end sm:gap-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="min-h-[48px] rounded-2xl bg-slate-200 px-6 font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400 disabled:opacity-50"
          >
            {translations.cancel}
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            disabled={saving}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:opacity-50"
          >
            {saving ? <FiLoader className="h-4 w-4 animate-spin" /> : <FiSave className="h-4 w-4" />}
            {saving ? translations.saving : translations.submitSingle}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const CreateDailyQuranSession = () => {
  const { language } = useTeacherLanguage();
  translations = { ...(language === 'ar' ? AR_TRANSLATIONS : language === 'en' ? EN_TRANSLATIONS : SO_TRANSLATIONS), ...(EXTRA_TRANSLATIONS[language] || EXTRA_TRANSLATIONS.so) };
  STATUS.gartay.label = translations.gartay;
  STATUS['garan waayay'].label = translations.garanWaayay;
  STATUS.majoogo.label = translations.majoogo;
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayLocal);
  const [lesson, setLesson] = useState({ surah: '', fromVerse: '', toVerse: '', notes: '' });
  const [quranRecords, setQuranRecords] = useState([]);
  const [loadedClassId, setLoadedClassId] = useState('');
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [dateStatus, setDateStatus] = useState('idle'); // idle | loading | ok | error
  const [savingId, setSavingId] = useState(null);
  const [savingAll, setSavingAll] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [isClassDropdownOpen, setIsClassDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [modalStudentId, setModalStudentId] = useState(null);

  const dropdownRef = useRef(null);
  const searchRef = useRef(null);
  const sessionsReq = useRef(0);
  const studentsReq = useRef(0);

  const { classes, fetchClasses } = useClassesStore();
  const { students, fetchStudentsByClass } = useStudentsStore();
  const {
    createDailyQuran,
    createBulkDailyQuran,
    updateDailyQuran,
    getClassSessionsByDate,
    classSessionsByDate,
    resetForNewDate
  } = useDailyQuranStore();

  /* ---------- classes ---------- */

  useEffect(() => {
    let active = true;
    (async () => {
      setLoadingClasses(true);
      try {
        await fetchClasses();
      } catch (err) {
        console.error('Error loading classes:', err);
        toast.error(translations.classLoadFailed);
      } finally {
        if (active) setLoadingClasses(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchClasses]);

  useEffect(() => {
    if (!isClassDropdownOpen) return undefined;
    const onPointer = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setIsClassDropdownOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setIsClassDropdownOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    // Only auto-focus on desktop, so the phone keyboard does not cover the list
    if (window.matchMedia?.('(pointer: fine)').matches) searchRef.current?.focus();
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [isClassDropdownOpen]);

  useEffect(() => {
    if (!showPrintModal && !modalStudentId) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [showPrintModal, modalStudentId]);

  const filteredClasses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return classes.filter(
      (cls) => !q || cls.name?.toLowerCase().includes(q) || cls.level?.toLowerCase().includes(q)
    );
  }, [classes, searchQuery]);

  const selectedClass = classes.find((c) => c._id === selectedClassId);
  const modalRecord = modalStudentId ? quranRecords.find((r) => r.student === modalStudentId) : null;

  /* ---------- students + sessions loading ---------- */

  const loadStudents = useCallback(async () => {
    if (!selectedClassId) return;
    const id = ++studentsReq.current;
    setLoadingStudents(true);
    setLoadedClassId('');
    try {
      await fetchStudentsByClass(selectedClassId, 'QURAN');
      if (id === studentsReq.current) setLoadedClassId(selectedClassId);
    } catch (err) {
      console.error('Error loading students:', err);
      toast.error(translations.studentsLoadFailed);
    } finally {
      if (id === studentsReq.current) setLoadingStudents(false);
    }
  }, [selectedClassId, fetchStudentsByClass]);

  const fetchSessions = useCallback(
    async (silent = false) => {
      if (!selectedClassId || !selectedDate) return;
      const id = ++sessionsReq.current;
      if (!silent) {
        setDateStatus('loading');
        resetForNewDate();
      }
      try {
        const result = await getClassSessionsByDate(selectedClassId, selectedDate);
        if (id !== sessionsReq.current) return; // a newer request replaced this one
        if (result?.success) {
          setDateStatus('ok');
        } else {
          setDateStatus('error');
          toast.error(result?.error || translations.error);
        }
      } catch (err) {
        if (id !== sessionsReq.current) return;
        console.error('Error loading date sessions:', err);
        setDateStatus('error');
        toast.error(translations.loadFailed);
      }
    },
    [selectedClassId, selectedDate, getClassSessionsByDate, resetForNewDate]
  );

  useEffect(() => {
    if (!selectedClassId) {
      setLoadedClassId('');
      return;
    }
    loadStudents();
  }, [selectedClassId, loadStudents]);

  useEffect(() => {
    if (!selectedClassId) {
      setDateStatus('idle');
      return;
    }
    fetchSessions(false);
  }, [selectedClassId, fetchSessions]);

  /* ---------- build editable records ----------
     NOTE: the shared lesson fields are intentionally NOT a dependency here,
     so typing in them no longer wipes the statuses you already marked.       */

  useEffect(() => {
    if (!selectedClassId || loadedClassId !== selectedClassId || dateStatus !== 'ok') {
      setQuranRecords([]);
      return;
    }

    const uniqueStudents = dedupeById(students || []).filter(
      (s) => s.quranStatus !== 'dhameeyey' && s.quranStatus !== 'laga-joojiyay' && s.isActive !== false
    );
    const day = normalizeDate(selectedDate);
    const byStudent = new Map();
    (classSessionsByDate || []).forEach((s) => {
      if (normalizeDate(s.date) === day) byStudent.set(s.student?._id || s.student, s);
    });

    setQuranRecords((prev) =>
      uniqueStudents.map((student) => {
        const old = prev.find((r) => r.student === student._id);
        if (old?.dirty) return old; // keep unsaved edits when data reloads
        const s = byStudent.get(student._id);
        return {
          student: student._id,
          name: student.fullname,
          studentId: student.studentId,
          phone: student.motherNumber || student.fatherNumber || '',
          status: s?.status || 'majoogo',
          sessionId: s?._id || null,
          surah: s?.surah || '',
          fromVerse: s?.fromVerse || '',
          toVerse: s?.toVerse || '',
          notes: s?.notes || '',
          dirty: false
        };
      })
    );
  }, [selectedClassId, loadedClassId, dateStatus, students, classSessionsByDate, selectedDate]);

  /* ---------- derived ---------- */

  const statistics = useMemo(() => {
    const total = quranRecords.length;
    const count = (s) => quranRecords.filter((r) => r.status === s).length;
    const gartay = count('gartay');
    return {
      total,
      gartay,
      garanWaayay: count('garan waayay'),
      majoogo: count('majoogo'),
      existing: quranRecords.filter((r) => r.sessionId).length,
      unsaved: quranRecords.filter((r) => r.dirty).length,
      successRate: total > 0 ? ((gartay / total) * 100).toFixed(1) : '0.0'
    };
  }, [quranRecords]);

  const ready = Boolean(selectedClassId) && dateStatus === 'ok' && quranRecords.length > 0;
  const busy = Boolean(selectedClassId) && (loadingStudents || dateStatus === 'loading');
  const noStudents =
    Boolean(selectedClassId) &&
    !loadingStudents &&
    loadedClassId === selectedClassId &&
    dateStatus === 'ok' &&
    (students || []).length === 0;

  const lessonOf = (r) => ({
    surah: r.surah || lesson.surah,
    fromVerse: r.fromVerse || lesson.fromVerse,
    toVerse: r.toVerse || lesson.toVerse,
    notes: r.notes || lesson.notes
  });

  const lessonText = (r) => {
    const l = lessonOf(r);
    const verses = l.fromVerse || l.toVerse ? `${l.fromVerse || '-'} – ${l.toVerse || '-'}` : '';
    return [l.surah, verses].filter(Boolean).join(' · ') || '-';
  };

  /* ---------- handlers ---------- */

  const confirmDiscard = () => statistics.unsaved === 0 || window.confirm(translations.discardConfirm);

  const selectClass = (id) => {
    setIsClassDropdownOpen(false);
    setSearchQuery('');
    setModalStudentId(null);
    if (id === selectedClassId) return;
    if (!confirmDiscard()) return;
    setSelectedClassId(id);
  };

  const changeDate = (value) => {
    if (!value || value === selectedDate) return;
    if (!confirmDiscard()) return;
    setModalStudentId(null);
    setSelectedDate(value);
  };

  const handleRefresh = async () => {
    if (!selectedClassId) return;
    if (!confirmDiscard()) return;
    await Promise.all([loadStudents(), fetchSessions(false)]);
    toast.success(translations.refreshing);
  };

  const setStatus = (studentId, status) =>
    setQuranRecords((prev) =>
      prev.map((r) => (r.student === studentId && r.status !== status ? { ...r, status, dirty: true } : r))
    );

  const setField = (studentId, field, value) =>
    setQuranRecords((prev) =>
      prev.map((r) => (r.student === studentId ? { ...r, [field]: value, dirty: true } : r))
    );

  const setAll = (status) => {
    setQuranRecords((prev) => prev.map((r) => (r.status === status ? r : { ...r, status, dirty: true })));
    toast.success(translations.allSaved.replace('{status}', STATUS[status].label));
  };

  const handleSaveSingle = async (studentId, draft = {}) => {
    const base = quranRecords.find((r) => r.student === studentId);
    if (!selectedClassId || !base) return;
    const proceed = await guardHoliday({ date: selectedDate, classId: selectedClassId });
    if (!proceed) return;
    const record = { ...base, ...draft };

    const payload = { status: record.status, date: selectedDate, ...lessonOf(record) };
    const verseError = validateQuranVerseRange(payload);
    if (verseError) {
      toast.error(`${record.name}: ${verseError}`);
      return;
    }

    setSavingId(studentId);
    try {
      toast.loading(saveLoadingMessage(Boolean(record.sessionId), record.name), { id: SINGLE_TOAST_ID });
      const result = record.sessionId
        ? await updateDailyQuran(record.sessionId, payload)
        : await createDailyQuran({ student: studentId, class: selectedClassId, ...payload });

      if (result?.success) {
        toast.dismiss(SINGLE_TOAST_ID);
        toast.success(record.sessionId ? translations.lessonUpdated : translations.lessonAdded);
        setQuranRecords((prev) => prev.map((r) => (r.student === studentId ? { ...r, ...draft, dirty: false } : r)));
        setModalStudentId(null);
        await fetchSessions(true); // silent: other unsaved rows keep their edits
      } else {
        toast.dismiss(SINGLE_TOAST_ID);
        toast.error(result?.error || translations.error);
      }
    } catch (err) {
      toast.dismiss(SINGLE_TOAST_ID);
      toast.error(err?.message || translations.error);
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveAll = async () => {
    if (!selectedClassId || quranRecords.length === 0) {
      toast.error(translations.fillRequired);
      return;
    }

    const proceed = await guardHoliday({ date: selectedDate, classId: selectedClassId });
    if (!proceed) return;
    const invalidRecord = quranRecords.find((record) => validateQuranVerseRange(lessonOf(record)));
    if (invalidRecord) {
      toast.error(`${invalidRecord.name}: ${validateQuranVerseRange(lessonOf(invalidRecord))}`);
      return;
    }

    setSavingAll(true);
    try {
      toast.loading(`${translations.savingRecord} ${quranRecords.length} ${translations.studentName.toLocaleLowerCase()}...`, { id: BULK_TOAST_ID });
      const result = await createBulkDailyQuran({
        classId: selectedClassId,
        date: selectedDate,
        students: quranRecords.map((r) => ({ studentId: r.student, status: r.status, ...lessonOf(r) }))
      });

      if (result?.success) {
        toast.dismiss(BULK_TOAST_ID);
        toast.success(translations.studentsSaved.replace('{count}', quranRecords.length));
        setQuranRecords((prev) => prev.map((r) => ({ ...r, dirty: false })));
        await fetchSessions(true);
      } else {
        toast.dismiss(BULK_TOAST_ID);
        toast.error(result?.error || translations.error);
      }
    } catch (err) {
      console.error('Bulk save error:', err);
      toast.dismiss(BULK_TOAST_ID);
      toast.error(err?.message || translations.error);
    } finally {
      setSavingAll(false);
    }
  };

  /* ---------- report (one template used by preview, print and PDF) ---------- */

  const buildReportBody = () => {
    const rows = quranRecords
      .map(
        (r, i) => `<tr>
          <td>${i + 1}</td>
          <td>${esc(r.name)}</td>
          <td>${esc(r.studentId)}</td>
          <td>${esc(r.phone || '-')}</td>
          <td>${esc(lessonText(r))}</td>
          <td><span class="tag ${STATUS[r.status]?.rpt || 'y'}">${esc(STATUS[r.status]?.label)}</span></td>
        </tr>`
      )
      .join('');

    return `<div class="rpt">
      <div class="head">
        <h1>${esc(translations.reportTitle)}</h1>
        <p class="sub">${esc(selectedClass?.name || translations.class)} | ${esc(formatDateForDisplay(selectedDate))}</p>
      </div>
      <div class="meta">
        <div>
          <div><b>${translations.class}:</b>${esc(selectedClass?.name || '-')}</div>
          <div><b>${translations.date}:</b>${esc(formatDateForDisplay(selectedDate))}</div>
        </div>
        <div>
          <div><b>${translations.generatedOn}:</b>${new Date().toLocaleDateString('so-SO')}</div>
          <div><b>${translations.totalStudents}:</b>${statistics.total}</div>
        </div>
      </div>
      <div class="stats">
        <div class="stat g"><strong>${statistics.gartay}</strong>${translations.passed}</div>
        <div class="stat r"><strong>${statistics.garanWaayay}</strong>${translations.failed}</div>
        <div class="stat y"><strong>${statistics.majoogo}</strong>${translations.absent}</div>
        <div class="stat b"><strong>${statistics.successRate}%</strong>${translations.success}</div>
      </div>
      <table className="qa-table">
        <thead><tr>
          <th>#</th><th>${translations.studentName}</th><th>${translations.studentId}</th>
          <th>${translations.phone}</th><th>${translations.lesson}</th><th>${translations.status}</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="foot">${translations.generatedOn} ${new Date().toLocaleString(language === 'ar' ? 'ar' : language === 'so' ? 'so-SO' : 'en-GB')}</div>
    </div>`;
  };

  const handlePrint = () => {
    if (quranRecords.length === 0) {
      toast.error(translations.noData);
      return;
    }
    const w = window.open('', '_blank');
    if (!w) {
      toast.error(translations.popupBlocked);
      return;
    }
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>${esc(translations.reportTitle)}</title>
      <style>@page{margin:15mm}body{margin:0;padding:16px}${REPORT_CSS}</style></head>
      <body>${buildReportBody()}
      <script>window.onafterprint=function(){window.close()};window.onload=function(){window.print()};</script>
      </body></html>`);
    w.document.close();
  };

  const generatePDF = async () => {
    if (quranRecords.length === 0) {
      toast.error(translations.noData);
      return;
    }

    setPdfBusy(true);
    toast.loading(translations.preparingPdf, { id: PDF_TOAST_ID });
    const holder = document.createElement('div');
    holder.style.cssText = 'position:absolute;left:-9999px;top:0;width:794px;padding:24px;background:#fff';
    holder.innerHTML = `<style>${REPORT_CSS}</style>${buildReportBody()}`;
    document.body.appendChild(holder);

    try {
      // Loaded only when needed, so the page itself opens faster on phones
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);

      const canvas = await html2canvas(holder, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      });

      const img = canvas.toDataURL('image/jpeg', 0.92);
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgWidth = 190;
      const usable = 277; // 297mm page minus 10mm margin top and bottom
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      const drawPage = (position) => {
        pdf.addImage(img, 'JPEG', 10, position, imgWidth, imgHeight);
        pdf.setFillColor(255, 255, 255); // hide image overflow in the margins
        pdf.rect(0, 0, 210, 10, 'F');
        pdf.rect(0, 287, 210, 10, 'F');
      };

      let heightLeft = imgHeight;
      drawPage(10);
      heightLeft -= usable;
      while (heightLeft > 0) {
        pdf.addPage();
        drawPage(10 - (imgHeight - heightLeft));
        heightLeft -= usable;
      }

      pdf.save(`daily-quran-${selectedClass?.name || 'class'}-${selectedDate}.pdf`);
      setShowPrintModal(false);
      toast.dismiss(PDF_TOAST_ID);
      toast.success(translations.pdfDownloaded);
    } catch (err) {
      console.error('PDF generation error:', err);
      toast.dismiss(PDF_TOAST_ID);
      toast.error(translations.pdfFailed);
    } finally {
      holder.remove();
      setPdfBusy(false);
    }
  };

  /* ---------- render ---------- */

  const quickDates = [
    [0, translations.today],
    [-1, translations.yesterday],
    [-2, translations.days.replace('{count}', '2')]
  ];

  const dateNavBtn =
    'flex min-h-[48px] w-12 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-emerald-600 transition hover:bg-emerald-50 active:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500';

  return (
    // Full width: no max-w / mx-auto, so the page runs edge to edge.
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)',
            backgroundSize: '22px 22px'
          }}
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
              <FiBook className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">{translations.heading}</h1>
              <p className="mt-2 max-w-2xl text-base text-emerald-100 sm:text-lg">{translations.subheading}</p>
            </div>
          </div>
          <Link
            to="/daily-quran/records"
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white/15 px-6 text-sm font-semibold ring-1 ring-white/30 backdrop-blur transition hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white md:w-auto"
          >
            <FiEye className="shrink-0" aria-hidden="true" />
            {translations.viewSessions}
          </Link>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        {/* Class + date (overlaps the hero). No overflow-hidden: the class dropdown must overlay what follows. */}
        <section className={`${cardCls} relative z-20 -mt-12 shadow-xl sm:-mt-14`}>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
            {/* Class */}
            <div>
              <span className="mb-2 flex items-center text-sm font-semibold text-slate-700">
                <FiUsers className="mr-2 shrink-0 text-emerald-500" aria-hidden="true" />
                {translations.selectClass}
                <span className="ml-1 text-rose-500">*</span>
              </span>

              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={isClassDropdownOpen}
                  disabled={loadingClasses}
                  onClick={() => setIsClassDropdownOpen((o) => !o)}
                  className={`flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-slate-200 px-4 py-2.5 text-left text-base font-medium transition focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-100 sm:text-sm ${
                    loadingClasses ? 'cursor-not-allowed bg-slate-100 text-slate-400' : 'bg-slate-50 text-slate-700 hover:bg-white'
                  }`}
                >
                  <span className="flex min-w-0 items-center">
                    {loadingClasses ? (
                      <>
                        <FiLoader className="mr-2 shrink-0 animate-spin" />
                        <span className="truncate">{translations.loading}</span>
                      </>
                    ) : selectedClass ? (
                      <>
                        <span className="truncate font-bold text-slate-900">{selectedClass.name}</span>
                        {selectedClass.level && (
                          <span className="ml-2 shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            {selectedClass.level}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="truncate text-slate-500">{translations.selectClass}</span>
                    )}
                  </span>
                  <FiChevronDown
                    className={`ml-2 shrink-0 text-emerald-500 transition-transform ${isClassDropdownOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {isClassDropdownOpen && !loadingClasses && (
                  <div className="absolute left-0 right-0 z-40 mt-2 overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
                    <div className="border-b border-slate-200 p-2">
                      <div className="relative">
                        <FiSearch
                          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-emerald-500"
                          aria-hidden="true"
                        />
                        <input
                          ref={searchRef}
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={translations.searchClass}
                          className={`${inputCls} pl-11`}
                        />
                      </div>
                    </div>

                    <div role="listbox" className="max-h-60 overflow-y-auto overscroll-contain p-1.5">
                      {filteredClasses.length === 0 ? (
                        <div className="px-4 py-4 text-center text-sm text-slate-500">
                          {searchQuery ? translations.noClassesSearch : translations.noClasses}
                        </div>
                      ) : (
                        filteredClasses.map((cls) => (
                          <button
                            key={cls._id}
                            type="button"
                            role="option"
                            aria-selected={selectedClassId === cls._id}
                            onClick={() => selectClass(cls._id)}
                            className={`flex min-h-[48px] w-full flex-col justify-center rounded-xl px-4 py-2 text-left transition ${
                              selectedClassId === cls._id
                                ? 'bg-emerald-600 text-white'
                                : 'text-slate-700 hover:bg-emerald-50 active:bg-emerald-100'
                            }`}
                          >
                            <span className="truncate font-semibold">{cls.name}</span>
                            {cls.level && (
                              <span className={`text-xs ${selectedClassId === cls._id ? 'text-emerald-100' : 'text-slate-500'}`}>
                                Darajo: {cls.level}
                              </span>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Date */}
            <div>
              <label htmlFor="session-date" className="mb-2 flex items-center text-sm font-semibold text-slate-700">
                <FiCalendar className="mr-2 shrink-0 text-emerald-500" aria-hidden="true" />
                {translations.selectDate}
                <span className="ml-1 text-rose-500">*</span>
              </label>

              <div className="flex items-stretch gap-2">
                <button
                  type="button"
                  aria-label="Maalinta hore"
                  onClick={() => changeDate(shiftDate(selectedDate, -1))}
                  className={dateNavBtn}
                >
                  <FiChevronLeft aria-hidden="true" />
                </button>
                <input
                  id="session-date"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => changeDate(e.target.value)}
                  className={`${inputCls} min-w-0 flex-1`}
                />
                <button
                  type="button"
                  aria-label="Maalinta xigta"
                  onClick={() => changeDate(shiftDate(selectedDate, 1))}
                  className={dateNavBtn}
                >
                  <FiChevronRight aria-hidden="true" />
                </button>
              </div>

              <div className="mt-2 flex gap-2">
                {quickDates.map(([offset, label]) => {
                  const value = shiftDate(todayLocal(), offset);
                  const active = selectedDate === value;
                  return (
                    <button
                      key={offset}
                      type="button"
                      onClick={() => changeDate(value)}
                      aria-pressed={active}
                      className={`min-h-[40px] flex-1 whitespace-nowrap rounded-full px-2 text-sm font-semibold transition ${
                        active
                          ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/30'
                          : 'bg-slate-100 text-slate-700 hover:bg-emerald-100'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* No classes */}
        {!loadingClasses && classes.length === 0 && (
          <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5">
            <p className="flex items-center font-semibold text-amber-900">
              <FiUsers className="mr-2 shrink-0" aria-hidden="true" />
              {translations.noClasses}
            </p>
            <p className="mt-1 text-sm text-amber-800">{translations.noClassesHint}</p>
          </div>
        )}

        {/* Shared lesson details */}
        {selectedClassId && (
          <section className="rounded-3xl bg-emerald-50/70 p-4 ring-1 ring-emerald-200 sm:p-6">
            <h3 className="flex items-center gap-2 text-base font-bold text-emerald-900">
              <FiBook className="shrink-0" aria-hidden="true" />
              {translations.lessonTitle}
            </h3>
            <p className="mb-4 mt-1 text-sm text-emerald-700">{translations.lessonHint}</p>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <div className="col-span-2 md:col-span-3">
                <QuranVerseFields
                  surah={lesson.surah}
                  fromVerse={lesson.fromVerse}
                  toVerse={lesson.toVerse}
                  onChange={(field, value) => setLesson((current) => ({ ...current, [field]: value }))}
                  surahLabel={translations.surah}
                  fromLabel={translations.from}
                  toLabel={translations.to}
                />
              </div>
              <Field label={translations.notes} className="col-span-2 md:col-span-1">
                <input
                  type="text"
                  value={lesson.notes}
                  onChange={(e) => setLesson((l) => ({ ...l, notes: e.target.value }))}
                  placeholder={`${translations.notes}...`}
                  className={inputCls}
                />
              </Field>
            </div>
          </section>
        )}

        {/* Loading */}
        {busy && (
          <div className="rounded-3xl bg-white py-14 text-center shadow-sm ring-1 ring-slate-200" role="status">
            <FiLoader className="mx-auto h-10 w-10 animate-spin text-emerald-600" aria-hidden="true" />
            <p className="mt-4 font-medium text-slate-600">
              {dateStatus === 'loading' ? translations.loadingDateData : translations.classStudentsLoading}
            </p>
          </div>
        )}

        {/* Error */}
        {selectedClassId && dateStatus === 'error' && !busy && (
          <div className="rounded-3xl border border-rose-200 bg-rose-50 p-5 text-center">
            <p className="flex items-center justify-center gap-2 text-sm font-semibold text-rose-700">
              <FiAlertCircle className="shrink-0" aria-hidden="true" />
              {translations.loadFailed}
            </p>
            <button
              type="button"
              onClick={() => fetchSessions(false)}
              className="mt-3 min-h-[44px] rounded-xl bg-rose-600 px-5 text-sm font-semibold text-white transition hover:bg-rose-700"
            >
              {translations.retry}
            </button>
          </div>
        )}

        {/* No students */}
        {noStudents && (
          <div className="rounded-3xl border-2 border-dashed border-emerald-200 bg-emerald-50/50 py-14 text-center">
            <FiUsers className="mx-auto mb-4 h-12 w-12 text-emerald-400" aria-hidden="true" />
            <h3 className="mb-1 text-lg font-bold text-slate-900">{translations.noStudents}</h3>
            <p className="text-slate-600">{translations.noStudentsHint}</p>
          </div>
        )}

        {/* No class selected yet */}
        {!selectedClassId && classes.length > 0 && (
          <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-emerald-200 bg-emerald-50/50 py-14 text-center text-emerald-700">
            <FiUsers className="h-10 w-10" aria-hidden="true" />
            <p className="text-lg font-semibold">{translations.selectClass}</p>
          </div>
        )}

        {/* Main content */}
        {ready && !busy && (
          <>
            {/* Stats */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Stat
                label={translations.totalStudents}
                value={statistics.total}
                tone="bg-slate-50 text-slate-800 ring-slate-200"
                className="col-span-2 sm:col-span-1"
              />
              <Stat label={translations.passed} value={statistics.gartay} tone="bg-emerald-50 text-emerald-800 ring-emerald-200" />
              <Stat label={translations.failed} value={statistics.garanWaayay} tone="bg-rose-50 text-rose-800 ring-rose-200" />
              <Stat label={translations.absent} value={statistics.majoogo} tone="bg-amber-50 text-amber-800 ring-amber-200" />
              <Stat
                label={translations.alreadySaved}
                value={statistics.existing}
                tone="bg-gradient-to-br from-emerald-600 to-amber-600 text-white ring-transparent shadow-lg shadow-emerald-500/30"
                className="col-span-2 sm:col-span-1"
              />
            </div>

            {/* Bulk actions + report */}
            <div className={`${cardCls} flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between`}>
              <div className="flex-1">
                <span className="mb-2 block text-sm font-semibold text-slate-700">{translations.selectAll}:</span>
                <div className="grid max-w-2xl grid-cols-3 gap-2">
                  {STATUS_KEYS.map((key) => {
                    const cfg = STATUS[key];
                    const Icon = cfg.icon;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAll(key)}
                        className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:flex-row sm:gap-1.5 sm:text-sm ${cfg.idle}`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPrintModal(true)}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-6 font-semibold text-white shadow-md transition hover:bg-slate-800 active:bg-slate-700 lg:w-auto"
              >
                <FiPrinter className="shrink-0" aria-hidden="true" />
                {translations.printReport}
              </button>
            </div>

            {/* Students */}
            <section>
              <h3 className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-lg font-bold text-slate-900 sm:text-xl">
                <FiUsers className="shrink-0 text-emerald-500" aria-hidden="true" />
                <span>{translations.classStudents} ({quranRecords.length})</span>
                <span className="text-sm font-medium text-slate-500">{formatDateForDisplay(selectedDate)}</span>
              </h3>

              <p
                className={`mb-4 flex items-start gap-2 rounded-2xl p-3.5 text-sm font-medium ring-1 ${
                  statistics.existing > 0
                    ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                    : 'bg-teal-50 text-teal-800 ring-teal-200'
                }`}
              >
                <FiInfo className="mt-0.5 shrink-0" aria-hidden="true" />
                {statistics.existing > 0
                  ? `${statistics.existing} arday ayaa hore u cashar helay taariikhdan. Haddii aad keydiso, waa la cusboonaysiin doonaa.`
                  : translations.noSessionsForDate}
              </p>

              <ul className="space-y-2">
                {quranRecords.map((record, index) => (
                  <StudentListRow
                    key={record.student}
                    record={record}
                    index={index}
                    lessonSummary={lessonText(record)}
                    onOpen={() => setModalStudentId(record.student)}
                  />
                ))}
              </ul>
            </section>
          </>
        )}
      </main>

      {/* Sticky action bar (full width) */}
      {ready && !busy && (
        <div className="sticky bottom-0 z-30 flex items-center gap-2 border-t border-slate-200 bg-white/90 px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:px-5 lg:px-8">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loadingStudents || dateStatus === 'loading'}
            aria-label={translations.refresh}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-100 px-4 font-semibold text-slate-700 transition hover:bg-slate-200 active:bg-slate-300 disabled:opacity-50"
          >
            <FiRotateCw aria-hidden="true" />
            <span className="hidden sm:inline">{translations.refresh}</span>
          </button>

          <div className="hidden min-w-0 flex-1 text-sm font-semibold text-amber-700 sm:block">
            {statistics.unsaved > 0 && `${statistics.unsaved} ${translations.unsaved}`}
          </div>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={savingAll}
            className="flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-4 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:opacity-50 sm:flex-none sm:px-8"
          >
            {savingAll ? (
              <>
                <FiLoader className="mr-2 shrink-0 animate-spin" />
                {translations.creating}
              </>
            ) : (
              <>
                <FiSave className="mr-2 shrink-0" />
                <span className="truncate">{translations.submitAll}</span>
                {statistics.unsaved > 0 && (
                  <span className="ml-2 rounded-full bg-white/25 px-2 text-xs">{statistics.unsaved}</span>
                )}
              </>
            )}
          </button>
        </div>
      )}

      {/* Student modal: all fields for one student */}
      {modalRecord && (
        <StudentModal
          key={modalRecord.student}
          record={modalRecord}
          lesson={lesson}
          className={selectedClass?.name}
          dateLabel={formatDateForDisplay(selectedDate)}
          saving={savingId === modalRecord.student}
          onClose={() => setModalStudentId(null)}
          onSave={(draft) => handleSaveSingle(modalRecord.student, draft)}
        />
      )}

      {/* Print modal: bottom sheet on phones, centered dialog on larger screens */}
      {showPrintModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={translations.printReport}
        >
          <div className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-w-4xl sm:rounded-3xl">
            <div className="flex items-center justify-between bg-gradient-to-r from-emerald-700 to-amber-600 px-5 py-4 text-white">
              <h2 className="text-lg font-bold">{translations.printReport}</h2>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                aria-label={translations.close}
                className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-white/15"
              >
                <FiX size={24} />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-3 sm:p-6">
              <div className="overflow-x-auto">
                <div
                  className="min-w-[640px]"
                  dangerouslySetInnerHTML={{ __html: `<style>${REPORT_CSS}</style>${buildReportBody()}` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 border-t border-slate-200 bg-slate-50 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex sm:justify-end sm:gap-3 sm:px-6">
              <button
                type="button"
                onClick={generatePDF}
                disabled={pdfBusy}
                className="flex min-h-[48px] items-center justify-center rounded-2xl bg-emerald-600 px-5 font-semibold text-white shadow-md shadow-emerald-500/25 transition hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50"
              >
                {pdfBusy ? <FiLoader className="mr-2 animate-spin" /> : <FiDownload className="mr-2 shrink-0" />}
                {translations.downloadPDF}
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="flex min-h-[48px] items-center justify-center rounded-2xl bg-emerald-100 px-5 font-semibold text-emerald-700 transition hover:bg-emerald-200 active:bg-emerald-300"
              >
                <FiPrinter className="mr-2 shrink-0" />
                {translations.print}
              </button>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="min-h-[48px] rounded-2xl bg-slate-200 px-5 font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400"
              >
                {translations.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CreateDailyQuranSession;
