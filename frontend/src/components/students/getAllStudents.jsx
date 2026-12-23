import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiUsers, FiSearch, FiPlus, FiEye, FiEdit2, FiUserX, FiRotateCcw, FiTrash2, FiAlertTriangle,
} from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import useClassesStore from '../../store/classesStore';
import useStudentsStore from '../../store/studentsStore';
import RecordExportActions from '../common/RecordExportActions';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';

const TOAST_IDS = {
  remove: 'student-delete',
  restore: 'student-restore',
  permanentDelete: 'student-permanent-delete'
};

const translations = {
  so: {
  header: {
    title: "Maamulka Ardayda",
    subtitle: (count) => `${count} arday ayaa la helay`,
  },
  buttons: {
    newStudent: "Arday Cusub",
    edit: "Wax Ka Badal",
    delete: "Ka Bixin",
    cancel: "Jooji",
    restore: "Dib u Hawlgelin",
    permanentDelete: "Tirtir Joogto Ah",
  },
  table: {
    no: "No.",
    studentCode: "Koodh",
    name: "Magaca Ardayga",
    fee: "Fee",
    guardianName: "Waalidka",
    phone: "Tell",
    actions: "Ficilada",
  },
  dialogs: {
    deleteTitle: "Ka Bixin Ardayga",
    deleteMessage: "Ma hubtaa inaad rabto inaad ka bixin ardaygan? Diiwaannada hore waa la ilaalin doonaa.",
    restoreTitle: "Dib u Hawlgelin Ardayga",
    restoreMessage: "Ma hubtaa inaad rabto inaad dib u hawlgeliso ardaygan? Deyn bishii waxaa laga bilaabi doonaa hadda.",
    permanentDeleteTitle: "Tirtir Joogto Ah",
    permanentDeleteMessage: "TANI MA SOO CELIN KARO. Ardayga, lacagtiisa, imtixaankiisa, caafimaadkiisa, iyo dhammaan diiwaannadii hore waxaa la tirtiraya. Ma hubtaa?",
  },
  stats: {
    totalStudents: "Wadarta Ardayda",
    maleStudents: "Ardayda Labka",
    femaleStudents: "Ardayda Dheddigga",
  },
  searchPlaceholder: "Raadi ardayga...",
  status: {
    exempt: "Ka Dhaaf",
    },
    month: '/bishii',
    unassignedFee: 'Lacag lama qoondeyn',
    father: 'Aabo',
    mother: 'Hooyo',
    empty: 'Arday lama helin.',
    search: 'Raadi',
    allStudents: 'Dhammaan ardayda',
    activeStudents: 'Ardayda firfircoon',
    inactiveStudents: 'Ardayda ka baxday',
    listTitle: 'Liiska ardayda',
    viewReport: 'Warbixinta ardayga',
    deleteLoading: 'Ardayga waa la tirtirayaa…',
    deleteSuccess: 'Ardayga waa laga saaray; diiwaannadii hore waa la ilaaliyay.',
    deleteError: 'Qalad ayaa dhacay markii ardayga la saaray.',
    restoreLoading: 'Ardayga dib ayaa loo hawlgelinayaa…',
    restoreSuccess: 'Ardayga dib ayaa loo hawlgeliyay.',
    restoreError: 'Qalad ayaa dhacay markii ardayga dib loo hawlgelinayay.',
    permanentDeleteLoading: 'Ardayga si joogto ah ayaa loo tirtirayaa…',
    permanentDeleteSuccess: 'Ardayga si joogto ah ayaa loo tirtiray.',
    permanentDeleteError: 'Qalad ayaa dhacay markii ardayga la tirtirayay.',
    classLabel: 'Fasalka',
    statusLabel: 'Xaaladda',
    allStatuses: 'Dhammaan ardayda',
    studentCount: '{count} arday',
    higaadCategory: 'Higaad',
    quranCategory: 'Qur’aan',
  },
  en: {
    header: { title: 'Student Management', subtitle: (count) => `${count} students found` },
    buttons: { newStudent: 'Add student', edit: 'Edit', delete: 'Deactivate', cancel: 'Cancel', restore: 'Reactivate', permanentDelete: 'Delete permanently' },
    table: { no: 'No.', studentCode: 'Code', name: 'Student name', fee: 'Fee', guardianName: 'Guardian', phone: 'Phone', actions: 'Actions' },
    dialogs: {
      deleteTitle: 'Deactivate student',
      deleteMessage: 'Are you sure you want to deactivate this student? Historical records will be preserved.',
      restoreTitle: 'Reactivate student',
      restoreMessage: 'Are you sure you want to reactivate this student? Monthly billing will resume now.',
      permanentDeleteTitle: 'Permanently delete student',
      permanentDeleteMessage: 'This cannot be undone. The student, fees, exams, health data, and all historical records will be deleted. Continue?',
    },
    stats: { totalStudents: 'Total students', maleStudents: 'Male students', femaleStudents: 'Female students' },
    searchPlaceholder: 'Search students…',
    status: { exempt: 'Exempt' },
    month: '/month',
    unassignedFee: 'No fee assigned',
    father: 'Father',
    mother: 'Mother',
    empty: 'No students found.',
    search: 'Search',
    allStudents: 'All students',
    activeStudents: 'Active students',
    inactiveStudents: 'Inactive students',
    listTitle: 'Student list',
    viewReport: 'Student report',
    deleteLoading: 'Deactivating student…',
    deleteSuccess: 'Student deactivated; historical records were preserved.',
    deleteError: 'Could not deactivate the student.',
    restoreLoading: 'Reactivating student…',
    restoreSuccess: 'Student reactivated.',
    restoreError: 'Could not reactivate the student.',
    permanentDeleteLoading: 'Permanently deleting student…',
    permanentDeleteSuccess: 'Student permanently deleted.',
    permanentDeleteError: 'Could not delete the student.',
    classLabel: 'Class',
    statusLabel: 'Status',
    allStatuses: 'All students',
    studentCount: '{count} students',
    higaadCategory: 'Higaad',
    quranCategory: 'Quran',
  },
  ar: {
    header: { title: 'إدارة الطلاب', subtitle: (count) => `تم العثور على ${count} طالبًا` },
    buttons: { newStudent: 'إضافة طالب', edit: 'تعديل', delete: 'إلغاء التفعيل', cancel: 'إلغاء', restore: 'إعادة التفعيل', permanentDelete: 'حذف نهائي' },
    table: { no: 'الرقم', studentCode: 'الرمز', name: 'اسم الطالب', fee: 'الرسوم', guardianName: 'ولي الأمر', phone: 'الهاتف', actions: 'الإجراءات' },
    dialogs: {
      deleteTitle: 'إلغاء تفعيل الطالب',
      deleteMessage: 'هل تريد إلغاء تفعيل هذا الطالب؟ ستبقى السجلات السابقة محفوظة.',
      restoreTitle: 'إعادة تفعيل الطالب',
      restoreMessage: 'هل تريد إعادة تفعيل هذا الطالب؟ ستُستأنف الرسوم الشهرية الآن.',
      permanentDeleteTitle: 'حذف الطالب نهائيًا',
      permanentDeleteMessage: 'لا يمكن التراجع عن هذا الإجراء. سيتم حذف الطالب ورسومه واختباراته وبياناته الصحية وجميع سجلاته السابقة. هل تريد المتابعة؟',
    },
    stats: { totalStudents: 'إجمالي الطلاب', maleStudents: 'الطلاب الذكور', femaleStudents: 'الطالبات' },
    searchPlaceholder: 'ابحث عن طالب…',
    status: { exempt: 'معفى' },
    month: '/شهر',
    unassignedFee: 'لم يتم تحديد رسوم',
    father: 'الأب',
    mother: 'الأم',
    empty: 'لم يتم العثور على طلاب.',
    search: 'بحث',
    allStudents: 'جميع الطلاب',
    activeStudents: 'الطلاب النشطون',
    inactiveStudents: 'الطلاب غير النشطين',
    listTitle: 'قائمة الطلاب',
    viewReport: 'تقرير الطالب',
    deleteLoading: 'جارٍ إلغاء تفعيل الطالب…',
    deleteSuccess: 'تم إلغاء تفعيل الطالب مع الحفاظ على السجلات السابقة.',
    deleteError: 'تعذر إلغاء تفعيل الطالب.',
    restoreLoading: 'جارٍ إعادة تفعيل الطالب…',
    restoreSuccess: 'تمت إعادة تفعيل الطالب.',
    restoreError: 'تعذرت إعادة تفعيل الطالب.',
    permanentDeleteLoading: 'جارٍ حذف الطالب نهائيًا…',
    permanentDeleteSuccess: 'تم حذف الطالب نهائيًا.',
    permanentDeleteError: 'تعذر حذف الطالب.',
    classLabel: 'الفصل',
    statusLabel: 'الحالة',
    allStatuses: 'جميع الطلاب',
    studentCount: '{count} طالب',
    higaadCategory: 'الهجاء',
    quranCategory: 'القرآن',
  },
};

/* ------------------------------------------------------------------ */
/* System design (emerald + gold)                                      */
/* ------------------------------------------------------------------ */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = 'rounded-2xl bg-white shadow-sm ring-1 ring-emerald-100';
const labelCls = 'mb-1.5 block text-sm font-semibold text-stone-700';
const inputCls =
  'w-full min-w-0 rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100';
const secondaryBtnCls =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-stone-300 bg-white px-5 text-sm font-bold text-stone-700 transition hover:bg-stone-100';
const thCls = 'px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-emerald-900';
const tdCls = 'px-4 py-3 text-sm text-stone-700';

const ACTION_TONES = {
  sky: 'text-teal-600 hover:bg-teal-50 hover:text-teal-800',
  emerald: 'text-emerald-700 hover:bg-emerald-50 hover:text-emerald-900',
  rose: 'text-rose-600 hover:bg-rose-50 hover:text-rose-800',
};

// Icon-only action button: no wide text, so the actions column never overflows
const ActionButton = ({ icon: Icon, label, tone = 'emerald', onClick, disabled }) => (
  <button
    type="button"
    disabled={disabled}
    title={label}
    aria-label={label}
    onClick={(e) => { e.stopPropagation(); if (!disabled) onClick(); }}
    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${ACTION_TONES[tone]} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
  >
    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
  </button>
);

const Chip = ({ children, tone = 'emerald' }) => {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    amber: 'bg-amber-100 text-amber-900 ring-amber-200',
    stone: 'bg-stone-100 text-stone-600 ring-stone-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${tones[tone]}`}>{children}</span>
  );
};

const StatCard = ({ label, value, tone }) => {
  const tones = {
    hero: 'bg-gradient-to-br from-emerald-700 to-teal-600 text-white shadow-lg shadow-emerald-900/20',
    sky: 'bg-teal-50 text-teal-900 ring-1 ring-teal-200',
    amber: 'bg-amber-50 text-amber-900 ring-1 ring-amber-200',
  };
  return (
    <div className={`rounded-2xl p-5 ${tones[tone]}`}>
      <p className={`text-sm font-semibold ${tone === 'hero' ? 'text-emerald-100' : 'opacity-80'}`}>{label}</p>
      <p className="mt-1 text-3xl font-extrabold">{value}</p>
    </div>
  );
};

const CONFIRM_TONES = {
  emerald: { icon: 'bg-emerald-100 text-emerald-700', btn: 'from-emerald-700 to-teal-600 shadow-emerald-900/25' },
  rose: { icon: 'bg-rose-100 text-rose-700', btn: 'from-rose-600 to-rose-700 shadow-rose-900/25' },
};

const ConfirmDialog = ({ title, message, confirmLabel, cancelLabel, tone = 'emerald', icon: Icon, onConfirm, onCancel, disabled }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    onClick={onCancel}
  >
    <div
      className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/5"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start gap-4 p-6">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${CONFIRM_TONES[tone].icon}`}>
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-stone-900">{title}</h3>
          <p className="mt-2 break-words text-sm leading-6 text-stone-600">{message}</p>
        </div>
      </div>
      <div className="flex flex-col-reverse gap-3 bg-stone-50 px-6 py-4 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} disabled={disabled} className={secondaryBtnCls}>{cancelLabel}</button>
        <button
          type="button"
          onClick={(e) => { if (!disabled) onConfirm(); }}
          disabled={disabled}
          className={`inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r px-5 text-sm font-bold text-white shadow-lg transition hover:brightness-110 ${CONFIRM_TONES[tone].btn} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  </div>
);

const GetAllStudents = () => {
  const navigate = useNavigate();
  const { language } = useTeacherLanguage();
  const copy = translations[language] || translations.so;
  const {
    students,
    loading,
    toggling,
    fetchStudents,
    deleteStudent,
    setStudentActive,
    permanentlyDeleteStudent,
    searchStudents,
  } = useStudentsStore();
  const { classes, fetchClasses } = useClassesStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  // One confirmation dialog at a time: { type: 'delete' | 'restore' | 'permanent', student }
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    fetchStudents(statusFilter);
    fetchClasses();
  }, [fetchStudents, fetchClasses, statusFilter]);

  // Search and class filter work together
  const baseStudents = searchQuery ? searchStudents(searchQuery) : students;
  const byClass = selectedClass
    ? baseStudents.filter((student) => student.class?._id === selectedClass)
    : baseStudents;
  const filteredStudents = byClass.filter((student) => {
    if (statusFilter === 'active') return student.isActive !== false;
    if (statusFilter === 'inactive') return student.isActive === false;
    return true;
  });

  const closeConfirm = () => setConfirm(null);

  const handleDeleteStudent = async () => {
    const student = confirm?.student;
    if (!student) return;

    try {
      toast.loading(copy.deleteLoading, { id: TOAST_IDS.remove });
      const { success } = await deleteStudent(student._id);
      toast.dismiss(TOAST_IDS.remove);
      if (success) {
        toast.success(copy.deleteSuccess);
        closeConfirm();
        fetchStudents(statusFilter);
      }
    } catch (error) {
      toast.dismiss(TOAST_IDS.remove);
      toast.error(copy.deleteError);
    }
  };

  const handleRestoreStudent = async () => {
    const student = confirm?.student;
    if (!student) return;

    try {
      toast.loading(copy.restoreLoading, { id: TOAST_IDS.restore });
      const { success } = await setStudentActive(student._id, true);
      toast.dismiss(TOAST_IDS.restore);
      if (success) {
        toast.success(copy.restoreSuccess);
        closeConfirm();
        fetchStudents(statusFilter);
      }
    } catch (error) {
      toast.dismiss(TOAST_IDS.restore);
      toast.error(copy.restoreError);
    }
  };

  const handlePermanentDelete = async () => {
    const student = confirm?.student;
    if (!student) return;

    try {
      toast.loading(copy.permanentDeleteLoading, { id: TOAST_IDS.permanentDelete });
      const { success } = await permanentlyDeleteStudent(student._id);
      toast.dismiss(TOAST_IDS.permanentDelete);
      if (success) {
        toast.success(copy.permanentDeleteSuccess);
        closeConfirm();
        fetchStudents(statusFilter);
      }
    } catch (error) {
      toast.dismiss(TOAST_IDS.permanentDelete);
      toast.error(copy.permanentDeleteError);
    }
  };

  const openStudentReport = (studentId) => {
    navigate(`/getOneStudent?studentId=${encodeURIComponent(studentId)}`);
  };

  const getFeeDisplay = (student) => {
    if (student.monthlyFee?.exempt) {
      return <Chip tone="amber">{copy.status.exempt}</Chip>;
    }
    if (student.monthlyFee?.amount) {
      return <span className="whitespace-nowrap font-semibold text-emerald-700">${Number(student.monthlyFee.amount).toFixed(2)}{copy.month}</span>;
    }
    return <span className="text-xs text-stone-400">{copy.unassignedFee}</span>;
  };

  const getGuardianName = (student) => {
    return (
      student.guardianName ||
      (student.fatherNumber ? copy.father : student.motherNumber ? copy.mother : '—')
    );
  };

  const getGuardianPhone = (student) => {
    return student.guardianPhone || student.fatherNumber || student.motherNumber || '—';
  };

  const dialogConfig = confirm && {
    delete: {
      title: copy.dialogs.deleteTitle,
      message: copy.dialogs.deleteMessage,
      confirmLabel: copy.buttons.delete,
      tone: 'rose',
      icon: FiUserX,
      onConfirm: handleDeleteStudent,
    },
    restore: {
      title: copy.dialogs.restoreTitle,
      message: copy.dialogs.restoreMessage,
      confirmLabel: copy.buttons.restore,
      tone: 'emerald',
      icon: FiRotateCcw,
      onConfirm: handleRestoreStudent,
    },
    permanent: {
      title: copy.dialogs.permanentDeleteTitle,
      message: copy.dialogs.permanentDeleteMessage,
      confirmLabel: copy.buttons.permanentDelete,
      tone: 'rose',
      icon: FiAlertTriangle,
      onConfirm: handlePermanentDelete,
    },
  }[confirm.type];

  if (loading && students.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="w-full space-y-6 px-3 py-4 sm:px-5 sm:py-6 lg:px-8">
      {/* Banner */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-700 px-6 py-5 text-white shadow-md ring-1 ring-amber-300/30">
        <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: STAR_PATTERN }} />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-emerald-950 shadow-lg shadow-amber-500/30">
              <FiUsers className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold sm:text-2xl">{copy.header.title}</h1>
              <p className="text-sm text-emerald-100">{copy.header.subtitle(filteredStudents.length)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/createStudent')}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 px-5 text-sm font-bold text-emerald-950 shadow-lg shadow-amber-500/30 transition hover:brightness-105"
          >
            <FiPlus className="h-4 w-4" aria-hidden="true" />
            {copy.buttons.newStudent}
          </button>
        </div>
      </header>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard tone="hero" label={copy.stats.totalStudents} value={students.length} />
        <StatCard tone="sky" label={copy.stats.maleStudents} value={students.filter((s) => s.gender === 'male').length} />
        <StatCard tone="amber" label={copy.stats.femaleStudents} value={students.filter((s) => s.gender === 'female').length} />
      </div>

      {/* Filters */}
      <section className={`${cardCls} p-5`}>
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className={labelCls}>{copy.search}</label>
            <div className="relative">
              <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" aria-hidden="true" />
              <input
                type="text"
                placeholder={copy.searchPlaceholder}
                className={`${inputCls} pl-11`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>{copy.classLabel}</label>
            <select className={inputCls} value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}>
              <option value="">{copy.allStudents}</option>
              {classes.map((cls) => (
                <option key={cls._id} value={cls._id}>{cls.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{copy.statusLabel}</label>
            <select
              aria-label={copy.statusLabel}
              className={inputCls}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="active">{copy.activeStudents}</option>
              <option value="inactive">{copy.inactiveStudents}</option>
              <option value="all">{copy.allStatuses}</option>
            </select>
          </div>
        </div>
      </section>

      {/* Students table */}
      <section className={`${cardCls} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 bg-gradient-to-r from-emerald-50 to-amber-50/50 px-5 py-4">
          <h2 className="text-base font-semibold text-emerald-900">{copy.listTitle}</h2>
          <Chip>{copy.studentCount.replace('{count}', String(filteredStudents.length))}</Chip>
        </div>
        <div className="overflow-x-auto">
          <table className="qa-table min-w-full divide-y divide-emerald-100">
            <thead className="bg-emerald-50">
              <tr>
                <th className={thCls}>{copy.table.no}</th>
                <th className={thCls}>{copy.table.studentCode}</th>
                <th className={thCls}>{copy.table.name}</th>
                <th className={thCls}>{copy.table.fee}</th>
                <th className={thCls}>{copy.table.guardianName}</th>
                <th className={thCls}>{copy.table.phone}</th>
                <th className={`${thCls} text-right`}>{copy.table.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-white">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-4 py-14 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                        <FiUsers className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <p className="text-sm font-semibold text-stone-800">{copy.empty}</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student, index) => (
                  <tr key={student._id} className="transition hover:bg-amber-50/40">
                    <td className={`${tdCls} text-stone-500`}>{index + 1}</td>
                    <td className={`${tdCls} whitespace-nowrap font-mono text-xs`}>{student.studentId || '—'}</td>
                    <td className={tdCls}>
                      <div className="max-w-[15rem]">
                        <p className="truncate font-semibold text-stone-900" title={student.fullname}>{student.fullname}</p>
                        {student.educationCategory && (
                          <span className="mt-1 inline-block">
                          <Chip tone="stone">{student.educationCategory === 'HIGAAD' ? copy.higaadCategory : copy.quranCategory}</Chip>
                          </span>
                        )}
                      </div>
                    </td>
                    <td className={tdCls}>{getFeeDisplay(student)}</td>
                    <td className={tdCls}>
                      <span className="block max-w-[11rem] truncate" title={getGuardianName(student)}>{getGuardianName(student)}</span>
                    </td>
                    <td className={`${tdCls} whitespace-nowrap`}>{getGuardianPhone(student)}</td>
                    <td className={`${tdCls} text-right`}>
                      <div className="flex items-center justify-end gap-0.5">
                        <ActionButton icon={FiEye} label={copy.viewReport} tone="sky" onClick={() => openStudentReport(student._id)} />
                        <div className="shrink-0">
                          <RecordExportActions
                            compact
                            direction={language === 'ar' ? 'rtl' : 'ltr'}
                            screenshotLabel="Sawir"
                            title={copy.viewReport}
                            subtitle={student.fullname}
                            fileName={`student-${student.fullname}`}
                            fields={[
                              { label: 'Magaca ardayga', value: student.fullname },
                              { label: 'Aqoonsiga', value: student.studentId || student._id },
                              { label: 'Fasalka', value: student.class?.name || 'Fasalka La\'aan' },
                              { label: 'Heerka waxbarashada', value: student.educationCategory || 'QURAN' },
                              { label: 'Da\'da', value: student.age ?? '—' },
                              { label: 'Jinsiga', value: student.gender === 'male' ? 'Lab' : 'Dheddig' },
                              { label: 'Lambarka hooyada', value: student.motherNumber || '—' },
                              { label: 'Lambarka aabbaha', value: student.fatherNumber || '—' },
                            ]}
                          />
                        </div>
                        <ActionButton icon={FiEdit2} label={copy.buttons.edit} tone="emerald" onClick={() => navigate(`/editStudent/${student._id}`)} />

                        {student.isActive === false ? (
                          <>
                            <ActionButton icon={FiRotateCcw} label={copy.buttons.restore} tone="emerald" disabled={toggling} onClick={() => setConfirm({ type: 'restore', student })} />
                            <ActionButton icon={FiTrash2} label={copy.buttons.permanentDelete} tone="rose" disabled={toggling} onClick={() => setConfirm({ type: 'permanent', student })} />
                          </>
                        ) : (
                          <ActionButton icon={FiUserX} label={copy.buttons.delete} tone="rose" disabled={toggling} onClick={() => setConfirm({ type: 'delete', student })} />
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {confirm && dialogConfig && (
        <ConfirmDialog
          {...dialogConfig}
          cancelLabel={copy.buttons.cancel}
          onCancel={closeConfirm}
          disabled={toggling}
        />
      )}
    </div>
  );
};

export default GetAllStudents;
