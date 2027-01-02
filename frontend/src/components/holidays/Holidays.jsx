import { useEffect, useMemo, useState } from 'react';
import { FiPlus, FiX, FiEdit2, FiCalendar, FiTrash2, FiPower } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import axios from '../../config/axios';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';
import { useHolidayStatusStore } from '../../store/holidayStatusStore';

const TYPES = ['Fasax Guud', 'Fasaxa Ciidda', 'Fasax Gaar ah', 'Fasax Toddobaadle', 'Fasax Kale'];
const DURATIONS = ['1 Maalin', '2 Maalin', '3 Maalin', '15 Maalmood', '1 Week', '2 Week', 'Bil'];
const DURATION_DAYS = { '1 Maalin': 1, '2 Maalin': 2, '3 Maalin': 3, '15 Maalmood': 15, '1 Week': 7, '2 Week': 14 };

const pad = (n) => String(n).padStart(2, '0');
const toYmd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return toYmd(d); };
const addMonthsClamped = (s, n) => {
  const d = parseYmd(s); const day = d.getDate();
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(day, last)); return toYmd(t);
};
const computeEnd = (start, duration) => {
  if (!start || !duration) return '';
  if (duration === 'Bil') return addDays(addMonthsClamped(start, 1), -1);
  return addDays(start, (DURATION_DAYS[duration] || 1) - 1);
};

const DICT = {
  so: {
    title: 'Fasaxyo', add: 'Diiwaangelin', registration: 'Diiwaangelin', type: 'Nooca Fasaxa',
    academicYear: 'Academic Year', duration: 'Muddada', startDate: 'Maalinta la Fasaxay',
    endDate: 'Maalinta la soo noqonayo', scope: 'Scope', madarasa: 'Madarasa', fasallo: 'Fasallo',
    name: 'Magaca fasaxa', namePh: 'Fasax Guud', save: 'Kaydi', cancel: 'Jooji', edit: 'Wax ka beddel',
    active: 'Firfircoon', inactive: 'La damiyay', activate: 'Hawlgeli', deactivate: 'Dami',
    delete: 'Tirtir', confirmDelete: 'Ma hubtaa inaad tirtirayso fasaxan?', deleted: 'Fasaxa waa la tirtiray',
    colReg: 'Diiwaangelin', colType: 'Nooca Fasaxa', colYear: 'Academic Year', colDuration: 'Muddada',
    colStart: 'Maalinta la Fasaxay', colReturn: 'Maalinta la soo noqonayo', colScope: 'Scope',
    noData: 'Weli ma jiro fasax la diiwaan geliyay', loadError: 'Xogta lama soo gelin karin',
    saved: 'Fasaxa waa la kaydiyay', updated: 'Fasaxa waa la cusboonaysiiyay',
    selectClasses: 'Dooro fasallada', weekdaysNote: 'Jimco iyo Khamiis waa fasax toddobaadle oo otomaatig ah.',
    customName: 'Magaca gaarka ah (ikhtiyaari)', required: 'Waa loo baahan yahay',
    returnAfterEnd: 'Taariikhda soo noqoshadu waa inay ka danbaysaa dhammaadka fasaxa',
    scopeRequired: 'Fasallo waa inaad doorataa ugu yaraan hal fasallo',
  },
  en: {
    title: 'Holidays', add: 'Registration', registration: 'Registration', type: 'Holiday Type',
    academicYear: 'Academic Year', duration: 'Duration', startDate: 'Holiday Start Date',
    endDate: 'Return Date', scope: 'Scope', madarasa: 'Madrasa', fasallo: 'Classes',
    name: 'Holiday name', namePh: 'General Holiday', save: 'Save', cancel: 'Cancel', edit: 'Edit',
    active: 'Active', inactive: 'Inactive', activate: 'Activate', deactivate: 'Deactivate',
    delete: 'Delete', confirmDelete: 'Delete this holiday?', deleted: 'Holiday deleted',
    colReg: 'Registration', colType: 'Holiday Type', colYear: 'Academic Year', colDuration: 'Duration',
    colStart: 'Holiday Start Date', colReturn: 'Return Date', colScope: 'Scope',
    noData: 'No holidays registered yet', loadError: 'Could not load data',
    saved: 'Holiday saved', updated: 'Holiday updated',
    selectClasses: 'Select classes', weekdaysNote: 'Thursday and Friday are automatic weekly holidays.',
    customName: 'Custom name (optional)', required: 'This field is required',
    returnAfterEnd: 'Return date must be after the final holiday day',
    scopeRequired: 'Classes scope requires at least one class',
  },
  ar: {
    title: 'الإجازات', add: 'التسجيل', registration: 'التسجيل', type: 'نوع الإجازة',
    academicYear: 'السنة الدراسية', duration: 'المدة', startDate: 'تاريخ بدء الإجازة',
    endDate: 'تاريخ العودة', scope: 'النطاق', madarasa: 'المدرسة', fasallo: 'الفصول',
    name: 'اسم الإجازة', namePh: 'إجازة عامة', save: 'حفظ', cancel: 'إلغاء', edit: 'تعديل',
    active: 'نشط', inactive: 'معطّل', activate: 'تنشيط', deactivate: 'تعطيل',
    delete: 'حذف', confirmDelete: 'حذف هذه الإجازة؟', deleted: 'تم حذف الإجازة',
    colReg: 'التسجيل', colType: 'نوع الإجازة', colYear: 'السنة الدراسية', colDuration: 'المدة',
    colStart: 'تاريخ بدء الإجازة', colReturn: 'تاريخ العودة', colScope: 'النطاق',
    noData: 'لا توجد إجازات مسجلة بعد', loadError: 'تعذر تحميل البيانات',
    saved: 'تم حفظ الإجازة', updated: 'تم تحديث الإجازة',
    selectClasses: 'اختر الفصول', weekdaysNote: 'الخميس والجمعة إجازة أسبوعية تلقائية.',
    customName: 'اسم مخصص (اختياري)', required: 'هذا الحقل مطلوب',
    returnAfterEnd: 'يجب أن يكون تاريخ العودة بعد آخر يوم في الإجازة',
    scopeRequired: 'نطاق الفصول يتطلب اختيار فصل واحد على الأقل',
  },
};

const emptyForm = (yearId) => ({
  type: TYPES[0], name: '', academicYear: yearId || '', duration: '1 Maalin',
  startDate: toYmd(new Date()), returnDate: '', returnOverride: false,
  scope: 'madarasa', classes: [],
});

const fmtDate = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '—' : `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

/* ----------------------------- shared styles ----------------------------- */
const cardCls = 'rounded-2xl border border-[#E9E4F2] bg-white';
const labelCls = 'mb-2 block text-base font-semibold text-[#1F1B2E]';
const inputCls =
  'w-full min-h-[52px] rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition placeholder:font-normal placeholder:text-[#6E6782] focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15 disabled:cursor-not-allowed disabled:bg-[#F7F5FA] disabled:opacity-60';
const thCls = 'px-4 py-3.5 text-left text-sm font-bold uppercase tracking-wide text-[#6E6782]';
const secondaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8] disabled:opacity-50';
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';

const Holidays = () => {
  const { language } = useTeacherLanguage();
  const t = DICT[language] || DICT.so;
  const apiErr = (err, fallback) => {
    const { code, message } = extractApiError(err);
    return translateError(code, message || fallback);
  };
  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const [holidays, setHolidays] = useState([]);
  const [years, setYears] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm(''));

  const activeYearId = useMemo(() => (years.find((y) => y.isActive) || years[0])?._id || '', [years]);

  const load = async () => {
    setLoading(true);
    try {
      const [h, y, c] = await Promise.all([
        axios.get('/holidays'),
        axios.get('/academic-years'),
        axios.get('/classes/getAll'),
      ]);
      setHolidays(h.data.holidays || []);
      setYears(y.data.academicYears || y.data || []);
      setClasses(c.data.classes || c.data || []);
    } catch {
      toast.error(t.loadError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);
  useEffect(() => { if (!form.academicYear && activeYearId) setForm((p) => ({ ...p, academicYear: activeYearId })); }, [activeYearId]);

  const endPreview = useMemo(() => computeEnd(form.startDate, form.duration), [form.startDate, form.duration]);
  const returnPreview = form.returnOverride && form.returnDate ? form.returnDate : (endPreview ? addDays(endPreview, 1) : '');

  const openCreate = () => { setEditing(null); setForm(emptyForm(activeYearId)); setModalOpen(true); };
  const openEdit = (h) => {
    setEditing(h);
    const start = toYmd(new Date(h.startDate));
    setForm({
      type: h.type, name: h.name || '', academicYear: h.academicYear?._id || h.academicYear || '',
      duration: h.duration, startDate: start,
      returnDate: toYmd(new Date(h.returnDate)), returnOverride: true,
      scope: h.scope, classes: (h.classes || []).map((c) => c._id || c),
    });
    setModalOpen(true);
  };

  const toggleActive = async (h) => {
    try {
      await axios.patch(`/holidays/${h._id}/active`, { isActive: !h.isActive });
      await load();
      useHolidayStatusStore.getState().fetchToday(true);
    } catch (err) {
      toast.error(apiErr(err, t.loadError));
    }
  };

  const handleToggleActiveFromModal = async () => {
    if (!editing) return;
    try {
      await axios.patch(`/holidays/${editing._id}/active`, { isActive: !editing.isActive });
      toast.success(editing.isActive ? t.inactive : t.active);
      setModalOpen(false);
      await load();
      useHolidayStatusStore.getState().fetchToday(true);
    } catch (err) {
      toast.error(apiErr(err, t.loadError));
    }
  };

  const handleDelete = async () => {
    if (!editing) return;
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await axios.delete(`/holidays/${editing._id}`);
      toast.success(t.deleted);
      setModalOpen(false);
      await load();
      useHolidayStatusStore.getState().fetchToday(true);
    } catch (err) {
      toast.error(apiErr(err, t.loadError));
    }
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.type) { toast.error(t.required); return; }
    if (!form.academicYear) { toast.error(t.required); return; }
    if (!form.startDate) { toast.error(t.required); return; }
    if (form.scope === 'fasallo' && form.classes.length === 0) { toast.error(t.scopeRequired); return; }
    const end = computeEnd(form.startDate, form.duration);
    const ret = form.returnOverride && form.returnDate ? form.returnDate : addDays(end, 1);
    if (!(ret > end)) { toast.error(t.returnAfterEnd); return; }

    setSaving(true);
    try {
      const payload = {
        type: form.type, name: form.name || form.type, academicYear: form.academicYear,
        duration: form.duration, startDate: form.startDate, returnDate: ret,
        scope: form.scope, classes: form.scope === 'fasallo' ? form.classes : [],
      };
      if (editing) await axios.put(`/holidays/${editing._id}`, payload);
      else await axios.post('/holidays', payload);
      toast.success(editing ? t.updated : t.saved);
      setModalOpen(false);
      await load();
      useHolidayStatusStore.getState().fetchToday(true);
    } catch (err) {
      toast.error(apiErr(err, t.loadError));
    } finally {
      setSaving(false);
    }
  };

  const toggleClass = (id) => setForm((p) => ({
    ...p,
    classes: p.classes.includes(id) ? p.classes.filter((x) => x !== id) : [...p.classes, id],
  }));

  return (
    <div dir={dir} className="min-h-screen w-full bg-[#F7F5FA]">
      {/* Header — flat white band, side padding, purple badge */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <FiCalendar className="h-7 w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">{t.title}</h1>
                <p className="mt-1 max-w-2xl text-base text-[#6E6782] sm:text-lg">{t.weekdaysNote}</p>
              </div>
            </div>

            <button
              onClick={openCreate}
              className={primaryBtnCls}
            >
              <FiPlus className="h-5 w-5" />
              {t.add}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
        {/* Weekdays note */}
        <div className="rounded-2xl border border-[#E9E4F2] bg-[#F3EFFA] px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-base font-medium text-[#6D4AA8]">
              ✦ &nbsp;{t.weekdaysNote}&nbsp; ✦
            </p>
            <div className="hidden gap-1 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#6D4AA8]/80" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#6D4AA8]/60" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#6D4AA8]/40" />
            </div>
          </div>
        </div>

        {/* Table card */}
        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="qa-table min-w-full divide-y divide-[#E9E4F2] text-base">
              <thead>
                <tr className="bg-[#F3EFFA] text-left">
                  <th className={thCls}>{t.colReg}</th>
                  <th className={thCls}>{t.colType}</th>
                  <th className={thCls}>{t.colYear}</th>
                  <th className={thCls}>{t.colDuration}</th>
                  <th className={thCls}>{t.colStart}</th>
                  <th className={thCls}>{t.colReturn}</th>
                  <th className={thCls}>{t.colScope}</th>
                  <th className={`${thCls} text-center`}>{t.active}</th>
                  <th className={`${thCls} text-right`}> </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E4F2]">
                {loading && holidays.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-4 py-14 text-center">
                      <div className="mx-auto flex max-w-xs flex-col items-center gap-3 text-[#6E6782]">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#E9E4F2] border-t-[#6D4AA8]" />
                        <span className="text-base font-medium">{t.loadError}</span>
                      </div>
                    </td>
                  </tr>
                ) : holidays.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-4 py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8]">
                          <FiCalendar className="h-7 w-7" />
                        </div>
                        <p className="text-base font-medium text-[#6E6782]">{t.noData}</p>
                      </div>
                    </td>
                  </tr>
                ) : holidays.map((h) => (
                  <tr key={h._id} className="group transition hover:bg-[#F3EFFA]/60">
                    <td className="px-4 py-3.5 text-base text-[#6E6782]">{fmtDate(h.registrationDate)}</td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 text-base font-semibold text-[#1F1B2E]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#6D4AA8]" />
                        {h.name || h.type}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-base text-[#6E6782]">{h.academicYear?.name || '—'}</td>
                    <td className="px-4 py-3.5 text-base text-[#6E6782]">{h.duration}</td>
                    <td className="px-4 py-3.5 text-base font-semibold text-[#1F1B2E]">{fmtDate(h.startDate)}</td>
                    <td className="px-4 py-3.5 text-base font-semibold text-[#1F1B2E]">{fmtDate(h.returnDate)}</td>
                    <td className="px-4 py-3.5">
                      {h.scope === 'madarasa'
                        ? <span className="rounded-full bg-[#F3EFFA] px-2.5 py-1 text-sm font-semibold text-[#6D4AA8]">{t.madarasa}</span>
                        : (
                          <span className="rounded-full bg-[#F3EFFA] px-2.5 py-1 text-sm font-semibold text-[#6D4AA8]">
                            {t.fasallo}{(h.classes || []).length ? ` (${(h.classes || []).map((c) => c.name).join(', ')})` : ''}
                          </span>
                        )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <button
                        onClick={() => toggleActive(h)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold transition ${
                          h.isActive
                            ? 'bg-[#F3EFFA] text-[#6D4AA8] hover:bg-[#EDE7F8]'
                            : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${h.isActive ? 'bg-[#6D4AA8]' : 'bg-rose-600'}`} />
                        {h.isActive ? t.active : t.inactive}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        onClick={() => openEdit(h)}
                        className="rounded-lg p-2 text-[#6D4AA8] opacity-0 transition hover:bg-[#F3EFFA] hover:text-[#5A3C8E] group-hover:opacity-100"
                        aria-label={t.edit}
                      >
                        <FiEdit2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" dir={dir}>
          <form
            onSubmit={save}
            className="max-h-[90vh] w-full max-w-lg space-y-5 overflow-y-auto rounded-2xl border border-[#E9E4F2] bg-white p-6 shadow-2xl"
          >
            {/* Modal header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#E9E4F2] pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                  <FiCalendar className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[#1F1B2E]">{t.registration}</h3>
                  <p className="text-sm font-medium text-[#6E6782]">{t.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#6E6782] transition hover:bg-[#F3EFFA] hover:text-[#6D4AA8]"
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>

            {/* Type */}
            <div>
              <label className={labelCls}>
                {t.type} <span className="text-rose-600">*</span>
              </label>
              <select
                value={form.type}
                onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
                className={inputCls}
              >
                {TYPES.map((ty) => <option key={ty} value={ty}>{ty}</option>)}
              </select>
            </div>

            {/* Custom name */}
            <div>
              <label className={labelCls}>{t.customName}</label>
              <input
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder={t.namePh}
                className={inputCls}
              />
            </div>

            {/* Academic year */}
            <div>
              <label className={labelCls}>
                {t.academicYear} <span className="text-rose-600">*</span>
              </label>
              <select
                value={form.academicYear}
                onChange={(e) => setForm((p) => ({ ...p, academicYear: e.target.value }))}
                className={inputCls}
              >
                <option value="">—</option>
                {years.map((y) => <option key={y._id} value={y._id}>{y.name}{y.isActive ? ' ✓' : ''}</option>)}
              </select>
            </div>

            {/* Duration + start */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>
                  {t.duration} <span className="text-rose-600">*</span>
                </label>
                <select
                  value={form.duration}
                  onChange={(e) => setForm((p) => ({ ...p, duration: e.target.value }))}
                  className={inputCls}
                >
                  {DURATIONS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>
                  {t.startDate} <span className="text-rose-600">*</span>
                </label>
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            {/* Return date */}
            <div>
              <label className={labelCls}>{t.colReturn}</label>
              <input
                type="date"
                value={returnPreview}
                onChange={(e) => setForm((p) => ({ ...p, returnDate: e.target.value, returnOverride: true }))}
                className={inputCls}
              />
            </div>

            {/* Scope */}
            <div>
              <label className={labelCls}>
                {t.scope} <span className="text-rose-600">*</span>
              </label>
              <div className="flex gap-3">
                {['madarasa', 'fasallo'].map((s) => (
                  <label
                    key={s}
                    className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border p-3 text-base font-semibold transition ${
                      form.scope === s
                        ? 'border-[#6D4AA8] bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#6D4AA8]/30'
                        : 'border-[#E9E4F2] text-[#1F1B2E] hover:border-[#6D4AA8]/40 hover:bg-[#F3EFFA]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="scope"
                      checked={form.scope === s}
                      onChange={() => setForm((p) => ({ ...p, scope: s }))}
                      className="accent-[#6D4AA8]"
                    />
                    {t[s]}
                  </label>
                ))}
              </div>
            </div>

            {/* Classes */}
            {form.scope === 'fasallo' && (
              <div>
                <label className={labelCls}>{t.selectClasses}</label>
                <div className="grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] p-2.5">
                  {classes.map((c) => (
                    <label
                      key={c._id}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-base font-medium transition ${
                        form.classes.includes(c._id)
                          ? 'bg-[#F3EFFA] text-[#6D4AA8]'
                          : 'text-[#1F1B2E] hover:bg-[#F3EFFA]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={form.classes.includes(c._id)}
                        onChange={() => toggleClass(c._id)}
                        className="accent-[#6D4AA8]"
                      />
                      {c.name}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between gap-3 border-t border-[#E9E4F2] pt-4">
              <div className="flex gap-2">
                {editing && (
                  <>
                    <button
                      type="button"
                      onClick={handleToggleActiveFromModal}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#F3EFFA] px-3 text-sm font-bold text-[#6D4AA8] transition hover:bg-[#EDE7F8]"
                    >
                      <FiPower className="h-3.5 w-3.5" />
                      {editing.isActive ? t.deactivate : t.activate}
                    </button>
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-rose-100 px-3 text-sm font-bold text-rose-700 transition hover:bg-rose-200"
                    >
                      <FiTrash2 className="h-3.5 w-3.5" />
                      {t.delete}
                    </button>
                  </>
                )}
              </div>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className={secondaryBtnCls}
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={primaryBtnCls}
                >
                  {saving ? '...' : t.save}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default Holidays;