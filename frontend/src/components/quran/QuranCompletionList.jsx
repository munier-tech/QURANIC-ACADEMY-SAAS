import React, { useState, useEffect } from 'react';
import {
  Search, Filter, User, Download, Eye, Edit as EditIcon, Trash2, Plus, BookOpenCheck, RotateCcw,
} from 'lucide-react';
import axios from '../../config/axios';
import { toast } from 'react-toastify';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import useClassesStore from '../../store/classesStore';
import RecordExportActions from '../common/RecordExportActions';
import QuranCompletionCreateModal from './QuranCompletionCreateModal';

const COMPLETION_TYPES = [
  { value: 'xifdi', labelKey: 'completionTypeXifdi' },
  { value: 'akhris', labelKey: 'completionTypeAkhris' },
  { value: 'labadaba', labelKey: 'completionTypeLabadaba' },
];

const GRADES = [
  { value: 'aad-u-fiican', labelKey: 'gradeAadUFiican' },
  { value: 'fiican', labelKey: 'gradeFiican' },
  { value: 'dhexdhexaad', labelKey: 'gradeDhexdhexaad' },
];

/* ----------------------------- shared styles ----------------------------- */
const cardCls = 'rounded-2xl border border-[#E9E4F2] bg-white';
const labelCls = 'mb-2 block text-base font-semibold text-[#1F1B2E]';
const inputCls =
  'w-full min-h-[52px] rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition placeholder:font-normal placeholder:text-[#6E6782] focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15 disabled:cursor-not-allowed disabled:bg-[#F7F5FA] disabled:opacity-60';
const thCls = 'px-4 py-3 text-left text-sm font-bold uppercase tracking-wide text-[#6E6782]';
const secondaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8] disabled:opacity-50';
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';

export default function QuranCompletionList() {
  const { t, language } = useTeacherLanguage();
  const cachedClasses = useClassesStore((state) => state.classes);
  const fetchClasses = useClassesStore((state) => state.fetchClasses);

  const [completions, setCompletions] = useState([]);
  const [listClasses, setListClasses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    classId: '',
    teacherId: '',
    startDate: '',
    endDate: '',
    completionType: '',
    grade: '',
  });

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [saving, setSaving] = useState(false);
  const [students, setStudents] = useState([]);
  const [form, setForm] = useState({
    student: '', class: '', completionDate: '', completionTime: '',
    completionType: 'xifdi', grade: 'aad-u-fiican', notes: '', certificate: null,
  });
  const [studentPreview, setStudentPreview] = useState(null);

  useEffect(() => {
    loadCompletions();
    loadListClasses();
  }, []);

  const loadCompletions = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/quran-completion', { params: filters });
      setCompletions(res.data.data || []);
    } catch (err) {
      toast.error(t('studentNotFound'));
    } finally {
      setLoading(false);
    }
  };

  const loadListClasses = async () => {
    setLoadingClasses(true);
    try {
      if (cachedClasses.length > 0) {
        setListClasses(cachedClasses);
        return;
      }
      const result = await fetchClasses(undefined, { pageSize: 100 });
      setListClasses(result.classes || []);
    } catch (err) {
      // silently ignore
    } finally {
      setLoadingClasses(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleReset = () => {
    setFilters({ search: '', classId: '', teacherId: '', startDate: '', endDate: '', completionType: '', grade: '' });
    loadCompletions();
  };

  const handleDelete = async (id) => {
    if (!window.confirm(t('confirmDelete'))) return;
    try {
      await axios.delete(`/quran-completion/${id}`);
      toast.success(t('recordDeleteSuccess'));
      loadCompletions();
    } catch (err) {
      toast.error(t('recordDeleteError'));
    }
  };

  const statusLabel = (status) => {
    if (status === 'dhameeyey') return t('quranStatusDhameeyey');
    return status;
  };

  const openCreateModal = () => {
    setForm({
      student: '', class: '', completionDate: '', completionTime: '',
      completionType: 'xifdi', grade: 'aad-u-fiican', notes: '', certificate: null,
    });
    setSelectedClass('');
    setSelectedStudent(null);
    setStudentPreview(null);
    setShowCreateModal(true);
  };

  const closeCreateModal = () => setShowCreateModal(false);

  const reportTitle = t('quranCompletionRecordReport');
  const reportLocale = language === 'so' ? 'so-SO' : language === 'ar' ? 'ar' : 'en-US';
  const reportDate = (value) => value ? new Date(value).toLocaleDateString(reportLocale) : '—';
  const reportRows = completions.map((record, index) => [
    index + 1,
    record.student?.fullname || '—',
    record.student?.studentId || '—',
    record.class?.name || '—',
    record.createdBy?.username || '—',
    t(COMPLETION_TYPES.find((type) => type.value === record.completionType)?.labelKey ?? record.completionType),
    t(GRADES.find((grade) => grade.value === record.grade)?.labelKey ?? record.grade),
    reportDate(record.completionDate),
  ]);

  return (
    <div className="min-h-screen w-full bg-[#F7F5FA]">
      {/* Header — flat white band, side padding, purple badge */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <BookOpenCheck className="h-7 w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">
                  {t('quranCompleted')}
                </h1>
                <p className="mt-1 max-w-2xl text-base text-[#6E6782] sm:text-lg">
                  {t('quranModule')} · {t('studentOverview')}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-[#F3EFFA] px-4 py-2 text-sm font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                {t('stoppedCount')} {completions.length}
              </span>
              <button
                onClick={openCreateModal}
                className={primaryBtnCls}
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t('createCompletionRecord') || 'New Completion Record'}
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
        {/* Filters card */}
        <section className={`${cardCls} p-4 sm:p-6`}>
          <h2 className="mb-4 flex items-center gap-3 text-xl font-bold text-[#1F1B2E]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
              <Filter className="h-5 w-5" aria-hidden="true" />
            </span>
            Filters
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={labelCls}>{t('searchLabel')}</label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6D4AA8]" aria-hidden="true" />
                <input
                  value={filters.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                  placeholder={t('searchStudents')}
                  className={`${inputCls} pl-12`}
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>{t('classLabel')}</label>
              <select
                value={filters.classId}
                onChange={(e) => handleFilterChange('classId', e.target.value)}
                className={inputCls}
              >
                <option value="">{t('allLabel')}</option>
                {listClasses.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t('completionTypeLabel')}</label>
              <select
                value={filters.completionType}
                onChange={(e) => handleFilterChange('completionType', e.target.value)}
                className={inputCls}
              >
                <option value="">{t('allLabel')}</option>
                {COMPLETION_TYPES.map((ct) => (
                  <option key={ct.value} value={ct.value}>{t(ct.labelKey)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t('gradeLabel')}</label>
              <select
                value={filters.grade}
                onChange={(e) => handleFilterChange('grade', e.target.value)}
                className={inputCls}
              >
                <option value="">{t('allLabel')}</option>
                {GRADES.map((g) => (
                  <option key={g.value} value={g.value}>{t(g.labelKey)}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:col-span-4">
              <div>
                <label className={labelCls}>{t('startDate')}</label>
                <input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => handleFilterChange('startDate', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{t('endDate')}</label>
                <input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => handleFilterChange('endDate', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="flex items-end gap-2 lg:col-span-4">
              <button
                onClick={() => { handleFilterChange('search', filters.search); loadCompletions(); }}
                className={`${primaryBtnCls} flex-1 sm:flex-none`}
              >
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" /> {t('apply')}
              </button>
              <button
                onClick={handleReset}
                className={secondaryBtnCls}
              >
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" /> {t('reset')}
              </button>
            </div>
          </div>
        </section>

        {/* Empty state */}
        {completions.length === 0 && !loading && (
          <div className="rounded-2xl border-2 border-dashed border-[#E9E4F2] bg-white py-14 text-center">
            <User className="mx-auto mb-4 h-12 w-12 text-[#6D4AA8]/60" aria-hidden="true" />
            <h3 className="mb-1 text-lg font-bold text-[#1F1B2E]">{t('noStoppedStudents')}</h3>
            <p className="text-base text-[#6E6782]">No completed Quran students found.</p>
          </div>
        )}

        {/* Loading */}
        {loading && completions.length === 0 && (
          <div className="rounded-2xl border border-[#E9E4F2] bg-white py-14 text-center" role="status">
            <span className="mx-auto inline-block h-10 w-10 animate-spin rounded-full border-b-2 border-t-2 border-[#6D4AA8]" />
            <p className="mt-4 text-base font-medium text-[#6E6782]">Loading…</p>
          </div>
        )}

        {/* Table */}
        {completions.length > 0 && (
          <section className={`${cardCls} overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E4F2] px-5 py-4">
              <h2 className="text-xl font-bold text-[#1F1B2E]">{t('quranCompleted')}</h2>
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-[#F3EFFA] px-3 py-1 text-sm font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                  {completions.length}
                </span>
                <RecordExportActions
                  title={reportTitle}
                  subtitle={`${t('quranReportTotalRecords')}: ${completions.length}`}
                  fileName="quran-completion-record-report"
                  fields={[
                    { label: t('classLabel'), value: listClasses.find((item) => String(item._id) === String(filters.classId))?.name || t('allLabel') },
                    { label: t('startDate'), value: filters.startDate ? reportDate(filters.startDate) : t('allLabel') },
                    { label: t('endDate'), value: filters.endDate ? reportDate(filters.endDate) : t('allLabel') },
                    { label: t('completionTypeLabel'), value: filters.completionType ? t(COMPLETION_TYPES.find((item) => item.value === filters.completionType)?.labelKey ?? filters.completionType) : t('allLabel') },
                    { label: t('gradeLabel'), value: filters.grade ? t(GRADES.find((item) => item.value === filters.grade)?.labelKey ?? filters.grade) : t('allLabel') },
                  ]}
                  dataTable={{
                    headers: [t('quranReportNumber'), t('studentLabel'), t('studentIdLabel'), t('classLabel'), t('teacherLabel'), t('completionTypeLabel'), t('gradeLabel'), t('completionDateLabel')],
                    rows: reportRows,
                  }}
                  compact
                  direction={language === 'ar' ? 'rtl' : 'ltr'}
                  locale={reportLocale}
                  generatedLabel={t('generatedOn')}
                  showImage={false}
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="qa-table w-full text-left text-base">
                <thead className="bg-[#F3EFFA]">
                  <tr>
                    <th className={thCls}>{t('quranReportNumber')}</th>
                    <th className={thCls}>{t('studentLabel')}</th>
                    <th className={thCls}>{t('studentIdLabel')}</th>
                    <th className={thCls}>{t('classLabel')}</th>
                    <th className={thCls}>{t('teacherLabel')}</th>
                    <th className={thCls}>{t('completionTypeLabel')}</th>
                    <th className={thCls}>{t('gradeLabel')}</th>
                    <th className={thCls}>{t('completionDateLabel')}</th>
                    <th className={`${thCls} text-right`}>{t('actionsLabel')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E4F2]">
                  {completions.map((c, idx) => (
                    <tr key={c._id} className="transition-colors hover:bg-[#F3EFFA]/60">
                      <td className="px-4 py-3 text-base text-[#6E6782]">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#6D4AA8] text-base font-bold text-white">
                            {c.student?.fullname?.charAt(0) || '?'}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-base font-semibold text-[#1F1B2E]">{c.student?.fullname || '-'}</div>
                            <div className="truncate text-sm text-[#6E6782]">{c.student?.studentId || '-'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-sm text-[#6E6782]">{c.student?.studentId || '-'}</td>
                      <td className="px-4 py-3 text-base text-[#6E6782]">{c.class?.name || '-'}</td>
                      <td className="px-4 py-3 text-base text-[#6E6782]">{c.createdBy?.username || '-'}</td>
                      <td className="px-4 py-3 text-base text-[#6E6782]">
                        <span className="inline-flex rounded-full bg-[#F3EFFA] px-3 py-1 text-sm font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                          {t(COMPLETION_TYPES.find((ct) => ct.value === c.completionType)?.labelKey ?? c.completionType)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-base text-[#6E6782]">
                        <span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-sm font-bold text-amber-800 ring-1 ring-amber-200">
                          {t(GRADES.find((g) => g.value === c.grade)?.labelKey ?? c.grade)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-base text-[#6E6782]">
                        {c.completionDate ? new Date(c.completionDate).toLocaleDateString() : '-'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-0.5">
                          {c.certificateUrl && (
                            <button
                              onClick={() => window.open(c.certificateUrl, '_blank')}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6D4AA8] transition hover:bg-[#F3EFFA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AA8]/40"
                              title={t('viewCertificate')}
                              aria-label={t('viewCertificate')}
                            >
                              <Download className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            onClick={() => toast.info('View details coming soon')}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6D4AA8] transition hover:bg-[#F3EFFA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AA8]/40"
                            title={t('viewDetails')}
                            aria-label={t('viewDetails')}
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            onClick={() => toast.info('Edit coming soon')}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6D4AA8] transition hover:bg-[#F3EFFA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AA8]/40"
                            title={t('editCompletion')}
                            aria-label={t('editCompletion')}
                          >
                            <EditIcon className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            onClick={() => handleDelete(c._id)}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-rose-600 transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                            title={t('deleteLabel')}
                            aria-label={t('deleteLabel')}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      <QuranCompletionCreateModal
        showCreateModal={showCreateModal}
        closeCreateModal={closeCreateModal}
        selectedClass={selectedClass}
        setSelectedClass={setSelectedClass}
        selectedStudent={selectedStudent}
        setSelectedStudent={setSelectedStudent}
        loadingClasses={loadingClasses}
        loadingStudents={loadingStudents}
        setLoadingStudents={setLoadingStudents}
        students={students}
        setStudents={setStudents}
        form={form}
        setForm={setForm}
        studentPreview={studentPreview}
        setStudentPreview={setStudentPreview}
        saving={saving}
        setSaving={setSaving}
        listClasses={listClasses}
      />
    </div>
  );
}
