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
const labelCls = 'mb-2 block text-base font-semibold text-[#1F1B2E]';
const inputCls =
  'w-full min-h-[52px] min-w-0 rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15';
const secondaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8] disabled:opacity-50';
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';

const ACTION_TONES = {
  sky: 'text-[#6D4AA8] hover:bg-[#F3EFFA] hover:text-[#5A3C8E]',
  emerald: 'text-[#6D4AA8] hover:bg-[#F3EFFA] hover:text-[#5A3C8E]',
  rose: 'text-rose-600 hover:bg-rose-50 hover:text-rose-800',
};

const ActionButton = ({ icon: Icon, label, tone = 'emerald', onClick }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={(e) => { e.stopPropagation(); onClick(); }}
    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AA8]/40 ${ACTION_TONES[tone]}`}
  >
    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
  </button>
);

const Chip = ({ children, tone = 'emerald' }) => {
  const tones = {
    emerald: 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]',
    stone: 'bg-[#F7F5FA] text-[#6E6782] ring-[#E9E4F2]',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${tones[tone]}`}>{children}</span>
  );
};

const CONFIRM_TONES = {
  emerald: { icon: 'bg-[#F3EFFA] text-[#6D4AA8]', btn: 'from-[#6D4AA8] to-[#5A3C8E] shadow-[#6D4AA8]/30' },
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
      className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-[#E9E4F2]"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start gap-4 p-6">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${CONFIRM_TONES[tone].icon}`}>
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-[#1F1B2E]">{title}</h3>
          <p className="mt-2 break-words text-sm leading-6 text-[#6E6782]">{message}</p>
        </div>
      </div>
      <div className="flex flex-col-reverse gap-3 bg-[#F7F5FA] px-6 py-4 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} disabled={disabled} className={secondaryBtnCls}>{cancelLabel}</button>
        <button
          type="button"
          onClick={(e) => { if (!disabled) onConfirm(); }}
          disabled={disabled}
          className={`inline-flex min-h-[52px] items-center justify-center rounded-xl bg-gradient-to-r px-6 text-base font-bold text-white shadow-lg transition hover:brightness-110 ${CONFIRM_TONES[tone].btn} ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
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
      <div className="flex min-h-screen items-center justify-center bg-[#F7F5FA]" role="status">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-[#6D4AA8]" />
      </div>
    );
  }

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen w-full bg-[#F7F5FA]">
      {/* Flat white header band — full-bleed, no side margin */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
              <FiUserX className="h-7 w-7" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">
                {t('deactivatedStudentsTitle')}
              </h1>
              <p className="mt-1 text-base text-[#6E6782] sm:text-lg">
                {t('deactivatedStudentsSubtitle', { count: filteredStudents.length })}
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 pb-10 pt-6">
        {/* Search — flat white band */}
        <section className="w-full border-b border-[#E9E4F2] bg-white py-6">
          <div className="md:max-w-md">
            <label className={labelCls}>{t('deactivatedStudentsSearch')}</label>
            <div className="relative">
              <FiSearch
                className={`pointer-events-none absolute ${language === 'ar' ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 text-[#6D4AA8]`}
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

        {/* Table — flat white band */}
        <section className="w-full bg-white py-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-[#1F1B2E]">{t('deactivatedStudentsList')}</h2>
            <Chip>{t('deactivatedStudentsCount', { count: filteredStudents.length })}</Chip>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E9E4F2]">
            <table className="qa-table w-full text-base">
              <thead className="bg-[#F3EFFA] text-left text-sm uppercase tracking-wide text-[#6E6782]">
                <tr>
                  <th className="px-4 py-3 font-bold">{t('no')}</th>
                  <th className="px-4 py-3 font-bold">{t('studentCode')}</th>
                  <th className="px-4 py-3 font-bold">{t('studentName')}</th>
                  <th className="px-4 py-3 font-bold">{t('studentClass')}</th>
                  <th className="px-4 py-3 font-bold">{t('guardian')}</th>
                  <th className="px-4 py-3 font-bold">{t('status')}</th>
                  <th className="px-4 py-3 text-right font-bold">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E4F2]">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-4 py-14 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                          <FiUserX className="h-6 w-6" aria-hidden="true" />
                        </span>
                        <p className="text-base font-semibold text-[#1F1B2E]">{t('deactivatedStudentsNoRows')}</p>
                        <p className="text-sm text-[#6E6782]">{t('deactivatedStudentsNoRowsHint')}</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((student, index) => {
                    const guardian = getGuardianInfo(student);
                    return (
                      <tr key={student._id} className="transition hover:bg-[#F3EFFA]/60">
                        <td className="px-4 py-3 text-sm text-[#6E6782]">{index + 1}</td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[#6E6782]">{student.studentId || t('noValue')}</td>
                        <td className="px-4 py-3">
                          <div className="max-w-[15rem]">
                            <p className="truncate font-semibold text-[#1F1B2E]" title={student.fullname}>{student.fullname}</p>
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
                          <span className="block max-w-[10rem] truncate text-[#6E6782]">{student.class?.name || t('noClass')}</span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="max-w-[11rem]">
                            <p className="truncate text-[#1F1B2E]" title={guardian.name}>{guardian.name}</p>
                            <p className="truncate text-xs text-[#6E6782]">{guardian.phone}</p>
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