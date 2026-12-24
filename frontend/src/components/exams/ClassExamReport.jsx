import { useEffect, useMemo, useState } from 'react';
import { Search, RotateCcw, FileBarChart2 } from 'lucide-react';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { useSubjectStore } from '../../store/subjectsStore';
import useClassesStore from '../../store/classesStore';
import useExamModuleStore from '../../store/examModuleStore';
import RecordExportActions from '../common/RecordExportActions';

/* ----------------------------- shared styles ----------------------------- */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6';
const labelCls = 'mb-1.5 block text-sm font-semibold text-slate-700';
const inputCls =
  'w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm';
const thCls = 'whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500';

export default function ClassExamReport() {
  const { t } = useTeacherLanguage();
  const { subjects, getAllSubjects, academicYears, fetchAcademicYears } = useSubjectStore();
  const { classes, fetchClasses } = useClassesStore();
  const { terms, fetchTerms, fetchExams, exams, classReport } = useExamModuleStore();

  const [filters, setFilters] = useState({ academicYear: '', term: '', classId: '', subjectId: '', examId: '', startDate: '', endDate: '' });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getAllSubjects();
    fetchAcademicYears();
    fetchClasses();
    fetchTerms();
    fetchExams();
  }, [getAllSubjects, fetchAcademicYears, fetchClasses, fetchTerms, fetchExams]);

  const set = (key, value) => setFilters((f) => ({ ...f, [key]: value }));

  const run = async () => {
    if (!filters.classId) return;
    setLoading(true);
    setResult(null);
    try {
      const params = { classId: filters.classId };
      if (filters.academicYear) params.academicYear = filters.academicYear;
      if (filters.term) params.term = filters.term;
      if (filters.subjectId) params.subjectId = filters.subjectId;
      if (filters.examId) params.examId = filters.examId;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      const data = await classReport(params);
      setResult(data);
    } catch (e) {
      setResult({ exams: [] });
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setFilters({ academicYear: '', term: '', classId: '', subjectId: '', examId: '', startDate: '', endDate: '' });
    setResult(null);
  };

  const grouped = useMemo(() => {
    const map = new Map();
    (result?.exams || []).forEach((exam) => {
      const key = exam._id;
      if (!map.has(key)) map.set(key, { exam, rows: [] });
      const rows = map.get(key).rows;
      (exam.results || []).forEach((r) => rows.push(r));
    });
    return [...map.values()];
  }, [result]);

  const exportConfig = result && grouped.length
    ? {
        title: t('classExamReport'),
        fileName: 'class-exam-report',
        fields: [
          { label: t('class'), value: classes.find((c) => c._id === filters.classId)?.name || '—' },
          { label: t('academicYear'), value: filters.academicYear || '—' },
          { label: t('term'), value: terms.find((x) => String(x._id) === String(filters.term))?.name || '—' },
          { label: t('subject'), value: subjects.find((s) => s._id === filters.subjectId)?.name || '—' },
        ],
        dataTable: {
          headers: [t('no'), t('student'), t('studentIdLabel') || 'ID', t('darajada'), t('maxGrade'), t('status')],
          rows: grouped.flatMap(({ exam, rows }) =>
            rows.map((r, i) => [
              i + 1,
              r.student?.fullname || '—',
              r.student?.studentId || '—',
              r.marks ?? (r.status !== 'present' ? t(r.status) : '—'),
              r.maxMarks ?? '—',
              t(r.status) || r.status,
            ]),
          ),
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
            <FileBarChart2 className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              {t('classExamReport')}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-emerald-100 sm:text-base">{t('classReportIntro')}</p>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">

          {/* Floating filters card */}
          <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
            <div className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                <FileBarChart2 className="h-4 w-4" aria-hidden="true" />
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
                <label className={labelCls}>{t('class')}</label>
                <select className={inputCls} value={filters.classId} onChange={(e) => set('classId', e.target.value)}>
                  <option value="">{t('allClasses')}</option>
                  {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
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
          ) : grouped.length === 0 ? (
            <div className={`${cardCls} px-6 py-14 text-center`}>
              <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-500 ring-1 ring-emerald-200">
                  <FileBarChart2 className="h-7 w-7" aria-hidden="true" />
                </span>
                <p className="text-lg font-bold text-slate-900">{t('emptyExams')}</p>
                <p className="text-sm text-slate-600">{t('noResults')}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {grouped.map(({ exam, rows }) => (
                <section key={exam._id} className={`${cardCls} overflow-hidden p-0 sm:p-0`}>
                  {/* Exam header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                        <FileBarChart2 className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900">{exam.displayName || exam.name || exam.subjectId?.name}</p>
                        <p className="mt-0.5 text-xs font-medium text-slate-500">
                          {exam.subjectId?.name} · {exam.termName || exam.term?.name || '—'} · {exam.date ? new Date(exam.date).toLocaleDateString() : '—'}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                      {t('totalStudents')}: {rows.length}
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="qa-table w-full text-sm">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className={thCls}>{t('no')}</th>
                          <th className={thCls}>{t('student')}</th>
                          <th className={thCls}>ID</th>
                          <th className={thCls}>{t('darajada')}</th>
                          <th className={thCls}>{t('maxGrade')}</th>
                          <th className={thCls}>{t('status')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rows.map((r, i) => (
                          <tr key={r._id} className="transition hover:bg-emerald-50/40">
                            <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-500">{i + 1}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-slate-900">{r.student?.fullname || '—'}</td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">{r.student?.studentId || '—'}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-sm font-bold text-slate-900">{r.marks ?? (r.status !== 'present' ? t(r.status) : '—')}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-700">{r.maxMarks ?? '—'}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-sm">
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                {t(r.status) || r.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}