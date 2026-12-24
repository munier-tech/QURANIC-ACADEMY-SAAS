import { useEffect, useState } from 'react';
import { Search, RotateCcw, UserSearch, GraduationCap } from 'lucide-react';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { useSubjectStore } from '../../store/subjectsStore';
import useStudentsStore from '../../store/studentsStore';
import useExamModuleStore from '../../store/examModuleStore';
import RecordExportActions from '../common/RecordExportActions';

/* ----------------------------- shared styles ----------------------------- */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6';
const labelCls = 'mb-1.5 block text-sm font-semibold text-slate-700';
const inputCls =
  'w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm';
const thCls = 'whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500';

export default function StudentExamReport() {
  const { t } = useTeacherLanguage();
  const { subjects, getAllSubjects, academicYears, fetchAcademicYears } = useSubjectStore();
  const { students, fetchStudents } = useStudentsStore();
  const { terms, fetchTerms, fetchExams, exams, studentReport } = useExamModuleStore();

  const [filters, setFilters] = useState({ academicYear: '', term: '', studentId: '', subjectId: '', examId: '', startDate: '', endDate: '' });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getAllSubjects();
    fetchAcademicYears();
    fetchStudents();
    fetchTerms();
    fetchExams();
  }, [getAllSubjects, fetchAcademicYears, fetchStudents, fetchTerms, fetchExams]);

  const set = (key, value) => setFilters((f) => ({ ...f, [key]: value }));

  const run = async () => {
    if (!filters.studentId) return;
    setLoading(true);
    setResult(null);
    try {
      const params = { studentId: filters.studentId };
      if (filters.academicYear) params.academicYear = filters.academicYear;
      if (filters.term) params.term = filters.term;
      if (filters.subjectId) params.subjectId = filters.subjectId;
      if (filters.examId) params.examId = filters.examId;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      const data = await studentReport(params);
      setResult(data);
    } catch (e) {
      setResult({ exams: [], student: null });
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setFilters({ academicYear: '', term: '', studentId: '', subjectId: '', examId: '', startDate: '', endDate: '' });
    setResult(null);
  };

  const rows = result?.exams || [];
  const student = result?.student;

  const exportConfig = rows.length
    ? {
        title: t('studentExamReport'),
        fileName: 'student-exam-report',
        fields: [
          { label: t('student'), value: student?.fullname || '—' },
          { label: 'ID', value: student?.studentId || '—' },
          { label: t('class'), value: student?.class?.name || '—' },
        ],
        dataTable: {
          headers: [t('exam'), t('subject'), t('date'), t('examType'), t('darajada'), t('status')],
          rows: rows.map((r) => [
            r.displayName || r.name || '—',
            r.subjectId?.name || '—',
            r.date ? new Date(r.date).toLocaleDateString() : '—',
            t(`type${(r.type || 'written').charAt(0).toUpperCase() + (r.type || 'written').slice(1)}`) || r.type,
            r.result?.marks ?? (r.result && r.result.status !== 'present' ? t(r.result.status) : '—'),
            t(r.result?.status) || r.result?.status || '—',
          ]),
        },
      }
    : null;

  return (
    <div className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />

        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
            <UserSearch className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              {t('studentExamReport')}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-emerald-100 sm:text-base">{t('studentReportIntro')}</p>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">

          {/* Floating filters card */}
          <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
            <div className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                <UserSearch className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-bold text-slate-900">{t('filters') || 'Filters'}</h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className={labelCls}>{t('academicYear')}</label>
                <select className={inputCls} value={filters.academicYear} onChange={(e) => set('academicYear', e.target.value)}>
                  <option value="">{t('allAcademicYears')}</option>
                  {academicYears.map((y) => <option key={y._id} value={y.name}>{y.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>{t('term')}</label>
                <select className={inputCls} value={filters.term} onChange={(e) => set('term', e.target.value)}>
                  <option value="">{t('allTerms')}</option>
                  {terms.map((term) => <option key={term._id} value={term._id}>{term.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>{t('student')}</label>
                <select className={inputCls} value={filters.studentId} onChange={(e) => set('studentId', e.target.value)}>
                  <option value="">{t('student')}</option>
                  {students.map((s) => <option key={s._id} value={s._id}>{s.fullname}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>{t('subject')}</label>
                <select className={inputCls} value={filters.subjectId} onChange={(e) => set('subjectId', e.target.value)}>
                  <option value="">{t('allSubjects')}</option>
                  {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>{t('exam')}</label>
                <select className={inputCls} value={filters.examId} onChange={(e) => set('examId', e.target.value)}>
                  <option value="">{t('all')}</option>
                  {exams.map((ex) => <option key={ex._id} value={ex._id}>{ex.displayName || ex.name || ex.subjectId?.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>{t('startDate')}</label>
                <input type="date" className={inputCls} value={filters.startDate} onChange={(e) => set('startDate', e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>{t('endDate')}</label>
                <input type="date" className={inputCls} value={filters.endDate} onChange={(e) => set('endDate', e.target.value)} />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                onClick={run}
                disabled={loading}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Search className="h-4 w-4" aria-hidden="true" /> {t('apply')}
              </button>
              <button
                onClick={reset}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-200 px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> {t('reset')}
              </button>
              {exportConfig && (
                <div className="print:hidden">
                  <RecordExportActions {...exportConfig} showImage={false} generatedLabel={t('print')} />
                </div>
              )}
            </div>
          </section>

          {/* Results */}
          {loading ? (
            <div className={`${cardCls} px-6 py-14 text-center`} role="status">
              <div className="mx-auto flex max-w-xs flex-col items-center gap-3">
                <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-t-2 border-emerald-600" />
                <span className="text-sm font-medium text-slate-600">{t('loading') || '...'}</span>
              </div>
            </div>
          ) : rows.length === 0 ? (
            <div className={`${cardCls} px-6 py-14 text-center`}>
              <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-500 ring-1 ring-emerald-200">
                  <GraduationCap className="h-7 w-7" aria-hidden="true" />
                </span>
                <p className="text-lg font-bold text-slate-900">{t('emptyExams')}</p>
                <p className="text-sm text-slate-600">{t('noResults')}</p>
              </div>
            </div>
          ) : (
            <section className={`${cardCls} overflow-hidden p-0 sm:p-0`}>
              {/* Student banner */}
              {student && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                      <GraduationCap className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900">{student.fullname}</p>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">{student.studentId} · {student.class?.name || '—'}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                    {rows.length} {t('exam')}
                  </span>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="qa-table w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className={thCls}>{t('exam')}</th>
                      <th className={thCls}>{t('subject')}</th>
                      <th className={thCls}>{t('date')}</th>
                      <th className={thCls}>{t('examType')}</th>
                      <th className={thCls}>{t('darajada')}</th>
                      <th className={thCls}>{t('status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => (
                      <tr key={r._id} className="transition hover:bg-emerald-50/40">
                        <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-slate-900">{r.displayName || r.name || '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-700">{r.subjectId?.name || '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-700">{r.date ? new Date(r.date).toLocaleDateString() : '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm">
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                            {t(`type${(r.type || 'written').charAt(0).toUpperCase() + (r.type || 'written').slice(1)}`) || r.type}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm font-bold text-slate-900">
                          {r.result?.marks ?? (r.result && r.result.status !== 'present' ? t(r.result.status) : '—')}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${
                              r.result?.status === 'present'
                                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                : 'bg-rose-50 text-rose-700 ring-rose-200'
                            }`}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                            {t(r.result?.status) || r.result?.status || '—'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}