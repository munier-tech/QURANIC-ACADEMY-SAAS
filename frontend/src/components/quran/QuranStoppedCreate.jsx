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

const inputCls =
  'w-full rounded-2xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100';

const selectCls =
  'w-full rounded-2xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100';

export default function QuranStoppedCreate() {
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
        navigate('/quran/stopped');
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
    <div className="min-h-screen w-full bg-stone-50 px-3 py-4 sm:px-5 lg:px-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-stone-900">{t('quranStoppedTitle')}</h1>
        <p className="text-stone-500">{t('quranModule')} · {t('quranStopped')}</p>
      </header>

      <div className="max-w-2xl mx-auto">
        <form onSubmit={handleSave} className="space-y-6">
          <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-stone-800">
              <User className="h-5 w-5 text-rose-600" />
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
                  <option value="">{'-- ' + t('selectClassFirst') + ' --'}</option>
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
                  <option value="">{'-- ' + t('selectStudentFirst') + ' --'}</option>
                  {students.filter((s) => s.isActive !== false).map((s) => (
                    <option key={s._id} value={s._id}>{s.fullname}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-stone-500">
                  {selectedClass ? t('onlyWadaStudents') : ''}
                </p>
                {loadingStudents && <p className="mt-1 text-xs text-stone-500">Loading...</p>}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-stone-700">
                {t('reasonLabel')} <span className="text-rose-500">*</span>
              </label>
              <textarea
                value={form.reason}
                onChange={(e) => handleFieldChange('reason', e.target.value)}
                rows={4}
                className={`${inputCls} min-h-[120px]`}
                placeholder={t('reasonPlaceholder')}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-stone-700">
                {t('dateLabel')} <span className="text-rose-500">*</span>
              </label>
                <input
                  type="date"
                  value={form.stoppedDate}
                  onChange={(e) => handleFieldChange('stoppedDate', e.target.value)}
                  className={inputCls}
                  required
                />
            </div>
          </section>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/quran/stopped')}
              className="rounded-xl border-2 border-stone-300 bg-white px-6 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50 transition"
            >
              {t('cancelBtn')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-rose-900/20 hover:brightness-110 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? t('saving') : t('save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
