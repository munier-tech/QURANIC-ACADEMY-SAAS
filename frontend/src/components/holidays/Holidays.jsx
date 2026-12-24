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
    <div dir={dir} className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white">
      <div className="container mx-auto max-w-7xl px-4 py-8">

        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-lg shadow-emerald-700/30">
              <FiCalendar className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-emerald-950">{t.title}</h1>
              <p className="text-sm font-medium text-emerald-800">{t.weekdaysNote}</p>
            </div>
          </div>

          <button
            onClick={openCreate}
            className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-700/30 transition hover:from-emerald-800 hover:to-emerald-900 hover:shadow-emerald-800/40 active:scale-[0.98]"
          >
            <FiPlus className="h-4 w-4 transition group-hover:rotate-90" />
            {t.add}
          </button>
        </div>

        {/* Decorative ayah-style banner */}
        <div className="mb-5 overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-700 via-emerald-800 to-emerald-900 px-5 py-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-white">
              ✦ &nbsp;{t.weekdaysNote}&nbsp; ✦
            </p>
            <div className="hidden gap-1 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300/80" />
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300/60" />
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300/40" />
            </div>
          </div>
        </div>

        {/* Table card */}
        <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm shadow-emerald-900/10">
          <div className="overflow-x-auto">
            <table className="qa-table min-w-full divide-y divide-emerald-200 text-sm">
              <thead>
                <tr className="bg-emerald-100/70 text-left text-[11px] font-bold uppercase tracking-wider text-emerald-950">
                  <th className="px-4 py-3.5">{t.colReg}</th>
                  <th className="px-4 py-3.5">{t.colType}</th>
                  <th className="px-4 py-3.5">{t.colYear}</th>
                  <th className="px-4 py-3.5">{t.colDuration}</th>
                  <th className="px-4 py-3.5">{t.colStart}</th>
                  <th className="px-4 py-3.5">{t.colReturn}</th>
                  <th className="px-4 py-3.5">{t.colScope}</th>
                  <th className="px-4 py-3.5 text-center">{t.active}</th>
                  <th className="px-4 py-3.5 text-right"> </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100">
                {loading && holidays.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-4 py-14 text-center">
                      <div className="mx-auto flex max-w-xs flex-col items-center gap-3 text-emerald-800">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-300 border-t-emerald-700" />
                        <span className="text-sm font-medium">{t.loadError}</span>
                      </div>
                    </td>
                  </tr>
                ) : holidays.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-4 py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                          <FiCalendar className="h-7 w-7" />
                        </div>
                        <p className="text-sm font-medium text-emerald-900">{t.noData}</p>
                      </div>
                    </td>
                  </tr>
                ) : holidays.map((h) => (
                  <tr key={h._id} className="group transition hover:bg-emerald-50/70">
                    <td className="px-4 py-3.5 text-emerald-900">{fmtDate(h.registrationDate)}</td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-950">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                        {h.name || h.type}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-emerald-900">{h.academicYear?.name || '—'}</td>
                    <td className="px-4 py-3.5 text-emerald-900">{h.duration}</td>
                    <td className="px-4 py-3.5 font-semibold text-emerald-950">{fmtDate(h.startDate)}</td>
                    <td className="px-4 py-3.5 font-semibold text-emerald-950">{fmtDate(h.returnDate)}</td>
                    <td className="px-4 py-3.5">
                      {h.scope === 'madarasa'
                        ? <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-900">{t.madarasa}</span>
                        : (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-900">
                            {t.fasallo}{(h.classes || []).length ? ` (${(h.classes || []).map((c) => c.name).join(', ')})` : ''}
                          </span>
                        )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <button
                        onClick={() => toggleActive(h)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                          h.isActive
                            ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                            : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${h.isActive ? 'bg-emerald-600' : 'bg-rose-600'}`} />
                        {h.isActive ? t.active : t.inactive}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        onClick={() => openEdit(h)}
                        className="rounded-lg p-2 text-emerald-700 opacity-0 transition hover:bg-emerald-100 hover:text-emerald-900 group-hover:opacity-100"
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
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/50 p-4 backdrop-blur-sm" dir={dir}>
          <form
            onSubmit={save}
            className="max-h-[90vh] w-full max-w-lg space-y-5 overflow-y-auto rounded-2xl border border-emerald-200 bg-white p-6 shadow-2xl shadow-emerald-950/30"
          >
            {/* Modal header */}
            <div className="flex items-start justify-between gap-3 border-b border-emerald-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-md shadow-emerald-700/25">
                  <FiCalendar className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-emerald-950">{t.registration}</h3>
                  <p className="text-xs font-medium text-emerald-800">{t.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-emerald-700 transition hover:bg-emerald-100 hover:text-emerald-900"
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>

            {/* Type */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900">
                {t.type} <span className="text-rose-600">*</span>
              </label>
              <select
                value={form.type}
                onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
                className="w-full rounded-xl border border-emerald-300 bg-emerald-50/40 p-2.5 text-sm font-medium text-emerald-950 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25"
              >
                {TYPES.map((ty) => <option key={ty} value={ty}>{ty}</option>)}
              </select>
            </div>

            {/* Custom name */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900">
                {t.customName}
              </label>
              <input
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder={t.namePh}
                className="w-full rounded-xl border border-emerald-300 bg-emerald-50/40 p-2.5 text-sm font-medium text-emerald-950 placeholder:text-emerald-700/70 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25"
              />
            </div>

            {/* Academic year */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900">
                {t.academicYear} <span className="text-rose-600">*</span>
              </label>
              <select
                value={form.academicYear}
                onChange={(e) => setForm((p) => ({ ...p, academicYear: e.target.value }))}
                className="w-full rounded-xl border border-emerald-300 bg-emerald-50/40 p-2.5 text-sm font-medium text-emerald-950 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25"
              >
                <option value="">—</option>
                {years.map((y) => <option key={y._id} value={y._id}>{y.name}{y.isActive ? ' ✓' : ''}</option>)}
              </select>
            </div>

            {/* Duration + start */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900">
                  {t.duration} <span className="text-rose-600">*</span>
                </label>
                <select
                  value={form.duration}
                  onChange={(e) => setForm((p) => ({ ...p, duration: e.target.value }))}
                  className="w-full rounded-xl border border-emerald-300 bg-emerald-50/40 p-2.5 text-sm font-medium text-emerald-950 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25"
                >
                  {DURATIONS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900">
                  {t.startDate} <span className="text-rose-600">*</span>
                </label>
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                  className="w-full rounded-xl border border-emerald-300 bg-emerald-50/40 p-2.5 text-sm font-medium text-emerald-950 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25"
                />
              </div>
            </div>

            {/* Return date */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900">
                {t.colReturn}
              </label>
              <input
                type="date"
                value={returnPreview}
                onChange={(e) => setForm((p) => ({ ...p, returnDate: e.target.value, returnOverride: true }))}
                className="w-full rounded-xl border border-emerald-300 bg-emerald-50/40 p-2.5 text-sm font-medium text-emerald-950 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25"
              />
            </div>

            {/* Scope */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900">
                {t.scope} <span className="text-rose-600">*</span>
              </label>
              <div className="flex gap-3">
                {['madarasa', 'fasallo'].map((s) => (
                  <label
                    key={s}
                    className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border p-2.5 text-sm font-semibold transition ${
                      form.scope === s
                        ? 'border-emerald-600 bg-emerald-100 text-emerald-950 ring-1 ring-emerald-600/30'
                        : 'border-emerald-300 text-emerald-800 hover:border-emerald-400 hover:bg-emerald-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="scope"
                      checked={form.scope === s}
                      onChange={() => setForm((p) => ({ ...p, scope: s }))}
                      className="accent-emerald-700"
                    />
                    {t[s]}
                  </label>
                ))}
              </div>
            </div>

            {/* Classes */}
            {form.scope === 'fasallo' && (
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900">
                  {t.selectClasses}
                </label>
                <div className="grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto rounded-xl border border-emerald-300 bg-emerald-50/30 p-2.5">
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
                        className="accent-emerald-700"
                      />
                      {c.name}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between gap-3 border-t border-emerald-200 pt-4">
              <div className="flex gap-2">
                {editing && (
                  <>
                    <button
                      type="button"
                      onClick={handleToggleActiveFromModal}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                    >
                      <FiPower className="h-3.5 w-3.5" />
                      {editing.isActive ? t.deactivate : t.activate}
                    </button>
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 px-3 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50"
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
                  className="rounded-xl border border-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900 disabled:from-emerald-300 disabled:to-emerald-300"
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