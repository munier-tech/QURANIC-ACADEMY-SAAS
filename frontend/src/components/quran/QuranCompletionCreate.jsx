import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import {
  PlusCircle, User, Clock, Calendar, FileText, Image as ImageIcon,
  Upload, Save, X, Search, ChevronDown, AlertCircle, CheckCircle,
} from 'lucide-react';
import axios from '../../config/axios';
import { toast } from 'react-toastify';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';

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

export default function QuranCompletionCreate() {
  const { t } = useTeacherLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    student: '',
    class: '',
    completionDate: '',
    completionTime: '',
    completionType: 'xifdi',
    grade: 'aad-u-fiican',
    notes: '',
    certificate: null,
  });

  const [studentPreview, setStudentPreview] = useState(null);

  useEffect(() => {
    loadClasses();
  }, []);

  const loadClasses = async () => {
    setLoadingClasses(true);
    try {
      const res = await axios.get('/classes/getAll');
      setClasses(res.data.classes || res.data.data || []);
    } catch (err) {
      toast.error(t('classNotFound'));
    } finally {
      setLoadingClasses(false);
    }
  };

  const handleClassChange = async (e) => {
    const classId = e.target.value;
    setSelectedClass(classId);
    setSelectedStudent(null);
    setStudentPreview(null);
    setForm((prev) => ({ ...prev, class: classId, student: '' }));

    if (!classId) {
      setStudents([]);
      return;
    }

    setLoadingStudents(true);
    try {
      const res = await axios.get(`/students/class/${classId}`, {
        params: { quranStatus: 'wada' },
      });
      setStudents(res.data.students || []);
    } catch (err) {
      setStudents([]);
      toast.error(t('studentNotFound'));
    } finally {
      setLoadingStudents(false);
    }
  };

  const handleStudentChange = (e) => {
    const studentId = e.target.value;
    const student = students.find((s) => s._id === studentId);
    setSelectedStudent(student);

    if (!student) {
      setStudentPreview(null);
      setForm((prev) => ({ ...prev, student: '' }));
      return;
    }

    setStudentPreview({
      fullname: student.fullname,
      studentId: student.studentId || '-',
      className: student.class?.name || '-',
      branch: student.address || 'main',
      teacher: student.teacherName || 'Not assigned',
      phone: student.phone || '-',
      profileImage: student.profileImage || '',
      quranStatus: student.quranStatus || 'wada',
    });

    setForm((prev) => ({ ...prev, student: studentId }));
  };

  const handleFieldChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleCertificateChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.mimetype.startsWith('image/') && file.mimetype !== 'application/pdf') {
      toast.error(t('invalidFileType'));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error(t('fileTooLarge'));
      return;
    }
    setForm((prev) => ({ ...prev, certificate: file }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.student || !form.class || !form.completionDate || !form.completionType || !form.grade) {
      toast.error(t('selectStudentFirst'));
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('student', form.student);
      formData.append('class', form.class);
      formData.append('completionDate', form.completionDate);
      formData.append('completionTime', form.completionTime);
      formData.append('completionType', form.completionType);
      formData.append('grade', form.grade);
      formData.append('notes', form.notes);
      if (form.certificate) formData.append('certificate', form.certificate);

      const res = await axios.post('/quran-completion', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data.success) {
        toast.success(t('saveSuccess'));
        navigate('/quran/completion/list');
      } else {
        toast.error(res.data.message || t('saveError'));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-stone-50 px-3 py-4 sm:px-5 lg:px-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-stone-900">{t('quranCompletionTitle')}</h1>
        <p className="text-stone-500">{t('quranModule')} · {t('quranCompleted')}</p>
      </header>

      <div className="max-w-4xl mx-auto">
        <form onSubmit={handleSave} className="space-y-6">
          {/* Step 1: Class & Student Selection */}
          <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-stone-800">
              <User className="h-5 w-5 text-emerald-600" />
              {t('classLabel')} / {t('studentLabel')}
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-stone-700">
                  {t('classLabel')} <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedClass}
                  onChange={handleClassChange}
                  className={selectCls}
                  disabled={loadingClasses}
                >
                  <option value="">{t('selectClassFirst')}</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
                {loadingClasses && <p className="mt-1 text-xs text-stone-500">Loading...</p>}
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-stone-700">
                  {t('studentLabel')} <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedStudent?._id || ''}
                  onChange={handleStudentChange}
                  className={selectCls}
                  disabled={!selectedClass || loadingStudents}
                >
                  <option value="">{!selectedClass ? t('selectClassFirst') : t('selectStudentFirst')}</option>
                  {students.filter((s) => s.isActive !== false).map((s) => (
                    <option key={s._id} value={s._id}>{s.fullname}</option>
                  ))}
                </select>
                {loadingStudents && <p className="mt-1 text-xs text-stone-500">Loading...</p>}
              </div>
            </div>

            {/* Student Overview Preview */}
            {studentPreview && (
              <div className="mt-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-4">
                <h3 className="mb-3 text-sm font-semibold text-emerald-800">{t('studentOverview')}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-stone-500 uppercase tracking-wide">{t('studentLabel')}:</span>
                    <span className="text-sm text-stone-700">{studentPreview.fullname}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-stone-500 uppercase tracking-wide">{t('studentIdLabel')}:</span>
                    <span className="text-sm text-stone-700">{studentPreview.studentId}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-stone-500 uppercase tracking-wide">{t('classLabel')}:</span>
                    <span className="text-sm text-stone-700">{studentPreview.className}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-stone-500 uppercase tracking-wide">{t('branchLabel')}:</span>
                    <span className="text-sm text-stone-700">{studentPreview.branch}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-stone-500 uppercase tracking-wide">{t('teacherLabel')}:</span>
                    <span className="text-sm text-stone-700">{studentPreview.teacher}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-stone-500 uppercase tracking-wide">{t('quranStatusLabel')}:</span>
                    <span className={`text-sm font-bold ${studentPreview.quranStatus === 'wada' ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {studentPreview.quranStatus === 'wada' ? t('quranStatusWada') : studentPreview.quranStatus === 'dhameeyey' ? t('quranStatusDhameeyey') : t('quranStatusLagaJoojiyay')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-stone-500 uppercase tracking-wide">{t('studentImageLabel')}:</span>
                    {studentPreview.profileImage ? (
                      <img src={studentPreview.profileImage} alt="Student" className="h-12 w-12 rounded-full object-cover border border-stone-200" />
                    ) : (
                      <span className="h-12 w-12 rounded-full bg-stone-200 flex items-center justify-center text-stone-400 text-xs">
                        {studentPreview.fullname?.charAt(0) || '?'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Step 2: Completion Details */}
          <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-stone-800">
              <Calendar className="h-5 w-5 text-emerald-600" />
              {t('completionDateLabel')}
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-2 block text-sm font-semibold text-stone-700">
                  {t('completionDateLabel')} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={form.completionDate}
                  onChange={(e) => handleFieldChange('completionDate', e.target.value)}
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-stone-700">
                  {t('completionTimeLabel')}
                </label>
                <input
                  type="time"
                  value={form.completionTime}
                  onChange={(e) => handleFieldChange('completionTime', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-stone-700">
                  {t('completionTypeLabel')} <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.completionType}
                  onChange={(e) => handleFieldChange('completionType', e.target.value)}
                  className={selectCls}
                >
                  {COMPLETION_TYPES.map((ct) => (
                    <option key={ct.value} value={ct.value}>{t(ct.labelKey)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-stone-700">
                  {t('gradeLabel')} <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.grade}
                  onChange={(e) => handleFieldChange('grade', e.target.value)}
                  className={selectCls}
                >
                  {GRADES.map((g) => (
                    <option key={g.value} value={g.value}>{t(g.labelKey)}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-stone-700">
                {t('notesLabel')}
              </label>
              <textarea
                value={form.notes}
                onChange={(e) => handleFieldChange('notes', e.target.value)}
                rows={3}
                className={`${inputCls} min-h-[100px]`}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-stone-700">
                {t('certificateLabel')}
              </label>
              <p className="mb-2 text-xs text-stone-500">{t('certificateFormats')} · {t('maxFileSize')}</p>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={handleCertificateChange}
                className="block w-full text-sm text-stone-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100"
              />
            </div>
          </section>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/quran/completion/list')}
              className="rounded-xl border-2 border-stone-300 bg-white px-6 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50 transition"
            >
              <X className="h-4 w-4 mr-2" /> {t('cancelBtn')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-900/20 hover:brightness-110 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? <Save className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              {saving ? t('saving') : t('save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
