import React, { useState, useEffect } from 'react';
import {
  Search, Filter, User, Clock, Calendar, FileText, Image as ImageIcon,
  Download, Eye, Edit as EditIcon, Trash2, RefreshCw, ChevronDown, Plus,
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

const inputCls =
  'w-full rounded-2xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100';

const selectCls =
  'w-full rounded-2xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100';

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
    <div className="min-h-screen w-full bg-stone-50 px-3 py-4 sm:px-5 lg:px-8">
      <header className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">{t('quranCompleted')}</h1>
          <p className="text-stone-500">{t('quranModule')} · {t('studentOverview')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 shadow-sm ring-1 ring-stone-200 hover:bg-stone-50"
          >
            <Plus className="h-4 w-4" /> {t('createStoppedRecord') || 'New Completion Record'}
          </button>
          <span className="text-sm font-semibold text-stone-700">
            {t('stoppedCount')} {completions.length}
          </span>
        </div>
      </header>

      <div className="max-w-7xl mx-auto">
        <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200 mb-6">
          <h2 className="mb-4 text-sm font-semibold text-stone-700 uppercase tracking-wide">
            <Filter className="h-4 w-4 mr-2" /> Filters
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-2 block text-xs font-semibold text-stone-500">{t('searchLabel')}</label>
              <input
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
                placeholder={t('searchStudents')}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-2 block text-xs font-semibold text-stone-500">{t('classLabel')}</label>
              <select
                value={filters.classId}
                onChange={(e) => handleFilterChange('classId', e.target.value)}
                className={selectCls}
              >
                <option value="">{t('allLabel')}</option>
                {listClasses.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-xs font-semibold text-stone-500">{t('completionTypeLabel')}</label>
              <select
                value={filters.completionType}
                onChange={(e) => handleFilterChange('completionType', e.target.value)}
                className={selectCls}
              >
                <option value="">{t('allLabel')}</option>
                {COMPLETION_TYPES.map((ct) => (
                  <option key={ct.value} value={ct.value}>{t(ct.labelKey)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-xs font-semibold text-stone-500">{t('gradeLabel')}</label>
              <select
                value={filters.grade}
                onChange={(e) => handleFilterChange('grade', e.target.value)}
                className={selectCls}
              >
                <option value="">{t('allLabel')}</option>
                {GRADES.map((g) => (
                  <option key={g.value} value={g.value}>{t(g.labelKey)}</option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-4 grid grid-cols-2 gap-3">
              <div>
                <label className="mb-2 block text-xs font-semibold text-stone-500">{t('startDate')}</label>
                <input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => handleFilterChange('startDate', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-semibold text-stone-500">{t('endDate')}</label>
                <input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => handleFilterChange('endDate', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="flex items-end gap-2">
              <button
                onClick={() => { handleFilterChange('search', filters.search); loadCompletions(); }}
                className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition"
              >
                <Search className="h-4 w-4 mr-2" /> {t('apply')}
              </button>
              <button
                onClick={handleReset}
                className="rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50 transition"
              >
                {t('reset')}
              </button>
            </div>
          </div>
        </section>

        {completions.length === 0 && !loading && (
          <div className="rounded-3xl border-2 border-dashed border-stone-300 bg-white p-12 text-center">
            <User className="mx-auto mb-4 h-12 w-12 text-stone-400" />
            <h3 className="text-lg font-bold text-stone-900">{t('noStoppedStudents')}</h3>
            <p className="text-stone-500">No completed Quran students found.</p>
          </div>
        )}

        {completions.length > 0 && (
          <div className="rounded-3xl bg-white shadow-sm ring-1 ring-stone-200 overflow-hidden">
            <table className="qa-table w-full text-left">
              <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500 border-b border-stone-200">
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
              <tbody className="divide-y divide-stone-100">
                {completions.map((c, idx) => (
                  <tr key={c._id} className="hover:bg-stone-50 transition">
                    <td className="px-4 py-3 text-stone-600">{idx + 1}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-600 font-semibold">
                          {c.student?.fullname?.charAt(0) || '?'}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-stone-900">{c.student?.fullname || '-'}</div>
                          <div className="text-xs text-stone-500">{c.student?.studentId || '-'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-stone-600">{c.student?.studentId || '-'}</td>
                    <td className="px-4 py-3 text-stone-600">{c.class?.name || '-'}</td>
                    <td className="px-4 py-3 text-stone-600">{c.createdBy?.username || '-'}</td>
                    <td className="px-4 py-3 text-stone-600">
                      {t(COMPLETION_TYPES.find((ct) => ct.value === c.completionType)?.labelKey ?? c.completionType)}
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      {t(GRADES.find((g) => g.value === c.grade)?.labelKey ?? c.grade)}
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      {c.completionDate ? new Date(c.completionDate).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {c.certificateUrl && (
                          <button
                            onClick={() => window.open(c.certificateUrl, '_blank')}
                            className="p-2 text-stone-500 hover:text-emerald-600 transition"
                            title={t('viewCertificate')}
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => toast.info('View details coming soon')}
                          className="p-2 text-stone-500 hover:text-emerald-600 transition"
                          title={t('viewDetails')}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => toast.info('Edit coming soon')}
                          className="p-2 text-stone-500 hover:text-amber-600 transition"
                          title={t('editCompletion')}
                        >
                          <EditIcon className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(c._id)}
                          className="p-2 text-stone-500 hover:text-rose-600 transition"
                          title={t('deleteLabel')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
