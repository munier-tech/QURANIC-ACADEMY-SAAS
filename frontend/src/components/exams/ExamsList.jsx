import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlusCircle, RotateCcw, Eye, Upload, Download, Edit3, ClipboardList, BarChart3, FileText, Filter } from 'lucide-react';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { useSubjectStore } from '../../store/subjectsStore';
import useExamModuleStore from '../../store/examModuleStore';
import useAuthStore from '../../store/authStore';
import CreateExamModal from './CreateExamModal';

/* ----------------------------- shared styles ----------------------------- */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6';
const inputCls =
  'w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm';
const labelCls = 'mb-1.5 block text-sm font-semibold text-slate-700';
const thCls = 'whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500';

const STATUS_TONE = {
  draft: 'bg-slate-100 text-slate-700 ring-slate-200',
  scheduled: 'bg-teal-50 text-teal-700 ring-teal-200',
  'in-progress': 'bg-amber-50 text-amber-800 ring-amber-200',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
};

export default function ExamsList() {
  const { t } = useTeacherLanguage();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin' || user?.role === 'school_owner';
  const base = user?.role === 'teacher' ? '/teacher/exams' : '/exams';
  const { subjects, getAllSubjects, academicYears, fetchAcademicYears } = useSubjectStore();
  const { exams, loading, fetchExams, terms, fetchTerms, publishExam } = useExamModuleStore();

  const [filters, setFilters] = useState({ academicYear: '', term: '', subjectId: '' });
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    getAllSubjects();
    fetchAcademicYears();
    fetchTerms();
  }, [getAllSubjects, fetchAcademicYears, fetchTerms]);

  useEffect(() => {
    fetchExams({
      ...(filters.academicYear && { academicYear: filters.academicYear }),
      ...(filters.term && { term: filters.term }),
      ...(filters.subjectId && { subjectId: filters.subjectId }),
    });
  }, [filters, fetchExams]);

  const set = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  const reset = () => setFilters({ academicYear: '', term: '', subjectId: '' });

  const rows = useMemo(() => exams || [], [exams]);

  return (
    <div className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />

        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
            <FileText className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              {t('examsList')}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-emerald-100 sm:text-base">{t('examsIntro')}</p>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">

          {/* Floating filters card */}
          <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
            <div className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                <Filter className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-bold text-slate-900">{t('filters') || 'Filters'}</h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className={labelCls}>{t('academicYear')}</label>
                <select className={inputCls} value={filters.academicYear} onChange={(e) => set('academicYear', e.target.value)}>
                  <option value="">{t('allAcademicYears')}</option>
                  {academicYears.map((y) => (
                    <option key={y._id} value={y.name}>{y.name}{y.isActive ? ` (${t('active')})` : ''}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>{t('term')}</label>
                <select className={inputCls} value={filters.term} onChange={(e) => set('term', e.target.value)}>
                  <option value="">{t('allTerms')}</option>
                  {terms.map((term) => (
                    <option key={term._id} value={term._id}>{term.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>{t('subject')}</label>
                <select className={inputCls} value={filters.subjectId} onChange={(e) => set('subjectId', e.target.value)}>
                  <option value="">{t('allSubjects')}</option>
                  {subjects.map((s) => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-end gap-2">
                <button
                  onClick={reset}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-200 px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" /> {t('reset')}
                </button>
                {isAdmin && (
                  <button
                    onClick={() => setShowCreate(true)}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-5 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110"
                  >
                    <PlusCircle className="h-4 w-4" aria-hidden="true" /> {t('sameeImtixaanCusub')}
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Table card */}
          <section className={`${cardCls} overflow-hidden p-0 sm:p-0`}>
            {loading ? (
              <div className="px-6 py-14 text-center" role="status">
                <div className="mx-auto flex max-w-xs flex-col items-center gap-3">
                  <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-t-2 border-emerald-600" />
                  <span className="text-sm font-medium text-slate-600">{t('loading') || '...'}</span>
                </div>
              </div>
            ) : rows.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-500 ring-1 ring-emerald-200">
                    <FileText className="h-7 w-7" aria-hidden="true" />
                  </span>
                  <p className="text-lg font-bold text-slate-900">{t('emptyExams')}</p>
                  <p className="text-sm text-slate-600">{t('noResults')}</p>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="qa-table w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className={thCls}>{t('no')}</th>
                      <th className={thCls}>{t('subject')}</th>
                      <th className={thCls}>{t('term')}</th>
                      <th className={thCls}>{t('darajada')}</th>
                      <th className={thCls}>{t('date')}</th>
                      <th className={thCls}>{t('status')}</th>
                      <th className={thCls}>{t('publish')}</th>
                      <th className={thCls}>{t('blank')}</th>
                      <th className={thCls}>{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((exam, idx) => (
                      <tr key={exam._id} className="transition hover:bg-emerald-50/40">
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-500">{idx + 1}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-slate-900">{exam.subjectId?.name || '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-700">{exam.termName || exam.term?.name || '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm font-bold text-slate-900">{exam.totalMarks ?? '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-700">{exam.date ? new Date(exam.date).toLocaleDateString() : '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${STATUS_TONE[exam.status] || 'bg-slate-100 text-slate-700 ring-slate-200'}`}>
                            <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                            {t(exam.status === 'in-progress' ? 'inProgress' : exam.status) || exam.status}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm">
                          {isAdmin ? (
                            <button
                              onClick={() => publishExam(exam._id, !exam.published)}
                              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold ring-1 transition ${
                                exam.published
                                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100'
                                  : 'bg-slate-100 text-slate-600 ring-slate-200 hover:bg-slate-200'
                              }`}
                            >
                              {exam.published ? <Download className="h-3.5 w-3.5" aria-hidden="true" /> : <Upload className="h-3.5 w-3.5" aria-hidden="true" />}
                              {exam.published ? t('published') : t('unpublished')}
                            </button>
                          ) : '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-700">{exam.blank ?? 0}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              onClick={() => navigate(`${base}/${exam._id}/marks`)}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                            >
                              <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" /> {t('enterResults')}
                            </button>
                            <button
                              onClick={() => navigate(`${base}/${exam._id}/marks`)}
                              className="inline-flex items-center gap-1 rounded-xl bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700 ring-1 ring-teal-200 transition hover:bg-teal-100"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" /> {t('view')}
                            </button>
                            {isAdmin && (
                              <button
                                onClick={() => navigate(`${base}/${exam._id}/marks`)}
                                className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-200"
                              >
                                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" /> {t('edit')}
                              </button>
                            )}
                            <button
                              onClick={() => navigate(`${base}/class-report`)}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                            >
                              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" /> {t('viewReports') || 'Reports'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>

      {isAdmin && <CreateExamModal open={showCreate} onClose={() => setShowCreate(false)} onCreated={() => fetchExams(filters)} />}
    </div>
  );
}