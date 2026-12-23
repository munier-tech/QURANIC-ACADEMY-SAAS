import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';

const moduleOptions = {
  attendance: [['attendance', '/teacher/attendance/create']],
  exams: [['exams', '/teacher/exams/create']],
  dailyQuran: [['dailyQuran', '/teacher/daily-quran/create']],
  subcis: [['subcis', '/teacher/subcis/create'], ['halaqas', '/teacher/subcis/halaqas']],
  tahdiid: [['tahdiid', '/teacher/tahdiid/create']],
  discipline: [['discipline', '/teacher/discipline/create']],
};

const allOptions = Object.values(moduleOptions).flat();

const TeacherFloatingCreate = ({ moduleKey }) => {
  const { t } = useTeacherLanguage();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const options = moduleOptions[moduleKey] || allOptions;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${t('create')} ${moduleKey ? t(moduleKey) : ''}`}
        className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xl shadow-emerald-900/25 transition hover:scale-105 hover:bg-emerald-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300"
      >
        <Plus size={27} strokeWidth={2.5} />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="teacher-create-title"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="teacher-create-title" className="text-xl font-bold text-slate-900">
                  {t('create')} {moduleKey ? t(moduleKey) : t('chooseModule')}
                </h2>
                <p className="mt-1 text-sm text-slate-500">{t('chooseAction')}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('cancel')}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X size={20} />
              </button>
            </div>
            <div className="mt-5 grid gap-2">
              {options.map(([key, path]) => (
                <button
                  type="button"
                  key={`${key}-${path}`}
                  onClick={() => {
                    setOpen(false);
                    navigate(path);
                  }}
                  className="flex min-h-12 items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-left font-semibold text-slate-800 transition hover:border-emerald-200 hover:bg-emerald-50"
                >
                  {t(key)}
                  <Plus size={18} className="text-emerald-600" />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-5 min-h-11 w-full rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              {t('cancel')}
            </button>
          </section>
        </div>
      )}
    </>
  );
};

export default TeacherFloatingCreate;
