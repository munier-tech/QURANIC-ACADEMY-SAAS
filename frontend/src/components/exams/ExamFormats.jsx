import { useEffect, useMemo, useState } from 'react';
import { PlusCircle, Save, Trash2, Edit3 } from 'lucide-react';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { useSubjectStore } from '../../store/subjectsStore';
import useExamModuleStore from '../../store/examModuleStore';

const cardCls = 'rounded-2xl bg-white shadow-sm ring-1 ring-emerald-100';
const inputCls =
  'w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100';
const thCls = 'px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-emerald-900';
const tdCls = 'whitespace-nowrap px-4 py-3 text-sm text-stone-800';

const FOCUS_SUBJECTS = ['Quraan', 'الخط', 'القراءة', 'إملاء'];
const DEFAULT_MAX = { Quraan: 200, 'الخط': 100, 'القراءة': 100, 'إملاء': 100 };

export default function ExamFormats() {
  const { t } = useTeacherLanguage();
  const { subjects, getAllSubjects, academicYears, fetchAcademicYears } = useSubjectStore();
  const { formats, terms, fetchFormats, fetchTerms, saveFormat, deleteFormat, saving } = useExamModuleStore();

  const [subjectFilter, setSubjectFilter] = useState('');
  const [editing, setEditing] = useState(null); // { id?, subject, academicYearId, maxMarks, term }
  const [form, setForm] = useState({ subject: '', academicYearId: '', maxMarks: '', term: '' });

  useEffect(() => {
    getAllSubjects();
    fetchAcademicYears();
    fetchTerms();
    fetchFormats();
  }, [getAllSubjects, fetchAcademicYears, fetchTerms, fetchFormats]);

  const visible = useMemo(
    () => (subjectFilter ? formats.filter((f) => f.subject === subjectFilter) : formats),
    [formats, subjectFilter],
  );

  const startNew = (subjectId) => {
    const year = academicYears.find((y) => y.isActive) || academicYears[0];
    setEditing({ subject: subjectId || '' });
    setForm({ subject: subjectId || '', academicYearId: year?._id || '', maxMarks: '', term: '' });
  };

  const startEdit = (f) => {
    setEditing({ id: f._id, subject: f.subject });
    setForm({
      subject: f.subject,
      academicYearId: f.academicYear || '',
      maxMarks: String(f.maxMarks ?? ''),
      term: f.term || '',
    });
  };

  const submit = async () => {
    const year = academicYears.find((y) => y._id === form.academicYearId);
    const term = terms.find((x) => String(x._id) === String(form.term));
    const payload = {
      subject: form.subject,
      academicYearId: form.academicYearId || undefined,
      academicYearName: year?.name,
      maxMarks: Number(form.maxMarks),
      term: term?._id,
      termName: term?.name,
    };
    const res = await saveFormat(payload, editing?.id);
    if (res.success) {
      setEditing(null);
      setForm({ subject: '', academicYearId: '', maxMarks: '', term: '' });
      fetchFormats();
    }
  };

  const remove = async (id) => {
    if (!window.confirm(t('delete') + '?')) return;
    await deleteFormat(id);
    fetchFormats();
  };

  const focusSections = FOCUS_SUBJECTS.map((name) => {
    const subject = subjects.find((s) => s.name === name);
    const subjectFormats = subject ? formats.filter((f) => f.subject === subject._id) : [];
    return { name, subject, subjectFormats };
  });

  return (
    <div className="mx-auto w-full max-w-7xl px-3 py-5 sm:px-6">
      <header className="mb-5">
        <h1 className="text-2xl font-bold text-stone-900">{t('examFormats')}</h1>
        <p className="text-sm text-stone-500">{t('formatsIntro')}</p>
      </header>

      <section className={`${cardCls} mb-5 p-5`}>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px]">
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('subject')}</label>
            <select className={inputCls} value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
              <option value="">{t('allSubjects')}</option>
              {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </div>
          <button onClick={() => startNew(subjectFilter)} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow hover:brightness-110">
            <PlusCircle className="h-4 w-4" /> {t('addFormat')}
          </button>
        </div>
      </section>

      {editing && (
        <section className={`${cardCls} mb-5 p-5`}>
          <h2 className="mb-4 text-lg font-bold text-stone-900">{editing.id ? t('editFormat') : t('addFormat')}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('subject')}</label>
              <select className={inputCls} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} disabled={!!editing.id}>
                <option value="">{t('dooroMaaddo')}</option>
                {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('academicYear')}</label>
              <select className={inputCls} value={form.academicYearId} onChange={(e) => setForm({ ...form, academicYearId: e.target.value })}>
                <option value="">{t('dooroAY')}</option>
                {academicYears.map((y) => <option key={y._id} value={y._id}>{y.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('maxGrade')}</label>
              <input type="number" min="1" className={inputCls} value={form.maxMarks} onChange={(e) => setForm({ ...form, maxMarks: e.target.value })} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('term')}</label>
              <select className={inputCls} value={form.term} onChange={(e) => setForm({ ...form, term: e.target.value })}>
                <option value="">{t('allTerms')}</option>
                {terms.map((term) => <option key={term._id} value={term._id}>{term.name}</option>)}
              </select>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={submit} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
              <Save className="h-4 w-4" /> {t('save')}
            </button>
            <button onClick={() => setEditing(null)} className="rounded-xl border-2 border-stone-300 px-5 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50">
              {t('cancel')}
            </button>
          </div>
        </section>
      )}

      <section className={`${cardCls} mb-5 overflow-hidden`}>
        <table className="qa-table w-full">
          <thead className="bg-emerald-50">
            <tr>
              <th className={thCls}>{t('no')}</th>
              <th className={thCls}>{t('subject')}</th>
              <th className={thCls}>{t('qaab')}</th>
              <th className={thCls}>{t('darajada')}</th>
              <th className={thCls}>{t('actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 bg-white">
            {visible.length === 0 ? (
              <tr><td colSpan="5" className="px-4 py-10 text-center text-sm text-stone-500">{t('noResults')}</td></tr>
            ) : visible.map((f, idx) => (
              <tr key={f._id} className="hover:bg-amber-50/40">
                <td className={tdCls}>{idx + 1}</td>
                <td className={tdCls}>{f.subjectName || subjects.find((s) => s._id === f.subject)?.name || '—'}</td>
                <td className={tdCls}>{f.termName || t('allTerms')}</td>
                <td className={tdCls}>{f.maxMarks}</td>
                <td className={tdCls}>
                  <div className="flex gap-2">
                    <button onClick={() => startEdit(f)} className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"><Edit3 className="h-4 w-4" /></button>
                    <button onClick={() => remove(f._id)} className="rounded-lg bg-rose-50 p-1.5 text-rose-600 ring-1 ring-rose-200 hover:bg-rose-100"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {focusSections.map(({ name, subject, subjectFormats }) => {
          const max = subjectFormats[0]?.maxMarks ?? DEFAULT_MAX[name] ?? 100;
          return (
            <section key={name} className={`${cardCls} p-5`}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold text-stone-900">{name}</h2>
                {subject && (
                  <button onClick={() => startNew(subject._id)} className="text-xs font-semibold text-emerald-700 hover:underline">
                    + {t('addFormat')}
                  </button>
                )}
              </div>
              <p className="text-sm text-stone-500">{t('termsLabel')}: {subjectFormats.map((f) => f.termName).filter(Boolean).join('، ') || t('allTerms')}</p>
              <p className="mt-1 text-sm font-semibold text-stone-700">{t('maxGrade')}: <span className="text-emerald-700">{max}</span></p>
              {!subject && <p className="mt-1 text-xs text-rose-500">{t('noResults')}</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}