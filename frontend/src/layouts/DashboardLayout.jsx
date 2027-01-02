import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Menu, X, Home, Users, GraduationCap, BookOpen, DollarSign, LogOut,
  ChevronDown, ChevronRight, Bell, UserCog, User2, ClipboardList, PlusCircle,
  FileSearch, Clock, ClipboardCheck, Layers, BookKey, BookCheck, HeartPulse,
  Gavel, CalendarCheck, Wallet, List, Sparkles, Camera, Loader2, Settings, PartyPopper,
  ListTodo, PanelLeftClose, PanelLeftOpen,
  BookOpenText, FileText, SpellCheck, Target, ShieldAlert, CalendarDays, UserRound, Lock, Globe, KeyRound, Ban,
  Building2, Calendar, Monitor,
} from 'lucide-react';
import { Transition } from '@headlessui/react';
import useAuthStore from '../store/authStore';
import usePlatformAuthStore from '../store/platformAuthStore';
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
/* Theme — purple & white, minimal                                     */
/* ------------------------------------------------------------------ */
const T = {
  page: 'bg-[#F7F5FA]',
  sidebar: 'bg-white',
  card: 'bg-white',
  textPrimary: 'text-[#1F1B2E]',
  textSecondary: 'text-[#6E6782]',
  border: 'border-[#E9E4F2]',
  hover: 'hover:bg-[#F3EFFA]',
  active: 'bg-[#EDE7F8]',
  muted: 'text-[#B8B1C7]',
  purple: 'text-[#6D4AA8]',
  purpleBg: 'bg-[#6D4AA8]',
  purpleSoft: 'bg-[#F3EFFA]',
  purpleBorder: 'border-[#6D4AA8]',
  focusBorder: '#6D4AA8',
  focusRing: 'rgb(109 74 168 / 18%)',
};

const ARABIC_FONT = "'Amiri','Scheherazade New','Noto Naskh Arabic',serif";

/* ------------------------------------------------------------------ */
/* Menu builder (grouped & ordered)                                    */
/* ------------------------------------------------------------------ */
const buildMenuItems = (t) => [
  // Standalone top item
  { text: t('dashboard'), icon: Home, path: '/dashboard', adminOnly: true },

  // People & Classes
  {
    group: 'People & Classes',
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
    group: 'People & Classes',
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
    group: 'People & Classes',
    text: t('classes'), icon: BookOpen, path: '/classes', adminOnly: true,
    subItems: [
      { text: t('allClasses'), path: '/getAll', icon: Layers },
      { text: t('addClass'), path: '/addClass', icon: PlusCircle },
    ],
  },
  {
    text: t('branches'), icon: Building2, path: '/dashboard/branches', adminOnly: true,
  },
  { text: t('higaad'), icon: SpellCheck, path: '/admin/modules/higaad/create',
    subItems: [
      { text: t('add'), path: '/admin/modules/higaad/create', icon: PlusCircle },
      { text: t('classReport'), path: '/admin/modules/higaad/class-report', icon: ClipboardList },
      { text: t('studentReport'), path: '/admin/modules/higaad/student-report', icon: FileText },
    ],
  },

  {
    group: 'Quran & Hifdh',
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
    group: 'Quran & Hifdh',
    text: t('higaad'), icon: SpellCheck, path: '/admin/modules/higaad/create',
    subItems: [
      { text: t('add'), path: '/admin/modules/higaad/create', icon: PlusCircle },
      { text: t('classReport'), path: '/admin/modules/higaad/class-report', icon: ClipboardList },
      { text: t('studentReport'), path: '/admin/modules/higaad/student-report', icon: FileText },
    ],
  },
  {
    group: 'Quran & Hifdh',
    text: t('subcis'), icon: Layers, path: '/admin/modules/subcis/create',
    subItems: [
      { text: t('add'), path: '/admin/modules/subcis/create', icon: PlusCircle },
      { text: t('halaqas'), path: '/admin/modules/subcis/halaqas', icon: Layers },
      { text: t('classReport'), path: '/admin/modules/subcis/class-report', icon: ClipboardList },
      { text: t('studentReport'), path: '/admin/modules/subcis/student-report', icon: FileText },
    ],
  },
  {
    group: 'Quran & Hifdh',
    text: t('tahdiid'), icon: Target, path: '/admin/modules/tahdiid/create',
    subItems: [
      { text: t('add'), path: '/admin/modules/tahdiid/create', icon: PlusCircle },
      { text: t('classReport'), path: '/admin/modules/tahdiid/class-report', icon: ClipboardList },
      { text: t('studentReport'), path: '/admin/modules/tahdiid/student-report', icon: FileText },
    ],
  },
  {
    group: 'Quran & Hifdh',
    text: t('tahdiidHingaad'), icon: Target, path: '/admin/modules/higaad-tahdiid/create',
    subItems: [
      { text: t('add'), path: '/admin/modules/higaad-tahdiid/create', icon: PlusCircle },
    ],
  },

  // Assessments
  {
    group: 'Assessments',
    text: t('examsModule'), icon: FileText, path: '/exams', adminOnly: true,
    subItems: [
      { text: t('examsList'), path: '/exams', icon: FileText, adminOnly: true },
      { text: t('classExamReport'), path: '/exams/class-report', icon: ClipboardList, adminOnly: true },
      { text: t('studentExamReport'), path: '/exams/student-report', icon: FileText, adminOnly: true },
      { text: t('examFormats'), path: '/exams/formats', icon: Settings, adminOnly: true },
    ],
  },
  {
    group: 'Assessments',
    text: t('monthlyExams'), icon: ClipboardCheck, path: '/monthly-exams', adminOnly: true,
    subItems: [
      { text: t('monthlyExams'), path: '/monthly-exams', icon: ClipboardList, adminOnly: true },
      { text: t('monthlyExamClassReport'), path: '/monthly-exams/reports/class', icon: ClipboardList, adminOnly: true },
      { text: t('monthlyExamStudentReport'), path: '/monthly-exams/reports/student', icon: FileText, adminOnly: true },
      { text: t('monthlyExamGrading'), path: '/monthly-exams/grading', icon: Settings, adminOnly: true },
    ],
  },
  {
    group: 'Assessments',
    text: t('subjects'), icon: BookKey, path: '/AllSubjects', adminOnly: true,
    subItems: [
      { text: t('allSubjects'), path: '/AllSubjects', icon: BookOpen },
      { text: t('addSubject'), path: '/AddSubjects', icon: PlusCircle },
      { text: t('subjectRegistration'), path: '/subject-registration', icon: Users },
    ],
  },

  // Care
  {
    group: 'Care',
    text: t('studentHealth'), icon: User2, path: '/studentHealth',
    subItems: [
      { text: t('healthInfo'), path: '/studentHealth', icon: HeartPulse },
      { text: t('examInfo'), path: '/studentExams', icon: BookCheck },
    ],
  },

  // Operations
  {
    group: 'Operations',
    text: t('attendance'), icon: ClipboardCheck, path: '/admin/modules/attendance/create',
    subItems: [
      { text: t('add'), path: '/admin/modules/attendance/create', icon: PlusCircle },
      { text: t('classReport'), path: '/admin/modules/attendance/class-report', icon: ClipboardList },
      { text: t('studentReport'), path: '/admin/modules/attendance/student-report', icon: FileText },
    ],
  },
  {
    group: 'Operations',
    text: t('discipline'), icon: ShieldAlert, path: '/admin/modules/discipline/create', adminOnly: true,
    subItems: [
      { text: t('add'), path: '/admin/modules/discipline/create', icon: PlusCircle },
      { text: t('classReport'), path: '/admin/modules/discipline/class-report', icon: ClipboardList },
      { text: t('studentReport'), path: '/admin/modules/discipline/student-report', icon: FileText },
    ],
  },
  { group: 'Operations', text: t('activities'), icon: CalendarDays, path: '/admin/modules/activities', adminOnly: true },

  // Finance
  {
    group: 'Finance',
    text: t('feeManagement'), icon: DollarSign, path: '/student-fees', adminOnly: true,
    subItems: [
      { text: t('sfLacagQabashoTitle'), path: '/student-fees/collection', icon: DollarSign },
      { text: t('sfWarbixintaArdaydaTitle'), path: '/student-fees/student-report', icon: User2 },
      { text: t('sfWarbixintaLacagahaTitle'), path: '/student-fees/financial-report', icon: ClipboardList },
      { text: t('sfXasuustaBallamahaTitle'), path: '/student-fees/appointments', icon: CalendarDays },
    ],
  },
  {
    group: 'Finance',
    text: t('finance'), icon: DollarSign, path: '/finance', adminOnly: true,
    subItems: [
      { text: t('financeOverview'), path: '/finance', icon: DollarSign, adminOnly: true },
      { text: t('currency'), path: '/finance/currency', icon: DollarSign, adminOnly: true },
      { text: t('expenses'), path: '/finance/expenses', icon: Wallet, adminOnly: true },
    ],
  },

  // Administration
  {
    group: 'Administration',
    text: t('userManagement'), icon: UserCog, path: '/users', adminOnly: true,
    subItems: [
      { text: t('allUsers'), path: '/getAllUsers', icon: Users },
      { text: t('addUser'), path: '/signup', icon: PlusCircle },
    ],
  },
  { group: 'Administration', text: t('fasaxyo'), icon: CalendarDays, path: '/holidays', adminOnly: true },
  { group: 'Administration', text: t('settings'), icon: Settings, path: '/settings', adminOnly: true },

  // Reports & Tasks (bottom above profile footer)
  { group: 'Reports & Tasks', text: t('reports'), icon: ClipboardList, path: '/admin/dashboard-reports', adminOnly: true },
  { group: 'Reports & Tasks', text: t('tasks'), icon: ListTodo, path: '/tasks/plans', adminOnly: true },
];

/* Full-bleed page paths — no side padding around children */
const isFullBleedPath = (pathname) =>
  pathname === '/dashboard' ||
  pathname === '/admin/dashboard-reports' ||
  pathname.startsWith('/admin/reports') ||
  pathname.startsWith('/tasks') ||
  pathname === '/settings' ||
  pathname.startsWith('/settings/') ||
  /* Full-bleed student pages */
  pathname === '/getAllStudents' ||
  pathname === '/createMultipleStudents' ||
  pathname === '/deactivatedStudents' ||
  pathname === '/createStudent' ||
  pathname.startsWith('/editStudent') ||
  pathname === '/transferStudents';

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
    if (!document.getElementById('inter-font')) {
      const link = document.createElement('link');
      link.id = 'inter-font';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Amiri:wght@400;700&display=swap';
      document.head.appendChild(link);
    }
    if (!document.getElementById('qa-minimal-theme')) {
      const style = document.createElement('style');
      style.id = 'qa-minimal-theme';
      style.textContent = `
        .font-fredoka, .font-fredoka * {
          font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
        }
        .font-fredoka input, .font-fredoka textarea, .font-fredoka select, .font-fredoka button {
          font-family: inherit; font-size: inherit; line-height: inherit; letter-spacing: inherit;
        }
        .font-fredoka input::placeholder, .font-fredoka textarea::placeholder { font-family: inherit; color: #B8B1C7; opacity: 1; }
        html, body { overflow-x: hidden; }
        .sidebar-anim { will-change: width; contain: layout paint style; }
        .sidebar-item { transition: background-color 160ms ease, color 160ms ease; }
        @keyframes f-pop { 0% { transform: scale(.98); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
        .f-pop { animation: f-pop .2s ease-out both; }
        @media (prefers-reduced-motion: reduce) { .f-pop { animation: none !important; } }

        /* Brand text gradient — larger Quranic Academy name */
        .qa-brand-gradient {
          background: linear-gradient(135deg, #6D4AA8 0%, #9F7AE0 50%, #B68FE0 100%);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }
      `;
      document.head.appendChild(style);
    }
  }, []);
}

const greetingFor = (hour, t) =>
  hour < 12 ? t('morning') : hour < 18 ? t('afternoon') : t('evening');

function LiveClock({ language }) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const locale = language === 'ar' ? 'ar' : language === 'so' ? 'so-SO' : 'en-US';
  const time = now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const date = now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="flex items-center gap-2 rounded-lg border border-[#E9E4F2] bg-white px-3 py-1.5">
      <Clock className="h-4 w-4 text-[#6D4AA8]" aria-hidden="true" />
      <div className="leading-tight">
        <p className="text-sm font-semibold tabular-nums text-[#1F1B2E]">{time}</p>
        <p className="hidden text-[11px] text-[#6E6782] md:block">{date}</p>
      </div>
    </div>
  );
}

function TeacherNotice({ onClose, role, username, t }) {
  const message =
    role === 'teacher' ? t('macalinNotice')
      : role === 'admin' ? t('maamuleNotice')
        : '';
  if (!message) return null;

  return (
    <div className="relative flex items-center gap-3 rounded-lg border border-[#E9E4F2] bg-white px-4 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#F3EFFA] text-[#6D4AA8]">
        <Sparkles className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-[#6E6782]">
          {greetingFor(new Date().getHours(), t)}{username ? `, ${username}` : ''}
        </p>
        <p className="text-sm font-semibold text-[#1F1B2E]">{message}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t('closeNotice')}
        className="rounded-md p-1.5 text-[#6E6782] transition-colors hover:bg-[#F3EFFA] hover:text-[#6D4AA8]"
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
      : `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.username || 'User')}&background=EDE7F8&color=6D4AA8`;

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="relative flex h-full flex-col bg-white">
      {/* Brand — larger, gradient text */}
      <div className={`flex h-20 shrink-0 items-center border-b border-[#E9E4F2] ${collapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
        <div className="flex items-center gap-3">
          <img
            src="/quranic-academy-logo.png"
            alt={t('appName')}
            className="h-11 w-11 shrink-0 rounded-xl object-contain shadow-sm ring-1 ring-[#E9E4F2]"
          />
          {!collapsed && (
            <div className="flex flex-col leading-none">
              <span
                className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#6E6782]"
                style={{ fontFamily: ARABIC_FONT }}
              >
                QURANIC
              </span>
              <span
                className="qa-brand-gradient mt-0.5 text-xl font-extrabold leading-tight tracking-tight"
                style={{ fontFamily: ARABIC_FONT }}
              >
                ACADEMY
              </span>
            </div>
          )}
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="rounded-md p-2 text-[#6E6782] transition-colors hover:bg-[#F3EFFA] hover:text-[#6D4AA8] lg:hidden"
            aria-label={t('sidebarClose')}
          >
            <X className="h-5 w-5" />
          </button>
        )}
        {!collapsed && onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            className="hidden rounded-md p-1.5 text-[#6E6782] transition-colors hover:bg-[#F3EFFA] hover:text-[#6D4AA8] lg:inline-flex"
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
          className="mx-auto my-1 hidden rounded-md p-1.5 text-[#6E6782] transition-colors hover:bg-[#F3EFFA] hover:text-[#6D4AA8] lg:inline-flex"
          aria-label={t('sidebarExpand')}
          title={t('sidebarExpand')}
        >
          <PanelLeftOpen className="h-4 w-4" />
        </button>
      )}

      {/* Navigation */}
      <nav className={`flex-1 space-y-0.5 overflow-y-auto py-3 ${collapsed ? 'px-2' : 'px-2.5'}`}>
        {items.map((item, index) => {
          const Icon = item.icon;
          const hasSub = item.subItems?.length > 0;
          const isActive = pathname.startsWith(item.path) || item.subItems?.some((sub) => pathname === sub.path);
          const isOpen = activeParent === item.text;
          const showGroupHeader = item.group && item.group !== items[index - 1]?.group;

          return (
            <div key={item.text}>
              {showGroupHeader && (
                collapsed ? (
                  index > 0 && <div className="my-2 border-t border-[#E9E4F2]" aria-hidden="true" />
                ) : (
                  <p className={`px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#6E6782]/80 ${index > 0 ? 'mt-4' : 'mt-0.5'}`}>
                    {item.group}
                  </p>
                )
              )}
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
                className={`sidebar-item group flex w-full items-center rounded-md text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AA8] ${
                  collapsed ? 'justify-center py-2' : 'gap-2.5 px-2 py-2 text-sm'
                } ${
                  isActive
                    ? 'bg-[#EDE7F8] font-medium text-[#6D4AA8]'
                    : 'text-[#1F1B2E] hover:bg-[#F3EFFA]'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#6D4AA8]' : 'text-[#6E6782] group-hover:text-[#6D4AA8]'}`} aria-hidden="true" />
                {!collapsed && <span className="flex-1 truncate whitespace-nowrap">{item.text}</span>}
                {!collapsed && hasSub && (
                  <ChevronDown
                    className={`ml-auto h-4 w-4 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180 text-[#6D4AA8]' : 'text-[#B8B1C7]'}`}
                    aria-hidden="true"
                  />
                )}
              </button>

              {hasSub && isOpen && !collapsed && (
                <div className="ml-4 mt-1 space-y-0.5 border-l border-[#E9E4F2] pl-3">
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
                        className={`sidebar-item flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AA8] ${
                          isSubActive
                            ? 'bg-[#EDE7F8] font-medium text-[#6D4AA8]'
                            : 'text-[#6E6782] hover:bg-[#F3EFFA] hover:text-[#6D4AA8]'
                        }`}
                      >
                        <SubIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate whitespace-nowrap">{sub.text}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Profile */}
      <div className="shrink-0 border-t border-[#E9E4F2] p-2">
        <div className={`flex items-center rounded-md ${collapsed ? 'justify-center p-1.5' : 'gap-2.5 p-2'}`}>
          <div className="relative" title={collapsed ? user?.username : undefined}>
            <img src={profileImage} alt={user?.username || 'User profile'} className="h-8 w-8 shrink-0 rounded-full object-cover" />
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#6D4AA8] ring-2 ring-white" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-[#1F1B2E]">{user?.username || ''}</p>
              <p className="truncate text-[11px] text-[#6E6782]">{localizedRole(user?.role, t)}</p>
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
    try { return localStorage.getItem('sidebar-collapsed') === '1'; } catch { return false; }
  });
  const setSidebarCollapsed = (value) => {
    setCollapsed(value);
    try { localStorage.setItem('sidebar-collapsed', value ? '1' : '0'); } catch { /* storage unavailable */ }
  };
  const [profileForm, setProfileForm] = useState({
    username: '', email: '', fullName: '', phone: '', gender: '', preferredLanguage: '', profilePicture: '',
  });

  const navigate = useNavigate();
  const location = useLocation();
  const { user: legacyUser, logout, isAuthenticated: legacyAuthenticated, updateOwnProfile, isLoggingOut } = useAuthStore();
  const platformUser = usePlatformAuthStore((s) => s.user);
  const isAuthenticated = legacyAuthenticated || !!platformUser;
  const user = legacyUser || platformUser;
  const { t, language, setLanguage } = useTeacherLanguage();
  const isArabic = language === 'ar';
  const isTeacherPanel = user?.role === 'teacher';
  const isDisciplinePage = isTeacherPanel && location.pathname.startsWith('/teacher/discipline');
  const isFullBleed = !isTeacherPanel && isFullBleedPath(location.pathname);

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
    if (childrenContainerRef.current) childrenContainerRef.current.scrollTop = 0;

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
    // Hygiene: tell the service worker to clear all caches so a subsequent account
    // on this same device never inherits cached files from this account.
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CACHE_ON_LOGOUT' });
      }
    } catch {
      // Service worker messaging is best-effort; logout still proceeds.
    }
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
      : `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.username || 'User')}&background=EDE7F8&color=6D4AA8`;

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

  const inputClass = 'w-full rounded-md border border-[#E9E4F2] bg-white px-3 py-2 text-sm text-[#1F1B2E] outline-none transition-colors focus:border-[#6D4AA8] focus:ring-2 focus:ring-[#6D4AA8]/15';

  const showNotice = showTeacherNotice && user && ['admin'].includes(user.role);

  return (
    <div
      className="font-fredoka relative flex h-screen w-full bg-[#F7F5FA] antialiased"
      style={{ '--ui-focus-border': T.focusBorder, '--ui-focus-ring': T.focusRing }}
      aria-busy={isLoggingOut}
    >
      {isLoggingOut && (
        <div role="status" aria-live="polite" className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-3 bg-[#1F1B2E]/70">
          <Loader2 className="h-8 w-8 animate-spin text-white" aria-hidden="true" />
          <p className="text-sm font-medium text-white">{t('signingOut2')}</p>
          <p className="text-xs text-white/70">{t('signingOutWait')}</p>
        </div>
      )}

      {/* Mobile menu button */}
      {!isTeacherPanel && !sidebarOpen && (
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label={t('openMenu')}
          className={`fixed ${isArabic ? 'right-3' : 'left-3'} top-3 z-40 flex h-10 w-10 items-center justify-center rounded-md border border-[#E9E4F2] bg-white text-[#6D4AA8] shadow-sm transition-colors hover:bg-[#F3EFFA] lg:hidden`}
        >
          <Menu className="h-5 w-5" />
        </button>
      )}

      {/* Mobile sidebar */}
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
            <div ref={ref} className={`sidebar-anim fixed inset-y-0 ${isArabic ? 'right-0' : 'left-0'} z-50 w-64 border-r border-[#E9E4F2] bg-white shadow-lg lg:hidden`}>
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
        <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-40 bg-[#1F1B2E]/30 lg:hidden" />
      )}

      {/* Desktop sidebar */}
      {!isTeacherPanel && (
        <aside
          className={`sidebar-anim fixed inset-y-0 ${isArabic ? 'right-0' : 'left-0'} z-30 hidden border-r border-[#E9E4F2] bg-white transition-[width] duration-200 ease-out lg:block ${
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
        {/* Profile edit modal */}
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
            <div ref={ref} className="font-fredoka fixed inset-0 z-50 flex items-end justify-center bg-[#1F1B2E]/40 p-0 sm:items-center sm:p-4">
              <div className="w-full max-w-md overflow-hidden rounded-t-2xl bg-white shadow-xl ring-1 ring-[#E9E4F2] sm:rounded-2xl">
                <div className="flex items-center justify-between border-b border-[#E9E4F2] px-6 py-4">
                  <div>
                    <h3 className="text-lg font-semibold text-[#1F1B2E]">{t('editProfile')}</h3>
                    <p className="text-sm text-[#6E6782]">{t('profileDescription')}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsProfileEditOpen(false)}
                    aria-label={t('closeLabel')}
                    className="rounded-md p-2 text-[#6E6782] transition-colors hover:bg-[#F3EFFA] hover:text-[#6D4AA8]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleProfileSave} className="space-y-4 px-6 py-5">
                  <div className="flex flex-col items-center gap-3">
                    <div className="relative">
                      <img
                        src={
                          profileForm.profilePicture && profileForm.profilePicture !== 'lama keenin sawir'
                            ? profileForm.profilePicture
                            : `https://ui-avatars.com/api/?name=${encodeURIComponent(profileForm.username || user?.username || 'User')}&background=EDE7F8&color=6D4AA8`
                        }
                        alt={t('profilePreview')}
                        className="h-20 w-20 rounded-full object-cover ring-2 ring-[#E9E4F2]"
                      />
                      <label className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E9E4F2] bg-white text-[#6D4AA8] shadow-sm transition-colors hover:bg-[#F3EFFA]">
                        <Camera className="h-4 w-4" />
                        <input type="file" accept="image/*" className="hidden" onChange={handleProfileImageChange} />
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#1F1B2E]">{t('usernameLabel3')}</label>
                    <input type="text" value={profileForm.username} onChange={(e) => setProfileForm((prev) => ({ ...prev, username: e.target.value }))} className={inputClass} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#1F1B2E]">{t('emailLabel3')}</label>
                    <input type="email" value={profileForm.email} onChange={(e) => setProfileForm((prev) => ({ ...prev, email: e.target.value }))} className={inputClass} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#1F1B2E]">{t('fullNameLabel')}</label>
                    <input type="text" value={profileForm.fullName} onChange={(e) => setProfileForm((prev) => ({ ...prev, fullName: e.target.value }))} className={inputClass} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#1F1B2E]">{t('phone')}</label>
                    <input type="tel" value={profileForm.phone} onChange={(e) => setProfileForm((prev) => ({ ...prev, phone: e.target.value }))} className={inputClass} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#1F1B2E]">{t('preferredLanguage')}</label>
                    <select value={profileForm.preferredLanguage} onChange={(e) => setProfileForm((prev) => ({ ...prev, preferredLanguage: e.target.value }))} className={inputClass}>
                      <option value="en">English</option>
                      <option value="so">Soomaali</option>
                      <option value="ar">العربية</option>
                    </select>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsProfileEditOpen(false)}
                      className="rounded-md border border-[#E9E4F2] bg-white px-4 py-2 text-sm font-medium text-[#1F1B2E] transition-colors hover:bg-[#F3EFFA]"
                    >
                      {t('cancelBtn')}
                    </button>
                    <button
                      type="submit"
                      className="rounded-md bg-[#6D4AA8] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#5A3C8E]"
                    >
                      {t('saveChanges')}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </Transition>

        {/* Top bar */}
        <header className="relative z-20 flex h-16 shrink-0 items-center justify-between border-b border-[#E9E4F2] bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {isTeacherPanel && location.pathname !== '/teacher/dashboard' && (
              <button
                type="button"
                onClick={() => navigate('/teacher/dashboard')}
                className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-[#6D4AA8] transition-colors hover:bg-[#F3EFFA]"
              >
                <Home className="h-5 w-5" aria-hidden="true" />
                <span className="hidden sm:inline">{t('returnPanel')}</span>
              </button>
            )}

            <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#F3EFFA] text-[#6D4AA8] sm:flex">
              <HeaderIcon className="h-5 w-5" aria-hidden="true" />
            </span>

            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold text-[#1F1B2E]">
                {isTeacherPanel
                  ? teacherPageTitles[location.pathname] || t('teacherPanel')
                  : currentItem?.text || t('dashboard')}
              </h1>
              {!isTeacherPanel && currentSub && (
                <p className="flex items-center gap-1 truncate text-xs text-[#6E6782]">
                  <span>{currentItem.text}</span>
                  <ChevronRight className="h-3 w-3" aria-hidden="true" />
                  <span className="font-medium text-[#6D4AA8]">{currentSub.text}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <LiveClock language={language} />

            <button
              disabled
              className="hidden items-center gap-2 rounded-md border border-[#E9E4F2] bg-white px-3 py-1.5 text-xs font-medium text-[#6E6782] sm:flex"
              aria-label={t('currentLanguage')}
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="capitalize">
                {language === 'en' ? 'English' : language === 'so' ? 'Soomaali' : 'العربية'}
              </span>
            </button>

            <div className="relative" ref={notificationsRef}>
              <button
                onClick={() => { setNotificationsOpen(!notificationsOpen); setProfileDropdownOpen(false); }}
                className="relative rounded-md border border-[#E9E4F2] bg-white p-2 text-[#6E6782] transition-colors hover:bg-[#F3EFFA] hover:text-[#6D4AA8]"
                aria-label={t('notifications')}
              >
                <Bell className="h-5 w-5" aria-hidden="true" />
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
                  <div ref={ref} className="absolute right-0 z-50 mt-2 w-80 origin-top-right overflow-hidden rounded-lg border border-[#E9E4F2] bg-white shadow-lg">
                    <div className="border-b border-[#E9E4F2] px-4 py-3">
                      <span className="text-sm font-semibold text-[#1F1B2E]">{t('notifications')}</span>
                    </div>
                    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F3EFFA] text-[#6D4AA8]">
                        <Bell className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <p className="text-sm font-medium text-[#1F1B2E]">{t('noNotifications')}</p>
                      <p className="text-xs text-[#6E6782]">{t('notificationsDesc')}</p>
                    </div>
                  </div>
                )}
              </Transition>
            </div>

            <div className="hidden h-6 w-px bg-[#E9E4F2] sm:block" />

            <div className="relative" ref={profileRef}>
              <button
                className="flex items-center gap-2 rounded-md py-1 pl-1 pr-2 transition-colors hover:bg-[#F3EFFA]"
                onClick={() => { setProfileDropdownOpen(!profileDropdownOpen); setNotificationsOpen(false); }}
              >
                <img src={profileImage} alt={user?.username || 'User profile'} className="h-8 w-8 rounded-full object-cover" />
                <div className="hidden text-left sm:block">
                  <p className="text-sm font-medium leading-tight text-[#1F1B2E]">{user?.username || ''}</p>
                  <p className="text-[11px] leading-tight text-[#6E6782]">{localizedRole(user?.role, t)}</p>
                </div>
                <ChevronDown className={`h-4 w-4 text-[#B8B1C7] transition-transform duration-200 ${profileDropdownOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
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
                  <div ref={ref} className="absolute right-0 z-50 mt-2 w-72 origin-top-right overflow-hidden rounded-lg border border-[#E9E4F2] bg-white shadow-lg">
                    <div className="flex items-center gap-3 border-b border-[#E9E4F2] px-4 py-4">
                      <img src={profileImage} alt={user?.username || 'User profile'} className="h-10 w-10 shrink-0 rounded-full object-cover" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#1F1B2E]">{user?.username || ''}</p>
                        <p className="truncate text-xs text-[#6E6782]">{user?.email || ''}</p>
                        <span className="mt-1 inline-block rounded bg-[#EDE7F8] px-2 py-0.5 text-[11px] font-medium text-[#6D4AA8]">
                          {localizedRole(user?.role, t)}
                        </span>
                      </div>
                    </div>

                    <div className="p-1.5">
                      <button
                        onClick={() => {
                          setProfileForm({
                            username: user?.username || '',
                            email: user?.email || '',
                            profilePicture: user?.profilePicture || '',
                          });
                          setIsProfileEditOpen(true);
                        }}
                        className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-[#1F1B2E] transition-colors hover:bg-[#F3EFFA] hover:text-[#6D4AA8]"
                      >
                        <UserCog className="h-4 w-4 text-[#6E6782]" aria-hidden="true" />
                        {t('editProfile')}
                      </button>
                      <button
                        onClick={handleLogout}
                        disabled={isLoggingOut}
                        className="mt-0.5 flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-[#1F1B2E] transition-colors hover:bg-[#F3EFFA] hover:text-[#6D4AA8] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isLoggingOut ? <Loader2 className="h-4 w-4 animate-spin text-[#6E6782]" /> : <LogOut className="h-4 w-4 text-[#6E6782]" aria-hidden="true" />}
                        {isLoggingOut ? t('signingOut') : t('exit')}
                      </button>
                    </div>
                  </div>
                )}
              </Transition>
            </div>
          </div>
        </header>

        {/* Main content */}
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

            {/* Footer */}
            <footer className={`mt-8 w-full ${isTeacherPanel || isFullBleed ? 'px-4 pb-4' : 'px-2 pb-2'} pt-4 text-center`}>
              <div className="mx-auto mb-3 h-px w-full bg-[#E9E4F2]" />
              <p className="text-xs font-medium text-[#6E6782]">
                © 2026 All rights reserved by QuranicAcademy.org
              </p>
            </footer>
          </main>
        </div>
      </div>
    </div>
  );
}

export default DashboardLayout;