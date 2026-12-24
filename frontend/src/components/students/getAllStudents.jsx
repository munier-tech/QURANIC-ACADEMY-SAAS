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
  permanentDelete: 'student-permanent-delete',
};

/* ----------------------------- translations ----------------------------- */
const translations = {
  so: {
    header: { title: 'Maamulka Ardayda', subtitle: (count) => `${count} arday ayaa la helay` },
    buttons: { newStudent: 'Arday Cusub', edit: 'Wax Ka Badal', delete: 'ka saar ardayga', cancel: 'Jooji', restore: 'Dib ugu soo celi ardayga madarasada', permanentDelete: 'Tirtir Joogto Ah' },
    table: { no: 'No.', studentCode: 'Koodh', name: 'Magaca Ardayga', fee: 'Fee', guardianName: 'Waalidka', phone: 'Tell', actions: 'Ficilada' },
    dialogs: {
      deleteTitle: 'Ka Saar Ardayga',
      deleteMessage: 'Ma hubtaa inaad rabto inaad ka Saarto ardaygan? Diiwaannada hore waa la ilaalin doonaa.',
      restoreTitle: 'Dib ugu so celi madarasada Ardaygan',
      restoreMessage: 'Ma hubtaa inaad rabto inaad dib ugu so celiso madarasada ardaygan? Deynta bishii waxaa laga bilaabi doonaa hadda.',
      permanentDeleteTitle: 'Tirtir Joogto Ah',
      permanentDeleteMessage: 'TANI MA SOO CELIN KARO. Ardayga, lacagtiisa, imtixaankiisa, caafimaadkiisa, iyo dhammaan diiwaannadii hore waxaa la tirtiraya. Ma hubtaa?',
    },
    stats: { totalStudents: 'Wadarta Ardayda', maleStudents: 'Ardayda Labka', femaleStudents: 'Ardayda Dheddigga' },
    searchPlaceholder: 'Raadi ardayga...',
    status: { exempt: 'Ka Dhaaf' },
    month: '/bishii',
    unassignedFee: 'Lacag lama qoondeyn',
    father: 'Aabo',
    mother: 'Hooyo',
    empty: 'Arday lama helin.',
    search: 'Raadi',
    allStudents: 'Dhammaan ardayda',
    activeStudents: 'Ardayda Ku dhigata madarasada',
    inactiveStudents: 'Ardayda ka baxday',
    listTitle: 'Liiska ardayda',
    viewReport: 'Warbixinta ardayga',
    deleteLoading: 'Ardayga waa la tirtirayaa…',
    deleteSuccess: 'Ardayga waa laga saaray; diiwaannadii hore waa la ilaaliyay.',
    deleteError: 'Qalad ayaa dhacay markii ardayga la saaray.',
    restoreLoading: 'Ardayga dib ayaa looso celinaya',
    restoreSuccess: 'Ardayga dib ayaa loo celiyay.',
    restoreError: 'Qalad ayaa dhacay markii ardayga dib loo celinayay.',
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

/* ----------------------------- shared styles ----------------------------- */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6';
const labelCls = 'mb-1.5 block text-sm font-semibold text-slate-700';
const inputCls =
  'w-full min-h-[48px] min-w-0 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm';
const secondaryBtnCls =
  'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-200 px-6 text-sm font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400';

const ACTION_TONES = {
  sky: 'text-teal-600 hover:bg-teal-50 hover:text-teal-800',
  emerald: 'text-emerald-700 hover:bg-emerald-50 hover:text-emerald-900',
  rose: 'text-rose-600 hover:bg-rose-50 hover:text-rose-800',
};

const ActionButton = ({ icon: Icon, label, tone = 'emerald', onClick, disabled }) => (
  <button
    type="button"
    disabled={disabled}
    title={label}
    aria-label={label}
    onClick={(e) => { e.stopPropagation(); if (!disabled) onClick(); }}
    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${ACTION_TONES[tone]} ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
  >
    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
  </button>
);

const Chip = ({ children, tone = 'emerald' }) => {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200',
    stone: 'bg-slate-100 text-slate-600 ring-slate-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${tones[tone]}`}>{children}</span>
  );
};

const StatCard = ({ label, value, tone }) => {
  const tones = {
    hero: 'bg-gradient-to-br from-emerald-700 to-amber-600 text-white shadow-lg shadow-emerald-500/30',
    sky: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
    amber: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  };
  return (
    <div className={`rounded-2xl p-4 ${tones[tone]}`}>
      <p className={`text-sm font-semibold ${tone === 'hero' ? 'text-emerald-100' : 'opacity-80'}`}>{label}</p>
      <p className="mt-1 text-3xl font-extrabold tracking-tight">{value}</p>
    </div>
  );
};

const CONFIRM_TONES = {
  emerald: { icon: 'bg-emerald-100 text-emerald-700', btn: 'from-emerald-700 to-amber-600 shadow-emerald-500/30' },
  rose: { icon: 'bg-rose-100 text-rose-700', btn: 'from-rose-600 to-rose-700 shadow-rose-500/30' },
};

const ConfirmDialog = ({ title, message, confirmLabel, cancelLabel, tone = 'emerald', icon: Icon, onConfirm, onCancel, disabled }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    onClick={onCancel}
    role="dialog"
    aria-modal="true"
    aria-label={title}
  >
    <div
      className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start gap-4 p-6">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${CONFIRM_TONES[tone].icon}`}>
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
          <p className="mt-2 break-words text-sm leading-6 text-slate-600">{message}</p>
        </div>
      </div>
      <div className="flex flex-col-reverse gap-3 bg-slate-50 px-6 py-4 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} disabled={disabled} className={secondaryBtnCls}>{cancelLabel}</button>
        <button
          type="button"
          onClick={(e) => { if (!disabled) onConfirm(); }}
          disabled={disabled}
          className={`inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-gradient-to-r px-6 text-sm font-bold text-white shadow-lg transition hover:brightness-110 ${CONFIRM_TONES[tone].btn} ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  </div>
);

/* ----------------------------- page ----------------------------- */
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
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    fetchStudents(statusFilter);
    fetchClasses();
  }, [fetchStudents, fetchClasses, statusFilter]);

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
      return (
        <span className="whitespace-nowrap font-semibold text-emerald-700">
          ${Number(student.monthlyFee.amount).toFixed(2)}{copy.month}
        </span>
      );
    }
    return <span className="text-xs text-slate-400">{copy.unassignedFee}</span>;
  };

  const getGuardianName = (student) =>
    student.guardianName ||
    (student.fatherNumber ? copy.father : student.motherNumber ? copy.mother : '—');

  const getGuardianPhone = (student) =>
    student.guardianPhone || student.fatherNumber || student.motherNumber || '—';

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
      <div className="flex min-h-screen items-center justify-center bg-slate-50" role="status">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-emerald-600" />
      </div>
    );
  }

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
              <FiUsers className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                {copy.header.title}
              </h1>
              <p className="mt-2 text-sm text-emerald-100 sm:text-base">
                {copy.header.subtitle(filteredStudents.length)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/createStudent')}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white/15 px-6 text-sm font-semibold ring-1 ring-white/30 backdrop-blur transition hover:bg-white/25 md:w-auto"
          >
            <FiPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            {copy.buttons.newStudent}
          </button>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        {/* Stats — overlapping the hero */}
        <section className="relative z-10 -mt-12 grid gap-3 sm:-mt-14 sm:grid-cols-3">
          <StatCard tone="hero" label={copy.stats.totalStudents} value={students.length} />
          <StatCard tone="sky" label={copy.stats.maleStudents} value={students.filter((s) => s.gender === 'male').length} />
          <StatCard tone="amber" label={copy.stats.femaleStudents} value={students.filter((s) => s.gender === 'female').length} />
        </section>

        {/* Filters */}
        <section className={`${cardCls} relative z-10`}>
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className={labelCls}>{copy.search}</label>
              <div className="relative">
                <FiSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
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
        <section className={`${cardCls} overflow-hidden p-0 sm:p-0`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">{copy.listTitle}</h2>
            <Chip>{copy.studentCount.replace('{count}', String(filteredStudents.length))}</Chip>
          </div>

          <div className="overflow-x-auto">
            <table className="qa-table w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">{copy.table.no}</th>
                  <th className="px-4 py-3">{copy.table.studentCode}</th>
                  <th className="px-4 py-3">{copy.table.name}</th>
                  <th className="px-4 py-3">{copy.table.fee}</th>
                  <th className="px-4 py-3">{copy.table.guardianName}</th>
                  <th className="px-4 py-3">{copy.table.phone}</th>
                  <th className="px-4 py-3 text-right">{copy.table.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-4 py-14 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                          <FiUsers className="h-6 w-6" aria-hidden="true" />
                        </span>
                        <p className="text-sm font-semibold text-slate-700">{copy.empty}</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((student, index) => (
                    <tr key={student._id} className="transition hover:bg-emerald-50/40">
                      <td className="px-4 py-3 text-sm text-slate-500">{index + 1}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">{student.studentId || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="max-w-[15rem]">
                          <p className="truncate font-semibold text-slate-900" title={student.fullname}>{student.fullname}</p>
                          {student.educationCategory && (
                            <span className="mt-1 inline-block">
                              <Chip tone="stone">
                                {student.educationCategory === 'HIGAAD' ? copy.higaadCategory : copy.quranCategory}
                              </Chip>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">{getFeeDisplay(student)}</td>
                      <td className="px-4 py-3">
                        <span className="block max-w-[11rem] truncate" title={getGuardianName(student)}>{getGuardianName(student)}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-700">{getGuardianPhone(student)}</td>
                      <td className="px-4 py-3 text-right">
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
                                { label: 'Fasalka', value: student.class?.name || "Fasalka La'aan" },
                                { label: 'Heerka waxbarashada', value: student.educationCategory || 'QURAN' },
                                { label: "Da'da", value: student.age ?? '—' },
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
      </main>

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