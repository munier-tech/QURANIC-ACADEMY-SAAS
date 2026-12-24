import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User, Calendar, Save, X, FileText, BookOpenCheck,
} from 'lucide-react';
import axios from '../../config/axios';
import { toast } from 'react-toastify';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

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

export default function QuranCompletionCreate() {
  const { t } = useTeacherLanguage();
  const navigate = useNavigate();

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
      toast.error(apiErr(err, t('saveError')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />

        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
            <BookOpenCheck className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              {t('quranCompletionTitle')}
            </h1>
            <p className="mt-2 text-sm text-emerald-100 sm:text-base">
              {t('quranModule')} · {t('quranCompleted')}
            </p>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-28 sm:px-5 lg:px-8">
        <form
          id="quran-completion-form"
          onSubmit={handleSave}
          className="mx-auto w-full max-w-4xl space-y-6"
        >
          {/* Step 1: Class & Student Selection */}
          <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                <User className="h-4 w-4" aria-hidden="true" />
              </span>
              {t('classLabel')} / {t('studentLabel')}
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelCls}>
                  {t('classLabel')} <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedClass}
                  onChange={handleClassChange}
                  className={inputCls}
                  disabled={loadingClasses}
                >
                  <option value="">{t('selectClassFirst')}</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
                {loadingClasses && <p className="mt-1 text-xs text-slate-500">Loading...</p>}
              </div>

              <div>
                <label className={labelCls}>
                  {t('studentLabel')} <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedStudent?._id || ''}
                  onChange={handleStudentChange}
                  className={inputCls}
                  disabled={!selectedClass || loadingStudents}
                >
                  <option value="">{!selectedClass ? t('selectClassFirst') : t('selectStudentFirst')}</option>
                  {students.filter((s) => s.isActive !== false).map((s) => (
                    <option key={s._id} value={s._id}>{s.fullname}</option>
                  ))}
                </select>
                {loadingStudents && <p className="mt-1 text-xs text-slate-500">Loading...</p>}
              </div>
            </div>

            {/* Student Overview Preview */}
            {studentPreview && (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                <h3 className="mb-3 text-sm font-bold text-emerald-900">{t('studentOverview')}</h3>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('studentLabel')}:</span>
                    <span className="text-sm text-slate-700">{studentPreview.fullname}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('studentIdLabel')}:</span>
                    <span className="text-sm text-slate-700">{studentPreview.studentId}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('classLabel')}:</span>
                    <span className="text-sm text-slate-700">{studentPreview.className}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('branchLabel')}:</span>
                    <span className="text-sm text-slate-700">{studentPreview.branch}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('teacherLabel')}:</span>
                    <span className="text-sm text-slate-700">{studentPreview.teacher}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('quranStatusLabel')}:</span>
                    <span className={`text-sm font-bold ${studentPreview.quranStatus === 'wada' ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {studentPreview.quranStatus === 'wada'
                        ? t('quranStatusWada')
                        : studentPreview.quranStatus === 'dhameeyey'
                        ? t('quranStatusDhameeyey')
                        : t('quranStatusLagaJoojiyay')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('studentImageLabel')}:</span>
                    {studentPreview.profileImage ? (
                      <img src={studentPreview.profileImage} alt="Student" className="h-12 w-12 rounded-full border border-slate-200 object-cover" />
                    ) : (
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-200 text-xs text-slate-400">
                        {studentPreview.fullname?.charAt(0) || '?'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Step 2: Completion Details */}
          <section className={cardCls}>
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                <Calendar className="h-4 w-4" aria-hidden="true" />
              </span>
              {t('completionDateLabel')}
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className={labelCls}>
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
                <label className={labelCls}>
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
                <label className={labelCls}>
                  {t('completionTypeLabel')} <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.completionType}
                  onChange={(e) => handleFieldChange('completionType', e.target.value)}
                  className={inputCls}
                >
                  {COMPLETION_TYPES.map((ct) => (
                    <option key={ct.value} value={ct.value}>{t(ct.labelKey)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>
                  {t('gradeLabel')} <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.grade}
                  onChange={(e) => handleFieldChange('grade', e.target.value)}
                  className={inputCls}
                >
                  {GRADES.map((g) => (
                    <option key={g.value} value={g.value}>{t(g.labelKey)}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4">
              <label className={labelCls}>{t('notesLabel')}</label>
              <textarea
                value={form.notes}
                onChange={(e) => handleFieldChange('notes', e.target.value)}
                rows={3}
                className={`${inputCls} min-h-[100px]`}
              />
            </div>

            <div className="mt-4">
              <label className={labelCls}>{t('certificateLabel')}</label>
              <p className="mb-2 text-xs text-slate-500">{t('certificateFormats')} · {t('maxFileSize')}</p>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={handleCertificateChange}
                className="block w-full text-sm text-slate-500 file:mr-4 file:rounded-full file:border-0 file:bg-emerald-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-emerald-700 hover:file:bg-emerald-100"
              />
            </div>
          </section>

          {/* Desktop actions */}
          <div className="hidden justify-end gap-3 sm:flex">
            <button
              type="button"
              onClick={() => navigate('/quran/completion/list')}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-200 px-6 text-sm font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400"
            >
              <X className="h-4 w-4" aria-hidden="true" /> {t('cancelBtn')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? t('saving') : t('save')}
            </button>
          </div>
        </form>
      </main>

      {/* Sticky bottom action bar (mobile) */}
      <div className="sticky bottom-0 z-30 flex items-center gap-2 border-t border-slate-200 bg-white/90 px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
        <button
          type="button"
          onClick={() => navigate('/quran/completion/list')}
          className="flex min-h-[48px] items-center justify-center rounded-2xl bg-slate-200 px-5 font-semibold text-slate-700 transition hover:bg-slate-300"
        >
          <X className="mr-1 h-4 w-4" aria-hidden="true" /> {t('cancelBtn')}
        </button>
        <button
          type="submit"
          form="quran-completion-form"
          disabled={saving}
          className="flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-4 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:opacity-50"
        >
          <Save className="mr-2 h-5 w-5" aria-hidden="true" />
          {saving ? t('saving') : t('save')}
        </button>
      </div>
    </div>
  );
}