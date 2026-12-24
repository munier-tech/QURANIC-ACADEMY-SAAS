import { useEffect, useMemo, useState } from 'react';
import { FiArrowLeft, FiSearch, FiRefreshCw } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import { motion } from 'framer-motion';
import useStudentsStore from '../../store/studentsStore';
import useClassesStore from '../../store/classesStore';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import axios from '../../config/axios';

const DICT = {
  so: {
    title: 'Badal Ardayda / Transfer Students', back: 'Ku noqo Ardayda',
    currentClass: 'Fasalka hadda', newClass: 'Fasalka cusub',
    selectCurrent: 'Dooro fasalka hadda', selectNew: 'Dooro fasalka cusub',
    studentsInClass: 'Ardayda fasalka', selectAll: 'Dhammaan xulo', deselectAll: 'Dhammaan saar',
    search: 'Raadi magaca ama koodhka...', noStudents: 'Fasalkaan arday ma leh',
    selectedTitle: 'Ardayda la doortay', noneSelected: 'Weli arday lama dooran',
    transfer: 'U Wareeji Fasalka Cusub', confirmTitle: 'Xaqiiji wareejinta',
    confirmMsg: (n, c) => `${n} arday ayaa loo wareejiyayaa fasalka ${c}. Ma hubtaa?`,
    confirmOk: 'Haa, wareeji', cancel: 'Jooji', academicYear: 'Sannadka Dugsiyeedka',
    sameClass: 'Fasalka cusub ma noqon karo kii hore', selectBoth: 'Dooro labada fasal',
    success: (n) => `${n} arday waa la wareejiyay`, loadError: 'Xogta lama soo gelin karin',
  },
  en: {
    title: 'Transfer Students', back: 'Back to Students',
    currentClass: 'Current Class', newClass: 'New Class',
    selectCurrent: 'Select current class', selectNew: 'Select new class',
    studentsInClass: 'Students in class', selectAll: 'Select All', deselectAll: 'Deselect All',
    search: 'Search by name or code...', noStudents: 'This class has no students',
    selectedTitle: 'Selected Students', noneSelected: 'No students selected yet',
    transfer: 'Transfer to New Class', confirmTitle: 'Confirm transfer',
    confirmMsg: (n, c) => `${n} student(s) will be transferred to ${c}. Are you sure?`,
    confirmOk: 'Yes, transfer', cancel: 'Cancel', academicYear: 'Academic Year',
    sameClass: 'New class cannot be the current class', selectBoth: 'Select both classes',
    success: (n) => `${n} student(s) transferred`, loadError: 'Could not load data',
  },
  ar: {
    title: 'نقل الطلاب', back: 'العودة إلى الطلاب',
    currentClass: 'الفصل الحالي', newClass: 'الفصل الجديد',
    selectCurrent: 'اختر الفصل الحالي', selectNew: 'اختر الفصل الجديد',
    studentsInClass: 'طلاب الفصل', selectAll: 'تحديد الكل', deselectAll: 'إلغاء التحديد',
    search: 'ابحث بالاسم أو الرمز...', noStudents: 'لا يوجد طلاب في هذا الفصل',
    selectedTitle: 'الطلاب المحددون', noneSelected: 'لم يتم تحديد طلاب بعد',
    transfer: 'نقل إلى الفصل الجديد', confirmTitle: 'تأكيد النقل',
    confirmMsg: (n, c) => `سيتم نقل ${n} طالبًا إلى ${c}. هل أنت متأكد؟`,
    confirmOk: 'نعم، انقل', cancel: 'إلغاء', academicYear: 'العام الدراسي',
    sameClass: 'الفصل الجديد لا يمكن أن يكون الحالي', selectBoth: 'اختر كلا الفصلين',
    success: (n) => `تم نقل ${n} طالبًا`, loadError: 'تعذر تحميل البيانات',
  },
};

const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6';
const labelCls = 'mb-1.5 block text-sm font-semibold text-slate-700';
const inputCls =
  'w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm';

const TransferStudents = () => {
  const { language } = useTeacherLanguage();
  const t = DICT[language] || DICT.so;
  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const { students, fetchStudents, transferStudents, loading } = useStudentsStore();
  const { classes, fetchClasses } = useClassesStore();

  const [fromClassId, setFromClassId] = useState('');
  const [toClassId, setToClassId] = useState('');
  const [selected, setSelected] = useState([]);
  const [search, setSearch] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [academicYear, setAcademicYear] = useState('');

  useEffect(() => {
    fetchClasses();
    fetchStudents('all');
    axios.get('/academic-years/active').then((res) => {
      setAcademicYear(res.data?.academicYear?.name || res.data?.name || '');
    }).catch(() => {});
  }, [fetchClasses, fetchStudents]);

  const classStudents = useMemo(() => {
    if (!fromClassId) return [];
    return (students || []).filter((s) => String(s.class?._id || s.class) === String(fromClassId) && s.isActive !== false);
  }, [students, fromClassId]);

  const visibleStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return classStudents;
    return classStudents.filter((s) =>
      s.fullname?.toLowerCase().includes(q) || String(s.studentId || '').toLowerCase().includes(q));
  }, [classStudents, search]);

  const selectedStudents = useMemo(
    () => classStudents.filter((s) => selected.includes(String(s._id))),
    [classStudents, selected]
  );

  const changeFromClass = (id) => {
    setFromClassId(id);
    setSelected([]);
    setSearch('');
    if (toClassId === id) setToClassId('');
  };

  const toggle = (id) => setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  const selectAll = () => setSelected(visibleStudents.map((s) => String(s._id)));
  const deselectAll = () => setSelected([]);

  const doTransfer = async () => {
    if (!fromClassId || !toClassId) { toast.error(t.selectBoth); return; }
    if (fromClassId === toClassId) { toast.error(t.sameClass); return; }
    if (selected.length === 0) { toast.error(t.noneSelected); return; }
    setBusy(true);
    const { success, transferred } = await transferStudents(fromClassId, toClassId, selected);
    setBusy(false);
    if (success) {
      setConfirmOpen(false);
      setSelected([]);
      await fetchStudents('all');
      toast.success(t.success(transferred ?? selected.length));
    }
  };

  const toClassName = classes.find((c) => String(c._id) === String(toClassId))?.name || '';

  return (
    <div dir={dir} className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
              <FiRefreshCw className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                {t.title}
              </h1>
              {academicYear && (
                <p className="mt-2 text-sm text-emerald-100 sm:text-base">
                  {t.academicYear}: {academicYear}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white/15 px-6 text-sm font-semibold ring-1 ring-white/30 backdrop-blur transition hover:bg-white/25 md:w-auto"
          >
            <FiArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t.back}
          </button>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-auto w-full max-w-4xl space-y-6"
        >
          {/* Floating class pickers card overlapping the hero */}
          <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelCls}>{t.currentClass}</label>
                <select
                  value={fromClassId}
                  onChange={(e) => changeFromClass(e.target.value)}
                  className={inputCls}
                >
                  <option value="">{t.selectCurrent}</option>
                  {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>{t.newClass}</label>
                <select
                  value={toClassId}
                  onChange={(e) => setToClassId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">{t.selectNew}</option>
                  {classes
                    .filter((c) => String(c._id) !== String(fromClassId))
                    .map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </div>
            </div>
          </section>

          {/* Students card */}
          <section className={cardCls}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <FiSearch className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                {t.studentsInClass}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <FiSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t.search}
                    className={`${inputCls} w-56 pl-11`}
                  />
                </div>
                <button
                  type="button"
                  onClick={selectAll}
                  className="min-h-[40px] rounded-xl bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                >
                  {t.selectAll}
                </button>
                <button
                  type="button"
                  onClick={deselectAll}
                  className="min-h-[40px] rounded-xl bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-200"
                >
                  {t.deselectAll}
                </button>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto rounded-2xl ring-1 ring-slate-200">
              {loading && classStudents.length === 0 ? (
                <div className="p-6 text-center text-slate-400">{t.loadError}</div>
              ) : visibleStudents.length === 0 ? (
                <div className="p-6 text-center text-slate-400">{t.noStudents}</div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {visibleStudents.map((s) => (
                    <li key={s._id}>
                      <label className="flex cursor-pointer items-center gap-3 px-4 py-3 transition hover:bg-emerald-50/40">
                        <input
                          type="checkbox"
                          checked={selected.includes(String(s._id))}
                          onChange={() => toggle(String(s._id))}
                          className="h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span className="font-semibold text-slate-900">{s.fullname}</span>
                        <span className="ml-auto font-mono text-xs text-slate-500">{s.studentId || '—'}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Selected summary card */}
          <section className={`${cardCls} bg-emerald-50/70 ring-emerald-200`}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 font-bold text-emerald-900">
                <FiRefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t.selectedTitle}
              </h3>
              <span className="rounded-full bg-emerald-600 px-3 py-1 text-lg font-extrabold text-white shadow-md shadow-emerald-500/30">
                {selectedStudents.length}
              </span>
            </div>
            {selectedStudents.length === 0 ? (
              <p className="mt-2 text-sm text-emerald-700/80">{t.noneSelected}</p>
            ) : (
              <ul className="mt-3 max-h-40 space-y-1.5 overflow-y-auto pr-1">
                {selectedStudents.map((s) => (
                  <li key={s._id} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-sm text-slate-700 ring-1 ring-emerald-200">
                    <span className="truncate font-semibold text-slate-900">{s.fullname}</span>
                    <span className="ml-3 shrink-0 font-mono text-xs text-slate-500">{s.studentId || '—'}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Action */}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={busy || selected.length === 0}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 py-3 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FiRefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t.transfer}
            </button>
          </div>
        </motion.div>
      </main>

      {/* Confirm modal */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !busy && setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-4 p-6">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <FiRefreshCw className="h-6 w-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-lg font-semibold text-slate-900">{t.confirmTitle}</h3>
                <p className="mt-2 break-words text-sm leading-6 text-slate-600">
                  {t.confirmMsg(selected.length, toClassName)}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-slate-50 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex sm:justify-end sm:gap-3 sm:px-6">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={busy}
                className="min-h-[48px] rounded-2xl bg-slate-200 px-6 font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400 disabled:opacity-50"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={doTransfer}
                disabled={busy}
                className="flex min-h-[48px] items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:opacity-50"
              >
                {busy ? '...' : t.confirmOk}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TransferStudents;