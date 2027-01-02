import React, { useState, useEffect } from 'react';
import {
  User, Clock, Calendar, Search, ChevronDown, AlertCircle,
} from 'lucide-react';
import axios from '../../config/axios';
import { toast } from 'react-toastify';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};
import { useNavigate } from 'react-router-dom';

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

export default function QuranStoppedCreate({ modal = false, onClose, onCreated }) {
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
    reason: '',
    stoppedDate: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    loadClasses();
  }, []);

  const loadClasses = async () => {
    setLoadingClasses(true);
    try {
      const res = await axios.get('/classes/getAll', { params: { page: 1, page_size: 100 } });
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
    setForm((prev) => ({ ...prev, student: studentId }));
  };

  const handleFieldChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.student || !form.class || !form.reason || !form.stoppedDate) {
      toast.error(t('selectStudentFirst'));
      return;
    }

    setSaving(true);
    try {
      const res = await axios.post('/quran-stopped', {
        student: form.student,
        class: form.class,
        reason: form.reason,
        stoppedDate: form.stoppedDate,
      });

      if (res.data.success) {
        toast.success(t('saveSuccess'));
        if (modal) {
          onCreated?.();
          onClose?.();
        } else {
          navigate('/quran/stopped');
        }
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
    <div
      className={modal ? 'fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-2 backdrop-blur-sm sm:items-center sm:p-6' : ''}
      role={modal ? 'presentation' : undefined}
      onClick={modal ? onClose : undefined}
    >
    <div
      className={modal ? 'max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-[#F7F5FA] shadow-2xl sm:rounded-3xl' : 'min-h-screen w-full bg-[#F7F5FA]'}
      role={modal ? 'dialog' : undefined}
      aria-modal={modal ? 'true' : undefined}
      aria-label={modal ? t('quranStoppedTitle') : undefined}
      onClick={modal ? (e) => e.stopPropagation() : undefined}
    >
      {/* Header — flat white band, side padding, purple badge */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <AlertCircle className="h-7 w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">
                  {t('quranStoppedTitle')}
                </h1>
                <p className="mt-1 max-w-2xl text-base text-[#6E6782] sm:text-lg">
                  {t('quranModule')} · {t('quranStopped')}
                </p>
              </div>
            </div>
            {modal && (
              <button type="button" onClick={onClose} className={secondaryBtnCls} aria-label={t('cancelBtn')}>
                {t('cancelBtn')}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-2xl">
          <form onSubmit={handleSave} className="space-y-6">
            <section className={`${cardCls} p-4 sm:p-6`}>
              <h2 className="mb-4 flex items-center gap-3 text-xl font-bold text-[#1F1B2E]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                  <User className="h-5 w-5" aria-hidden="true" />
                </span>
                {t('classLabel')} / {t('studentLabel')}
              </h2>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className={labelCls} htmlFor="stopped-class">
                    {t('classLabel')} <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="stopped-class"
                    value={selectedClass}
                    onChange={handleClassChange}
                    className={selectCls}
                    disabled={loadingClasses}
                  >
                    <option value="">{'-- ' + t('selectClassFirst') + ' --'}</option>
                    {classes.map((c) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                  {loadingClasses && (
                    <p className="mt-2 text-sm font-medium text-[#6E6782]">Loading...</p>
                  )}
                </div>

                <div>
                  <label className={labelCls} htmlFor="stopped-student">
                    {t('studentLabel')} <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="stopped-student"
                    value={selectedStudent?._id || ''}
                    onChange={handleStudentChange}
                    className={selectCls}
                    disabled={!selectedClass || loadingStudents}
                  >
                    <option value="">{'-- ' + t('selectStudentFirst') + ' --'}</option>
                    {students.filter((s) => s.isActive !== false).map((s) => (
                      <option key={s._id} value={s._id}>{s.fullname}</option>
                    ))}
                  </select>
                  <p className="mt-2 text-sm text-[#6E6782]">
                    {selectedClass ? t('onlyWadaStudents') : ''}
                  </p>
                  {loadingStudents && (
                    <p className="mt-1 text-sm font-medium text-[#6E6782]">Loading...</p>
                  )}
                </div>
              </div>

              <div className="mt-6">
                <label className={labelCls} htmlFor="stopped-reason">
                  {t('reasonLabel')} <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="stopped-reason"
                  value={form.reason}
                  onChange={(e) => handleFieldChange('reason', e.target.value)}
                  rows={4}
                  className={`${inputCls} min-h-[120px]`}
                  placeholder={t('reasonPlaceholder')}
                />
              </div>

              <div className="mt-6">
                <label className={labelCls} htmlFor="stopped-date">
                  {t('dateLabel')} <span className="text-rose-500">*</span>
                </label>
                <input
                  id="stopped-date"
                  type="date"
                  value={form.stoppedDate}
                  onChange={(e) => handleFieldChange('stoppedDate', e.target.value)}
                  className={inputCls}
                  required
                />
              </div>
            </section>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => (modal ? onClose?.() : navigate('/quran/stopped'))}
                className={secondaryBtnCls}
              >
                {t('cancelBtn')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className={primaryBtnCls}
              >
                {saving ? t('saving') : t('save')}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
    </div>
  );
}
