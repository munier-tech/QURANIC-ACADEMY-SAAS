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
    <motion.div dir={dir} className="container mx-auto px-4 py-8 max-w-4xl" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="mb-6 flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-2xl font-bold text-gray-800">{t.title}</h1>
        {academicYear && (
          <span className="text-sm text-gray-500 bg-gray-100 rounded-full px-3 py-1">{t.academicYear}: {academicYear}</span>
        )}
      </div>

      <div className="bg-white rounded-lg shadow p-6 space-y-6">
        {/* Class selectors */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t.currentClass}</label>
            <select value={fromClassId} onChange={(e) => changeFromClass(e.target.value)}
              className="w-full border rounded-md p-2 focus:ring-2 focus:ring-emerald-500">
              <option value="">{t.selectCurrent}</option>
              {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t.newClass}</label>
            <select value={toClassId} onChange={(e) => setToClassId(e.target.value)}
              className="w-full border rounded-md p-2 focus:ring-2 focus:ring-emerald-500">
              <option value="">{t.selectNew}</option>
              {classes.filter((c) => String(c._id) !== String(fromClassId)).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </div>
        </div>

        {/* Students in current class */}
        <div>
          <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
            <h2 className="text-lg font-semibold text-gray-700">{t.studentsInClass}</h2>
            <div className="flex items-center gap-2">
              <div className="relative">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t.search}
                  className="pl-9 pr-3 py-1.5 border rounded-md text-sm w-56" />
              </div>
              <button onClick={selectAll} className="text-sm text-emerald-600 hover:underline">{t.selectAll}</button>
              <button onClick={deselectAll} className="text-sm text-gray-500 hover:underline">{t.deselectAll}</button>
            </div>
          </div>

          <div className="border rounded-md divide-y max-h-80 overflow-y-auto">
            {loading && classStudents.length === 0
              ? <div className="p-6 text-center text-gray-400">{t.loadError}</div>
              : visibleStudents.length === 0
                ? <div className="p-6 text-center text-gray-400">{t.noStudents}</div>
                : visibleStudents.map((s) => (
                  <label key={s._id} className="flex items-center gap-3 p-3 hover:bg-gray-50 cursor-pointer">
                    <input type="checkbox" checked={selected.includes(String(s._id))} onChange={() => toggle(String(s._id))} className="h-4 w-4" />
                    <span className="font-medium text-gray-800">{s.fullname}</span>
                    <span className="ml-auto text-xs font-mono text-gray-500">{s.studentId || '—'}</span>
                  </label>
                ))}
          </div>
        </div>

        {/* Selected summary */}
        <div className="bg-emerald-50 rounded-md p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">{t.selectedTitle}</h3>
            <span className="text-2xl font-bold text-emerald-600">{selectedStudents.length}</span>
          </div>
          {selectedStudents.length === 0
            ? <p className="text-sm text-gray-500 mt-1">{t.noneSelected}</p>
            : <ul className="mt-2 space-y-1 max-h-40 overflow-y-auto">
              {selectedStudents.map((s) => (
                <li key={s._id} className="text-sm text-gray-700 flex justify-between">
                  <span>{s.fullname}</span><span className="font-mono text-gray-500">{s.studentId || '—'}</span>
                </li>
              ))}
            </ul>}
        </div>

        <div className="flex justify-end">
          <button onClick={() => setConfirmOpen(true)} disabled={busy || selected.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 disabled:bg-emerald-300">
            <FiRefreshCw className="h-4 w-4" /> {t.transfer}
          </button>
        </div>
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-medium text-gray-900">{t.confirmTitle}</h3>
            <p className="text-sm text-gray-500 mt-3">{t.confirmMsg(selected.length, toClassName)}</p>
            <div className="mt-5 flex justify-end gap-3">
              <button onClick={() => setConfirmOpen(false)} className="px-4 py-2 border rounded-md text-gray-700 hover:bg-gray-50">{t.cancel}</button>
              <button onClick={doTransfer} disabled={busy} className="px-4 py-2 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 disabled:bg-emerald-300">{busy ? '...' : t.confirmOk}</button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default TransferStudents;