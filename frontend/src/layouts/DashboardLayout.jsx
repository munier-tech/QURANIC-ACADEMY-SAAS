import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Menu, X, Home, Users, GraduationCap, BookOpen, DollarSign, LogOut,
  ChevronDown, ChevronRight, Bell, UserCog, User2, ClipboardList, PlusCircle,
  FileSearch, Clock, ClipboardCheck, Layers, BookKey, BookCheck, HeartPulse,
  Gavel, CalendarCheck, Wallet, List, Sparkles, Camera, Loader2, Settings, PartyPopper,
  ListTodo, PanelLeftClose, PanelLeftOpen,
  BookOpenText, FileText, SpellCheck, Target, ShieldAlert, CalendarDays, UserRound, Lock, Globe, KeyRound, Ban,
  School, Calendar, Monitor,
} from 'lucide-react';
import { Transition } from '@headlessui/react';
import useAuthStore from '../store/authStore';
import { useTeacherLanguage } from '../context/TeacherLanguageContext';
import HolidayBanner from '../components/holidays/HolidayBanner';

const isAdminAccessRole = (role) => role === 'admin' || role === 'school_owner';
const isManagerRole = (role) => isAdminAccessRole(role) || role === 'manager' || role === 'maamule';

const formatRole = (role) =>
  role ? role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '';
const localizedRole = (role, t) => ({
  admin: 'Admin', school_owner: 'Admin', super_admin: 'Admin',
  teacher: t('roleTeacher'), manager: t('roleManager'), maamule: t('roleManager'),
  platform_super_admin: 'Platform Super Admin',
}[role] || formatRole(role));

/* ------------------------------------------------------------------ */
/* Themes                                                              */
/* ------------------------------------------------------------------ */
const THEMES = {
  teacher: {
    page: 'from-slate-50 via-violet-50/60 to-sky-50',
    blobA: 'bg-fuchsia-200/40',
    blobB: 'bg-sky-200/40',
    accentBar: 'from-violet-500 via-fuchsia-500 to-amber-400',
    iconTile: 'from-violet-500 to-indigo-600 shadow-violet-500/30',
    crumb: 'bg-violet-100 text-violet-700',
    softBtn: 'bg-violet-50 text-violet-700 hover:bg-violet-100 focus-visible:ring-violet-400',
    iconBtn: 'hover:bg-violet-100 hover:text-violet-700 focus-visible:ring-violet-400',
    clock: 'from-violet-600 via-indigo-600 to-fuchsia-600 shadow-violet-500/30',
    clockSub: 'text-violet-100',
    avatarRing: 'from-amber-300 via-fuchsia-400 to-violet-500',
    profileHover: 'hover:bg-violet-50 focus-visible:ring-violet-400',
    panelHead: 'from-indigo-900 via-violet-700 to-fuchsia-600',
    panelSub: 'text-violet-200',
    notifHead: 'from-violet-600 to-fuchsia-600',
    menuHover: 'hover:bg-violet-50 hover:text-violet-700',
    menuIcon: 'bg-violet-100 text-violet-600',
    primary: 'from-violet-600 to-fuchsia-600 shadow-violet-500/30',
    inputFocus: 'focus:border-violet-500 focus:ring-violet-100',
    footerLine: 'via-violet-300',
    spinner: 'from-violet-500 to-fuchsia-600 shadow-violet-900/40',
    star: 'white',
    focusBorder: '#7c3aed',
    focusRing: 'rgb(124 58 237 / 18%)',
  },
  admin: {
    page: 'from-[#fbf8f1] via-[#f8f4e9] to-emerald-50/70',
    blobA: 'bg-amber-200/40',
    blobB: 'bg-emerald-200/40',
    accentBar: 'from-emerald-600 via-amber-400 to-emerald-600',
    iconTile: 'from-emerald-700 to-teal-600 shadow-emerald-700/30',
    crumb: 'bg-amber-100 text-amber-900',
    softBtn: 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 focus-visible:ring-emerald-400',
    iconBtn: 'hover:bg-emerald-100 hover:text-emerald-800 focus-visible:ring-emerald-400',
    clock: 'from-emerald-800 via-emerald-700 to-teal-600 shadow-emerald-800/30',
    clockSub: 'text-emerald-100',
    avatarRing: 'from-amber-300 via-emerald-400 to-teal-500',
    profileHover: 'hover:bg-emerald-50 focus-visible:ring-emerald-400',
    panelHead: 'from-emerald-950 via-emerald-800 to-teal-700',
    panelSub: 'text-emerald-100',
    notifHead: 'from-emerald-800 to-teal-600',
    menuHover: 'hover:bg-emerald-50 hover:text-emerald-800',
    menuIcon: 'bg-emerald-100 text-emerald-700',
    primary: 'from-emerald-700 to-teal-600 shadow-emerald-900/25',
    inputFocus: 'focus:border-emerald-600 focus:ring-emerald-100',
    footerLine: 'via-amber-300',
    spinner: 'from-emerald-600 to-teal-600 shadow-emerald-950/40',
    star: 'gold',
    focusBorder: '#047857',
    focusRing: 'rgb(4 120 87 / 20%)',
  },
};

const TONES = [
  'from-emerald-400 to-teal-500 shadow-emerald-500/40',
  'from-amber-300 to-amber-500 shadow-amber-500/40',
  'from-teal-400 to-cyan-500 shadow-teal-500/40',
  'from-sky-400 to-blue-500 shadow-sky-500/40',
  'from-lime-400 to-emerald-500 shadow-lime-500/40',
  'from-yellow-300 to-amber-500 shadow-yellow-500/40',
];

const ARABIC_FONT = "'Amiri','Scheherazade New','Noto Naskh Arabic',serif";

const starPattern = (kind) => {
  const stroke = kind === 'gold' ? "%23fcd34d' stroke-opacity='.25" : "white' stroke-opacity='.07";
  return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='${stroke}' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;
};

/* ------------------------------------------------------------------ */
/* Menu builder                                                        */
/* ------------------------------------------------------------------ */
const buildMenuItems = (t) => [
  { text: t('dashboard'), icon: Home, path: '/dashboard', adminOnly: true },
  { text: t('reports'), icon: ClipboardList, path: '/admin/dashboard-reports', adminOnly: true },
  { text: t('tasks'), icon: ListTodo, path: '/tasks/plans', adminOnly: true },
  {
    text: t('students'), icon: Users, path: '/students',
    subItems: [
      { text: t('allStudents'), path: '/getAllStudents', icon: Users, adminOnly: true },
      { text: t('deactivatedStudentsTitle'), path: '/deactivatedStudents', icon: UserCog, adminOnly: true },
      { text: t('addStudent'), path: '/createStudent', icon: PlusCircle, adminOnly: true },
      { text: t('addMultipleStudents'), path: '/createMultipleStudents', icon: PlusCircle, adminOnly: true },
      { text: t('viewStudentInfo'), path: '/getOneStudent', icon: FileSearch },
      { text: t('transferStudents'), path: '/transferStudents', icon: Users, adminOnly: true },
    ],
  },
  {
    text: t('teachers'), icon: GraduationCap, path: '/getAllTeachers', adminOnly: true,
    subItems: [
      { text: t('allTeachers'), path: '/getAllTeachers', icon: Users },
      { text: t('addTeacher'), path: '/addTeachers', icon: PlusCircle },
      { text: t('teacherAttendance'), path: '/createTeacherAttendance', icon: CalendarCheck },
      { text: t('attendanceHistory'), path: '/GetTeacherAttendanceByDate', icon: Clock },
      { text: t('teacherSalaries'), path: '/teacherSalaries', icon: DollarSign },
    ],
  },
  {
    text: t('classes'), icon: BookOpen, path: '/classes', adminOnly: true,
    subItems: [
      { text: t('allClasses'), path: '/getAll', icon: Layers },
      { text: t('addClass'), path: '/addClass', icon: PlusCircle },
    ],
  },
  { text: t('higaad'), icon: SpellCheck, path: '/admin/modules/higaad/create',
    subItems: [
      { text: t('add'), path: '/admin/modules/higaad/create', icon: PlusCircle },
      { text: t('classReport'), path: '/admin/modules/higaad/class-report', icon: ClipboardList },
      { text: t('studentReport'), path: '/admin/modules/higaad/student-report', icon: FileText },
    ],
  },
  {
    text: t('quranDaily'), icon: BookOpenText, path: '/quran/daily-recording',
    subItems: [
      { text: t('quranDailyRecording'), path: '/quran/daily-recording', icon: PlusCircle },
      { text: t('quranCompleted'), path: '/quran/completion', icon: BookCheck },
      { text: t('quranStopped'), path: '/quran/stopped', icon: Ban },
      { text: t('quranClassReport'), path: '/quran/class-report', icon: BookOpen },
      { text: t('quranStudentReport'), path: '/quran/student-report', icon: FileText },
    ],
  },
  {
    text: t('examsModule'), icon: FileText, path: '/exams', adminOnly: true,
    subItems: [
      { text: t('examsList'), path: '/exams', icon: FileText, adminOnly: true },
      { text: t('classExamReport'), path: '/exams/class-report', icon: ClipboardList, adminOnly: true },
      { text: t('studentExamReport'), path: '/exams/student-report', icon: FileText, adminOnly: true },
      { text: t('examFormats'), path: '/exams/formats', icon: Settings, adminOnly: true },
    ],
  },
  {
    text: t('monthlyExams'), icon: ClipboardCheck, path: '/monthly-exams', adminOnly: true,
    subItems: [
      { text: t('monthlyExams'), path: '/monthly-exams', icon: ClipboardList, adminOnly: true },
      { text: t('monthlyExamClassReport'), path: '/monthly-exams/reports/class', icon: ClipboardList, adminOnly: true },
      { text: t('monthlyExamStudentReport'), path: '/monthly-exams/reports/student', icon: FileText, adminOnly: true },
      { text: t('monthlyExamGrading'), path: '/monthly-exams/grading', icon: Settings, adminOnly: true },
    ],
  },
  {
    text: t('subjects'), icon: BookKey, path: '/AllSubjects', adminOnly: true,
    subItems: [
      { text: t('allSubjects'), path: '/AllSubjects', icon: BookOpen },
      { text: t('addSubject'), path: '/AddSubjects', icon: PlusCircle },
      { text: t('subjectRegistration'), path: '/subject-registration', icon: Users },
    ],
  },
  {
    text: t('tahdiid'), icon: Target, path: '/admin/modules/tahdiid/create',
    subItems: [
      { text: t('add'), path: '/admin/modules/tahdiid/create', icon: PlusCircle },
      { text: t('classReport'), path: '/admin/modules/tahdiid/class-report', icon: ClipboardList },
      { text: t('studentReport'), path: '/admin/modules/tahdiid/student-report', icon: FileText },
    ],
  },
  {
    text: t('subcis'), icon: Layers, path: '/admin/modules/subcis/create',
    subItems: [
      { text: t('add'), path: '/admin/modules/subcis/create', icon: PlusCircle },
      { text: t('halaqas'), path: '/admin/modules/subcis/halaqas', icon: Layers },
      { text: t('classReport'), path: '/admin/modules/subcis/class-report', icon: ClipboardList },
      { text: t('studentReport'), path: '/admin/modules/subcis/student-report', icon: FileText },
    ],
  },
  {
    text: t('tahdiidHingaad'), icon: Target, path: '/admin/modules/higaad-tahdiid/create',
    subItems: [
      { text: t('add'), path: '/admin/modules/higaad-tahdiid/create', icon: PlusCircle },
    ],
  },
  {
    text: t('studentHealth'), icon: User2, path: '/studentHealth',
    subItems: [
      { text: t('healthInfo'), path: '/studentHealth', icon: HeartPulse },
      { text: t('examInfo'), path: '/studentExams', icon: BookCheck },
    ],
  },
  {
    text: t('discipline'), icon: ShieldAlert, path: '/admin/modules/discipline/create', adminOnly: true,
    subItems: [
      { text: t('add'), path: '/admin/modules/discipline/create', icon: PlusCircle },
      { text: t('classReport'), path: '/admin/modules/discipline/class-report', icon: ClipboardList },
      { text: t('studentReport'), path: '/admin/modules/discipline/student-report', icon: FileText },
    ],
  },
  {
    text: t('feeManagement'), icon: DollarSign, path: '/student-fees', adminOnly: true,
    subItems: [
      { text: t('sfLacagQabashoTitle'), path: '/student-fees/collection', icon: DollarSign },
      { text: t('sfWarbixintaArdaydaTitle'), path: '/student-fees/student-report', icon: User2 },
      { text: t('sfWarbixintaLacagahaTitle'), path: '/student-fees/financial-report', icon: ClipboardList },
      { text: t('sfXasuustaBallamahaTitle'), path: '/student-fees/appointments', icon: CalendarDays },
    ],
  },
  {
    text: t('attendance'), icon: ClipboardCheck, path: '/admin/modules/attendance/create',
    subItems: [
      { text: t('add'), path: '/admin/modules/attendance/create', icon: PlusCircle },
      { text: t('classReport'), path: '/admin/modules/attendance/class-report', icon: ClipboardList },
      { text: t('studentReport'), path: '/admin/modules/attendance/student-report', icon: FileText },
    ],
  },
  { text: t('activities'), icon: CalendarDays, path: '/admin/modules/activities', adminOnly: true },
  { text: t('finance'), icon: DollarSign, path: '/finance', adminOnly: true,
    subItems: [
      { text: t('financeOverview'), path: '/finance', icon: DollarSign, adminOnly: true },
      { text: t('currency'), path: '/finance/currency', icon: DollarSign, adminOnly: true },
      { text: t('expenses'), path: '/finance/expenses', icon: Wallet, adminOnly: true },
    ],
  },
  {
    text: t('userManagement'), icon: UserCog, path: '/users', adminOnly: true,
    subItems: [
      { text: t('allUsers'), path: '/getAllUsers', icon: Users },
      { text: t('addUser'), path: '/signup', icon: PlusCircle },
    ],
  },
  { text: t('fasaxyo'), icon: CalendarDays, path: '/holidays', adminOnly: true },
  { text: t('settings'), icon: Settings, path: '/settings', adminOnly: true },
];

const isFullBleedPath = (pathname) =>
  pathname === '/dashboard' ||
  pathname === '/admin/dashboard-reports' ||
  pathname.startsWith('/admin/reports') ||
  pathname.startsWith('/tasks') ||
  pathname === '/settings' ||
  pathname.startsWith('/settings/');

function useClickOutside(ref, handler) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  useEffect(() => {
    const listener = (event) => {
      if (!ref.current || ref.current.contains(event.target)) return;
      handlerRef.current();
    };
    document.addEventListener('mousedown', listener);
    return () => document.removeEventListener('mousedown', listener);
  }, [ref]);
}

function useTheme() {
  useEffect(() => {
    if (!document.getElementById('outfit-font')) {
      const old = document.getElementById('fredoka-font');
      if (old) old.remove();

      const link = document.createElement('link');
      link.id = 'outfit-font';
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&family=Amiri:wght@400;700&display=swap';
      document.head.appendChild(link);
    }

    if (!document.getElementById('quranic-academy-theme-outfit-v2')) {
      ['luqmaan-alxakiim-theme', 'luqmaan-alxakiim-theme-outfit', 'luqmaan-alxakiim-theme-outfit-v2'].forEach((id) => document.getElementById(id)?.remove());

      const style = document.createElement('style');
      style.id = 'quranic-academy-theme-outfit-v2';
      style.textContent = `
        .font-fredoka,
        .font-fredoka * {
          font-family: 'Outfit', ui-sans-serif, system-ui, -apple-system,
                       'Segoe UI', Roboto, sans-serif;
        }

        .font-fredoka input,
        .font-fredoka textarea,
        .font-fredoka select,
        .font-fredoka button {
          font-family: inherit;
          font-size: inherit;
          line-height: inherit;
          letter-spacing: inherit;
        }
        .font-fredoka input::placeholder,
        .font-fredoka textarea::placeholder { font-family: inherit; color: #64748b; opacity: 1; }

        .font-fredoka .text-xs { font-size: .8125rem; line-height: 1.2rem; }
        .font-fredoka .text-sm { font-size: .9375rem; line-height: 1.45rem; }

        :where(.font-fredoka input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="button"]):not([type="submit"]):not([type="reset"]), .font-fredoka textarea, .font-fredoka select) {
          min-height: 44px;
          border: 1px solid #94a3b8;
          background-color: #fff;
          color: #0f172a;
        }
        :where(.font-fredoka textarea) { min-height: 96px; }
        :where(.font-fredoka input:focus-visible, .font-fredoka textarea:focus-visible, .font-fredoka select:focus-visible) {
          border-color: var(--ui-focus-border, #7c3aed);
          outline: 3px solid var(--ui-focus-ring, rgb(124 58 237 / 18%));
          outline-offset: 1px;
        }
        .font-fredoka input:not([type="checkbox"]):not([type="radio"]):not([type="file"]),
        .font-fredoka textarea,
        .font-fredoka select { font-size: 16px !important; }

        html, body { overflow-x: hidden; }

        /* Freeze fix: only animate things that do not trigger full-document reflow. */
        .sidebar-anim { will-change: width; contain: layout paint style; }
        .sidebar-item { transition: background-color 160ms ease, color 160ms ease, box-shadow 160ms ease; }
        .sidebar-icon { transition: box-shadow 160ms ease; }

        @keyframes f-pop { 0% { transform: scale(.98); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
        .f-pop { animation: f-pop .2s ease-out both; }
        @media (prefers-reduced-motion: reduce) {
          .f-pop { animation: none !important; }
        }
      `;
      document.head.appendChild(style);
    }
  }, []);
}

const greetingFor = (hour, t) =>
  hour < 12 ? t('morning') : hour < 18 ? t('afternoon') : t('evening');

function LiveClock({ theme, language }) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const locale = language === 'ar' ? 'ar' : language === 'so' ? 'so-SO' : 'en-US';
  const time = now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const date = now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className={`flex items-center gap-3 rounded-2xl bg-gradient-to-br p-1 pr-4 shadow-lg ${theme.clock}`}>
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 text-white ring-1 ring-white/30">
        <Clock className="h-4 w-4" />
      </div>
      <div className="leading-tight">
        <p className="text-sm font-semibold tabular-nums text-white">{time}</p>
        <p className={`hidden text-[11px] md:block ${theme.clockSub}`}>{date}</p>
      </div>
    </div>
  );
}

function TeacherNotice({ onClose, role, username, t }) {
  const message =
    role === 'teacher'
      ? t('macalinNotice')
      : role === 'admin'
        ? t('maamuleNotice')
        : '';
  if (!message) return null;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-700 py-3 pl-4 pr-14 text-white shadow-md ring-1 ring-amber-300/30">
      <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: starPattern('gold') }} />
      <div className="relative flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-emerald-950 shadow-lg shadow-amber-500/30">
          <Sparkles className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-amber-200">
            {greetingFor(new Date().getHours(), t)}{username ? `, ${username}` : ''}
          </p>
          <p className="text-base font-bold leading-snug sm:text-lg">{message}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t('closeNotice')}
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl bg-white/10 p-2 text-white/80 ring-1 ring-white/10 transition-colors hover:bg-white/20 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function SidebarContent({
  items, user, pathname, activeParent, setActiveParent, navigate, onItemClick, onClose, onLogout,
  collapsed = false, onToggleCollapse, onExpand,
}) {
  const { t, language } = useTeacherLanguage();
  const profileImage =
    user?.profilePicture && user.profilePicture !== 'lama keenin sawir'
      ? user.profilePicture
      : `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.username || 'User')}&background=random`;

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="relative flex h-full flex-col overflow-hidden bg-gradient-to-b from-emerald-950 via-emerald-900 to-teal-950 text-emerald-50">
      <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: starPattern('gold') }} />
      <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-amber-400/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-teal-500/20 blur-3xl" />

      <div className={`relative flex h-16 shrink-0 items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-3'}`}>
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 p-[2px] shadow-lg shadow-amber-500/30">
            <img src="/quranic-academy-logo.png" alt={t('appName')} className="h-10 w-10 rounded-[10px] object-contain" />
          </div>
          {!collapsed && (
            <div className="flex flex-col leading-tight">
              <span className="text-[11px] font-medium text-emerald-200" style={{ fontFamily: ARABIC_FONT }}>QURANIC</span>
              <span className="bg-gradient-to-r from-amber-200 to-white bg-clip-text text-xl font-bold text-transparent" style={{ fontFamily: ARABIC_FONT }}>ACADEMY</span>
            </div>
          )}
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="rounded-xl bg-white/5 p-2 text-emerald-100 transition-colors hover:bg-white/15 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 lg:hidden"
            aria-label={t('sidebarClose')}
          >
            <X className="h-5 w-5" />
          </button>
        )}
        {!collapsed && onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            className="hidden rounded-lg bg-white/5 p-1.5 text-emerald-100 transition-colors hover:bg-white/15 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 lg:inline-flex"
            aria-label={t('sidebarCollapse')}
            title={t('sidebarCollapse')}
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {collapsed && onToggleCollapse && (
        <button
          onClick={onToggleCollapse}
          className="relative mx-auto mb-1 hidden rounded-lg bg-white/5 p-1.5 text-emerald-100 transition-colors hover:bg-white/15 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 lg:inline-flex"
          aria-label={t('sidebarExpand')}
          title={t('sidebarExpand')}
        >
          <PanelLeftOpen className="h-4 w-4" />
        </button>
      )}

      <div className="relative mx-3 flex items-center gap-2 text-amber-300/80" aria-hidden="true">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-amber-300/50" />
        {!collapsed && <span className="h-1.5 w-1.5 rotate-45 bg-amber-300" />}
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-amber-300/50" />
      </div>

      <nav className={`custom-scrollbar relative flex-1 space-y-1 overflow-y-auto py-3 ${collapsed ? 'px-2' : 'px-2.5'}`}>
        {items.map((item, index) => {
          const Icon = item.icon;
          const hasSub = item.subItems?.length > 0;
          const isActive = pathname.startsWith(item.path) || item.subItems?.some((sub) => pathname === sub.path);
          const isOpen = activeParent === item.text;
          const tone = TONES[index % TONES.length];

          return (
            <div key={item.text}>
              <button
                title={collapsed ? item.text : undefined}
                aria-label={collapsed ? item.text : undefined}
                onClick={() => {
                  if (hasSub) {
                    if (collapsed) {
                      onExpand?.();
                      setActiveParent(item.text);
                    } else {
                      setActiveParent(isOpen ? null : item.text);
                    }
                  } else {
                    navigate(item.path);
                    onItemClick?.();
                  }
                }}
                className={`sidebar-item group relative flex w-full items-center rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                  collapsed ? 'justify-center py-1.5' : 'gap-2.5 px-1.5 py-1.5 text-sm'
                } ${
                  isActive
                    ? 'bg-white/10 font-medium text-white ring-1 ring-amber-300/25'
                    : 'text-emerald-100/90 hover:bg-white/5 hover:text-white'
                }`}
              >
                {isActive && (
                  <span className="absolute -left-2.5 top-1/2 h-6 w-1.5 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-amber-300 to-amber-500" />
                )}
                <span
                  className={`sidebar-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white ${tone} ${
                    isActive ? 'shadow-md' : 'opacity-85 group-hover:opacity-100'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                {!collapsed && <span className="flex-1 truncate">{item.text}</span>}
                {!collapsed && hasSub && (
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''} ${
                      isActive ? 'text-amber-300' : 'text-emerald-300/60'
                    }`}
                  />
                )}
              </button>

              {hasSub && isOpen && !collapsed && (
                <div className="ml-[18px] mt-1 space-y-0.5 border-l-2 border-dashed border-amber-300/20 pl-3">
                  {item.subItems.map((sub) => {
                    const SubIcon = sub.icon;
                    const isSubActive = pathname === sub.path;
                    return (
                      <button
                        key={sub.text}
                        onClick={() => {
                          if (sub.action === 'logout') {
                            onItemClick?.();
                            onLogout?.();
                            return;
                          }
                          navigate(sub.path);
                          onItemClick?.();
                        }}
                        className={`sidebar-item relative flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                          isSubActive
                            ? 'bg-gradient-to-r from-amber-400/25 to-emerald-500/10 font-medium text-white'
                            : 'text-emerald-200/80 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <span
                          className={`absolute -left-[18px] h-2 w-2 rounded-full ring-4 ring-emerald-900 ${
                            isSubActive ? 'bg-amber-300' : 'bg-emerald-600'
                          }`}
                        />
                        <SubIcon className={`h-3.5 w-3.5 shrink-0 ${isSubActive ? 'text-amber-300' : ''}`} />
                        <span className="truncate">{sub.text}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="relative shrink-0 p-2">
        <div className={`flex items-center rounded-xl bg-gradient-to-br from-white/10 to-white/5 ring-1 ring-amber-300/20 ${collapsed ? 'justify-center p-1.5' : 'gap-2.5 p-2'}`}>
          <div className="relative" title={collapsed ? user?.username : undefined}>
            <img src={profileImage} alt={user?.username || 'User profile'} className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-amber-300/70" />
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-emerald-950" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{user?.username || ''}</p>
              <p className="truncate text-[11px] text-amber-200">{localizedRole(user?.role, t)}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DashboardLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [activeParent, setActiveParent] = useState(null);
  const [isProfileEditOpen, setIsProfileEditOpen] = useState(false);
  const [showTeacherNotice, setShowTeacherNotice] = useState(true);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });
  const setSidebarCollapsed = (value) => {
    setCollapsed(value);
    try {
      localStorage.setItem('sidebar-collapsed', value ? '1' : '0');
    } catch {
      /* storage unavailable */
    }
  };
  const [profileForm, setProfileForm] = useState({
    username: '', email: '', fullName: '', phone: '', gender: '', preferredLanguage: '', profilePicture: '',
  });

  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, isAuthenticated, updateOwnProfile, isLoggingOut } = useAuthStore();
  const { t, language, setLanguage } = useTeacherLanguage();
  const isArabic = language === 'ar';
  const isTeacherPanel = user?.role === 'teacher';
  const isDisciplinePage = isTeacherPanel && location.pathname.startsWith('/teacher/discipline');
  const isFullBleed = !isTeacherPanel && isFullBleedPath(location.pathname);
  const T = isTeacherPanel ? THEMES.teacher : THEMES.admin;

  const childrenContainerRef = useRef(null);
  const notificationsRef = useRef(null);
  const profileRef = useRef(null);

  useTheme();
  useClickOutside(notificationsRef, () => setNotificationsOpen(false));
  useClickOutside(profileRef, () => setProfileDropdownOpen(false));

  useEffect(() => {
    if (user) {
      setProfileForm({
        username: user.username || '',
        email: user.email || '',
        fullName: user.fullName || '',
        phone: user.phone || '',
        gender: user.gender || '',
        preferredLanguage: language || user.preferredLanguage || 'en',
        profilePicture: user.profilePicture || '',
      });
    }

    setSidebarOpen(false);
    setNotificationsOpen(false);
    setProfileDropdownOpen(false);

    if (childrenContainerRef.current) {
      childrenContainerRef.current.scrollTop = 0;
    }

    const currentParent = buildMenuItems(t).find(
      (item) =>
        location.pathname.startsWith(item.path) ||
        item.subItems?.some((subItem) => location.pathname === subItem.path)
    );
    setActiveParent(currentParent && currentParent.subItems ? currentParent.text : null);
  }, [location.pathname, t, language]);

  if (!isAuthenticated || !user) return null;

  const handleLogout = async () => {
    setProfileDropdownOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const handleProfileImageChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setProfileForm((prev) => ({ ...prev, profilePicture: reader.result }));
    reader.readAsDataURL(file);
  };

  const handleProfileSave = async (event) => {
    event.preventDefault();
    if (!user?._id) return;

    const username = profileForm.username.trim();
    const email = profileForm.email.trim();
    if (!username || !email) return;
    if (user.role === 'teacher' && !profileForm.phone.trim()) return;

    const hasNewProfileImage =
      typeof profileForm.profilePicture === 'string' && profileForm.profilePicture.startsWith('data:image/');

    const result = await updateOwnProfile({
      username,
      email,
      fullName: profileForm.fullName.trim(),
      phone: profileForm.phone.trim(),
      gender: profileForm.gender || user.gender || '',
      preferredLanguage: profileForm.preferredLanguage || 'en',
      profilePicture: hasNewProfileImage ? profileForm.profilePicture : undefined,
    });

    if (result?.success) {
      setLanguage(profileForm.preferredLanguage || language);
      setIsProfileEditOpen(false);
      setProfileDropdownOpen(false);
    }
  };

  const profileImage =
    user?.profilePicture && user.profilePicture !== 'lama dhigin sawir'
      ? user.profilePicture
      : `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.username || 'User')}&background=random`;

  const filteredMenuItems = buildMenuItems(t)
    .map((item) => ({
      ...item,
      subItems: item.subItems?.filter((subItem) => {
        if (subItem.adminOnly && !isAdminAccessRole(user?.role)) return false;
        if (subItem.managerOnly && !isManagerRole(user?.role)) return false;
        return true;
      }),
    }))
    .filter((item) => {
      if (item.adminOnly && !isAdminAccessRole(user?.role)) return false;
      if (item.subItems && item.subItems.length === 0) return false;
      return true;
    });

  const currentItem = buildMenuItems(t).find(
    (item) =>
      location.pathname.startsWith(item.path) ||
      item.subItems?.some((sub) => location.pathname === sub.path)
  );
  const currentSub = currentItem?.subItems?.find((sub) => location.pathname === sub.path);
  const HeaderIcon = currentItem?.icon || Home;
  const teacherPageTitles = {
    '/teacher/dashboard': t('teacherPanel'),
    '/teacher/attendance/create': `${t('attendance')} · ${t('create')}`,
    '/teacher/attendance/class-report': `${t('attendance')} · ${t('classReport')}`,
    '/teacher/attendance/student-report': `${t('attendance')} · ${t('studentReport')}`,
    '/teacher/exams/create': `${t('exams')} · ${t('create')}`,
    '/teacher/exams/class-report': `${t('exams')} · ${t('classReport')}`,
    '/teacher/exams/student-report': `${t('exams')} · ${t('studentReport')}`,
    '/teacher/daily-quran/create': `${t('quranDaily')} · ${t('create')}`,
    '/teacher/daily-quran/class-report': `${t('quranDaily')} · ${t('classReport')}`,
    '/teacher/daily-quran/student-report': `${t('quranDaily')} · ${t('studentReport')}`,
    '/teacher/subcis/create': `${t('subcis')} · ${t('create')}`,
    '/teacher/subcis/class-report': `${t('subcis')} · ${t('classReport')}`,
    '/teacher/subcis/student-report': `${t('subcis')} · ${t('studentReport')}`,
    '/teacher/tahdiid/create': `${t('tahdiid')} · ${t('create')}`,
    '/teacher/tahdiid/class-report': `${t('tahdiid')} · ${t('classReport')}`,
    '/teacher/tahdiid/student-report': `${t('tahdiid')} · ${t('studentReport')}`,
    '/teacher/discipline/create': `${t('discipline')} · ${t('create')}`,
    '/teacher/discipline/class-report': `${t('discipline')} · ${t('classReport')}`,
    '/teacher/discipline/student-report': `${t('discipline')} · ${t('studentReport')}`,
    '/teacher/profile': t('profile'),
    '/teacher/activities': t('activityManagement'),
  };

  const sidebarProps = {
    items: filteredMenuItems,
    user,
    pathname: location.pathname,
    activeParent,
    setActiveParent,
    navigate,
    onLogout: handleLogout,
  };

  const inputClass = `w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition-colors hover:border-stone-400 focus:bg-white focus:ring-4 ${T.inputFocus}`;

  const showNotice = showTeacherNotice && user && ['admin'].includes(user.role);

  return (
    <div
      className={`font-fredoka relative flex h-screen w-full bg-gradient-to-br antialiased ${T.page}`}
      style={{ '--ui-focus-border': T.focusBorder, '--ui-focus-ring': T.focusRing }}
      aria-busy={isLoggingOut}
    >
      {isLoggingOut && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-slate-950/70"
        >
          <span className={`flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br shadow-xl ${T.spinner}`}>
            <Loader2 className="h-7 w-7 animate-spin text-white" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-white">{t('signingOut2')}</p>
          <p className="text-xs text-white/70">{t('signingOutWait')}</p>
        </div>
      )}
      <div className={`pointer-events-none absolute -right-24 top-24 h-96 w-96 rounded-full blur-3xl ${T.blobA}`} />
      <div className={`pointer-events-none absolute -left-10 bottom-0 h-80 w-80 rounded-full blur-3xl ${T.blobB}`} />

      {!isTeacherPanel && !sidebarOpen && (
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label={t('openMenu')}
          className={`fixed ${isArabic ? 'right-3' : 'left-3'} top-3 z-40 flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-emerald-800 shadow-xl shadow-emerald-950/20 ring-1 ring-emerald-200 transition-colors hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 lg:hidden`}
        >
          <Menu className="h-5 w-5" />
        </button>
      )}

      {!isTeacherPanel && (
        <Transition
          show={sidebarOpen}
          enter="transition-transform ease-out duration-200"
          enterFrom={isArabic ? 'translate-x-full' : '-translate-x-full'}
          enterTo="translate-x-0"
          leave="transition-transform ease-in duration-150"
          leaveFrom="translate-x-0"
          leaveTo={isArabic ? 'translate-x-full' : '-translate-x-full'}
        >
          {(ref) => (
            <div ref={ref} className={`sidebar-anim fixed inset-y-0 ${isArabic ? 'right-0' : 'left-0'} z-50 w-64 shadow-2xl lg:hidden`}>
              <SidebarContent
                {...sidebarProps}
                onItemClick={() => setSidebarOpen(false)}
                onClose={() => setSidebarOpen(false)}
              />
            </div>
          )}
        </Transition>
      )}

      {!isTeacherPanel && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-emerald-950/50 lg:hidden"
        />
      )}

      {!isTeacherPanel && (
        <aside
          className={`sidebar-anim fixed inset-y-0 ${isArabic ? 'right-0' : 'left-0'} z-30 hidden shadow-2xl shadow-emerald-950/30 transition-[width] duration-200 ease-out lg:block ${
            collapsed ? 'w-[4.5rem]' : 'w-60'
          }`}
        >
          <SidebarContent
            {...sidebarProps}
            collapsed={collapsed}
            onToggleCollapse={() => setSidebarCollapsed(!collapsed)}
            onExpand={() => setSidebarCollapsed(false)}
          />
        </aside>
      )}

      <div
        className={`relative flex min-h-screen min-w-0 flex-1 flex-col overflow-hidden ${
          isTeacherPanel ? '' : isArabic ? (collapsed ? 'lg:mr-[4.5rem]' : 'lg:mr-60') : (collapsed ? 'lg:ml-[4.5rem]' : 'lg:ml-60')
        }`}
      >
        <Transition
          show={isProfileEditOpen}
          enter="transition-opacity ease-out duration-150"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="transition-opacity ease-in duration-100"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          {(ref) => (
            <div ref={ref} className="font-fredoka fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4">
              <div className="w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl ring-1 ring-white/20 sm:rounded-3xl">
                <div className={`relative bg-gradient-to-br px-6 pb-14 pt-5 ${T.panelHead}`}>
                  <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: starPattern(T.star) }} />
                  <div className="relative flex items-start justify-between">
                    <div>
                      <h3 className="text-xl font-semibold text-white">{t('editProfile')}</h3>
                      <p className={`text-sm ${T.panelSub}`}>{t('profileDescription')}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsProfileEditOpen(false)}
                      aria-label={t('closeLabel')}
                      className="rounded-xl bg-white/15 p-2 text-white transition-colors hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <form onSubmit={handleProfileSave} className="-mt-10 space-y-4 px-6 pb-6">
                  <div className="flex flex-col items-center gap-3">
                    <div className="relative">
                      <img
                        src={
                          profileForm.profilePicture && profileForm.profilePicture !== 'lama keenin sawir'
                            ? profileForm.profilePicture
                            : `https://ui-avatars.com/api/?name=${encodeURIComponent(profileForm.username || user?.username || 'User')}&background=random`
                        }
                        alt={t('profilePreview')}
                        className="h-24 w-24 rounded-full object-cover shadow-xl ring-4 ring-white"
                      />
                      <label className="absolute -bottom-1 -right-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-emerald-950 shadow-lg ring-2 ring-white transition-colors hover:bg-amber-400">
                        <Camera className="h-4 w-4" />
                        <input type="file" accept="image/*" className="hidden" onChange={handleProfileImageChange} />
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('usernameLabel3')}</label>
                    <input
                      type="text"
                      value={profileForm.username}
                      onChange={(e) => setProfileForm((prev) => ({ ...prev, username: e.target.value }))}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('emailLabel3')}</label>
                    <input
                      type="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm((prev) => ({ ...prev, email: e.target.value }))}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('fullNameLabel')}</label>
                    <input
                      type="text"
                      value={profileForm.fullName}
                      onChange={(e) => setProfileForm((prev) => ({ ...prev, fullName: e.target.value }))}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('phone')}</label>
                    <input
                      type="tel"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm((prev) => ({ ...prev, phone: e.target.value }))}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('preferredLanguage')}</label>
                    <select
                      value={profileForm.preferredLanguage}
                      onChange={(e) => setProfileForm((prev) => ({ ...prev, preferredLanguage: e.target.value }))}
                      className={inputClass}
                    >
                      <option value="en">English</option>
                      <option value="so">Soomaali</option>
                      <option value="ar">العربية</option>
                    </select>
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsProfileEditOpen(false)}
                      className="min-h-12 rounded-xl border-2 border-stone-300 px-5 text-sm font-bold text-stone-700 transition-colors hover:bg-stone-100"
                    >
                      {t('cancelBtn')}
                    </button>
                    <button
                      type="submit"
                      className={`min-h-12 rounded-xl bg-gradient-to-r px-6 text-sm font-bold text-white shadow-lg transition-colors hover:brightness-110 ${T.primary}`}
                    >
                      {t('saveChanges')}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </Transition>

        <header className="relative z-20 flex h-16 shrink-0 items-center justify-between border-b border-white/60 bg-white/85 px-4 shadow-sm shadow-emerald-900/5 sm:h-[4.5rem] sm:px-6">
          <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${T.accentBar}`} />

          <div className="flex min-w-0 items-center gap-3">
            {isTeacherPanel && location.pathname !== '/teacher/dashboard' && (
              <button
                type="button"
                onClick={() => navigate('/teacher/dashboard')}
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 ${T.softBtn}`}
              >
                <Home className="h-5 w-5" aria-hidden="true" />
                <span className="hidden sm:inline">{t('returnPanel')}</span>
                <span className="sr-only sm:hidden">{t('returnPanel')}</span>
              </button>
            )}

            <span className={`hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg sm:flex ${T.iconTile}`}>
              <HeaderIcon className="h-5 w-5" />
            </span>

            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold text-stone-900">
                {isTeacherPanel
                  ? teacherPageTitles[location.pathname] || t('teacherPanel')
                  : currentItem?.text || t('dashboard')}
              </h1>
              {!isTeacherPanel && currentSub && (
                <p className="flex items-center gap-1 truncate text-xs text-stone-500">
                  <span>{currentItem.text}</span>
                  <ChevronRight className="h-3 w-3" />
                  <span className={`rounded-full px-2 py-0.5 font-medium ${T.crumb}`}>{currentSub.text}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <LiveClock theme={T} language={language} />

            <div className="relative">
              <button
                onClick={() => {}}
                className="flex items-center gap-2 rounded-xl bg-stone-100 px-3 py-2 text-xs font-medium text-stone-600"
                  aria-label={t('currentLanguage')}
                disabled
              >
                <Globe className="h-3 w-3" />
                <span className="capitalize">
                  {language === 'en' ? 'English' : language === 'so' ? 'Soomaali' : 'العربية'}
                </span>
              </button>
            </div>

            <div className="relative" ref={notificationsRef}>
              <button
                onClick={() => {
                  setNotificationsOpen(!notificationsOpen);
                  setProfileDropdownOpen(false);
                }}
                className={`relative rounded-2xl bg-stone-100 p-3 text-stone-600 transition-colors focus:outline-none focus-visible:ring-2 ${T.iconBtn}`}
                  aria-label={t('notifications')}
              >
                <Bell className="h-5 w-5" />
              </button>

              <Transition
                show={notificationsOpen}
                enter="transition-opacity ease-out duration-100"
                enterFrom="opacity-0"
                enterTo="opacity-100"
                leave="transition-opacity ease-in duration-75"
                leaveFrom="opacity-100"
                leaveTo="opacity-0"
              >
                {(ref) => (
                  <div
                    ref={ref}
                    className="absolute right-0 z-50 mt-3 w-80 origin-top-right overflow-hidden rounded-3xl bg-white shadow-2xl shadow-emerald-900/20 ring-1 ring-slate-900/5"
                  >
                    <div className={`bg-gradient-to-r px-5 py-4 ${T.notifHead}`}>
                      <span className="font-semibold text-white">{t('notifications')}</span>
                    </div>

                    <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                      <span className={`flex h-12 w-12 items-center justify-center rounded-full ${T.menuIcon}`}>
                        <Bell className="h-5 w-5" />
                      </span>
                      <p className="text-sm font-semibold text-stone-800">{t('noNotifications')}</p>
                      <p className="text-xs text-stone-500">{t('notificationsDesc')}</p>
                    </div>
                  </div>
                )}
              </Transition>
            </div>

            <div className="hidden h-8 w-px bg-stone-200 sm:block" />

            <div className="relative" ref={profileRef}>
              <button
                className={`flex items-center gap-2.5 rounded-2xl py-1 pl-1 pr-2.5 transition-colors focus:outline-none focus-visible:ring-2 ${T.profileHover}`}
                onClick={() => {
                  setProfileDropdownOpen(!profileDropdownOpen);
                  setNotificationsOpen(false);
                }}
              >
                <span className={`rounded-full bg-gradient-to-br p-[2px] ${T.avatarRing}`}>
                  <img src={profileImage} alt={user?.username || 'User profile'} className="h-10 w-10 rounded-full object-cover ring-2 ring-white" />
                </span>
                <div className="hidden text-left sm:block">
                  <p className="text-sm font-semibold leading-tight text-stone-800">{user?.username || ''}</p>
                  <p className="text-[11px] leading-tight text-stone-500">{localizedRole(user?.role, t)}</p>
                </div>
                <ChevronDown className={`h-4 w-4 text-stone-400 transition-transform duration-200 ${profileDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              <Transition
                show={profileDropdownOpen}
                enter="transition-opacity ease-out duration-100"
                enterFrom="opacity-0"
                enterTo="opacity-100"
                leave="transition-opacity ease-in duration-75"
                leaveFrom="opacity-100"
                leaveTo="opacity-0"
              >
                {(ref) => (
                  <div
                    ref={ref}
                    className="absolute right-0 z-50 mt-3 w-72 origin-top-right overflow-hidden rounded-3xl bg-white shadow-2xl shadow-emerald-900/20 ring-1 ring-slate-900/5"
                  >
                    <div className={`relative flex items-center gap-3 bg-gradient-to-br px-5 py-5 ${T.panelHead}`}>
                      <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: starPattern(T.star) }} />
                      <img src={profileImage} alt={user?.username || 'User profile'} className="relative h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-amber-300" />
                      <div className="relative min-w-0">
                        <p className="truncate font-semibold text-white">{user?.username || ''}</p>
                        <p className={`truncate text-xs ${T.panelSub}`}>{user?.email || ''}</p>
                        <span className="mt-1.5 inline-block rounded-full bg-amber-300 px-2.5 py-0.5 text-[11px] font-semibold text-amber-950">
                          {localizedRole(user?.role, t)}
                        </span>
                      </div>
                    </div>

                    <div className="p-2">
                      <button
                        onClick={() => {
                          setProfileForm({
                            username: user?.username || '',
                            email: user?.email || '',
                            profilePicture: user?.profilePicture || '',
                          });
                          setIsProfileEditOpen(true);
                        }}
                        className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-stone-700 transition-colors ${T.menuHover}`}
                      >
                        <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${T.menuIcon}`}>
                          <UserCog className="h-4 w-4" />
                        </span>
                        {t('editProfile')}
                      </button>
                      <button
                        onClick={handleLogout}
                        disabled={isLoggingOut}
                        className="mt-1 flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-stone-700 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                          {isLoggingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                        </span>
                        {isLoggingOut ? t('signingOut') : t('exit')}
                      </button>
                    </div>
                  </div>
                )}
              </Transition>
            </div>
          </div>
        </header>

        <div className={`relative flex-1 ${isDisciplinePage ? 'overflow-visible' : 'overflow-hidden'}`}>
          <main
            ref={childrenContainerRef}
            className={`custom-scrollbar flex h-full flex-col overflow-y-auto ${
              isTeacherPanel || isFullBleed ? 'p-0' : 'p-3 sm:p-4 lg:p-6'
            }`}
          >
            <div className="w-full flex-1">
              {showNotice && (
                <div className={isFullBleed ? 'px-3 pt-3 sm:px-5 sm:pt-4 lg:px-8' : 'mb-4'}>
                  <TeacherNotice role={user.role} username={user.username} onClose={() => setShowTeacherNotice(false)} t={t} />
                </div>
              )}
              <div className="mb-4" />
              {children}
              <HolidayBanner />
            </div>

            <footer className={`mt-8 w-full ${isTeacherPanel || isFullBleed ? 'px-4 pb-4' : 'px-2 pb-2'} pt-6 text-center`}>
              <div className={`mx-auto mb-4 h-px w-full bg-gradient-to-r from-transparent to-transparent ${T.footerLine}`} />
              <p className="font-medium text-stone-700">{t('footerText')} {new Date().getFullYear()}</p>
              <p className="mt-1 text-xs text-stone-500">{t('version')}</p>
            </footer>
          </main>
        </div>
      </div>
    </div>
  );
}

export default DashboardLayout;
