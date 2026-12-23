import { ArrowLeft, ArrowRight, CalendarDays, ClipboardList, FileText, LogOut, Plus } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';

const moduleLinks = {
  attendance: [
    ['create', '/teacher/attendance/create'],
    ['classReport', '/teacher/attendance/class-report'],
    ['studentReport', '/teacher/attendance/student-report'],
  ],
  exams: [
    ['create', '/teacher/exams/create'],
    ['classReport', '/teacher/exams/class-report'],
    ['studentReport', '/teacher/exams/student-report'],
  ],
  monthlyExams: [
    ['create', '/teacher/monthly-exams'],
    ['classReport', '/teacher/monthly-exams/reports/class'],
    ['studentReport', '/teacher/monthly-exams/reports/student'],
  ],
  dailyQuran: [
    ['create', '/teacher/daily-quran/create'],
    ['classReport', '/teacher/daily-quran/class-report'],
    ['studentReport', '/teacher/daily-quran/student-report'],
  ],
  subcis: [
    ['create', '/teacher/subcis/create'],
    ['halaqas', '/teacher/subcis/halaqas'],
    ['classReport', '/teacher/subcis/class-report'],
    ['studentReport', '/teacher/subcis/student-report'],
  ],
  higaad: [
    ['create', '/teacher/higaad/create'],
    ['classReport', '/teacher/higaad/class-report'],
    ['studentReport', '/teacher/higaad/student-report'],
  ],
  higaadTahdiid: [
    ['create', '/teacher/higaad/tahdiid'],
  ],
  tahdiid: [
    ['create', '/teacher/tahdiid/create'],
    ['classReport', '/teacher/tahdiid/class-report'],
    ['studentReport', '/teacher/tahdiid/student-report'],
  ],
  discipline: [
    ['create', '/teacher/discipline/create'],
    ['classReport', '/teacher/discipline/class-report'],
    ['studentReport', '/teacher/discipline/student-report'],
  ],
  profile: [
    ['profile', '/teacher/profile#profile'],
    ['changePassword', '/teacher/profile#password'],
    ['language', '/teacher/profile#language'],
  ],
  activity: [
    ['activityManagement', '/teacher/activities'],
  ],
};

const MobileBottomNavigation = ({ moduleKey, items, pathname, t }) => {
  if (items.length < 2) return null;
  return (
    <nav
      aria-label={`${t(moduleKey)} ${t('actions')}`}
      className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 px-2 pt-2 shadow-[0_-8px_24px_rgba(15,23,42,0.12)] backdrop-blur-lg pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className={`mx-auto grid max-w-xl ${items.length === 2 ? 'grid-cols-2' : 'grid-cols-4'} gap-1`}>
        {items.map(({ label, to, Icon }) => {
          const active = label !== 'exit' && pathname === to;
          return (
            <Link
              key={label}
              to={to}
              aria-current={active ? 'page' : undefined}
              aria-label={t(label)}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-[11px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${active ? 'bg-emerald-100 text-emerald-900 ring-1 ring-emerald-200' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="max-w-full truncate">{t(label)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

const TeacherWorkspaceLayout = ({ moduleKey, activeAction, children }) => {
  const { t, language } = useTeacherLanguage();
  const { pathname } = useLocation();
  const links = moduleLinks[moduleKey] || [];
  const mobileLinks = moduleKey === 'higaadTahdiid'
    ? [
      ...links,
      ['classReport', '/teacher/higaad/class-report'],
      ['studentReport', '/teacher/higaad/student-report'],
    ]
    : links;
  const mobileItems = moduleKey === 'activity'
    ? [
      { label: 'activityManagement', to: '/teacher/activities', Icon: CalendarDays },
      { label: 'exit', to: '/teacher/dashboard', Icon: LogOut },
    ]
    : [
      { label: 'create', to: mobileLinks.find(([label]) => label === 'create')?.[1], Icon: Plus },
      { label: 'classReport', to: mobileLinks.find(([label]) => label === 'classReport')?.[1], Icon: ClipboardList },
      { label: 'studentReport', to: mobileLinks.find(([label]) => label === 'studentReport')?.[1], Icon: FileText },
      { label: 'exit', to: '/teacher/dashboard', Icon: LogOut },
    ].filter((item) => item.to);

  if (pathname.startsWith('/teacher/discipline')) {
    return (
      <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="min-w-0 w-full pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-0">
        <main className="min-w-0 w-full">{children}</main>
        <MobileBottomNavigation moduleKey={moduleKey} items={mobileItems} pathname={pathname} t={t} />
      </div>
    );
  }

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="grid min-h-full w-full grid-cols-1 items-start gap-3 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:grid-cols-[minmax(220px,18%)_minmax(0,1fr)] lg:pb-0">
      <aside className={`hidden rounded-none border-b border-slate-200 bg-white p-3 shadow-sm lg:sticky lg:top-0 lg:block lg:border-b-0 lg:p-4 ${language === 'ar' ? 'lg:border-l' : 'lg:border-r'}`}>
        <Link
          to="/teacher/dashboard"
          className="mb-4 inline-flex min-h-11 w-full items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <ArrowLeft className={`h-4 w-4 shrink-0 ${language === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
          {t('returnPanel')}
        </Link>

        <h2 className="mb-3 px-2 text-lg font-bold text-slate-900">{t(moduleKey)}</h2>
        <nav aria-label={`${t(moduleKey)} ${t('actions')}`} className="grid grid-cols-2 gap-2 lg:grid-cols-1">
          {links.map(([label, path]) => {
            const active = label === activeAction;
            return (
              <Link
                key={label}
                to={path}
                aria-current={active ? 'page' : undefined}
                className={`group flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  active
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 text-slate-700 hover:border-emerald-200 hover:bg-emerald-50'
                }`}
              >
                {t(label)}
                <ArrowRight className={`h-4 w-4 shrink-0 text-emerald-500 ${language === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
              </Link>
            );
          })}
        </nav>

        <Link
          to="/teacher/dashboard"
          className="mt-3 flex min-h-11 items-center rounded-xl px-3 py-2 text-sm font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          {t('exit')}
        </Link>
      </aside>

      <main className="min-w-0 [&>*]:!max-w-none">{children}</main>

      <MobileBottomNavigation moduleKey={moduleKey} items={mobileItems} pathname={pathname} t={t} />
    </div>
  );
};

export default TeacherWorkspaceLayout;
