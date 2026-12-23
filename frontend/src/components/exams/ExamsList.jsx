import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlusCircle, RotateCcw, Eye, Upload, Download, Edit3, ClipboardList, BarChart3, FileText, Filter } from 'lucide-react';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { useSubjectStore } from '../../store/subjectsStore';
import useExamModuleStore from '../../store/examModuleStore';
import useAuthStore from '../../store/authStore';
import CreateExamModal from './CreateExamModal';

const cardCls = 'rounded-2xl bg-white shadow-sm ring-1 ring-emerald-200';
const inputCls =
  'w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-4 py-2.5 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25';
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900';
const thCls = 'whitespace-nowrap px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-emerald-950';
const tdCls = 'whitespace-nowrap px-4 py-3 text-sm font-medium text-emerald-900';

const STATUS_TONE = {
  draft: 'bg-emerald-100 text-emerald-900 ring-emerald-300',
  scheduled: 'bg-teal-100 text-teal-800 ring-teal-300',
  'in-progress': 'bg-amber-100 text-amber-900 ring-amber-300',
  completed: 'bg-emerald-200 text-emerald-950 ring-emerald-400',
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
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white">
      <div className="mx-auto w-full max-w-7xl px-3 py-6 sm:px-6">

        {/* Header */}
        <header className="mb-6 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-lg shadow-emerald-700/30">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-emerald-950">{t('examsList')}</h1>
            <p className="text-sm font-medium text-emerald-800">{t('examsIntro')}</p>
          </div>
        </header>

        {/* Filters card */}
        <section className={`${cardCls} mb-5 p-5`}>
          <div className="mb-4 flex items-center gap-2 border-b border-emerald-200 pb-3">
            <Filter className="h-4 w-4 text-emerald-700" />
            <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-950">{t('filters') || 'Filters'}</h2>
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
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
              >
                <RotateCcw className="h-4 w-4" /> {t('reset')}
              </button>
              {isAdmin && (
                <button
                  onClick={() => setShowCreate(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900"
                >
                  <PlusCircle className="h-4 w-4" /> {t('sameeImtixaanCusub')}
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Table card */}
        <section className={`${cardCls} overflow-hidden`}>
          {loading ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex max-w-xs flex-col items-center gap-3">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-300 border-t-emerald-700" />
                <span className="text-sm font-medium text-emerald-900">{t('loading') || '...'}</span>
              </div>
            </div>
          ) : rows.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <FileText className="h-7 w-7" />
                </div>
                <p className="text-lg font-bold text-emerald-950">{t('emptyExams')}</p>
                <p className="text-sm font-medium text-emerald-800">{t('noResults')}</p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="qa-table w-full">
                <thead className="bg-emerald-100/70">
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
                <tbody className="divide-y divide-emerald-100 bg-white">
                  {rows.map((exam, idx) => (
                    <tr key={exam._id} className="transition hover:bg-emerald-50/70">
                      <td className={tdCls}>{idx + 1}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-emerald-950">{exam.subjectId?.name || '—'}</td>
                      <td className={tdCls}>{exam.termName || exam.term?.name || '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm font-bold text-emerald-950">{exam.totalMarks ?? '—'}</td>
                      <td className={tdCls}>{exam.date ? new Date(exam.date).toLocaleDateString() : '—'}</td>
                      <td className={tdCls}>
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${STATUS_TONE[exam.status] || 'bg-emerald-100 text-emerald-900 ring-emerald-300'}`}>
                          <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                          {t(exam.status === 'in-progress' ? 'inProgress' : exam.status) || exam.status}
                        </span>
                      </td>
                      <td className={tdCls}>
                        {isAdmin ? (
                          <button
                            onClick={() => publishExam(exam._id, !exam.published)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ring-1 transition ${
                              exam.published
                                ? 'bg-emerald-100 text-emerald-900 ring-emerald-300 hover:bg-emerald-200'
                                : 'bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {exam.published ? <Download className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5" />}
                            {exam.published ? t('published') : t('unpublished')}
                          </button>
                        ) : '—'}
                      </td>
                      <td className={tdCls}>{exam.blank ?? 0}</td>
                      <td className={tdCls}>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            onClick={() => navigate(`${base}/${exam._id}/marks`)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900 ring-1 ring-emerald-300 transition hover:bg-emerald-200"
                          >
                            <ClipboardList className="h-3.5 w-3.5" /> {t('enterResults')}
                          </button>
                          <button
                            onClick={() => navigate(`${base}/${exam._id}/marks`)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                          >
                            <Eye className="h-3.5 w-3.5" /> {t('view')}
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() => navigate(`${base}/${exam._id}/marks`)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                            >
                              <Edit3 className="h-3.5 w-3.5" /> {t('edit')}
                            </button>
                          )}
                          <button
                            onClick={() => navigate(`${base}/class-report`)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900 ring-1 ring-emerald-300 transition hover:bg-emerald-200"
                          >
                            <BarChart3 className="h-3.5 w-3.5" /> {t('viewReports') || 'Reports'}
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

      {isAdmin && <CreateExamModal open={showCreate} onClose={() => setShowCreate(false)} onCreated={() => fetchExams(filters)} />}
    </div>
  );
}