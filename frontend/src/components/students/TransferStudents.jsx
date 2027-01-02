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

/* ----------------------------- shared styles ----------------------------- */
const labelCls = 'mb-2 block text-base font-semibold text-[#1F1B2E]';
const inputCls =
  'w-full min-h-[52px] min-w-0 rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15';
const secondaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8] disabled:opacity-50';
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';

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
    <div dir={dir} className="min-h-screen w-full bg-[#F7F5FA]">
      {/* Header — flat white band, no side margin */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
              <FiRefreshCw className="h-7 w-7" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">{t.title}</h1>
              {academicYear && (
                <p className="mt-1 text-base text-[#6E6782] sm:text-lg">
                  {t.academicYear}: {academicYear}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#6D4AA8] transition hover:bg-[#EDE7F8] sm:w-auto"
          >
            <FiArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            {t.back}
          </button>
        </div>
      </header>

      <main className="w-full pb-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full space-y-0"
        >
          {/* Class pickers — flat band */}
          <section className="w-full border-b border-[#E9E4F2] bg-white py-6">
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

          {/* Students — flat band */}
          <section className="w-full border-b border-[#E9E4F2] bg-white py-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-xl font-bold text-[#1F1B2E]">
                <FiSearch className="h-5 w-5 shrink-0 text-[#6D4AA8]" aria-hidden="true" />
                {t.studentsInClass}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <FiSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#6D4AA8]" aria-hidden="true" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t.search}
                    className={`${inputCls} w-64 pl-11`}
                  />
                </div>
                <button
                  type="button"
                  onClick={selectAll}
                  className="min-h-[48px] rounded-xl bg-[#F3EFFA] px-4 py-2 text-base font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2] transition hover:bg-[#EDE7F8]"
                >
                  {t.selectAll}
                </button>
                <button
                  type="button"
                  onClick={deselectAll}
                  className="min-h-[48px] rounded-xl bg-[#F7F5FA] px-4 py-2 text-base font-semibold text-[#6E6782] ring-1 ring-[#E9E4F2] transition hover:bg-[#E9E4F2]"
                >
                  {t.deselectAll}
                </button>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto rounded-2xl border border-[#E9E4F2]">
              {loading && classStudents.length === 0 ? (
                <div className="p-6 text-center text-[#6E6782]">{t.loadError}</div>
              ) : visibleStudents.length === 0 ? (
                <div className="p-6 text-center text-[#6E6782]">{t.noStudents}</div>
              ) : (
                <ul className="divide-y divide-[#E9E4F2]">
                  {visibleStudents.map((s) => (
                    <li key={s._id}>
                      <label className="flex cursor-pointer items-center gap-3 px-4 py-3 transition hover:bg-[#F3EFFA]/60">
                        <input
                          type="checkbox"
                          checked={selected.includes(String(s._id))}
                          onChange={() => toggle(String(s._id))}
                          className="h-4 w-4 shrink-0 rounded border-[#E9E4F2] accent-[#6D4AA8]"
                        />
                        <span className="font-semibold text-[#1F1B2E]">{s.fullname}</span>
                        <span className="ml-auto font-mono text-xs text-[#6E6782]">{s.studentId || '—'}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Selected summary — flat band */}
          <section className="w-full border-b border-[#E9E4F2] bg-white py-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 text-xl font-bold text-[#1F1B2E]">
                <FiRefreshCw className="h-5 w-5 shrink-0 text-[#6D4AA8]" aria-hidden="true" />
                {t.selectedTitle}
              </h3>
              <span className="rounded-full bg-[#6D4AA8] px-4 py-1.5 text-lg font-extrabold text-white shadow-md shadow-[#6D4AA8]/30">
                {selectedStudents.length}
              </span>
            </div>
            {selectedStudents.length === 0 ? (
              <p className="mt-3 text-base text-[#6E6782]">{t.noneSelected}</p>
            ) : (
              <ul className="mt-3 max-h-48 space-y-1.5 overflow-y-auto">
                {selectedStudents.map((s) => (
                  <li key={s._id} className="flex items-center justify-between rounded-xl bg-[#F7F5FA] px-4 py-2.5 text-base text-[#1F1B2E] ring-1 ring-[#E9E4F2]">
                    <span className="truncate font-semibold text-[#1F1B2E]">{s.fullname}</span>
                    <span className="ml-3 shrink-0 font-mono text-xs text-[#6E6782]">{s.studentId || '—'}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Action — flat band footer */}
          <section className="w-full bg-white py-5">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                disabled={busy || selected.length === 0}
                className={primaryBtnCls}
              >
                <FiRefreshCw className="h-5 w-5 shrink-0" aria-hidden="true" />
                {t.transfer}
              </button>
            </div>
          </section>
        </motion.div>
      </main>

      {/* Confirm modal */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F1B2E]/50 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !busy && setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-t-2xl border border-[#E9E4F2] bg-white shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-4 p-6">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <FiRefreshCw className="h-6 w-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-xl font-semibold text-[#1F1B2E]">{t.confirmTitle}</h3>
                <p className="mt-2 break-words text-base leading-7 text-[#6E6782]">
                  {t.confirmMsg(selected.length, toClassName)}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-[#E9E4F2] bg-[#F7F5FA] p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex sm:justify-end sm:gap-3 sm:px-6">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={busy}
                className={secondaryBtnCls}
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={doTransfer}
                disabled={busy}
                className={primaryBtnCls}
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