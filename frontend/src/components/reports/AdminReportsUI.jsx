/**
 * Shared design system for the admin reports pages.
 *
 * Look: Quran-inspired. Deep emerald and gold on an ivory page, an eight-point star
 * pattern in the header, and a Bismillah ornament. Every page in AdminReports.jsx is
 * built from these pieces, so changing a colour here changes all the reports.
 */
import { Link } from 'react-router-dom';
import { ArrowLeft, Inbox, Info, LoaderCircle } from 'lucide-react';
import dayjs from 'dayjs';

/* ------------------------------------------------------------------ */
/* Small helpers (no UI)                                               */
/* ------------------------------------------------------------------ */

/** Works for populated objects ({ _id }) and plain ids. */
export const asId = (value) => String(value?._id || value || '');

/** Reads response.data[key] and falls back to an empty list. */
export const pick = (response, key) => response?.data?.[key] || [];

export const today = () => dayjs().format('YYYY-MM-DD');
export const formatDate = (value) => (value ? dayjs(value).format('YYYY-MM-DD') : '—');
export const formatNumber = (value) => Number(value || 0).toLocaleString();

/** Academic year starts in August: Aug 2026 to Jul 2027 is "2026/2027". */
export const getCurrentAcademicYear = () => {
  const now = new Date();
  const year = now.getFullYear();
  return now.getMonth() >= 7 ? `${year}/${year + 1}` : `${year - 1}/${year}`;
};

/* ------------------------------------------------------------------ */
/* Colours                                                             */
/* ------------------------------------------------------------------ */

// Full class strings so Tailwind can detect them at build time.
const STAT_TONES = {
  emerald: 'bg-emerald-50 text-emerald-900 ring-emerald-200',
  gold: 'bg-amber-50 text-amber-900 ring-amber-200',
  rose: 'bg-rose-50 text-rose-900 ring-rose-200',
  sky: 'bg-teal-50 text-teal-900 ring-teal-200',
  slate: 'bg-stone-50 text-stone-800 ring-stone-200',
  hero: 'bg-gradient-to-br from-emerald-800 to-teal-700 text-white ring-transparent shadow-lg shadow-emerald-900/25',
};

const PILL_TONES = {
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  gold: 'bg-amber-50 text-amber-800 ring-amber-200',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200',
  sky: 'bg-teal-50 text-teal-700 ring-teal-200',
  slate: 'bg-stone-100 text-stone-700 ring-stone-200',
};

const BAR_TONES = {
  emerald: 'bg-gradient-to-r from-emerald-500 to-teal-500',
  gold: 'bg-gradient-to-r from-amber-400 to-amber-500',
  rose: 'bg-gradient-to-r from-rose-400 to-rose-500',
};

// Eight-point star (Rub el Hizb style) used as a faint pattern in the header.
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='0.28' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;
const ARABIC_FONT = "'Amiri','Scheherazade New','Noto Naskh Arabic',serif";

/* ------------------------------------------------------------------ */
/* Inputs and buttons                                                  */
/* ------------------------------------------------------------------ */

// Inputs are deliberately easy to see: filled background, 2px border, dark text.
export const fieldClass =
  'min-h-12 w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-3.5 text-base font-medium text-stone-900 shadow-sm outline-none transition ' +
  'placeholder:font-normal placeholder:text-stone-500 hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100 ' +
  'disabled:cursor-not-allowed disabled:opacity-60';

export const primaryButtonClass =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-6 font-bold text-white shadow-lg shadow-emerald-900/20 ' +
  'transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-60';

export const ghostButtonClass =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-stone-300 bg-white px-4 font-bold text-stone-700 ' +
  'transition hover:bg-stone-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 disabled:opacity-60';

export const Field = ({ label, hint, children, className = '' }) => (
  <label className={`grid min-w-0 gap-1.5 text-sm font-semibold text-stone-700 ${className}`}>
    {label}
    {children}
    {hint && <span className="text-xs font-normal text-stone-500">{hint}</span>}
  </label>
);

/** An input or select with a small icon on the left. */
export const IconField = ({ icon: Icon, children }) => (
  <span className="relative block">
    <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700" aria-hidden="true" />
    {children}
  </span>
);

/* ------------------------------------------------------------------ */
/* Page layout                                                         */
/* ------------------------------------------------------------------ */

/**
 * Page layout: a compact, rounded Quran-themed header card, then the content below it.
 * The header does NOT overlap the content, so it can never hide inputs or text.
 * `actions` is shown on the right side of the header.
 */
export function ReportPage({ title, description, backTo = '/admin/dashboard-reports', backLabel = 'Warbixino', actions, children }) {
  return (
    <main className="min-h-full w-full bg-[#fbf8f1] px-3 pb-12 pt-3 sm:px-5 sm:pt-4 lg:px-8">
      <header className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 px-4 py-4 text-white shadow-lg shadow-emerald-900/15 sm:px-6 sm:py-5">
        <div className="absolute inset-0 -z-10 opacity-70" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />
        <div className="pointer-events-none absolute -left-16 -top-16 h-44 w-44 rounded-full bg-amber-300/20 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-20 right-0 h-48 w-48 rounded-full bg-teal-300/20 blur-3xl" aria-hidden="true" />

        {/* Row 1: back link + Bismillah */}
        <div className="relative flex flex-wrap items-center justify-between gap-2">
          <Link
            to={backTo}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold ring-1 ring-amber-200/40 backdrop-blur transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 sm:text-sm"
          >
            <ArrowLeft size={14} aria-hidden="true" /> {backLabel}
          </Link>
          <p lang="ar" dir="rtl" className="text-lg leading-none text-amber-200/90 sm:text-xl" style={{ fontFamily: ARABIC_FONT }}>
            بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
          </p>
        </div>

        {/* Row 2: title + description + actions */}
        <div className="relative mt-3 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
            {description && <p className="mt-1 max-w-3xl text-sm text-emerald-50 sm:text-base">{description}</p>}
          </div>
          {actions}
        </div>
      </header>

      <div className="mt-5 w-full space-y-6">{children}</div>
    </main>
  );
}

export const Panel = ({ children, className = '', accent = false }) => (
  <section className={`rounded-3xl bg-white shadow-sm ring-1 ring-emerald-900/10 ${accent ? 'border-t-4 border-t-amber-400' : ''} ${className}`}>
    {children}
  </section>
);

export const PanelHeader = ({ title, subtitle, icon: Icon, actions }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-5 py-4 sm:px-6">
    <div className="flex min-w-0 items-center gap-3">
      {Icon && (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
          <Icon size={22} aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0">
        <h2 className="text-xl font-extrabold text-stone-900">{title}</h2>
        {subtitle && <p className="text-sm text-stone-500">{subtitle}</p>}
      </div>
    </div>
    {actions}
  </div>
);

/* ------------------------------------------------------------------ */
/* Numbers, statuses, progress                                         */
/* ------------------------------------------------------------------ */

export const Stat = ({ label, value, hint, tone = 'emerald' }) => (
  <div className={`rounded-2xl p-4 ring-1 ${STAT_TONES[tone] || STAT_TONES.emerald}`}>
    <p className="text-sm font-semibold opacity-80">{label}</p>
    <p className="mt-1 text-3xl font-extrabold tracking-tight">{value}</p>
    {hint && <p className="mt-1 text-xs opacity-75">{hint}</p>}
  </div>
);

export const StatGrid = ({ children, className = 'sm:grid-cols-2 lg:grid-cols-4' }) => (
  <div className={`grid grid-cols-1 gap-3 ${className}`}>{children}</div>
);

export const Pill = ({ tone = 'slate', children }) => (
  <span className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ${PILL_TONES[tone] || PILL_TONES.slate}`}>{children}</span>
);

const POSITIVE = ['xaadir', 'present', 'gartay', 'haa', 'la bixiyay', 'gaadhay', 'jooga', 'final'];
const NEGATIVE = ['maqan', 'absent', 'garan waayay', 'garanwaayay', 'garanwaa', 'maya', 'ma gaadhin'];
const WARNING = ['daahay', 'late', 'weli socda', 'jaray', 'draft'];
const INFO = ['fasax', 'excused'];

/** Chooses a colour from the meaning of a status word. Unknown words stay neutral. */
export const statusTone = (value) => {
  const text = String(value ?? '').trim().toLowerCase();
  if (POSITIVE.includes(text)) return 'emerald';
  if (NEGATIVE.includes(text) || text.includes('garan')) return 'rose';
  if (WARNING.includes(text)) return 'gold';
  if (INFO.includes(text)) return 'sky';
  return 'slate';
};

export const StatusPill = ({ value }) => <Pill tone={statusTone(value)}>{value || '—'}</Pill>;

/** 0 to 100. Green when complete, gold when partly done, red when nothing is done. */
export const ProgressBar = ({ value, label }) => {
  const percent = Math.max(0, Math.min(100, Number(value) || 0));
  const tone = percent >= 100 ? 'emerald' : percent > 0 ? 'gold' : 'rose';
  return (
    <div
      className="h-3 overflow-hidden rounded-full bg-stone-100"
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className={`h-full rounded-full transition-all duration-500 ${BAR_TONES[tone]}`} style={{ width: `${percent}%` }} />
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Messages                                                            */
/* ------------------------------------------------------------------ */

export const EmptyState = ({ children, icon: Icon = Inbox }) => (
  <div className="flex flex-col items-center gap-3 px-4 py-14 text-center text-stone-500">
    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
      <Icon size={26} aria-hidden="true" />
    </span>
    <p className="max-w-xl font-semibold">{children}</p>
  </div>
);

export const LoadingState = ({ children = 'Xogta waa la soo gelinayaa…' }) => (
  <div className="flex items-center justify-center gap-3 px-4 py-14 font-semibold text-emerald-700" role="status">
    <LoaderCircle className="animate-spin" size={22} aria-hidden="true" /> {children}
  </div>
);

export const ErrorNote = ({ children }) => (
  <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 ring-1 ring-rose-200">{children}</p>
);

/** A short, always-visible explanation of how the numbers on a page are worked out. */
export const HowItWorks = ({ title = 'Sidee loo xisaabiyey?', children }) => (
  <aside className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-950">
    <p className="flex items-center gap-2 font-extrabold">
      <Info size={18} className="text-amber-600" aria-hidden="true" /> {title}
    </p>
    <ul className="mt-2 list-disc space-y-1 pl-6 leading-6">{children}</ul>
  </aside>
);

/* ------------------------------------------------------------------ */
/* Table                                                               */
/* ------------------------------------------------------------------ */

/**
 * headers: array of column titles.
 * rows:    array of arrays. A cell can be text or any React node (a link, a badge...).
 * statusHeaders: column titles whose cells should be shown as coloured status pills.
 */
export function DataTable({ headers, rows, minWidth = 640, statusHeaders = [], emptyText = 'Diiwaan lama helin.', rowClassName }) {
  if (!rows.length) return <EmptyState>{emptyText}</EmptyState>;
  return (
    <div className="overflow-x-auto">
      <table className="qa-table w-full text-left text-sm" style={{ minWidth }}>
        <thead className="bg-emerald-50/70 text-emerald-900">
          <tr>
            {headers.map((header) => (
              <th key={header} className="whitespace-nowrap px-4 py-3.5 font-bold">{header}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className={`transition-colors hover:bg-amber-50/50 ${rowClassName ? rowClassName(row, rowIndex) : ''}`}>
              {row.map((cell, cellIndex) => {
                const header = headers[cellIndex];
                const isStatus = statusHeaders.includes(header) && typeof cell !== 'object';
                return (
                  <td key={cellIndex} className={`px-4 py-3 ${cellIndex === 0 ? 'font-semibold text-stone-400' : 'text-stone-800'}`}>
                    {isStatus ? <StatusPill value={cell} /> : cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}