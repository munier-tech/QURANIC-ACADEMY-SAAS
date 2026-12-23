import { useEffect, useState } from 'react';
import { Search, RotateCcw, UserSearch, GraduationCap } from 'lucide-react';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { useSubjectStore } from '../../store/subjectsStore';
import useStudentsStore from '../../store/studentsStore';
import useExamModuleStore from '../../store/examModuleStore';
import RecordExportActions from '../common/RecordExportActions';

const cardCls = 'rounded-2xl bg-white shadow-sm ring-1 ring-emerald-200';
const inputCls =
  'w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-4 py-2.5 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25';
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900';
const thCls = 'whitespace-nowrap px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-emerald-950';
const tdCls = 'whitespace-nowrap px-4 py-3 text-sm font-medium text-emerald-900';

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
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white">
      <div className="mx-auto w-full max-w-7xl px-3 py-6 sm:px-6">

        {/* Header */}
        <header className="mb-6 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-lg shadow-emerald-700/30">
            <UserSearch className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-emerald-950">{t('studentExamReport')}</h1>
            <p className="text-sm font-medium text-emerald-800">{t('studentReportIntro')}</p>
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
        ) : rows.length === 0 ? (
          <div className={`${cardCls} px-6 py-14 text-center`}>
            <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <GraduationCap className="h-7 w-7" />
              </div>
              <p className="text-lg font-bold text-emerald-950">{t('emptyExams')}</p>
              <p className="text-sm font-medium text-emerald-800">{t('noResults')}</p>
            </div>
          </div>
        ) : (
          <section className={`${cardCls} overflow-hidden`}>
            {/* Student banner */}
            {student && (
              <div className="flex items-center justify-between gap-3 border-b border-emerald-200 bg-emerald-100/60 px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-700 ring-1 ring-emerald-200">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-bold text-emerald-950">{student.fullname}</p>
                    <p className="text-xs font-medium text-emerald-800">{student.studentId} · {student.class?.name || '—'}</p>
                  </div>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-emerald-900 ring-1 ring-emerald-300">
                  {rows.length} {t('exam')}
                </span>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="qa-table w-full">
                <thead className="bg-emerald-50/70">
                  <tr>
                    <th className={thCls}>{t('exam')}</th>
                    <th className={thCls}>{t('subject')}</th>
                    <th className={thCls}>{t('date')}</th>
                    <th className={thCls}>{t('examType')}</th>
                    <th className={thCls}>{t('darajada')}</th>
                    <th className={thCls}>{t('status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100 bg-white">
                  {rows.map((r) => (
                    <tr key={r._id} className="transition hover:bg-emerald-50/70">
                      <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-emerald-950">{r.displayName || r.name || '—'}</td>
                      <td className={tdCls}>{r.subjectId?.name || '—'}</td>
                      <td className={tdCls}>{r.date ? new Date(r.date).toLocaleDateString() : '—'}</td>
                      <td className={tdCls}>
                        <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900">
                          {t(`type${(r.type || 'written').charAt(0).toUpperCase() + (r.type || 'written').slice(1)}`) || r.type}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm font-bold text-emerald-950">
                        {r.result?.marks ?? (r.result && r.result.status !== 'present' ? t(r.result.status) : '—')}
                      </td>
                      <td className={tdCls}>
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${
                          r.result?.status === 'present'
                            ? 'bg-emerald-100 text-emerald-900 ring-emerald-300'
                            : 'bg-rose-100 text-rose-800 ring-rose-300'
                        }`}>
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
    </div>
  );
}