import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiTrash2, FiRotateCcw, FiEye, FiSearch, FiEdit2, FiUserX, FiAlertTriangle } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import useStudentsStore from '../../store/studentsStore';
import RecordExportActions from '../common/RecordExportActions';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const TOAST_IDS = {
  restore: 'student-restore-deactivated',
  permanentDelete: 'student-permanent-delete-deactivated',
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
    stone: 'bg-slate-100 text-slate-600 ring-slate-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${tones[tone]}`}>{children}</span>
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
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    fetchStudents('inactive');
  }, [fetchStudents]);

  const filteredStudents = searchQuery ? searchStudents(searchQuery) : students;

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
      toast.error(apiErr(error, t('deactivatedDeleteError')));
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

        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
            <FiUserX className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              {t('deactivatedStudentsTitle')}
            </h1>
            <p className="mt-2 text-sm text-emerald-100 sm:text-base">
              {t('deactivatedStudentsSubtitle', { count: filteredStudents.length })}
            </p>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        {/* Search — floating card overlapping the hero */}
        <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
          <div className="md:max-w-md">
            <label className={labelCls}>{t('deactivatedStudentsSearch')}</label>
            <div className="relative">
              <FiSearch
                className={`pointer-events-none absolute ${language === 'ar' ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 text-emerald-500`}
                aria-hidden="true"
              />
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
        <section className={`${cardCls} overflow-hidden p-0 sm:p-0`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">{t('deactivatedStudentsList')}</h2>
            <Chip>{t('deactivatedStudentsCount', { count: filteredStudents.length })}</Chip>
          </div>

          <div className="overflow-x-auto">
            <table className="qa-table w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">{t('no')}</th>
                  <th className="px-4 py-3">{t('studentCode')}</th>
                  <th className="px-4 py-3">{t('studentName')}</th>
                  <th className="px-4 py-3">{t('studentClass')}</th>
                  <th className="px-4 py-3">{t('guardian')}</th>
                  <th className="px-4 py-3">{t('status')}</th>
                  <th className="px-4 py-3 text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-4 py-14 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                          <FiUserX className="h-6 w-6" aria-hidden="true" />
                        </span>
                        <p className="text-sm font-semibold text-slate-700">{t('deactivatedStudentsNoRows')}</p>
                        <p className="text-xs text-slate-500">{t('deactivatedStudentsNoRowsHint')}</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((student, index) => {
                    const guardian = getGuardianInfo(student);
                    return (
                      <tr key={student._id} className="transition hover:bg-emerald-50/40">
                        <td className="px-4 py-3 text-sm text-slate-500">{index + 1}</td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">{student.studentId || t('noValue')}</td>
                        <td className="px-4 py-3">
                          <div className="max-w-[15rem]">
                            <p className="truncate font-semibold text-slate-900" title={student.fullname}>{student.fullname}</p>
                            {student.educationCategory && (
                              <span className="mt-1 inline-block">
                                <Chip tone="stone">
                                  {student.educationCategory === 'HIGAAD' ? t('higaadEducation') : t('quranEducation')}
                                </Chip>
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="block max-w-[10rem] truncate text-slate-700">{student.class?.name || t('noClass')}</span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="max-w-[11rem]">
                            <p className="truncate text-slate-700" title={guardian.name}>{guardian.name}</p>
                            <p className="truncate text-xs text-slate-400">{guardian.phone}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Chip tone="stone">{t('deactivatedStatus')}</Chip>
                        </td>
                        <td className="px-4 py-3 text-right">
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
      </main>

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