import { Link } from 'react-router-dom';
import {
  BookOpenText, CalendarDays, ClipboardCheck, FileText, Layers,
  ShieldAlert, Sparkles, SpellCheck, Target, UserRound, ArrowRight,
} from 'lucide-react';
import { useTeacherLanguage } from '../context/TeacherLanguageContext';
import useAuthStore from '../store/authStore';

const starPattern = () =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const modules = [
  { key: 'attendance', path: '/teacher/attendance/create', Icon: ClipboardCheck, descKey: 'teacherModuleAttendanceDesc' },
  { key: 'exams', path: '/teacher/exams/create', Icon: FileText, descKey: 'teacherModuleExamsDesc' },
  { key: 'monthlyExams', path: '/teacher/monthly-exams', Icon: ClipboardCheck, descKey: 'teacherModuleMonthlyExamsDesc' },
  { key: 'dailyQuran', path: '/teacher/daily-quran/create', Icon: BookOpenText, descKey: 'teacherModuleDailyQuranDesc' },
  { key: 'subcis', path: '/teacher/subcis/create', Icon: Layers, descKey: 'teacherModuleSubcisDesc' },
  { key: 'higaad', path: '/teacher/higaad/create', Icon: SpellCheck, descKey: 'teacherModuleHigaadDesc' },
  { key: 'higaadTahdiid', path: '/teacher/higaad/tahdiid', Icon: Target, descKey: 'teacherModuleHigaadTahdiidDesc' },
  { key: 'tahdiid', path: '/teacher/tahdiid/create', Icon: Target, descKey: 'teacherModuleTahdiidDesc' },
  { key: 'discipline', path: '/teacher/discipline/create', Icon: ShieldAlert, descKey: 'teacherModuleDisciplineDesc' },
  { key: 'activityManagement', path: '/teacher/activities', Icon: CalendarDays, descKey: 'teacherModuleActivityDesc' },
  { key: 'userProfile', path: '/teacher/profile', Icon: UserRound, descKey: 'teacherModuleProfileDesc' },
];

const TeacherDashboard = () => {
  const { t } = useTeacherLanguage();
  const { user } = useAuthStore();

  const tr = (key, fallback) => {
    const value = t(key);
    return value && value !== key ? value : fallback;
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t('morning') : hour < 18 ? t('afternoon') : t('evening');

  return (
    <div className="w-full bg-gradient-to-b from-emerald-50/60 via-white to-white">
      {/* Welcome strip — full bleed, no side margin */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-700 px-5 py-5 text-white shadow-lg shadow-emerald-900/25 ring-1 ring-amber-300/30 mx-2 sm:mx-3 lg:mx-4 mt-2">
        <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: starPattern() }} />
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-amber-300/10 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-emerald-950 shadow-lg shadow-amber-500/30">
            <Sparkles className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-200">
              {greeting}{user?.username ? `, ${user.username}` : ''}
            </p>
            <p className="text-lg font-bold leading-snug sm:text-xl">{t('chooseModule')}</p>
          </div>
        </div>
      </section>

      {/* Module cards — full bleed grid, edge to edge */}
      <main className="grid gap-3 px-2 pb-6 pt-4 sm:gap-4 sm:px-3 lg:px-4 md:grid-cols-2 2xl:grid-cols-3">
        {modules.map(({ key, path, Icon, descKey }) => (
          <Link
            key={key}
            to={path}
            className="group relative flex min-h-[128px] w-full items-start gap-4 overflow-hidden rounded-2xl border border-emerald-200 bg-white p-5 text-left shadow-sm shadow-emerald-900/5 transition duration-200 hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-lg hover:shadow-emerald-900/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rtl:text-right"
          >
            <span className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-500 opacity-0 transition group-hover:opacity-100" />

            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 text-white shadow-md shadow-emerald-700/30">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>

            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold text-emerald-950">{t(key)}</span>
              <span className="mt-1 block text-sm font-medium leading-snug text-emerald-800">
                {t(descKey)}
              </span>
            </span>

            <span className="inline-flex shrink-0 items-center gap-1 self-center rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200 transition group-hover:bg-emerald-100 group-hover:text-emerald-950">
              {tr('open', 'Open')}
              <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </main>
    </div>
  );
};

export default TeacherDashboard;
