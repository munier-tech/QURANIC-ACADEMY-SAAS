import { useEffect, useMemo, useState } from 'react';
import { X, Save, Eye, FilePlus2, BookOpen, CalendarDays } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { useSubjectStore } from '../../store/subjectsStore';
import useClassesStore from '../../store/classesStore';
import useExamModuleStore from '../../store/examModuleStore';

const inputCls =
  'w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-4 py-2.5 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25';
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900';

const TYPES = ['written', 'oral', 'practical', 'project', 'other'];

export default function CreateExamModal({ open, onClose, onCreated }) {
  const { t } = useTeacherLanguage();
  const { subjects, getAllSubjects, academicYears, fetchAcademicYears } = useSubjectStore();
  const { terms, fetchTerms, createDraft, saving } = useExamModuleStore();
  const { classes, fetchClasses } = useClassesStore();

  const [form, setForm] = useState({
    subjectId: '', academicYearId: '', displayName: '', term: '', date: '', type: 'written', classes: [],
  });

  useEffect(() => {
    if (!open) return;
    getAllSubjects();
    fetchAcademicYears();
    fetchTerms();
    fetchClasses();
    setForm({ subjectId: '', academicYearId: '', displayName: '', term: '', date: '', type: 'written', classes: [] });
  }, [open, getAllSubjects, fetchAcademicYears, fetchTerms, fetchClasses]);

  useEffect(() => {
    if (open && !form.academicYearId && academicYears.length) {
      const active = academicYears.find((y) => y.isActive) || academicYears[0];
      if (active) setForm((f) => ({ ...f, academicYearId: active._id }));
    }
  }, [open, academicYears, form.academicYearId]);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s._id === form.subjectId),
    [subjects, form.subjectId],
  );

  const filteredTerms = useMemo(() => {
    if (!form.academicYearId) return terms;
    const year = academicYears.find((y) => y._id === form.academicYearId);
    return terms.filter((term) => !term.academicYearName || term.academicYearName === year?.name);
  }, [terms, academicYears, form.academicYearId]);

  if (!open) return null;

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const toggleClass = (id) =>
    setForm((f) => ({
      ...f,
      classes: f.classes.includes(id) ? f.classes.filter((x) => x !== id) : [...f.classes, id],
    }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.subjectId) return toast.error(t('selectSubjectRequired'));
    if (!form.academicYearId) return toast.error(t('selectYearRequired'));
    if (!form.term) return toast.error(t('selectTermRequired'));
    if (!form.date) return toast.error(t('dateRequired'));
    if (!form.displayName.trim()) return toast.error(t('nameRequired'));

    const year = academicYears.find((y) => y._id === form.academicYearId);
    const res = await createDraft({
      subjectId: form.subjectId,
      academicYearId: form.academicYearId,
      academicYear: year?.name,
      term: form.term,
      displayName: form.displayName.trim(),
      name: form.displayName.trim(),
      date: form.date,
      type: form.type,
      classes: form.classes,
    });
    if (res.success) {
      toast.success(t('examCreatedDraft'));
      onCreated?.(res.exam);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-emerald-950/50 p-4 backdrop-blur-sm">
      <form
        onSubmit={submit}
        className="w-full max-w-2xl rounded-2xl border border-emerald-200 bg-white p-6 shadow-2xl shadow-emerald-950/30"
      >
        {/* Header */}
        <div className="mb-5 flex items-start justify-between gap-3 border-b border-emerald-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-md shadow-emerald-700/25">
              <FilePlus2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-emerald-950">{t('sameeImtixaanCusub')}</h2>
              <p className="text-xs font-medium text-emerald-800">{t('createExamNotice')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-700 transition hover:bg-emerald-100 hover:text-emerald-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>{t('subject')} <span className="text-rose-600">*</span></label>
            <select className={inputCls} value={form.subjectId} onChange={(e) => set('subjectId', e.target.value)}>
              <option value="">{t('dooroMaaddo')}</option>
              {subjects.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>{t('academicYear')} <span className="text-rose-600">*</span></label>
            <select className={inputCls} value={form.academicYearId} onChange={(e) => set('academicYearId', e.target.value)}>
              <option value="">{t('dooroAY')}</option>
              {academicYears.map((y) => (
                <option key={y._id} value={y._id}>
                  {y.name}{y.isActive ? ` (${t('active')})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}>{t('displayName')} <span className="text-rose-600">*</span></label>
            <input
              className={inputCls}
              value={form.displayName}
              onChange={(e) => set('displayName', e.target.value)}
              placeholder={t('displayName')}
            />
          </div>

          <div>
            <label className={labelCls}>{t('term')} <span className="text-rose-600">*</span></label>
            <select className={inputCls} value={form.term} onChange={(e) => set('term', e.target.value)}>
              <option value="">{t('dooroTerm')}</option>
              {filteredTerms.map((term) => (
                <option key={term._id} value={term._id}>{term.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>{t('examDate')} <span className="text-rose-600">*</span></label>
            <input type="date" className={inputCls} value={form.date} onChange={(e) => set('date', e.target.value)} />
          </div>

          {/* Classes */}
          <div className="sm:col-span-2">
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                {t('class')} <span className="text-rose-600">*</span>
              </label>
              <div className="flex gap-3 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => set('classes', classes.map((c) => c._id))}
                  className="text-emerald-800 transition hover:text-emerald-950 hover:underline"
                >
                  {t('selectAll')}
                </button>
                <button
                  type="button"
                  onClick={() => set('classes', [])}
                  className="text-emerald-700/80 transition hover:text-emerald-900 hover:underline"
                >
                  {t('clear')}
                </button>
              </div>
            </div>
            <div className="grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto rounded-xl border border-emerald-300 bg-emerald-50/30 p-2.5 sm:grid-cols-3">
              {classes.length === 0 && (
                <p className="col-span-full text-xs font-medium text-emerald-800">{t('noResults')}</p>
              )}
              {classes.map((c) => (
                <label
                  key={c._id}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium transition ${
                    form.classes.includes(c._id)
                      ? 'bg-emerald-200 text-emerald-950'
                      : 'text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={form.classes.includes(c._id)}
                    onChange={() => toggleClass(c._id)}
                    className="h-4 w-4 rounded accent-emerald-700"
                  />
                  {c.name}
                </label>
              ))}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}>{t('examType')} <span className="text-rose-600">*</span></label>
            <select className={inputCls} value={form.type} onChange={(e) => set('type', e.target.value)}>
              {TYPES.map((tp) => (
                <option key={tp} value={tp}>{t(`type${tp.charAt(0).toUpperCase()}${tp.slice(1)}`)}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Preview */}
        <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          <Eye className="h-4 w-4 text-emerald-700" />
          <span>
            {t('preview')}: <span className="font-bold text-emerald-950">{form.displayName || selectedSubject?.name || '—'}</span>
          </span>
        </div>

        {/* Footer */}
        <div className="mt-6 flex justify-end gap-2.5 border-t border-emerald-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-emerald-300 px-5 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900 disabled:from-emerald-300 disabled:to-emerald-300"
          >
            <Save className="h-4 w-4" /> {t('save')}
          </button>
        </div>
      </form>
    </div>
  );
}