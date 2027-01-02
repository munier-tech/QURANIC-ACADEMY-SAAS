import React from 'react';
import {
  User, XIcon, Save as SaveIcon, Calendar,
} from 'lucide-react';
import axios from '../../config/axios';
import { toast } from 'react-toastify';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';
import { extractPaginatedResponse } from '../../utils/pagination';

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
const cardCls = 'rounded-2xl border border-[#E9E4F2] bg-white';
const labelCls = 'mb-2 block text-base font-semibold text-[#1F1B2E]';
const inputCls =
  'w-full min-h-[52px] rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition placeholder:font-normal placeholder:text-[#6E6782] focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15 disabled:cursor-not-allowed disabled:bg-[#F7F5FA] disabled:opacity-60';
const selectCls = inputCls;
const secondaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8] disabled:opacity-50';
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';
const getStudentId = (student) => student?._id ?? student?.id ?? '';

export default function QuranCompletionCreateModal({
  showCreateModal,
  closeCreateModal,
  selectedClass,
  setSelectedClass,
  selectedStudent,
  setSelectedStudent,
  loadingClasses,
  loadingStudents,
  setLoadingStudents,
  students,
  setStudents,
  listClasses,
  form,
  setForm,
  studentPreview,
  setStudentPreview,
  saving,
  setSaving,
}) {
  const { t } = useTeacherLanguage();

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
        params: { quranStatus: 'wada', page: 1, page_size: 100 },
      });
      const fetchedStudents = extractPaginatedResponse(res, 'students').items;
      setStudents(fetchedStudents);
    } catch (err) {
      setStudents([]);
      toast.error(t('studentNotFound'));
    } finally {
      setLoadingStudents(false);
    }
  };

  const handleStudentChange = (e) => {
    const studentId = e.target.value;
    const student = students.find((s) => String(getStudentId(s)) === String(studentId));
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
    const isImage = file.type.startsWith('image');
    const isPdf = file.type === 'application/pdf';
    if (!isImage && !isPdf) {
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
        closeCreateModal();
      } else {
        toast.error(res.data.message || t('saveError'));
      }
    } catch (err) {
      toast.error(apiErr(err, t('saveError')));
    } finally {
      setSaving(false);
    }
  };

  if (!showCreateModal) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-6"
      role="presentation"
      onClick={closeCreateModal}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('createCompletionRecord') || 'New Completion Record'}
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-[#E9E4F2] bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header — flat purple band */}
        <div className="flex items-center justify-between bg-[#6D4AA8] px-5 py-4 text-white sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20 ring-1 ring-white/30">
              <Calendar className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="truncate text-lg font-bold sm:text-xl">
              {t('createCompletionRecord') || 'New Completion Record'}
            </h2>
          </div>
          <button
            onClick={closeCreateModal}
            className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/15"
            aria-label="Close"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6">

            {/* Class + Student section */}
            <section className={`${cardCls} p-4 sm:p-6`}>
              <h2 className="mb-4 flex items-center gap-3 text-xl font-bold text-[#1F1B2E]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                  <User className="h-5 w-5" aria-hidden="true" />
                </span>
                {t('classLabel')} {t('studentLabel')}
              </h2>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className={labelCls} htmlFor="completion-class">
                    {t('classLabel')} <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="completion-class"
                    value={selectedClass}
                    onChange={handleClassChange}
                    className={selectCls}
                    disabled={loadingClasses}
                  >
                    <option value="">{t('selectClassFirst')}</option>
                    {listClasses.map((c) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                  {loadingClasses && <p className="mt-2 text-sm font-medium text-[#6E6782]">Loading...</p>}
                </div>

                <div>
                  <label className={labelCls} htmlFor="completion-student">
                    {t('studentLabel')} <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="completion-student"
                    value={selectedStudent ? getStudentId(selectedStudent) : ''}
                    onChange={handleStudentChange}
                    className={selectCls}
                    disabled={!selectedClass || loadingStudents}
                  >
                    <option value="">{!selectedClass ? t('selectClassFirst') : t('selectStudentFirst')}</option>
                    {students.filter((s) => s.isActive !== false).map((s) => (
                      <option key={getStudentId(s)} value={getStudentId(s)}>{s.fullname}</option>
                    ))}
                  </select>
                  {loadingStudents && <p className="mt-2 text-sm font-medium text-[#6E6782]">Loading...</p>}
                </div>
              </div>

              {studentPreview && (
                <div className="mt-4 rounded-2xl border border-[#E9E4F2] bg-[#F3EFFA] p-4">
                  <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-[#6D4AA8]">
                    {t('studentOverview')}
                  </h3>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#6E6782]">{t('studentLabel')}:</span>
                      <span className="text-base font-semibold text-[#1F1B2E]">{studentPreview.fullname}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#6E6782]">{t('studentIdLabel')}:</span>
                      <span className="text-base font-semibold text-[#1F1B2E]">{studentPreview.studentId}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#6E6782]">{t('classLabel')}:</span>
                      <span className="text-base font-semibold text-[#1F1B2E]">{studentPreview.className}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#6E6782]">{t('branchLabel')}:</span>
                      <span className="text-base font-semibold text-[#1F1B2E]">{studentPreview.branch}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#6E6782]">{t('teacherLabel')}:</span>
                      <span className="text-base font-semibold text-[#1F1B2E]">{studentPreview.teacher}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#6E6782]">{t('quranStatusLabel')}:</span>
                      <span className={studentPreview.quranStatus === 'wada' ? 'text-base font-bold text-[#6D4AA8]' : 'text-base font-bold text-rose-600'}>
                        {studentPreview.quranStatus === 'wada' ? t('quranStatusWada') : studentPreview.quranStatus === 'dhameeyey' ? t('quranStatusDhameeyey') : t('quranStatusLagaJoojiyay')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#6E6782]">{t('studentImageLabel')}:</span>
                      {studentPreview.profileImage ? (
                        <img src={studentPreview.profileImage} alt="Student" className="h-12 w-12 rounded-full object-cover ring-2 ring-[#E9E4F2]" />
                      ) : (
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#6D4AA8] text-base font-bold text-white">
                          {studentPreview.fullname?.charAt(0) || '?'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Completion details section */}
            <section className={`${cardCls} p-4 sm:p-6`}>
              <h2 className="mb-4 flex items-center gap-3 text-xl font-bold text-[#1F1B2E]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                </span>
                {t('completionDateLabel')}
              </h2>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className={labelCls} htmlFor="completion-date">
                    {t('completionDateLabel')} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="completion-date"
                    type="date"
                    value={form.completionDate}
                    onChange={(e) => handleFieldChange('completionDate', e.target.value)}
                    className={inputCls}
                    required
                  />
                </div>
                <div>
                  <label className={labelCls} htmlFor="completion-time">
                    {t('completionTimeLabel')}
                  </label>
                  <input
                    id="completion-time"
                    type="time"
                    value={form.completionTime}
                    onChange={(e) => handleFieldChange('completionTime', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls} htmlFor="completion-type">
                    {t('completionTypeLabel')} <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="completion-type"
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
                  <label className={labelCls} htmlFor="completion-grade">
                    {t('gradeLabel')} <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="completion-grade"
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

              <div className="mt-4">
                <label className={labelCls} htmlFor="completion-notes">
                  {t('notesLabel')}
                </label>
                <textarea
                  id="completion-notes"
                  value={form.notes}
                  onChange={(e) => handleFieldChange('notes', e.target.value)}
                  rows={3}
                  className={`${inputCls} min-h-[100px]`}
                />
              </div>

              <div className="mt-4">
                <label className={labelCls} htmlFor="completion-certificate">
                  {t('certificateLabel')}
                </label>
                <p className="mb-2 text-sm text-[#6E6782]">{t('certificateFormats')} {t('maxFileSize')}</p>
                <input
                  id="completion-certificate"
                  type="file"
                  onChange={handleCertificateChange}
                  className="block w-full cursor-pointer rounded-xl border border-[#E9E4F2] bg-white text-sm font-medium text-[#6E6782] file:mr-4 file:rounded-l-xl file:border-0 file:bg-[#F3EFFA] file:px-4 file:py-3 file:text-sm file:font-bold file:text-[#6D4AA8] hover:file:bg-[#EDE7F8]"
                />
                {form.certificate && (
                  <p className="mt-2 text-sm font-medium text-[#6D4AA8]">
                    {form.certificate.name}
                  </p>
                )}
              </div>
            </section>
          </div>

          {/* Footer — purple buttons */}
          <div className="grid grid-cols-2 gap-2 border-t border-[#E9E4F2] bg-[#F7F5FA] p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex sm:justify-end sm:gap-3 sm:px-7">
            <button
              type="button"
              onClick={closeCreateModal}
              className={secondaryBtnCls}
            >
              <XIcon className="h-4 w-4" aria-hidden="true" /> {t('cancelBtn')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className={primaryBtnCls}
            >
              {saving ? (
                <SaveIcon className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <SaveIcon className="h-4 w-4" aria-hidden="true" />
              )}
              {saving ? t('saving') : t('save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
