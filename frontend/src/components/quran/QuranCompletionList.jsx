import React, { useState, useEffect } from 'react';
import {
  Search, Filter, User, Download, Eye, Edit as EditIcon, Trash2, Plus, BookOpenCheck, RotateCcw,
} from 'lucide-react';
import axios from '../../config/axios';
import { toast } from 'react-toastify';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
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
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6';
const labelCls = 'mb-1.5 block text-sm font-semibold text-slate-700';
const inputCls =
  'w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm';

export default function QuranCompletionList() {
  const { t } = useTeacherLanguage();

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
    try {
      const res = await axios.get('/classes/getAll');
      setListClasses(res.data.classes || res.data.data || []);
    } catch (err) {
      // silently ignore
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

  return (
    <div className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
              <BookOpenCheck className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                {t('quranCompleted')}
              </h1>
              <p className="mt-2 text-sm text-emerald-100 sm:text-base">
                {t('quranModule')} · {t('studentOverview')}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold ring-1 ring-white/30 backdrop-blur">
              {t('stoppedCount')} {completions.length}
            </span>
            <button
              onClick={openCreateModal}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white/15 px-6 text-sm font-semibold ring-1 ring-white/30 backdrop-blur transition hover:bg-white/25 md:w-auto"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('createStoppedRecord') || 'New Completion Record'}
            </button>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        {/* Floating filters card overlapping the hero */}
        <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
              <Filter className="h-4 w-4" aria-hidden="true" />
            </span>
            Filters
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={labelCls}>{t('searchLabel')}</label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
                <input
                  value={filters.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                  placeholder={t('searchStudents')}
                  className={`${inputCls} pl-11`}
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
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-6 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 sm:flex-none"
              >
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" /> {t('apply')}
              </button>
              <button
                onClick={handleReset}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-200 px-5 font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400"
              >
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" /> {t('reset')}
              </button>
            </div>
          </div>
        </section>

        {/* Empty state */}
        {completions.length === 0 && !loading && (
          <div className="rounded-3xl border-2 border-dashed border-emerald-200 bg-emerald-50/50 py-14 text-center">
            <User className="mx-auto mb-4 h-12 w-12 text-emerald-400" aria-hidden="true" />
            <h3 className="mb-1 text-lg font-bold text-slate-900">{t('noStoppedStudents')}</h3>
            <p className="text-sm text-slate-600">No completed Quran students found.</p>
          </div>
        )}

        {/* Loading */}
        {loading && completions.length === 0 && (
          <div className="rounded-3xl bg-white py-14 text-center shadow-sm ring-1 ring-slate-200" role="status">
            <span className="mx-auto inline-block h-10 w-10 animate-spin rounded-full border-b-2 border-t-2 border-emerald-600" />
            <p className="mt-4 font-medium text-slate-600">Loading…</p>
          </div>
        )}

        {/* Table */}
        {completions.length > 0 && (
          <section className={`${cardCls} overflow-hidden p-0 sm:p-0`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">{t('quranCompleted')}</h2>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                {completions.length}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="qa-table w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">{t('quranReportNumber')}</th>
                    <th className="px-4 py-3">{t('studentLabel')}</th>
                    <th className="px-4 py-3">{t('studentIdLabel')}</th>
                    <th className="px-4 py-3">{t('classLabel')}</th>
                    <th className="px-4 py-3">{t('teacherLabel')}</th>
                    <th className="px-4 py-3">{t('completionTypeLabel')}</th>
                    <th className="px-4 py-3">{t('gradeLabel')}</th>
                    <th className="px-4 py-3">{t('completionDateLabel')}</th>
                    <th className="px-4 py-3 text-right">{t('actionsLabel')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {completions.map((c, idx) => (
                    <tr key={c._id} className="transition-colors hover:bg-emerald-50/40">
                      <td className="px-4 py-3 text-slate-500">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 font-bold text-white">
                            {c.student?.fullname?.charAt(0) || '?'}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-slate-900">{c.student?.fullname || '-'}</div>
                            <div className="truncate text-xs text-slate-500">{c.student?.studentId || '-'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">{c.student?.studentId || '-'}</td>
                      <td className="px-4 py-3 text-slate-700">{c.class?.name || '-'}</td>
                      <td className="px-4 py-3 text-slate-700">{c.createdBy?.username || '-'}</td>
                      <td className="px-4 py-3 text-slate-700">
                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                          {t(COMPLETION_TYPES.find((ct) => ct.value === c.completionType)?.labelKey ?? c.completionType)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                          {t(GRADES.find((g) => g.value === c.grade)?.labelKey ?? c.grade)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {c.completionDate ? new Date(c.completionDate).toLocaleDateString() : '-'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-0.5">
                          {c.certificateUrl && (
                            <button
                              onClick={() => window.open(c.certificateUrl, '_blank')}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-teal-600 transition hover:bg-teal-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                              title={t('viewCertificate')}
                              aria-label={t('viewCertificate')}
                            >
                              <Download className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            onClick={() => toast.info('View details coming soon')}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-emerald-700 transition hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                            title={t('viewDetails')}
                            aria-label={t('viewDetails')}
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            onClick={() => toast.info('Edit coming soon')}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-emerald-700 transition hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                            title={t('editCompletion')}
                            aria-label={t('editCompletion')}
                          >
                            <EditIcon className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            onClick={() => handleDelete(c._id)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-rose-600 transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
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
        students={students}
        setStudents={setStudents}
        form={form}
        setForm={setForm}
        studentPreview={studentPreview}
        setStudentPreview={setStudentPreview}
        saving={saving}
        setSaving={setSaving}
        listClasses={listClasses}
        setLoadingClasses={setLoadingClasses}
      />
    </div>
  );
}