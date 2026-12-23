import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiTrash2, FiRotateCcw, FiEye, FiSearch, FiEdit2, FiUserX, FiAlertTriangle } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import useStudentsStore from '../../store/studentsStore';
import RecordExportActions from '../common/RecordExportActions';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';

const TOAST_IDS = {
  restore: 'student-restore-deactivated',
  permanentDelete: 'student-permanent-delete-deactivated',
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
const thCls = 'px-4 py-3 text-start text-xs font-semibold uppercase tracking-wider text-emerald-900';
const tdCls = 'px-4 py-3 text-sm text-stone-700';

const ACTION_TONES = {
  sky: 'text-teal-600 hover:bg-teal-50 hover:text-teal-800',
  emerald: 'text-emerald-700 hover:bg-emerald-50 hover:text-emerald-900',
  rose: 'text-rose-600 hover:bg-rose-50 hover:text-rose-800',
};

// Icon-only action button: no wide text, so the actions column never overflows
const ActionButton = ({ icon: Icon, label, tone = 'emerald', onClick }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={(e) => { e.stopPropagation(); onClick(); }}
    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${ACTION_TONES[tone]}`}
  >
    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
  </button>
);

const Chip = ({ children, tone = 'emerald' }) => {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    stone: 'bg-stone-100 text-stone-600 ring-stone-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${tones[tone]}`}>{children}</span>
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

const DeactivatedStudents = () => {
  const navigate = useNavigate();
  const { language, t } = useTeacherLanguage();
  const {
    students,
    loading,
    toggling,
    fetchStudents,
    setStudentActive,
    permanentlyDeleteStudent,
    searchStudents,
  } = useStudentsStore();

  const [searchQuery, setSearchQuery] = useState('');
  // One confirmation dialog at a time: { type: 'restore' | 'permanent', student }
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    fetchStudents('inactive');
  }, [fetchStudents]);

  const filteredStudents = searchQuery
    ? searchStudents(searchQuery)
    : students;

  const closeConfirm = () => setConfirm(null);

  const handleRestoreStudent = async () => {
    const student = confirm?.student;
    if (!student) return;

    try {
      toast.loading(t('deactivatedRestoreLoading'), { id: TOAST_IDS.restore });
      const { success } = await setStudentActive(student._id, true);
      toast.dismiss(TOAST_IDS.restore);
      if (success) {
        toast.success(t('deactivatedRestoreSuccess'));
        closeConfirm();
        fetchStudents('inactive');
      }
    } catch (error) {
      toast.dismiss(TOAST_IDS.restore);
      toast.error(t('deactivatedRestoreError'));
    }
  };

  const handlePermanentDelete = async () => {
    const student = confirm?.student;
    if (!student) return;

    try {
      toast.loading(t('deactivatedDeleteLoading'), { id: TOAST_IDS.permanentDelete });
      const { success } = await permanentlyDeleteStudent(student._id);
      toast.dismiss(TOAST_IDS.permanentDelete);
      if (success) {
        toast.success(t('deactivatedDeleteSuccess'));
        closeConfirm();
        fetchStudents('inactive');
      }
    } catch (error) {
      toast.dismiss(TOAST_IDS.permanentDelete);
      toast.error(error.response?.data?.message || t('deactivatedDeleteError'));
    }
  };

  const openStudentReport = (studentId) => {
    navigate(`/getOneStudent?studentId=${encodeURIComponent(studentId)}`);
  };

  const getGuardianInfo = (student) => {
    const name = student.guardianName || (student.fatherNumber ? t('father') : student.motherNumber ? t('mother') : t('noValue'));
    const phone = student.guardianPhone || student.fatherNumber || student.motherNumber || t('noValue');
    return { name, phone };
  };

  const dialogConfig = confirm && {
    restore: {
      title: t('restoreStudentTitle'),
      message: t('restoreStudentConfirm'),
      confirmLabel: t('restoreStudent'),
      tone: 'emerald',
      icon: FiRotateCcw,
      onConfirm: handleRestoreStudent,
    },
    permanent: {
      title: t('permanentDeleteStudentTitle'),
      message: t('permanentDeleteStudentConfirm'),
      confirmLabel: t('permanentlyDeleteStudent'),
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
        <div className="relative flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-emerald-950 shadow-lg shadow-amber-500/30">
            <FiUserX className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold sm:text-2xl">{t('deactivatedStudentsTitle')}</h1>
            <p className="text-sm text-emerald-100">{t('deactivatedStudentsSubtitle', { count: filteredStudents.length })}</p>
          </div>
        </div>
      </header>

      {/* Search */}
      <section className={`${cardCls} p-5`}>
        <div className="md:max-w-md">
          <label className={labelCls}>{t('deactivatedStudentsSearch')}</label>
          <div className="relative">
            <FiSearch className={`pointer-events-none absolute ${language === 'ar' ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2 text-stone-400`} aria-hidden="true" />
            <input
              type="text"
              placeholder={t('deactivatedStudentsSearchPlaceholder')}
              className={`${inputCls} ${language === 'ar' ? 'pr-11' : 'pl-11'}`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Table */}
      <section className={`${cardCls} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 bg-gradient-to-r from-emerald-50 to-amber-50/50 px-5 py-4">
          <h2 className="text-base font-semibold text-emerald-900">{t('deactivatedStudentsList')}</h2>
          <Chip>{t('deactivatedStudentsCount', { count: filteredStudents.length })}</Chip>
        </div>
        <div className="overflow-x-auto">
          <table className="qa-table min-w-full divide-y divide-emerald-100">
            <thead className="bg-emerald-50">
              <tr>
                <th className={thCls}>{t('no')}</th>
                <th className={thCls}>{t('studentCode')}</th>
                <th className={thCls}>{t('studentName')}</th>
                <th className={thCls}>{t('studentClass')}</th>
                <th className={thCls}>{t('guardian')}</th>
                <th className={thCls}>{t('status')}</th>
                <th className={thCls}>{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-white">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-4 py-14 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                        <FiUserX className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <p className="text-sm font-semibold text-stone-800">{t('deactivatedStudentsNoRows')}</p>
                      <p className="text-xs text-stone-500">{t('deactivatedStudentsNoRowsHint')}</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student, index) => {
                  const guardian = getGuardianInfo(student);
                  return (
                    <tr key={student._id} className="transition hover:bg-amber-50/40">
                      <td className={`${tdCls} text-stone-500`}>{index + 1}</td>
                      <td className={`${tdCls} whitespace-nowrap font-mono text-xs`}>{student.studentId || t('noValue')}</td>
                      <td className={tdCls}>
                        <div className="max-w-[15rem]">
                          <p className="truncate font-semibold text-stone-900" title={student.fullname}>{student.fullname}</p>
                          {student.educationCategory && (
                            <span className="mt-1 inline-block">
                            <Chip tone="stone">{student.educationCategory === 'HIGAAD' ? t('higaadEducation') : t('quranEducation')}</Chip>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={tdCls}>
                        <span className="block max-w-[10rem] truncate">{student.class?.name || t('noClass')}</span>
                      </td>
                      <td className={tdCls}>
                        <div className="max-w-[11rem]">
                          <p className="truncate" title={guardian.name}>{guardian.name}</p>
                          <p className="truncate text-xs text-stone-400">{guardian.phone}</p>
                        </div>
                      </td>
                      <td className={tdCls}>
                        <Chip tone="stone">{t('deactivatedStatus')}</Chip>
                      </td>
                      <td className={`${tdCls} text-right`}>
                        <div className="flex items-center justify-end gap-0.5">
                          <ActionButton icon={FiEdit2} label={t('edit')} tone="emerald" onClick={() => navigate(`/editStudent/${student._id}`)} />
                          <ActionButton icon={FiEye} label={t('viewStudentReport')} tone="sky" onClick={() => openStudentReport(student._id)} />
                          <div className="shrink-0">
                            <RecordExportActions
                              compact
                              direction={language === 'ar' ? 'rtl' : 'ltr'}
                              screenshotLabel={t('screenshot')}
                              title={t('studentReportTitle')}
                              subtitle={student.fullname}
                              fileName={`student-${student.fullname}-deactivated`}
                              fields={[
                                { label: t('reportStudentName'), value: student.fullname },
                                { label: t('reportStudentId'), value: student.studentId || student._id },
                                { label: t('reportClass'), value: student.class?.name || t('noClass') },
                                { label: t('reportEducationLevel'), value: student.educationCategory || t('quranEducation') },
                                { label: t('ageLabel'), value: student.age ?? t('noValue') },
                                { label: t('gender'), value: student.gender === 'male' ? t('male') : t('female') },
                                { label: t('motherPhone'), value: student.motherNumber || t('noValue') },
                                { label: t('fatherPhone'), value: student.fatherNumber || t('noValue') },
                              ]}
                            />
                          </div>
                          <ActionButton icon={FiRotateCcw} label={t('restoreStudent')} tone="emerald" onClick={() => setConfirm({ type: 'restore', student })} />
                          <ActionButton icon={FiTrash2} label={t('permanentlyDeleteStudent')} tone="rose" onClick={() => setConfirm({ type: 'permanent', student })} />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {confirm && dialogConfig && (
        <ConfirmDialog
          {...dialogConfig}
          cancelLabel={t('cancel')}
          onCancel={closeConfirm}
          disabled={toggling}
        />
      )}
    </div>
  );
};

export default DeactivatedStudents;
