import { useEffect, useMemo, useState } from 'react';
import { Search, RotateCcw, FileBarChart2, User, CalendarDays } from 'lucide-react';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { useSubjectStore } from '../../store/subjectsStore';
import useClassesStore from '../../store/classesStore';
import useExamModuleStore from '../../store/examModuleStore';
import RecordExportActions from '../common/RecordExportActions';

const cardCls = 'rounded-2xl bg-white shadow-sm ring-1 ring-emerald-200';
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900';
const inputCls =
  'w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-4 py-2.5 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25';
const thCls = 'whitespace-nowrap px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-emerald-950';
const tdCls = 'whitespace-nowrap px-4 py-3 text-sm font-medium text-emerald-900';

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
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white">
      <div className="mx-auto w-full max-w-7xl px-3 py-6 sm:px-6">

        {/* Header */}
        <header className="mb-6 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-lg shadow-emerald-700/30">
            <FileBarChart2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-emerald-950">{t('classExamReport')}</h1>
            <p className="text-sm font-medium text-emerald-800">{t('classReportIntro')}</p>
          </div>
        </header>

        {/* Filters card */}
        <section className={`${cardCls} mb-5 p-5`}>
          <div className="mb-4 flex items-center gap-2 border-b border-emerald-200 pb-3">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-950">{t('filters') || 'Filters'}</h2>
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

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              onClick={run}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900 disabled:from-emerald-300 disabled:to-emerald-300"
            >
              <Search className="h-4 w-4" /> {t('apply')}
            </button>
            <button
              onClick={reset}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 px-5 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              <RotateCcw className="h-4 w-4" /> {t('reset')}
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
          <div className={`${cardCls} px-6 py-14 text-center`}>
            <div className="mx-auto flex max-w-xs flex-col items-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-300 border-t-emerald-700" />
              <span className="text-sm font-medium text-emerald-900">{t('loading') || '...'}</span>
            </div>
          </div>
        ) : grouped.length === 0 ? (
          <div className={`${cardCls} px-6 py-14 text-center`}>
            <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <FileBarChart2 className="h-7 w-7" />
              </div>
              <p className="text-lg font-bold text-emerald-950">{t('emptyExams')}</p>
              <p className="text-sm font-medium text-emerald-800">{t('noResults')}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {grouped.map(({ exam, rows }) => (
              <section key={exam._id} className={`${cardCls} overflow-hidden`}>
                {/* Exam header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-200 bg-emerald-100/60 px-5 py-3.5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-emerald-700 ring-1 ring-emerald-200">
                      <FileBarChart2 className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-bold text-emerald-950">{exam.displayName || exam.name || exam.subjectId?.name}</p>
                      <p className="text-xs font-medium text-emerald-800">
                        {exam.subjectId?.name} · {exam.termName || exam.term?.name || '—'} · {exam.date ? new Date(exam.date).toLocaleDateString() : '—'}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-emerald-900 ring-1 ring-emerald-300">
                    {t('totalStudents')}: {rows.length}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="qa-table w-full">
                    <thead className="bg-emerald-50/70">
                      <tr>
                        <th className={thCls}>{t('no')}</th>
                        <th className={thCls}>{t('student')}</th>
                        <th className={thCls}>ID</th>
                        <th className={thCls}>{t('darajada')}</th>
                        <th className={thCls}>{t('maxGrade')}</th>
                        <th className={thCls}>{t('status')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-emerald-100 bg-white">
                      {rows.map((r, i) => (
                        <tr key={r._id} className="transition hover:bg-emerald-50/70">
                          <td className={tdCls}>{i + 1}</td>
                          <td className={tdCls}>{r.student?.fullname || '—'}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-emerald-900/80">{r.student?.studentId || '—'}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm font-bold text-emerald-950">{r.marks ?? (r.status !== 'present' ? t(r.status) : '—')}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-emerald-900/80">{r.maxMarks ?? '—'}</td>
                          <td className={tdCls}>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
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
    </div>
  );
}