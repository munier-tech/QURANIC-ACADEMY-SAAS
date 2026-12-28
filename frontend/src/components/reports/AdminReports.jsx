import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  BookOpen, CalendarDays, ChartNoAxesCombined, ChevronRight, ClipboardList, GraduationCap, Layers,
  MoreHorizontal, Plus, RefreshCw, Search, ShieldCheck, Target, Users, Wallet,
} from 'lucide-react';
import dayjs from 'dayjs';
import axios from '../../config/axios';
import useClassesStore from '../../store/classesStore';
import useStudentsStore from '../../store/studentsStore';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

import RecordExportActions from '../common/RecordExportActions';

/* ================================================================== */
/* Shared data helpers                                                 */
/* ================================================================== */

const asId = (x) => x?._id || x?.id || x;
const pick = (o, k) => o?.[k];
const formatDate = (d) => (d ? new Date(d).toLocaleDateString() : '');
const formatNumber = (n) => n;
const getCurrentAcademicYear = () => new Date().getFullYear().toString();
const today = () => new Date().toISOString().slice(0, 10);
const isRangeInvalid = (start, end) => Boolean(start && end && end < start);
const RANGE_ERROR = 'Dhammaadka kama horrayn karo bilowga.';

const PATHS = {
  classes: '/admin/reports/classes',
  debt: '/admin/reports/debt',
  students: '/admin/reports/students',
  teachers: '/admin/reports/teachers',
  studentExams: '/admin/reports/student-exams',
};

/* ----------------------------- shared styles ----------------------------- */
const labelCls = 'mb-2 block text-base font-semibold text-[#1F1B2E]';
const inputCls =
  'w-full min-h-[52px] min-w-0 rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15';
const fieldClass = inputCls;
const secondaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8] disabled:opacity-50';
const ghostButtonClass = secondaryBtnCls;
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';
const primaryButtonClass = primaryBtnCls;

/* ----------------------------- UI primitives ----------------------------- */

const ReportPage = ({ children, title, description, backTo, backLabel }) => {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen w-full bg-[#F7F5FA]">
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
              <ChartNoAxesCombined className="h-7 w-7" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">{title}</h1>
              {description && <p className="mt-1 text-base text-[#6E6782] sm:text-lg">{description}</p>}
            </div>
          </div>
          {backTo && (
            <button
              type="button"
              onClick={() => navigate(backTo)}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#6D4AA8] transition hover:bg-[#EDE7F8] sm:w-auto"
            >
              <ChevronRight className="h-5 w-5 shrink-0 rotate-180" aria-hidden="true" />
              {backLabel || 'Ku noqo'}
            </button>
          )}
        </div>
      </header>

      <main className="w-full space-y-6 py-6 pb-10">{children}</main>
    </div>
  );
};

const Panel = ({ children, accent = false, className = '' }) => (
  <section className={`w-full border-b border-[#E9E4F2] bg-white py-6 ${accent ? '' : ''} ${className}`}>
    {children}
  </section>
);

const PanelHeader = ({ children, icon: Icon, title, subtitle, actions }) => (
  <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="flex items-center gap-3">
      {Icon && (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
          <Icon size={18} aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0">
        {title && <h2 className="text-xl font-bold text-[#1F1B2E]">{title}</h2>}
        {subtitle && <p className="mt-0.5 text-sm text-[#6E6782]">{subtitle}</p>}
        {children}
      </div>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

const DataTable = ({ headers, rows, minWidth = 600, statusHeaders = [], emptyText = 'Ma jiraan diiwaanno.', rowClassName }) => {
  if (!rows || rows.length === 0) {
    return (
      <div className="rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] px-5 py-8 text-center text-sm font-medium text-[#6E6782]">
        {emptyText}
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-[#E9E4F2]">
      <table className="w-full text-left text-base" style={{ minWidth }}>
        <thead className="bg-[#F3EFFA] text-sm uppercase tracking-wide text-[#6E6782]">
          <tr>
            {(headers || []).map((h, i) => (
              <th key={i} className="whitespace-nowrap px-4 py-3 font-bold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E9E4F2]">
          {(rows || []).map((r, i) => (
            <tr key={i} className={`hover:bg-[#F3EFFA]/60 ${rowClassName ? rowClassName(r) : ''}`}>
              {(r || []).map((c, j) => {
                const isStatus = statusHeaders.includes(headers?.[j]);
                return (
                  <td key={j} className={`px-4 py-3 text-[#1F1B2E] ${isStatus ? 'font-bold text-[#6D4AA8]' : ''}`}>
                    {c}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const EmptyState = ({ icon: Icon, children }) => (
  <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#E9E4F2] bg-[#F7F5FA] px-6 py-12 text-center">
    {Icon && (
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8]">
        <Icon size={26} aria-hidden="true" />
      </span>
    )}
    <p className="text-base font-medium text-[#6E6782]">{children}</p>
  </div>
);

const ErrorNote = ({ children }) => (
  <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
    <span aria-hidden="true">⚠</span>
    <span>{children}</span>
  </p>
);

const LoadingState = ({ children }) => (
  <div className="flex items-center justify-center gap-3 py-12 text-base font-semibold text-[#6E6782]">
    <RefreshCw className="h-5 w-5 animate-spin text-[#6D4AA8]" aria-hidden="true" />
    {children || 'Loading...'}
  </div>
);

const Field = ({ label, hint, children }) => (
  <div className="min-w-0">
    {label && <label className={labelCls}>{label}</label>}
    {children}
    {hint && <p className="mt-1.5 text-sm text-[#6E6782]">{hint}</p>}
  </div>
);

const IconField = ({ icon: Icon, children }) => (
  <div className="relative">
    {Icon && <Icon size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6782]" aria-hidden="true" />}
    {children}
  </div>
);

const HowItWorks = ({ title = 'Sidee loo isticmaalaa?', children }) => (
  <div className="rounded-2xl border border-[#E9E4F2] bg-[#F3EFFA]/60 px-5 py-4">
    <h4 className="mb-2 text-base font-bold text-[#6D4AA8]">{title}</h4>
    <ul className="space-y-1.5 text-sm text-[#6E6782]">{children}</ul>
  </div>
);

const Pill = ({ tone = 'slate', children }) => {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    rose: 'bg-rose-50 text-rose-700 ring-rose-200',
    gold: 'bg-amber-50 text-amber-700 ring-amber-200',
    sky: 'bg-sky-50 text-sky-700 ring-sky-200',
    slate: 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${tones[tone] || tones.slate}`}>
      {children}
    </span>
  );
};

const ProgressBar = ({ value = 0, label }) => (
  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E9E4F2]" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
    <div className="h-full rounded-full bg-[#6D4AA8] transition-all" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
  </div>
);

const Stat = ({ tone = 'slate', label, value }) => {
  const tones = {
    hero: 'border-[#6D4AA8] bg-[#F3EFFA] text-[#6D4AA8]',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    rose: 'border-rose-200 bg-rose-50 text-rose-700',
    gold: 'border-amber-200 bg-amber-50 text-amber-700',
    sky: 'border-sky-200 bg-sky-50 text-sky-700',
    slate: 'border-[#E9E4F2] bg-[#F7F5FA] text-[#6E6782]',
  };
  return (
    <div className={`rounded-2xl border px-4 py-3 ${tones[tone] || tones.slate}`}>
      <p className="text-xs font-bold uppercase tracking-wide opacity-80">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-[#1F1B2E]">{value}</p>
    </div>
  );
};

const StatGrid = ({ children, className = '' }) => (
  <div className={`grid gap-3 sm:grid-cols-3 ${className}`}>{children}</div>
);

const WarnNote = ({ children }) => (
  <p className="rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-900 ring-1 ring-amber-200">{children}</p>
);

const loadClassModules = async (classId, params) => {
  const [attendance, quran, subcis, higaad] = await Promise.allSettled([
    axios.get(`/attendance/report/class/${classId}`, { params }),
    axios.get(`/lesson-records/report/quran/class/${classId}`, { params }),
    axios.get(`/lesson-records/report/subcis/class/${classId}`, { params }),
    axios.get(`/higaad/classes/${classId}/reports`, { params }),
  ]);
  return { attendance, quran, subcis, higaad };
};

const settledList = (result, key) => (result.status === 'fulfilled' ? pick(result.value, key) : []);

const toClassRecords = (settled) => ({
  attendance: settledList(settled.attendance, 'attendance'),
  quran: settledList(settled.quran, 'records'),
  subcis: settledList(settled.subcis, 'records'),
  higaad: settledList(settled.higaad, 'records'),
});

const withNumbers = (rows) => rows.map((row, index) => [index + 1, ...row]);
const parentLabel = (student, fallback) => {
  const name = student?.guardianName;
  const phone = student?.guardianPhone;
  if (!name && !phone) return fallback;
  return [name || fallback, phone].filter(Boolean).join(' · ');
};

/** Compact action menu: closes on outside click or after choosing an item. */
function ActionDropdown({ items, label = 'Actions' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative inline-block text-left" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6E6782] ring-1 ring-[#E9E4F2] transition hover:bg-[#F3EFFA] hover:text-[#6D4AA8]"
      >
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-1 w-44 overflow-hidden rounded-xl border border-[#E9E4F2] bg-white p-1 shadow-lg">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => { setOpen(false); item.onClick?.(); }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#1F1B2E] transition hover:bg-[#F3EFFA] hover:text-[#6D4AA8]"
              >
                {Icon ? <Icon size={16} className="text-[#6D4AA8]" aria-hidden="true" /> : null}
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ================================================================== */
/* 1. Home: choose a report                                            */
/* ================================================================== */

const REPORT_CARDS = [
  { title: 'Warbixinta Fasallada', text: 'La soco xaadiriska iyo diiwaannada fasal kasta.', path: PATHS.classes, Icon: Users, tone: 'violet' },
  { title: 'Daymaha Maqan', text: 'Eeg lacagaha ardayda ee aan weli la bixin.', path: PATHS.debt, Icon: Wallet, tone: 'amber' },
  { title: 'Warbixinta Ardayga', text: 'Raadi xogta ardayga iyo diiwaannadiisa.', path: PATHS.students, Icon: GraduationCap, tone: 'emerald' },
  { title: 'Warbixinta Macalinka', text: 'Dib u eeg fasallada iyo diiwaannada macalinka.', path: PATHS.teachers, Icon: ChartNoAxesCombined, tone: 'sky' },
  { title: 'Exam (Fasal)', text: 'Fur warbixinta imtixaanka fasalka ee hadda jirta.', path: '/allExams', Icon: BookOpen, tone: 'rose' },
  { title: 'Exam (Arday)', text: 'Eeg natiijooyinka imtixaanka arday gaar ah.', path: PATHS.studentExams, Icon: ClipboardList, tone: 'teal' },
];

const REPORT_TONES = {
  violet:  'from-violet-500 to-purple-700 text-white shadow-violet-500/30',
  amber:   'from-amber-400 to-orange-600 text-white shadow-amber-500/30',
  emerald: 'from-emerald-500 to-teal-600 text-white shadow-emerald-500/30',
  sky:     'from-sky-500 to-blue-700 text-white shadow-sky-500/30',
  rose:    'from-rose-500 to-pink-600 text-white shadow-rose-500/30',
  teal:    'from-teal-500 to-cyan-700 text-white shadow-teal-500/30',
};

function ReportsHome() {
  return (
    <ReportPage title="Warbixino" description="Dooro warbixinta aad rabto inaad eegto.">
      <HowItWorks title="Sidee loo isticmaalaa?">
        <li>Dooro warbixinta hoose, ka dib dooro fasalka, ardayga ama muddada.</li>
        <li>Tirooyinka waxaa laga helaa diiwaannada macalimiinta ay geliyeen; xogta aan la gelin looma tirinayo guul.</li>
        <li>Meel kasta oo la arko badhanka soo dhoofinta, warbixinta waad daabici kartaa ama keydin kartaa.</li>
      </HowItWorks>

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {REPORT_CARDS.map(({ title, text, path, Icon, tone }, index) => (
          <Link
            key={path}
            to={path}
            className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#E9E4F2] bg-white p-7 transition duration-300 hover:-translate-y-1 hover:border-[#6D4AA8]/40 hover:shadow-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/20 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <span className="absolute -right-8 -top-9 h-32 w-32 rounded-full bg-[#F3EFFA] transition group-hover:scale-125" aria-hidden="true" />
            <span className="absolute right-5 top-4 text-5xl font-black text-[#6D4AA8]/10" aria-hidden="true">{index + 1}</span>
            <span className={`relative mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br shadow-lg ${REPORT_TONES[tone]}`}>
              <Icon size={30} aria-hidden="true" />
            </span>
            <h2 className="relative text-2xl font-extrabold text-[#1F1B2E]">{title}</h2>
            <p className="relative mt-2 min-h-12 text-base leading-7 text-[#6E6782]">{text}</p>
            <span className="relative mt-5 inline-flex items-center gap-2 font-bold text-[#6D4AA8]">
              Fur warbixinta <ChevronRight size={18} className="transition group-hover:translate-x-1" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
    </ReportPage>
  );
}

/* ================================================================== */
/* 2. Debt report                                                      */
/* ================================================================== */

function DebtReport() {
  const { classes, fetchClasses } = useClassesStore();
  const [fees, setFees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ classId: '', studentQuery: '', period: '', startDate: '', endDate: '' });
  const setFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));
  const { t } = useTeacherLanguage();
  const navigate = useNavigate();

  const handlePay = (studentId, feeId, remaining) => {
    navigate(`/studentFees`, {
      state: { studentId, feeId, remaining, source: 'debt-report' },
    });
  };

  const loadFees = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await axios.get('/reports/debts');
      setFees(pick(response, 'records'));
    } catch (err) {
      setError(apiErr(err, 'Warbixinta lacagta lama soo gelin karin.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClasses();
    loadFees();
  }, []);

  const filteredRecords = useMemo(() => (fees || []).filter((fee) => {
    const feeDate = fee.dueDate
      ? dayjs(fee.dueDate)
      : dayjs(`${fee.year}-${String(fee.month).padStart(2, '0')}-01`);
    const matchesClass = !filters.classId || asId(fee.class) === filters.classId || asId(fee.student?.class) === filters.classId;
    const matchesStudent = !filters.studentQuery || (fee.student?.fullname || '').toLowerCase().includes(filters.studentQuery.toLowerCase());
    const matchesPeriod = !filters.period || `${fee.month}/${fee.year}` === filters.period;
    const afterStart = !filters.startDate || !feeDate.isBefore(dayjs(filters.startDate), 'day');
    const beforeEnd = !filters.endDate || !feeDate.isAfter(dayjs(filters.endDate), 'day');
    return matchesClass && matchesStudent && matchesPeriod && afterStart && beforeEnd;
  }), [fees, filters]);

  const debtRows = filteredRecords.filter((fee) => Number(fee.balance) > 0);
  const totalDue = debtRows.reduce((sum, fee) => sum + (Number(fee.balance) || 0), 0);
  const totalPaid = filteredRecords.reduce((sum, fee) => sum + (Number(fee.paidAmount) || 0), 0);
  const studentsWithDebt = new Set(debtRows.map((fee) => asId(fee.student))).size;
  const periods = [...new Set((fees || []).map((fee) => `${fee.month}/${fee.year}`))].sort();

  const exportTable = {
    headers: ['#', 'Arday', 'Fasalka', 'Waalidka', 'La bixiyay', 'Maqan', 'Taariikh'],
    rows: debtRows.map((fee, index) => [
      index + 1, fee.student?.fullname || '—', fee.class?.name || fee.student?.class?.name || '—',
      parentLabel(fee.student, 'Lama diiwaangelin'),
      fee.paidAmount, fee.balance, fee.dueDate ? formatDate(fee.dueDate) : `${fee.month}/${fee.year}`,
    ]),
  };

  const tableRows = debtRows.map((fee, index) => {
    const studentId = asId(fee.student);
    const items = [
      {
        label: t('faahfaahinta'),
        icon: ClipboardList,
        onClick: () => navigate(`/admin/reports/student-fees/${studentId}`),
      },
    ];
    if (Number(fee.balance) > 0) {
      items.push({
        label: t('bixi'),
        icon: Plus,
        onClick: () => handlePay(studentId, asId(fee._id), Number(fee.balance)),
      });
    }
    return [
      index + 1,
      <span className="font-bold text-[#1F1B2E]">{fee.student?.fullname || '—'}</span>,
      fee.class?.name || fee.student?.class?.name || '—',
      parentLabel(fee.student, t('lamaDiiwaangelin')),
      formatNumber(fee.paidAmount),
      <span className="font-extrabold text-rose-700">{formatNumber(fee.balance)}</span>,
      fee.dueDate ? formatDate(fee.dueDate) : `${fee.month}/${fee.year}`,
      <ActionDropdown items={items} label={t('ficil')} />,
    ];
  });

  return (
    <ReportPage title="Daymaha Maqan" description="Diiwaannada unpaid-ka iyo balance-ka qoyska, iyadoo fee la mid ah isla arday/bil mudnaan la siiyey fee-ga ardayga.">
      <Panel accent className="p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <Field label="Fasalka">
            <select className={fieldClass} value={filters.classId} onChange={(event) => setFilter('classId', event.target.value)}>
              <option value="">Dhammaan fasallada</option>
              {classes.map((cls) => <option key={cls._id} value={cls._id}>{cls.name}</option>)}
            </select>
          </Field>
          <Field label="Arday">
            <IconField icon={Search}>
              <input className={`${fieldClass} pl-10`} placeholder="Raadi arday" value={filters.studentQuery} onChange={(event) => setFilter('studentQuery', event.target.value)} />
            </IconField>
          </Field>
          <Field label="Bilow taariikh">
            <input type="date" className={fieldClass} value={filters.startDate} onChange={(event) => setFilter('startDate', event.target.value)} />
          </Field>
          <Field label="Dhammaad taariikh">
            <input type="date" className={fieldClass} value={filters.endDate} onChange={(event) => setFilter('endDate', event.target.value)} />
          </Field>
          <Field label="Muddada (bil/sanad)">
            <select className={fieldClass} value={filters.period} onChange={(event) => setFilter('period', event.target.value)}>
              <option value="">Dhammaan muddada</option>
              {periods.map((period) => <option key={period}>{period}</option>)}
            </select>
          </Field>
        </div>
        {isRangeInvalid(filters.startDate, filters.endDate) && <div className="mt-4"><ErrorNote>{RANGE_ERROR}</ErrorNote></div>}
      </Panel>

      <StatGrid className="sm:grid-cols-3">
        <Stat tone="rose" label="Ardayda daynta leh" value={studentsWithDebt} />
        <Stat tone="hero" label="Wadarta daynta" value={formatNumber(totalDue)} />
        <Stat tone="emerald" label="Lacagta la bixiyay" value={formatNumber(totalPaid)} />
      </StatGrid>

      <HowItWorks>
        <li><b>Maqan</b> waa balance-ka lacagta diiwaanka; halkan waxaa ka muuqda oo keliya diiwaannada Maqan uu ka weyn yahay eber.</li>
        <li><b>Wadarta daynta</b> = isku-darka &quot;Maqan&quot; ee diiwaannada ku jira shaandhada.</li>
        <li><b>Lacagta la bixiyay</b> waxaa la isku daraa dhammaan diiwaannada ku jira shaandhada, xataa kuwa si buuxda loo bixiyey.</li>
      </HowItWorks>

      <Panel>
        <PanelHeader
          icon={Wallet}
          title="Faahfaahinta lacagaha"
          subtitle={`${debtRows.length} diiwaan`}
          actions={(
            <div className="flex items-center gap-2">
              <button type="button" className={`${ghostButtonClass} !px-3`} aria-label="Cusboonaysii" onClick={loadFees}><RefreshCw size={18} /></button>
              <RecordExportActions
                title="Daymaha Maqan"
                subtitle={`${debtRows.length} diiwaan · Wadarta daynta ${totalDue}`}
                fileName="daymaha-maqan"
                fields={[
                  { label: 'Ardayda daynta leh', value: studentsWithDebt },
                  { label: 'Wadarta daynta', value: totalDue },
                  { label: 'Lacagta la bixiyay', value: totalPaid },
                ]}
                dataTable={exportTable}
              />
            </div>
          )}
        />
        {error && <div className="p-5"><ErrorNote>{error}</ErrorNote></div>}
        {loading ? <LoadingState /> : (
          <DataTable
            headers={['#', 'Arday', 'Fasal', 'Waalidka', 'La bixiyay', 'Maqan', 'Taariikh', 'Ficil']}
            rows={tableRows}
            minWidth={760}
            emptyText="Ma jiraan fee records aan la bixin oo shaandhayntan waafaqa."
          />
        )}
      </Panel>
    </ReportPage>
  );
}

/* ================================================================== */
/* 3. One student's exam results                                       */
/* ================================================================== */

function StudentExamReport() {
  const { classes, fetchClasses } = useClassesStore();
  const { students, fetchStudents } = useStudentsStore();
  const [classId, setClassId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [year, setYear] = useState(getCurrentAcademicYear);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [resultMessage, setResultMessage] = useState('');

  useEffect(() => {
    fetchClasses();
    fetchStudents();
  }, []);

  const classStudents = students.filter((student) => asId(student.class) === classId);
  const selectedStudent = students.find((student) => student._id === studentId);
  const className = classes.find((cls) => cls._id === classId)?.name;

  const resetResults = () => {
    setExams([]);
    setHasSearched(false);
    setResultMessage('');
    setError('');
  };

  const search = async (event) => {
    event.preventDefault();
    setError('');
    if (!classId || !studentId) {
      setError('Fadlan dooro fasal iyo arday.');
      return;
    }
    if (!/^\d{4}\/\d{4}$/.test(year)) {
      setError('Sannadka waxbarashadu waa inuu u qornaadaa YYYY/YYYY.');
      return;
    }

    setLoading(true);
    setHasSearched(true);
    try {
      const response = await axios.post('/exams/student', { studentId, academicYear: year });
      const data = response.data?.data || [];
      setExams(data.filter((exam) => !exam.class || asId(exam.class) === classId));
      setResultMessage(response.data?.message || '');
    } catch (err) {
      setError(apiErr(err, 'Natiijooyinka imtixaanka lama soo gelin karin.'));
      setExams([]);
    } finally {
      setLoading(false);
    }
  };

  const rows = exams.map((exam, index) => {
    const obtained = Number(exam.obtainedMarks ?? 0);
    const total = Number(exam.totalMarks ?? 0);
    const percent = total > 0 ? (obtained / total) * 100 : null;
    return [
      index + 1,
      exam.subjectId?.name || '—',
      exam.examType || exam.name || '—',
      obtained,
      total,
      percent === null ? '—' : `${percent.toFixed(1)}%`,
      exam.date ? formatDate(exam.date) : '—',
    ];
  });
  const headers = ['#', 'Maado', 'Imtixaan', 'La helay', 'Wadar', 'Boqolkiiba', 'Taariikh'];

  return (
    <ReportPage title="Exam (Arday)" description="Raadi natiijooyinka arday gaar ah adigoo adeegsanaya diiwaannada imtixaanka jira.">
      <Panel accent className="p-5 sm:p-6">
        <form className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 xl:items-end" onSubmit={search}>
          <Field label="Fasalka">
            <select className={fieldClass} value={classId} onChange={(event) => { setClassId(event.target.value); setStudentId(''); resetResults(); }}>
              <option value="">Dooro fasalka</option>
              {classes.map((cls) => <option key={cls._id} value={cls._id}>{cls.name}</option>)}
            </select>
          </Field>
          <Field label="Ardayga">
            <select className={fieldClass} value={studentId} onChange={(event) => { setStudentId(event.target.value); resetResults(); }}>
              <option value="">Dooro ardayga</option>
              {classStudents.filter((student) => student.isActive !== false).map((student) => <option key={student._id} value={student._id}>{student.fullname}</option>)}
            </select>
          </Field>
          <Field label="Sannad waxbarasho" hint="Tusaale: 2026/2027">
            <input className={fieldClass} value={year} onChange={(event) => { setYear(event.target.value); resetResults(); }} placeholder="YYYY/YYYY" />
          </Field>
          <button type="submit" className={primaryButtonClass}>Muuji natiijooyinka</button>
        </form>
        {error && <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>}
      </Panel>

      {loading ? (
        <Panel><LoadingState>Natiijooyinka waa la soo gelinayaa…</LoadingState></Panel>
      ) : exams.length > 0 ? (
        <Panel>
          <PanelHeader
            icon={ClipboardList}
            title={selectedStudent?.fullname || 'Arday'}
            subtitle={`${className || ''} · ${year}`}
            actions={(
              <RecordExportActions
                title="Natiijooyinka Imtixaanka Ardayga"
                subtitle={`${selectedStudent?.fullname || ''} · ${year}`}
                fileName="imtixaan-arday"
                fields={[
                  { label: 'Ardayga', value: selectedStudent?.fullname },
                  { label: 'Fasalka', value: className },
                  { label: 'Sannadka', value: year },
                ]}
                dataTable={{ headers, rows }}
              />
            )}
          />
          <DataTable headers={headers} rows={rows} minWidth={700} />
        </Panel>
      ) : !error && (
        <Panel>
          <EmptyState icon={ClipboardList}>
            {hasSearched
              ? (resultMessage || `Natiijo imtixaan lagama helin ${selectedStudent?.fullname || 'ardaygan'} sannadka ${year}.`)
              : 'Dooro fasal iyo arday, ka dib muuji natiijooyinka.'}
          </EmptyState>
        </Panel>
      )}
    </ReportPage>
  );
}

/* ================================================================== */
/* 4. One student's fee details                                        */
/* ================================================================== */

function StudentFeeDetail() {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const { t } = useTeacherLanguage();
  const [records, setRecords] = useState([]);
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    axios.get('/reports/debts')
      .then((response) => {
        const list = pick(response, 'records').filter((fee) => asId(fee.student) === studentId);
        setRecords(list);
        setStudent(list[0]?.student || null);
      })
      .catch((err) => setError(apiErr(err, 'Faahfaahinta lacagta lama soo gelin karin.')))
      .finally(() => setLoading(false));
  }, [studentId]);

  const unpaid = records.filter((record) => Number(record.balance) > 0);
  const totalDue = unpaid.reduce((sum, record) => sum + (Number(record.balance) || 0), 0);

  const headers = ['#', 'Muddada', 'Waalidka', 'Fasal', 'La bixiyay', 'Maqan', 'Xaalad', 'Taariikhda kama-dambaysta ah', 'Faallo', 'Ficil'];
  const rows = records.map((record, index) => {
    const paid = Number(record.paidAmount) || 0;
    const balance = Number(record.balance) || 0;
    const status = balance <= 0 ? t('paid') : paid > 0 ? t('partial') : t('unpaid');
    const studentData = record.student || {};
    const className = record.class?.name || studentData.class?.name || '—';
    return [
      index + 1,
      `${record.month}/${record.year}`,
      parentLabel(studentData, t('lamaDiiwaangelin')),
      className,
      formatNumber(paid),
      <span className={balance > 0 ? 'font-extrabold text-rose-700' : 'font-bold text-emerald-700'}>{formatNumber(balance)}</span>,
      status,
      record.dueDate ? formatDate(record.dueDate) : '—',
      record.note || '—',
      balance > 0 ? (
        <button
          type="button"
          onClick={() => navigate('/studentFees', { state: { studentId, feeId: asId(record._id), remaining: balance, source: 'student-fees-report' } })}
          className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFFA] px-2.5 py-1.5 text-xs font-bold text-[#6D4AA8] ring-1 ring-[#EDE7F8] transition hover:bg-[#EDE7F8]"
        >
          <Plus className="h-3.5 w-3.5" /> {t('bixi')}
        </button>
      ) : (
        <span className="text-xs text-[#B8B1C7]">—</span>
      ),
    ];
  });

  return (
    <ReportPage
      title="Faahfaahinta Lacagta Ardayga"
      description={student?.fullname || 'Diiwaannada fee-ga ardayga.'}
      backTo="/admin/reports/debt"
      backLabel="Ku noqo Daymaha Maqan"
    >
      {loading ? (
        <Panel><LoadingState /></Panel>
      ) : error ? (
        <Panel className="p-6"><ErrorNote>{error}</ErrorNote></Panel>
      ) : (
        <>
          <StatGrid className="sm:grid-cols-3">
            <Stat tone="hero" label="Wadarta daynta" value={formatNumber(totalDue)} />
            <Stat tone="rose" label="Lacagaha aan la bixin" value={unpaid.length} />
            <Stat tone="slate" label="Diiwaannada oo dhan" value={records.length} />
          </StatGrid>
          <Panel>
            <PanelHeader
              icon={Wallet}
              title="Diiwaannada lacag bixinta"
              actions={(
                <RecordExportActions
                  title="Faahfaahinta Fee-ga Ardayga"
                  subtitle={student?.fullname || ''}
                  fileName="faahfaahinta-fee"
                  fields={[{ label: 'Arday', value: student?.fullname }, { label: 'Wadarta daynta', value: totalDue }]}
                  dataTable={{ headers, rows }}
                />
              )}
            />
            <DataTable headers={headers} rows={rows} minWidth={860} statusHeaders={['Xaalad']} emptyText="Ardaygan fee records kuma laha." />
          </Panel>
        </>
      )}
    </ReportPage>
  );
}

/* ================================================================== */
/* 5. All classes: how complete is each module?                        */
/* ================================================================== */

const CLASS_MODULES = [
  { label: 'Xaadiris', key: 'attendance', Icon: ClipboardList },
  { label: 'Subcis', key: 'subcis', Icon: Layers },
  { label: 'Quraan', key: 'quran', Icon: BookOpen },
  { label: 'Higaad', key: 'higaad', Icon: GraduationCap },
];

const countStudentsWithRecords = (data, key) => {
  const list = data?.[key] || [];
  if (key === 'attendance') return new Set(list.flatMap((record) => (record.students || []).map((s) => asId(s.student)))).size;
  if (key === 'higaad') return new Set(list.flatMap((record) => (record.assessments || []).map((s) => asId(s.student)))).size;
  return new Set(list.flatMap((record) => (record.studentPerformances || []).map((s) => asId(s.student)))).size;
};

const completionLabel = (percent) => (percent === 100 ? 'HAA' : percent > 0 ? 'QAYB AHAAN' : 'MAYA');
const completionTone = (percent) => (percent === 100 ? 'emerald' : percent > 0 ? 'gold' : 'rose');

function ClassesReport() {
  const { classes, fetchClasses } = useClassesStore();
  const { students, fetchStudents } = useStudentsStore();
  const [teachers, setTeachers] = useState([]);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [records, setRecords] = useState({});
  const [loading, setLoading] = useState(false);

  const refresh = async () => {
    if (endDate < startDate) return;
    setLoading(true);
    try {
      const entries = await Promise.all(classes.map(async (cls) => {
        const settled = await loadClassModules(cls._id, { startDate, endDate });
        return [cls._id, toClassRecords(settled)];
      }));
      setRecords(Object.fromEntries(entries));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClasses();
    fetchStudents();
    axios.get('/teachers/get').then((response) => setTeachers(pick(response, 'teachers'))).catch(() => {});
  }, []);

  useEffect(() => {
    if (classes.length) refresh();
  }, [classes.length, startDate, endDate]);

  return (
    <ReportPage title="Warbixinta Fasallada" description="Diiwaanno la geliyey maalinta la doortay; xogta maqan looma tirin guul.">
      <Panel accent className="p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_auto] xl:items-end">
          <Field label="Bilow">
            <IconField icon={CalendarDays}>
              <input className={`${fieldClass} pl-10`} type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </IconField>
          </Field>
          <Field label="Dhammaad">
            <IconField icon={CalendarDays}>
              <input className={`${fieldClass} pl-10`} type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
            </IconField>
          </Field>
          <button type="button" className={ghostButtonClass} onClick={refresh} aria-label="Cusboonaysii"><RefreshCw size={18} /> Cusboonaysii</button>
        </div>
        {isRangeInvalid(startDate, endDate) && <div className="mt-4"><ErrorNote>{RANGE_ERROR}</ErrorNote></div>}
      </Panel>

      <HowItWorks>
        <li>Meel kasta waxaa lagu tirinayaa <b>ardayda leh ugu yaraan hal diiwaan</b> muddada la doortay.</li>
        <li>Boqolleyda = ardayda diiwaanka leh ÷ wadarta ardayda fasalka.</li>
        <li><b>HAA</b> = 100% · <b>QAYB AHAAN</b> = ka badan 0% laakiin ka yar 100% · <b>MAYA</b> = 0%.</li>
      </HowItWorks>

      {loading && <Panel><LoadingState>Warbixinnada fasallada waa la soo gelinayaa…</LoadingState></Panel>}

      <div className="grid gap-6 lg:grid-cols-2 2xl:grid-cols-3">
        {classes.map((cls, index) => {
          const totalStudents = students.filter((student) => asId(student.class) === cls._id).length;
          const teacher = (teachers || []).find((t) => (t.assignedClasses || []).some((assigned) => asId(assigned) === cls._id));
          return (
            <article key={cls._id} className="flex flex-col rounded-2xl border border-[#E9E4F2] bg-white p-6 transition hover:border-[#6D4AA8]/30 hover:shadow-lg">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-purple-700 text-lg font-black text-white shadow-md shadow-violet-500/30">{index + 1}</span>
                <div className="min-w-0">
                  <h2 className="break-words text-2xl font-extrabold text-[#1F1B2E]">{cls.name}</h2>
                  <p className="mt-1 text-sm text-[#6E6782]">Macalin: <b className="text-[#1F1B2E]">{teacher?.name || '—'}</b> · Ardayda: <b className="text-[#1F1B2E]">{totalStudents}</b></p>
                  <p className="text-xs text-[#6E6782]">{startDate} ilaa {endDate}</p>
                </div>
              </div>

              <div className="mt-5 space-y-5">
                {CLASS_MODULES.map(({ label, key, Icon }) => {
                  const done = countStudentsWithRecords(records[cls._id], key);
                  const percent = totalStudents ? Math.min(100, (done / totalStudents) * 100) : 0;
                  return (
                    <div key={key}>
                      <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                        <span className="flex items-center gap-2 font-bold text-[#1F1B2E]"><Icon size={17} className="text-[#6D4AA8]" aria-hidden="true" /> {label}</span>
                        <span className="flex items-center gap-2 text-[#6E6782]">
                          {done} / {totalStudents} · {Math.round(percent)}%
                          <Pill tone={completionTone(percent)}>{completionLabel(percent)}</Pill>
                        </span>
                      </div>
                      <ProgressBar value={percent} label={`${label}: ${Math.round(percent)}%`} />
                    </div>
                  );
                })}
              </div>

              <Link
                className="mt-6 inline-flex items-center gap-1 self-start font-bold text-[#6D4AA8] hover:text-[#5A3C8E]"
                to={`/admin/reports/classes/${cls._id}?startDate=${startDate}&endDate=${endDate}`}
              >
                Faahfaahinta fasalka <ChevronRight size={18} aria-hidden="true" />
              </Link>
            </article>
          );
        })}
      </div>
    </ReportPage>
  );
}

/* ================================================================== */
/* 6. One class: all records in a date range                           */
/* ================================================================== */

const CLASS_DETAIL_SECTIONS = [
  { key: 'attendance', label: 'Xaadiris', Icon: ClipboardList, headers: ['Taariikh', 'Arday', 'Xaalad', 'Faallo'] },
  { key: 'subcis', label: 'Subcis', Icon: Layers, headers: ['Taariikh', 'Arday', 'Bilow', 'Dhammaad', 'Xaalad', 'Faallo'] },
  { key: 'quran', label: 'Quraan', Icon: BookOpen, headers: ['Taariikh', 'Arday', 'Bilow', 'Dhammaad', 'Xaalad', 'Faallo'] },
  { key: 'higaad', label: 'Higaad', Icon: GraduationCap, headers: ['Taariikh', 'Arday', 'Bilaabay', 'Gaadhay', 'Xaalad'] },
];

const buildClassDetailRows = (key, list) => {
  if (key === 'attendance') {
    return list.flatMap((record) => (record.students || []).map((s) => [
      formatDate(record.date), s.student?.fullname || '—', s.status || '—', s.note || '',
    ]));
  }
  if (key === 'higaad') {
    return list.flatMap((record) => (record.assessments || []).map((a) => [
      formatDate(a.date || record.date),
      a.student?.fullname || '—',
      a.startingPoint?.name || a.startingPointText || '—',
      a.endingPoint?.name || a.endingPointText || '—',
      a.status || '—',
    ]));
  }
  return list.flatMap((record) => (record.studentPerformances || []).map((p) => [
    formatDate(record.date),
    p.student?.fullname || '—',
    key === 'quran'
      ? `${p.currentSurah || record.quran?.currentSurah || ''} ${p.fromVerse || ''}`
      : `${record.subci?.startingSurah || ''} ${record.subci?.fromVerse || ''}`,
    `${p.endingSurah || p.currentSurah || ''} ${p.endingAyah || p.toVerse || ''}`,
    p.studentStatus || '—',
    p.notes || record.notes || '—',
  ]));
};

function ClassDetailReport() {
  const { classId } = useParams();
  const [searchParams] = useSearchParams();
  const { classes, fetchClasses } = useClassesStore();
  const { students, fetchStudents } = useStudentsStore();
  const [startDate, setStartDate] = useState(searchParams.get('startDate') || today());
  const [endDate, setEndDate] = useState(searchParams.get('endDate') || today());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const cls = classes.find((item) => item._id === classId);
  const rosterSize = students.filter((student) => asId(student.class) === classId).length;

  useEffect(() => {
    fetchClasses();
    fetchStudents();
  }, []);

  const load = async () => {
    if (endDate < startDate) return;
    setLoading(true);
    setError('');
    const settled = await loadClassModules(classId, { startDate, endDate });
    setData(toClassRecords(settled));
    if (Object.values(settled).every((result) => result.status === 'rejected')) {
      setError('Diiwaannada fasalkan lama soo gelin karin.');
    }
    setLoading(false);
  };

  useEffect(() => {
    if (classId) load();
  }, [classId, startDate, endDate]);

  return (
    <ReportPage
      title={cls?.name || 'Faahfaahinta Fasalka'}
      description={`${rosterSize} arday · ${startDate} ilaa ${endDate}.`}
      backTo="/admin/reports/classes"
      backLabel="Ku noqo fasallada"
    >
      <Panel accent className="p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Bilow">
            <IconField icon={CalendarDays}>
              <input type="date" className={`${fieldClass} pl-10`} value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </IconField>
          </Field>
          <Field label="Dhammaad">
            <IconField icon={CalendarDays}>
              <input type="date" className={`${fieldClass} pl-10`} value={endDate} onChange={(event) => setEndDate(event.target.value)} />
            </IconField>
          </Field>
        </div>
        {isRangeInvalid(startDate, endDate) && <div className="mt-4"><ErrorNote>{RANGE_ERROR}</ErrorNote></div>}
        {error && <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>}
      </Panel>

      {loading && <Panel><LoadingState>Diiwaannada waa la soo gelinayaa…</LoadingState></Panel>}

      {CLASS_DETAIL_SECTIONS.map(({ key, label, Icon, headers }) => {
        const rows = buildClassDetailRows(key, data?.[key] || []);
        return (
          <Panel key={key}>
            <PanelHeader
              icon={Icon}
              title={label}
              subtitle={`${rows.length} diiwaan · ${startDate} ilaa ${endDate}`}
              actions={(
                <RecordExportActions
                  title={`${label} - ${cls?.name || ''}`}
                  subtitle={`${startDate} ilaa ${endDate}`}
                  fileName={`fasal-${key}`}
                  fields={[
                    { label: 'Fasalka', value: cls?.name },
                    { label: 'Muddada', value: `${startDate} ilaa ${endDate}` },
                    { label: 'Diiwaanno', value: rows.length },
                  ]}
                  dataTable={{ headers, rows }}
                />
              )}
            />
            <DataTable headers={headers} rows={rows} minWidth={600} statusHeaders={['Xaalad']} emptyText="Diiwaan lama helin muddadan." />
          </Panel>
        );
      })}
    </ReportPage>
  );
}

/* ================================================================== */
/* 7. One student: choose modules, then see the full history           */
/* ================================================================== */

const STUDENT_MODULES = [
  { key: 'attendance', label: 'Xaadiris', Icon: CalendarDays },
  { key: 'discipline', label: 'Akhlaaq', Icon: ShieldCheck },
  { key: 'quran', label: 'Quraan', Icon: BookOpen },
  { key: 'subcis', label: 'Subcis', Icon: Layers },
  { key: 'higaad', label: 'Higaad', Icon: GraduationCap },
  { key: 'tahdiid', label: 'Tahdiid', Icon: Target },
];
const moduleOf = (key) => STUDENT_MODULES.find((item) => item.key === key);

const ATTENDANCE_LABELS = { present: 'Xaadir', late: 'Daahay', absent: 'Maqan', excused: 'Fasax', jaray: 'Jaray' };
const TAHDIID_LABELS = { SOCDA: 'Weli Socda', DHAMMAADAY: 'Gaadhay', HAKADAY: 'Ma Gaadhin' };
const SUBCIS_TAXDIID = ['تغيير', 'تجويد', 'توقف'];

const TABLE_HEADERS = {
  attendance: ['NO.', 'Taariikh', 'Saacadda', 'Fasal', 'Xaalad', 'Note'],
  discipline: ['NO.', 'Taariikh', 'Qayb', 'Dhacdo', 'Heer', 'Xaalad', 'Faallo'],
  quran: ['NO.', 'Taariikh', 'Bilowga', 'Dhammaadka', 'Xaalad', 'Note'],
  subcis: ['NO.', 'Taariikh', 'Bilowga', 'Dhammaadka', 'Xaalad', 'Gees/La waayay', 'Faallo'],
  higaad: ['NO.', 'Taariikh', 'Bilowga', 'Dhammaadka', 'Xaalad'],
  tahdiid: ['NO.', 'La Sameeyay', 'Halka uu ka bilaabay', 'Yoolka', 'Qadru Darsiga', 'Deadline', 'Xaalad', 'La Dhameeyay'],
};

const norm = (value) => String(value || '').trim().toLowerCase();
const joinWords = (...parts) => parts.filter(Boolean).join(' ').trim() || '—';
const pointName = (point, text) => point?.name || text || '—';
const shortDate = (value) => (value ? dayjs(value).format('DD/MM/YYYY') : '—');

const subcisPerformances = (value, studentId) => (value.records || []).flatMap((record) => (
  (record.studentPerformances || [])
    .filter((performance) => asId(performance.student) === studentId)
    .map((performance) => ({ performance, record }))
));

const buildStudentRows = (key, value, studentId) => {
  if (key === 'attendance') {
    return (value.attendance || []).map((record) => {
      const own = record.students?.find((s) => asId(s.student) === studentId) || record;
      const status = own.status || '—';
      return [
        formatDate(record.date),
        record.createdAt ? dayjs(record.createdAt).format('HH:mm:ss.SSS') : '—',
        record.class?.name || '—',
        ATTENDANCE_LABELS[norm(status)] || status,
        own.note || '',
      ];
    });
  }
  if (key === 'discipline') {
    return (value.records || []).map((r) => [
      formatDate(r.date), r.category || 'DEMBI', r.type || r.eventType?.name || '—',
      r.incidentLevel || '—', r.status || '—', r.comment || r.note || '',
    ]);
  }
  if (key === 'quran') {
    return (value.data || []).map((r) => [
      formatDate(r.date), joinWords(r.surah, r.fromVerse), joinWords(r.endSurah || r.surah, r.toVerse),
      r.status || '—', r.notes || '',
    ]);
  }
  if (key === 'subcis') {
    return subcisPerformances(value, studentId).map(({ performance: p, record: r }) => [
      formatDate(r.date),
      joinWords(r.subci?.startingSurah, r.subci?.fromVerse || p.fromVerse),
      joinWords(r.subci?.endingSurah, r.subci?.toVerse || p.toVerse),
      p.studentStatus || `Heer ${p.statusScore ?? '—'}`,
      [p.versesTaken, p.versesLost].filter((x) => x !== undefined).join(' / '),
      p.notes || r.subci?.notes || r.notes || '',
    ]);
  }
  if (key === 'higaad') {
    return (value.records || []).flatMap((r) => (r.assessments || [])
      .filter((a) => asId(a.student) === studentId)
      .map((a) => [
        formatDate(a.date || r.date), pointName(a.startingPoint, a.startingPointText),
        pointName(a.endingPoint, a.endingPointText), a.status || '—',
      ]));
  }
  return (value.records || []).map((r) => [
    shortDate(r.date), r.currentPointText || r.currentPoint?.name || '—', r.targetPointText || r.targetPoint?.name || '—',
    r.lessonAmount || r.dailyLessonAmount || '—', shortDate(r.deadline), TAHDIID_LABELS[r.status] || r.status || '—',
    shortDate(r.completedAt),
  ]);
};

const buildStudentSummary = (key, value, studentId, rowCount) => {
  if (key === 'attendance') {
    const stats = value.statistics || {};
    const jaray = (value.attendance || []).filter((record) => {
      const own = record.students?.find((s) => asId(s.student) === studentId) || record;
      return norm(own.status) === 'jaray';
    }).length;
    return [
      ['Wadar', stats.classAttendanceDays ?? (value.attendance || []).length],
      ['Xaadir', stats.present || 0], ['Maqan', stats.absent || 0], ['Daahay', stats.late || 0],
      ['Fasax', stats.excused || 0], ['Jaray', jaray], ['Aan la diiwaangelin', stats.unrecordedStudentDays || 0],
    ];
  }
  if (key === 'quran') {
    const stats = value.statistics || {};
    return [
      ['Wadar', stats.total || 0], ['Gartay', stats.passed || 0], ['Garanwaa', stats.failed || 0],
      ['Aan la dhageysan', (stats.pending || 0) + (stats.notAssessed || 0)],
      ['Maqan', stats.absent || 0], ['Fasax', stats.excused || 0],
    ];
  }
  if (key === 'subcis') {
    const lines = subcisPerformances(value, studentId);
    const passed = lines.filter(({ performance: p }) => norm(p.studentStatus) === 'gartay' || (p.studentStatus === '' && Number(p.statusScore) === 0)).length;
    const failed = lines.filter(({ performance: p }) => norm(p.studentStatus).includes('garanwaa') || Number(p.statusScore) >= 2).length;
    const average = lines.length ? Math.round((passed / lines.length) * 100) : 0;
    const categories = SUBCIS_TAXDIID.map((label) => [label, lines.filter(({ record }) => norm(record.subci?.taxdiid) === norm(label)).length]);
    return [
      ['Wadar', lines.length], ['Celcelis', `${average}%`], ['Gartay', passed], ['Garanwaa', failed],
      ...categories,
      ['Maqan', lines.filter(({ performance: p }) => norm(p.studentStatus) === 'maqan').length],
      ['Fasax', lines.filter(({ performance: p }) => norm(p.studentStatus) === 'fasax').length],
    ];
  }
  if (key === 'tahdiid') {
    const list = value.records || [];
    return [
      ['Wadar', list.length],
      ['Weli Socda', list.filter((r) => r.status === 'SOCDA').length],
      ['Gaadhay', list.filter((r) => r.status === 'DHAMMAADAY').length],
      ['Ma Gaadhin', list.filter((r) => r.status === 'HAKADAY').length],
    ];
  }
  return [['Wadar', rowCount]];
};

const buildHeadline = (key, value, summary) => {
  if (key === 'attendance') return { label: 'Heerka xaadiriska', value: `${value.statistics?.attendanceRate || 0}%` };
  if (key === 'quran') return { label: 'Heerka xifdinta', value: `${value.statistics?.percentage || 0}%` };
  if (key === 'subcis') return { label: 'Celceliska', value: summary[0][1] ? summary[1][1] : '0%' };
  if (key === 'tahdiid') {
    const total = summary[0][1];
    return { label: 'Heerka gaadhista', value: `${total ? Math.round((summary[2][1] / total) * 100) : 0}%` };
  }
  return null;
};

const summaryTone = (label) => {
  if (['Gartay', 'Xaadir', 'Gaadhay'].includes(label)) return 'emerald';
  if (['Garanwaa', 'Maqan', 'Ma Gaadhin'].includes(label)) return 'rose';
  if (['Daahay', 'Jaray', 'Weli Socda', 'Aan la dhageysan', 'Aan la diiwaangelin'].includes(label)) return 'gold';
  if (label === 'Fasax') return 'sky';
  return 'slate';
};

function StudentReport() {
  const { classes, fetchClasses } = useClassesStore();
  const { students, fetchStudents } = useStudentsStore();
  const [classId, setClassId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [startDate, setStartDate] = useState(dayjs().startOf('month').format('YYYY-MM-DD'));
  const [endDate, setEndDate] = useState(today);
  const [selectedModules, setSelectedModules] = useState(STUDENT_MODULES.map((item) => item.key));
  const [showDetails, setShowDetails] = useState(true);
  const [report, setReport] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchClasses();
    fetchStudents();
  }, []);

  const roster = students.filter((student) => asId(student.class) === classId);
  const student = students.find((item) => item._id === studentId);
  const className = classes.find((cls) => cls._id === classId)?.name;

  const resetResults = () => {
    setReport(null);
    setError('');
  };

  const toggleModule = (key) => setSelectedModules((current) => (
    current.includes(key) ? current.filter((item) => item !== key) : [...current, key]
  ));

  const generate = async (event) => {
    event.preventDefault();
    setError('');
    if (!classId || !studentId || !startDate || !endDate || endDate < startDate || !selectedModules.length) {
      setError('Hubi fasalka, ardayga, muddada iyo ugu yaraan hal qayb.');
      return;
    }

    setLoading(true);
    const params = { startDate, endDate };

    const requests = {
      attendance: () => axios.get(`/attendance/report/student/${studentId}`, { params }),
      discipline: () => axios.get(`/discipline/report/student/${studentId}`, { params }),
      quran: async () => {
        const [daily, lesson] = await Promise.allSettled([
          axios.get(`/dailyQuran/student/${studentId}`, { params }),
          axios.get(`/lesson-records/report/quran/student/${studentId}`, { params }),
        ]);
        if (daily.status === 'rejected' && lesson.status === 'rejected') throw daily.reason;
        return {
          data: daily.status === 'fulfilled' ? daily.value.data.data || [] : [],
          statistics: daily.status === 'fulfilled' ? daily.value.data.statistics || {} : {},
          records: lesson.status === 'fulfilled' ? lesson.value.data.records || [] : [],
        };
      },
      subcis: () => axios.get(`/lesson-records/report/subcis/student/${studentId}`, { params }),
      higaad: () => axios.get(`/higaad/students/${studentId}/reports`, { params }),
      tahdiid: async () => {
        if (String(student?.educationCategory || '').toUpperCase() !== 'HIGAAD') {
          return { records: [], message: 'Tahdiid records are only available for Higaad students in the current data source.' };
        }
        try {
          return await axios.get('/higaad/tahdiid/report', { params: { ...params, studentId } });
        } catch (err) {
          if ([400, 404].includes(err.response?.status)) {
            return { records: [], message: 'Tahdiid data is not available for this student.' };
          }
          throw err;
        }
      },
    };

    const entries = await Promise.all(selectedModules.map(async (key) => {
      try {
        const response = await requests[key]();
        return [key, response?.config ? response.data : response];
      } catch (err) {
        return [key, { error: apiErr(err, 'Xogtan lama heli karin.') }];
      }
    }));

    setReport(Object.fromEntries(entries));
    setActiveTab('all');
    setLoading(false);
  };

  const visibleKeys = activeTab === 'all' ? selectedModules : [activeTab];

  const sections = report
    ? visibleKeys.map((key) => {
      const value = report[key] || {};
      const rows = withNumbers(buildStudentRows(key, value, studentId));
      const summary = buildStudentSummary(key, value, studentId, rows.length);
      return { key, value, rows, summary, headline: buildHeadline(key, value, summary) };
    })
    : [];
  const exportRows = sections.flatMap(({ key, rows }) => rows.map((row) => [
    moduleOf(key)?.label, ...row, ...Array(Math.max(0, 8 - row.length)).fill(''),
  ]));

  return (
    <ReportPage title="Warbixinta Ardayga" description="Dooro arday iyo qaybo, ka dib eeg diiwaanka taariikhaysan ee jira.">
      <Panel accent className="p-5 sm:p-6">
        <form className="space-y-5" onSubmit={generate}>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Field label="Fasalka">
              <select required className={fieldClass} value={classId} onChange={(event) => { setClassId(event.target.value); setStudentId(''); resetResults(); }}>
                <option value="">Dooro fasalka</option>
                {classes.map((cls) => <option key={cls._id} value={cls._id}>{cls.name}</option>)}
              </select>
            </Field>
            <Field label="Ardayga">
              <select required className={fieldClass} value={studentId} onChange={(event) => { setStudentId(event.target.value); resetResults(); }}>
                <option value="">Dooro ardayga</option>
                {roster.map((item) => <option key={item._id} value={item._id}>{item.fullname}</option>)}
              </select>
            </Field>
            <Field label="Bilow">
              <input required type="date" className={fieldClass} value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </Field>
            <Field label="Dhammaad">
              <input required type="date" className={fieldClass} value={endDate} onChange={(event) => setEndDate(event.target.value)} />
            </Field>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-[#1F1B2E]">Noocyada warbixinta</legend>
            <div className="flex flex-wrap gap-2">
              {STUDENT_MODULES.map(({ key, label, Icon }) => {
                const selected = selectedModules.includes(key);
                return (
                  <label
                    key={key}
                    className={`flex cursor-pointer items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-bold transition focus-within:ring-4 focus-within:ring-[#6D4AA8]/20 ${
                      selected ? 'border-[#6D4AA8] bg-[#6D4AA8] text-white shadow-md shadow-[#6D4AA8]/25' : 'border-[#E9E4F2] bg-white text-[#1F1B2E] hover:bg-[#F3EFFA]'
                    }`}
                  >
                    <input type="checkbox" className="sr-only" checked={selected} onChange={() => toggleModule(key)} />
                    <Icon size={16} aria-hidden="true" /> {label}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-semibold text-[#1F1B2E]">
            <input type="checkbox" checked={showDetails} onChange={(event) => setShowDetails(event.target.checked)} className="h-5 w-5 rounded accent-[#6D4AA8]" />
            Muuji faahfaahinta diiwaanka
          </label>

          {error && <ErrorNote>{error}</ErrorNote>}
          <button disabled={loading} className={primaryButtonClass}>{loading ? 'Xogta waa la soo gelinayaa…' : 'Muuji Warbixinta'}</button>
        </form>
      </Panel>

      {report && (
        <>
          <HowItWorks>
            <li><b>Xaadiris</b> iyo <b>Quraan</b>: boqolleyda waxay ka timaaddaa tirakoobka nidaamka ee muddada la doortay.</li>
            <li><b>Subcis Celcelis</b> = diiwaannada &quot;Gartay&quot; ÷ dhammaan diiwaannada ardayga.</li>
            <li><b>Tahdiid</b> = yoolalka &quot;Gaadhay&quot; ÷ dhammaan yoolalka ardayga.</li>
            <li>Qayb kasta si gooni ah ayay u soo dhacdaa; haddii mid fashilmo, kuwa kale way sii muuqdaan.</li>
          </HowItWorks>

          <Panel>
            <PanelHeader
              icon={GraduationCap}
              title={student?.fullname || 'Arday'}
              subtitle={`${className || ''} · ${startDate} ilaa ${endDate}`}
              actions={(
                <RecordExportActions
                  title="Warbixinta Ardayga"
                  subtitle={`${student?.fullname || ''} · ${startDate} ilaa ${endDate}`}
                  fileName="warbixinta-ardayga"
                  fields={[
                    { label: 'Ardayga', value: student?.fullname },
                    { label: 'Fasalka', value: className },
                    { label: 'Muddada', value: `${startDate} ilaa ${endDate}` },
                  ]}
                  dataTable={{
                    headers: ['Qayb', 'NO.', 'Taariikh', 'Saacad/Bilow', 'Fasal/Yool', 'Xaalad', 'Faahfaahin', 'Note', 'Dhammaystir'],
                    rows: exportRows,
                  }}
                />
              )}
            />

            <div className="flex flex-wrap gap-2 border-b border-[#E9E4F2] p-4">
              {[{ key: 'all', label: 'Dhammaan' }, ...selectedModules.map((key) => ({ key, label: moduleOf(key)?.label }))].map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  aria-pressed={activeTab === key}
                  className={`rounded-full px-4 py-2 text-sm font-bold transition ${activeTab === key ? 'bg-[#6D4AA8] text-white shadow-md shadow-[#6D4AA8]/25' : 'bg-[#F3EFFA] text-[#1F1B2E] hover:bg-[#EDE7F8]'}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-6 p-4 sm:p-6">
              {sections.map(({ key, value, rows, summary, headline }) => {
                const { label, Icon } = moduleOf(key);
                return (
                  <article key={key} className="rounded-2xl border border-[#E9E4F2] p-4 sm:p-5">
                    <h3 className="mb-4 flex flex-wrap items-center gap-2 text-xl font-extrabold text-[#1F1B2E]">
                      <Icon size={22} className="text-[#6D4AA8]" aria-hidden="true" /> {label}
                      <Pill tone="slate">{rows.length} diiwaan</Pill>
                    </h3>

                    {value.message && <div className="mb-4"><WarnNote>{value.message}</WarnNote></div>}

                    {value.error ? (
                      <WarnNote>{value.error}</WarnNote>
                    ) : (
                      <>
                        <StatGrid className="mb-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                          {headline && <Stat tone="hero" label={headline.label} value={headline.value} />}
                          {summary.map(([summaryLabel, summaryValue]) => (
                            <Stat key={summaryLabel} tone={summaryTone(summaryLabel)} label={summaryLabel} value={summaryValue} />
                          ))}
                        </StatGrid>

                        {showDetails ? (
                          <div className="overflow-hidden rounded-2xl ring-1 ring-[#E9E4F2]">
                            <DataTable
                              headers={TABLE_HEADERS[key]}
                              rows={rows}
                              minWidth={600}
                              statusHeaders={['Xaalad']}
                              emptyText="Diiwaan lama helin muddadan."
                            />
                          </div>
                        ) : (
                          <p className="text-sm text-[#6E6782]">Diiwaanno jira muddadan: {rows.length}</p>
                        )}
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          </Panel>
        </>
      )}
    </ReportPage>
  );
}

/* ================================================================== */
/* 8. One teacher: how many days did they record each module?          */
/* ================================================================== */

const TEACHER_MODULES = [
  ['attendance', 'Xaadiris'],
  ['higaad', 'Higaad'],
  ['quran', 'Quraan'],
  ['subcis', 'Subcis'],
];

function TeacherReport() {
  const { classes, fetchClasses } = useClassesStore();
  const [teachers, setTeachers] = useState([]);
  const [teacherId, setTeacherId] = useState('');
  const [classId, setClassId] = useState('');
  const [from, setFrom] = useState(dayjs().startOf('month').format('YYYY-MM-DD'));
  const [to, setTo] = useState(today);
  const [result, setResult] = useState(null);
  const [workingDates, setWorkingDates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchClasses();
    axios.get('/teachers/get').then((response) => setTeachers(pick(response, 'teachers'))).catch(() => {});
  }, []);

  const teacher = teachers.find((item) => item._id === teacherId);
  const assignedClasses = (teacher?.assignedClasses || []).map((assigned) => classes.find((cls) => cls._id === asId(assigned)) || assigned);

  const generate = async (event) => {
    event.preventDefault();
    if (!teacher || !from || !to || to < from) {
      setError('Dooro macalin oo hubi muddada.');
      return;
    }
    setLoading(true);
    setError('');

    const days = {};
    const stats = {};
    const sessionKeys = new Set();
    const classTeachers = {};
    teachers.forEach((item) => {
      (item.assignedClasses || []).forEach((assigned) => {
        const id = asId(assigned);
        (classTeachers[id] = classTeachers[id] || []).push(String(item._id));
      });
    });
    const markDay = (date, patch) => {
      const day = dayjs(date).format('YYYY-MM-DD');
      days[day] = { ...(days[day] || {}), ...patch };
    };
    const markStat = (date, { students = [], classId = null } = {}) => {
      const day = dayjs(date).format('YYYY-MM-DD');
      const entry = stats[day] = stats[day] || { students: new Set(), classes: new Set() };
      students.forEach((id) => { if (id) entry.students.add(String(id)); });
      if (classId) entry.classes.add(String(classId));
    };

    try {
      const attendanceResponse = await axios.get('/teachersAttendance/get', { params: { from, to, teacherId } });
      (attendanceResponse.data?.data || []).forEach((entry) => markDay(entry.date, { teacherAttendance: entry.status }));

      const classIds = classId ? [classId] : assignedClasses.map((cls) => asId(cls));
      const holidays = await axios.get('/holidays')
        .then((response) => (response.data?.holidays || []).filter((holiday) => holiday.isActive !== false))
        .catch(() => []);
      const selectedClassIds = new Set(classIds.map(String));
      const isNonWorking = (day) => {
        if (day.day() === 4 || day.day() === 5) return true;
        const dateStr = day.format('YYYY-MM-DD');
        return holidays.some((holiday) => {
          const start = dayjs(holiday.startDate).startOf('day');
          const end = dayjs(holiday.endDate).endOf('day');
          if (day.isBefore(start) || day.isAfter(end)) return false;
          if (holiday.scope === 'madarasa') return true;
          const holidayClasses = (holiday.classes || []).map(asId).map(String);
          if (!holidayClasses.length) return false;
          if (classId) return holidayClasses.includes(String(classId));
          return holidayClasses.some((id) => selectedClassIds.has(id));
        });
      };

      await Promise.all(classIds.map(async (id) => {
        const settled = await loadClassModules(id, { startDate: from, endDate: to });
        const dailyQuranResponse = await axios.get(`/dailyQuran/class/${id}`, { params: { startDate: from, endDate: to } }).catch(() => null);
        const dailyQuranList = dailyQuranResponse?.data?.data || [];
        dailyQuranList.forEach((record) => {
          const recordClassId = asId(record.class);
          const assigned = classTeachers[recordClassId] || [];
          const soleTeacher = assigned.length === 1 ? assigned[0] : null;
          const nameMatches = record.teacherName && teacher?.name
            && String(record.teacherName).trim().toLowerCase() === String(teacher.name).trim().toLowerCase();
          const belongsToTeacher = asId(record.teacher) === teacherId
            || (!record.teacher && soleTeacher === teacherId)
            || (!record.teacher && nameMatches);
          if (belongsToTeacher) {
            markDay(record.date, { quran: true });
            markStat(record.date, { students: [asId(record.student)], classId: recordClassId });
          }
        });
        TEACHER_MODULES.forEach(([type]) => {
          const response = settled[type];
          if (response.status !== 'fulfilled') return;
          const attendanceList = pick(response.value, 'attendance');
          const list = attendanceList.length ? attendanceList : pick(response.value, 'records');
          list.forEach((record) => {
            const recordClassId = asId(record.class);
            const assigned = classTeachers[recordClassId] || [];
            const soleTeacher = assigned.length === 1 ? assigned[0] : null;
            const belongsToTeacher = type === 'attendance'
              ? asId(record.recordedBy) === teacherId
                || (record.students || []).some((s) => asId(s.teacher) === teacherId)
                || (!record.recordedBy && soleTeacher === teacherId)
              : asId(record.teacher) === teacherId
                || (type === 'subcis' && asId(record.halaqa?.teacher) === teacherId)
                || (!record.teacher && soleTeacher === teacherId);
            if (belongsToTeacher) {
              markDay(record.date, { [type]: true });
              const recordStudents = type === 'attendance'
                ? (record.students || []).map((s) => asId(s.student))
                : (record.studentPerformances || []).map((s) => asId(s.student));
              markStat(record.date, { students: recordStudents, classId: recordClassId });
              if (type === 'attendance') {
                const day = dayjs(record.date).format('YYYY-MM-DD');
                sessionKeys.add(`${recordClassId}:${day}`);
              }
            }
          });
        });
      }));

      const allDates = [];
      for (let cursor = dayjs(from).startOf('day'); !cursor.isAfter(dayjs(to).startOf('day')); cursor = cursor.add(1, 'day')) {
        allDates.push(cursor.format('YYYY-MM-DD'));
      }
      const nonWorkingDates = new Set(allDates.filter((date) => isNonWorking(dayjs(date))));
      const workingDates = allDates.filter((date) => !nonWorkingDates.has(date));

      setResult({
        days,
        allDates,
        nonWorkingDates: [...nonWorkingDates],
        sessions: sessionKeys.size,
        students: new Set([].concat(...Object.values(stats).map((entry) => [...entry.students]))).size,
        classes: new Set([].concat(...Object.values(stats).map((entry) => [...entry.classes]))).size,
        daily: Object.fromEntries(Object.entries(stats).map(([day, entry]) => [day, {
          students: entry.students.size,
          classes: entry.classes.size,
        }])),
      });
      setWorkingDates(workingDates);
    } catch (err) {
      setError(apiErr(err, 'Warbixinta lama soo gelin karin.'));
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const dates = result?.allDates || [];
  const nonWorkingDates = new Set(result?.nonWorkingDates || []);
  const countedDates = workingDates;
  const daysWithModule = (module) => countedDates.filter((date) => result?.days?.[date]?.[module]).length;
  const percentOf = (module) => (countedDates.length ? Math.round((daysWithModule(module) / countedDates.length) * 100) : 0);
  const overall = countedDates.length ? Math.round(TEACHER_MODULES.reduce((sum, [module]) => sum + daysWithModule(module) / countedDates.length, 0) / TEACHER_MODULES.length * 100) : 0;
  const allModulesDays = countedDates.filter((date) => TEACHER_MODULES.every(([module]) => result?.days?.[date]?.[module])).length;

  const attendanceLabel = (status) => {
    const value = norm(status);
    if (value === 'present' || value === 'late') return 'Xaadir';
    if (value === 'absent') return 'Maqan';
    return '—';
  };
  const dayRow = (date) => {
    const day = result?.days?.[date] || {};
    const nonWorking = nonWorkingDates.has(date);
    return [
      nonWorking ? `${date} · Fasax` : date,
      result?.daily?.[date]?.students || 0,
      attendanceLabel(day.teacherAttendance),
      ...TEACHER_MODULES.map(([module]) => (day[module] ? 'HAA' : 'MAYA')),
    ];
  };
  const tableHeaders = ['Taariikh', 'Ardayda la diiwaangeliyay', 'Joogitaanka macalinka', ...TEACHER_MODULES.map(([, label]) => label)];
  const exportRows = dates.map(dayRow);

  const monthMap = new Map();
  dates.forEach((date) => {
    const monthKey = dayjs(date).format('YYYY-MM');
    if (!monthMap.has(monthKey)) monthMap.set(monthKey, []);
    monthMap.get(monthKey).push(date);
  });
  const calendarSections = [...monthMap.entries()].map(([monthKey, monthDates]) => {
    const weekMap = new Map();
    monthDates.forEach((date) => {
      const weekStart = dayjs(date).startOf('week').format('YYYY-MM-DD');
      if (!weekMap.has(weekStart)) weekMap.set(weekStart, []);
      weekMap.get(weekStart).push(date);
    });
    return {
      monthKey,
      monthLabel: dayjs(monthDates[0]).format('MMMM YYYY'),
      weeks: [...weekMap.entries()].map(([weekStart, weekDates]) => ({
        label: `Usbuuca: ${weekStart} – ${weekDates[weekDates.length - 1]}`,
        rows: weekDates.map(dayRow),
      })),
    };
  });

  return (
    <ReportPage title="Warbixinta Macalinka" description="Diiwaannada module-ka waxaa lagu nisbeeyaa macalinka marka record-ku hayo aqoonsigiisa.">
      <Panel accent className="p-5 sm:p-6">
        <form onSubmit={generate} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Macalinka">
            <select required className={fieldClass} value={teacherId} onChange={(event) => { setTeacherId(event.target.value); setClassId(''); }}>
              <option value="">Dooro macalin</option>
              {teachers.map((item) => <option value={item._id} key={item._id}>{item.name}</option>)}
            </select>
          </Field>
          <Field label="Fasalka">
            <select className={fieldClass} value={classId} onChange={(event) => setClassId(event.target.value)}>
              <option value="">Dhammaan fasallada macalinka</option>
              {assignedClasses.map((cls) => <option value={asId(cls)} key={asId(cls)}>{cls.name}</option>)}
            </select>
          </Field>
          <Field label="Taariikh laga bilaabo">
            <input required type="date" className={fieldClass} value={from} onChange={(event) => setFrom(event.target.value)} />
          </Field>
          <Field label="Taariikhda la eg">
            <input required type="date" className={fieldClass} value={to} onChange={(event) => setTo(event.target.value)} />
          </Field>
          <button disabled={loading} className={`${primaryButtonClass} sm:col-span-2 xl:col-span-4`}>
            {loading ? 'Warbixinta waa la soo gelinayaa…' : 'Muuji Warbixinta'}
          </button>
          {error && <div className="sm:col-span-2 xl:col-span-4"><ErrorNote>{error}</ErrorNote></div>}
        </form>
      </Panel>

      {result && (
        <>
          <HowItWorks>
            <li><b>Maalin kasta</b> oo ku jirta muddada ayaa muuqda, xitaa maalinta aan wax diiwaan ah la gelin.</li>
            <li><b>Maalmaha fasaxa</b> (Khamiis, Jimco iyo fasaxaha la diiwaangeliyey) waxaa lagu calaamadeeyaa <b>Fasax</b>, mana lagu tirinayo maqnaansho macalin.</li>
            <li><b>Joogitaanka macalinka</b> = Xaadir, Maqan, ama — marka aan diiwaan joogitaan ah jirin.</li>
            <li><b>HAA/MAYA</b> = module-ka ma diiwaan laga helay maalintaas macalinka.</li>
            <li>Tirada ardayda waa ardayyada kala duwan ee macalinku diiwaan gashaday maalintaas.</li>
          </HowItWorks>

          <Panel>
            <PanelHeader
              icon={ChartNoAxesCombined}
              title={teacher?.name || 'Macalin'}
              subtitle={`${from} ilaa ${to} · ${countedDates.length} maalmood shaqo · ${nonWorkingDates.size} maalmood fasax`}
              actions={(
                <RecordExportActions
                  title="Warbixinta Macalinka"
                  subtitle={`${teacher?.name || ''} · ${from} ilaa ${to}`}
                  fileName="warbixinta-macalinka"
                  fields={[
                    { label: 'Macalin', value: teacher?.name },
                    { label: 'Muddada', value: `${from} ilaa ${to}` },
                    { label: 'Maalmo shaqo', value: countedDates.length },
                    { label: 'Maalmo fasax', value: nonWorkingDates.size },
                    { label: 'Celceliska 4 modules', value: `${overall}%` },
                    { label: 'Maalmo 4-ta module dhammaystiran', value: allModulesDays },
                  ]}
                  dataTable={{ headers: tableHeaders, rows: exportRows }}
                />
              )}
            />

            <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              <Stat tone="hero" label="Celceliska 4 modules" value={`${overall}%`} />
              <Stat tone="gold" label="Maalmo dhammaan 4-ta la geliyey" value={allModulesDays} />
              {TEACHER_MODULES.map(([module, label]) => (
                <div key={module} className="rounded-2xl border border-[#E9E4F2] bg-[#F7F5FA] p-4">
                  <p className="text-sm font-semibold text-[#6E6782]">{label}</p>
                  <p className="mt-1 text-3xl font-extrabold text-[#1F1B2E]">{percentOf(module)}%</p>
                  <div className="mt-2"><ProgressBar value={percentOf(module)} label={`${label}: ${percentOf(module)}%`} /></div>
                  <p className="mt-2 text-xs text-[#6E6782]">{daysWithModule(module)} / {countedDates.length} maalmo</p>
                </div>
              ))}
            </div>

            {calendarSections.map((section) => (
              <div key={section.monthKey} className="space-y-4">
                <h3 className="px-1 text-lg font-extrabold text-[#1F1B2E]">{section.monthLabel}</h3>
                {section.weeks.map((week) => (
                  <div key={week.label} className="rounded-2xl ring-1 ring-[#E9E4F2]">
                    <p className="rounded-t-2xl bg-[#F3EFFA] px-4 py-2 text-sm font-bold text-[#6E6782]">{week.label}</p>
                    <DataTable
                      headers={tableHeaders}
                      rows={week.rows}
                      minWidth={640}
                      statusHeaders={['Joogitaanka macalinka', ...TEACHER_MODULES.map(([, label]) => label)]}
                      rowClassName={(row) => (String(row[0]).includes('Fasax') ? 'bg-[#F7F5FA] text-[#6E6782]' : '')}
                      emptyText="Ma jiraan maalmo."
                    />
                  </div>
                ))}
              </div>
            ))}
          </Panel>
        </>
      )}
    </ReportPage>
  );
}

/* ================================================================== */
/* Entry: choose the view from the route                               */
/* ================================================================== */

const VIEWS = {
  home: ReportsHome,
  classes: ClassesReport,
  'class-detail': ClassDetailReport,
  debt: DebtReport,
  'student-exams': StudentExamReport,
  'student-fees': StudentFeeDetail,
  students: StudentReport,
  teachers: TeacherReport,
};

export default function AdminReports({ view = 'home' }) {
  const View = VIEWS[view] || ReportsHome;
  return <View />;
}