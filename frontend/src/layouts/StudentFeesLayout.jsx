import { useState } from 'react';
import { useNavigate, useLocation, Outlet, NavLink } from 'react-router-dom';
import { DollarSign, Users, ClipboardList, CalendarDays, ChevronRight } from 'lucide-react';
import { useTeacherLanguage } from '../context/TeacherLanguageContext';

const menuItems = [
  { path: '/student-fees/collection', label: 'sfLacagQabashoTitle', icon: DollarSign },
  { path: '/student-fees/student-report', label: 'sfWarbixintaArdaydaTitle', icon: Users },
  { path: '/student-fees/financial-report', label: 'sfWarbixintaLacagahaTitle', icon: ClipboardList },
  { path: '/student-fees/appointments', label: 'sfXasuustaBallamahaTitle', icon: CalendarDays },
];

export default function StudentFeesLayout() {
  const { t, language } = useTeacherLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const dir = language === 'ar' ? 'rtl' : 'ltr';

  return (
    <div dir={dir} className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-full items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-50"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <ChevronRight className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">
              {t('feeManagement')}
            </h1>
            <p className="truncate text-xs text-slate-500 sm:text-sm">
              {t('sfLacagQabashoTitle')}
            </p>
          </div>
        </div>
        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 px-4 py-3">
            <nav className="flex flex-wrap gap-2" role="tablist" aria-label="Student Fees modules">
              {menuItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`
                  }
                  onClick={() => setMobileOpen(false)}
                  role="tab"
                  aria-selected={location.pathname === item.path}
                >
                  <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {t(item.label)}
                </NavLink>
              ))}
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-full px-3 py-4 sm:px-5 lg:px-8">
        {!mobileOpen && (
          <nav className="hidden lg:flex flex-wrap gap-2 mb-6" role="tablist" aria-label="Student Fees modules">
            {menuItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-gradient-to-r from-emerald-600 to-amber-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 ring-1 ring-slate-200'
                  }`
                }
                role="tab"
                aria-selected={location.pathname === item.path}
              >
                <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t(item.label)}
              </NavLink>
            ))}
          </nav>
        )}

        <Outlet />
      </main>
    </div>
  );
}