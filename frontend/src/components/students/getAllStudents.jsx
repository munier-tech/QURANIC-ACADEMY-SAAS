import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiUsers, FiSearch, FiPlus, FiEye, FiEdit2, FiUserX, FiRotateCcw, FiTrash2, FiAlertTriangle,
} from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import useClassesStore from '../../store/classesStore';
import useStudentsStore from '../../store/studentsStore';
import RecordExportActions from '../common/RecordExportActions';
import RecordPagination from '../ui/RecordPagination';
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
const labelCls = 'mb-2 block text-base font-semibold text-[#1F1B2E]';
const inputCls =
  'w-full min-h-[52px] min-w-0 rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15';
const secondaryBtnCls =
  'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8]';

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
    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AA8] ${ACTION_TONES[tone]} ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
  >
    <Icon className="h-5 w-5" aria-hidden="true" />
  </button>
);

const Chip = ({ children, tone = 'emerald' }) => {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200',
    stone: 'bg-[#F3EFFA] text-[#6E6782] ring-[#E9E4F2]',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ring-1 ${tones[tone]}`}>{children}</span>
  );
};

const StatCard = ({ label, value, tone }) => {
  const tones = {
    hero: 'bg-gradient-to-br from-violet-600 to-purple-800 text-white',
    sky: 'bg-sky-50 text-sky-800 ring-1 ring-sky-200',
    amber: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  };
  return (
    <div className={`rounded-2xl p-5 ${tones[tone]}`}>
      <p className={`text-base font-semibold ${tone === 'hero' ? 'text-violet-100' : 'opacity-80'}`}>{label}</p>
      <p className="mt-1 text-4xl font-extrabold tracking-tight">{value}</p>
    </div>
  );
};

const CONFIRM_TONES = {
  emerald: { icon: 'bg-emerald-100 text-emerald-700', btn: 'from-[#6D4AA8] to-[#5A3C8E] shadow-[#6D4AA8]/30' },
  rose: { icon: 'bg-rose-100 text-rose-700', btn: 'from-rose-600 to-rose-700 shadow-rose-500/30' },
};

const ConfirmDialog = ({ title, message, confirmLabel, cancelLabel, tone = 'emerald', icon: Icon, onConfirm, onCancel, disabled }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1B2E]/50 p-4 backdrop-blur-sm"
    onClick={onCancel}
    role="dialog"
    aria-modal="true"
    aria-label={title}
  >
    <div
      className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E9E4F2] bg-white shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start gap-4 p-6">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${CONFIRM_TONES[tone].icon}`}>
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-xl font-semibold text-[#1F1B2E]">{title}</h3>
          <p className="mt-2 break-words text-base leading-7 text-[#6E6782]">{message}</p>
        </div>
      </div>
      <div className="flex flex-col-reverse gap-3 bg-[#F7F5FA] px-6 py-4 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} disabled={disabled} className={secondaryBtnCls}>{cancelLabel}</button>
        <button
          type="button"
          onClick={(e) => { if (!disabled) onConfirm(); }}
          disabled={disabled}
          className={`inline-flex min-h-[48px] items-center justify-center rounded-xl bg-gradient-to-r px-6 text-base font-bold text-white shadow-lg transition hover:brightness-110 ${CONFIRM_TONES[tone].btn} ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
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
    pagination,
    loading,
    toggling,
    fetchStudents,
    fetchStudentsByClass,
    deleteStudent,
    setStudentActive,
    permanentlyDeleteStudent,
    searchStudents,
  } = useStudentsStore();
  const { classes, fetchClasses } = useClassesStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [confirm, setConfirm] = useState(null);

  const loadStudents = (nextPage = page, nextPageSize = pageSize) => {
    const options = {
      page: nextPage,
      pageSize: nextPageSize,
      search: searchQuery.trim() || undefined,
    };
    if (selectedClass) {
      return fetchStudentsByClass(selectedClass, 'ALL', options);
    }
    return fetchStudents(statusFilter, options);
  };

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  useEffect(() => {
    loadStudents(page, pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchStudents, fetchStudentsByClass, statusFilter, selectedClass, searchQuery, page, pageSize]);

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    setPage(1);
  };

  const handleClassChange = (value) => {
    setSelectedClass(value);
    setPage(1);
  };

  const handleStatusChange = (value) => {
    setStatusFilter(value);
    setPage(1);
  };

  const handlePageSizeChange = (nextSize) => {
    setPageSize(nextSize);
    setPage(1);
  };

  const baseStudents = searchQuery ? searchStudents(searchQuery) : students;
  const byClass = selectedClass
    ? baseStudents.filter((student) => student.class?._id === selectedClass)
    : baseStudents;
  const filteredStudents = byClass.filter((student) => {
    if (statusFilter === 'active') return student.isActive !== false;
    if (statusFilter === 'inactive') return student.isActive === false;
    return true;
  });

  const totalItems = pagination?.total_items ?? filteredStudents.length;
  const displayTotal = searchQuery.trim() ? filteredStudents.length : totalItems;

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
        loadStudents();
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
        loadStudents();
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
        loadStudents();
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
        <span className="whitespace-nowrap text-base font-semibold text-emerald-700">
          ${Number(student.monthlyFee.amount).toFixed(2)}{copy.month}
        </span>
      );
    }
    return <span className="text-sm text-[#B8B1C7]">{copy.unassignedFee}</span>;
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
      <div className="flex min-h-screen items-center justify-center bg-[#F7F5FA]" role="status">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-[#6D4AA8]" />
      </div>
    );
  }

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen w-full bg-[#F7F5FA]">

      {/* Header: flat white band, no side margin, purple accents */}
      <header className="w-full border-b border-[#E9E4F2] bg-white px-5 py-6 sm:px-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
              <FiUsers className="h-7 w-7" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">
                {copy.header.title}
              </h1>
              <p className="mt-1 text-base text-[#6E6782] sm:text-lg">
                {copy.header.subtitle(displayTotal)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/createStudent')}
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-6 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] sm:w-auto"
          >
            <FiPlus className="h-5 w-5 shrink-0" aria-hidden="true" />
            {copy.buttons.newStudent}
          </button>
        </div>
      </header>

      {/* Stats — full-bleed, no side margin */}
      <section className="grid w-full grid-cols-1 gap-3 px-5 py-5 sm:grid-cols-3 sm:px-7">
        <StatCard tone="hero" label={copy.stats.totalStudents} value={totalItems} />
        <StatCard tone="sky" label={copy.stats.maleStudents} value={students.filter((s) => s.gender === 'male').length} />
        <StatCard tone="amber" label={copy.stats.femaleStudents} value={students.filter((s) => s.gender === 'female').length} />
      </section>

      {/* Filters — flat band, no rounded card, no side margin */}
      <section className="w-full border-y border-[#E9E4F2] bg-white px-5 py-5 sm:px-7">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className={labelCls}>{copy.search}</label>
            <div className="relative">
              <FiSearch className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6D4AA8]" aria-hidden="true" />
              <input
                type="text"
                placeholder={copy.searchPlaceholder}
                className={`${inputCls} pl-12`}
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>{copy.classLabel}</label>
            <select className={inputCls} value={selectedClass} onChange={(e) => handleClassChange(e.target.value)}>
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
              onChange={(e) => handleStatusChange(e.target.value)}
            >
              <option value="active">{copy.activeStudents}</option>
              <option value="inactive">{copy.inactiveStudents}</option>
              <option value="all">{copy.allStatuses}</option>
            </select>
          </div>
        </div>
      </section>

      {/* Table — flat container, no side margin */}
      <section className="w-full bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E4F2] px-5 py-4 sm:px-7">
          <h2 className="text-xl font-bold text-[#1F1B2E]">{copy.listTitle}</h2>
          <Chip>{copy.studentCount.replace('{count}', String(displayTotal))}</Chip>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="qa-table w-full text-base">
            <thead className="bg-[#F3EFFA] text-left text-sm uppercase tracking-wide text-[#6E6782]">
              <tr>
                <th className="px-5 py-4 font-bold">{copy.table.no}</th>
                <th className="px-5 py-4 font-bold">{copy.table.studentCode}</th>
                <th className="px-5 py-4 font-bold">{copy.table.name}</th>
                <th className="px-5 py-4 font-bold">{copy.table.fee}</th>
                <th className="px-5 py-4 font-bold">{copy.table.guardianName}</th>
                <th className="px-5 py-4 font-bold">{copy.table.phone}</th>
                <th className="px-5 py-4 text-right font-bold">{copy.table.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9E4F2]">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-5 py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                        <FiUsers className="h-7 w-7" aria-hidden="true" />
                      </span>
                      <p className="text-lg font-semibold text-[#1F1B2E]">{copy.empty}</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student, index) => (
                  <tr key={student._id} className="transition hover:bg-[#F3EFFA]/60">
                    <td className="px-5 py-4 text-base text-[#6E6782]">{(page - 1) * pageSize + index + 1}</td>
                    <td className="whitespace-nowrap px-5 py-4 font-mono text-sm text-[#6E6782]">{student.studentId || '—'}</td>
                    <td className="px-5 py-4">
                      <div className="max-w-[15rem]">
                        <p className="truncate text-base font-semibold text-[#1F1B2E]" title={student.fullname}>{student.fullname}</p>
                        {student.educationCategory && (
                          <span className="mt-1.5 inline-block">
                            <Chip tone="stone">
                              {student.educationCategory === 'HIGAAD' ? copy.higaadCategory : copy.quranCategory}
                            </Chip>
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4">{getFeeDisplay(student)}</td>
                    <td className="px-5 py-4">
                      <span className="block max-w-[11rem] truncate text-base text-[#1F1B2E]" title={getGuardianName(student)}>{getGuardianName(student)}</span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-base text-[#6E6782]">{getGuardianPhone(student)}</td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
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

        <RecordPagination
          pagination={pagination}
          currentPage={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={handlePageSizeChange}
          pageSizeOptions={[10, 20, 50, 100]}
          loading={loading}
          showWhenSinglePage
          className="border-[#E9E4F2] px-5 py-4 sm:px-7"
        />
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