import { useEffect, useMemo, useState } from 'react';
import { X, Save, Eye, FilePlus2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { useSubjectStore } from '../../store/subjectsStore';
import useClassesStore from '../../store/classesStore';
import useExamModuleStore from '../../store/examModuleStore';

const inputCls =
  'w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm';
const labelCls = 'mb-1.5 block text-sm font-semibold text-slate-700';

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
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={submit}
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-w-2xl sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-center gap-3 bg-gradient-to-r from-emerald-700 to-amber-600 px-5 py-4 text-white">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-white/30">
            <FilePlus2 className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold">{t('sameeImtixaanCusub')}</h2>
            <p className="truncate text-sm text-emerald-100">{t('createExamNotice')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close') || 'Close'}
            className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{t('subject')} <span className="text-rose-500">*</span></label>
              <select className={inputCls} value={form.subjectId} onChange={(e) => set('subjectId', e.target.value)}>
                <option value="">{t('dooroMaaddo')}</option>
                {subjects.map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>{t('academicYear')} <span className="text-rose-500">*</span></label>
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
              <label className={labelCls}>{t('displayName')} <span className="text-rose-500">*</span></label>
              <input
                className={inputCls}
                value={form.displayName}
                onChange={(e) => set('displayName', e.target.value)}
                placeholder={t('displayName')}
              />
            </div>

            <div>
              <label className={labelCls}>{t('term')} <span className="text-rose-500">*</span></label>
              <select className={inputCls} value={form.term} onChange={(e) => set('term', e.target.value)}>
                <option value="">{t('dooroTerm')}</option>
                {filteredTerms.map((term) => (
                  <option key={term._id} value={term._id}>{term.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>{t('examDate')} <span className="text-rose-500">*</span></label>
              <input type="date" className={inputCls} value={form.date} onChange={(e) => set('date', e.target.value)} />
            </div>

            {/* Classes */}
            <div className="sm:col-span-2">
              <div className="mb-1.5 flex items-center justify-between">
                <label className={labelCls}>
                  {t('class')} <span className="text-rose-500">*</span>
                </label>
                <div className="flex gap-3 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => set('classes', classes.map((c) => c._id))}
                    className="text-emerald-700 transition hover:text-emerald-900 hover:underline"
                  >
                    {t('selectAll')}
                  </button>
                  <button
                    type="button"
                    onClick={() => set('classes', [])}
                    className="text-slate-500 transition hover:text-slate-700 hover:underline"
                  >
                    {t('clear')}
                  </button>
                </div>
              </div>
              <div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-2 sm:grid-cols-3">
                {classes.length === 0 && (
                  <p className="col-span-full text-xs text-slate-500">{t('noResults')}</p>
                )}
                {classes.map((c) => (
                  <label
                    key={c._id}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-medium transition ${
                      form.classes.includes(c._id)
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'text-slate-700 hover:bg-emerald-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={form.classes.includes(c._id)}
                      onChange={() => toggleClass(c._id)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="truncate">{c.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className={labelCls}>{t('examType')} <span className="text-rose-500">*</span></label>
              <select className={inputCls} value={form.type} onChange={(e) => set('type', e.target.value)}>
                {TYPES.map((tp) => (
                  <option key={tp} value={tp}>{t(`type${tp.charAt(0).toUpperCase()}${tp.slice(1)}`)}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Preview */}
          <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            <Eye className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span className="min-w-0 truncate">
              {t('preview')}: <span className="font-bold text-emerald-950">{form.displayName || selectedSubject?.name || '—'}</span>
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-slate-50 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex sm:justify-end sm:gap-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-2xl bg-slate-200 px-6 font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400"
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:opacity-50"
          >
            <Save className="h-4 w-4" aria-hidden="true" /> {t('save')}
          </button>
        </div>
      </form>
    </div>
  );
}