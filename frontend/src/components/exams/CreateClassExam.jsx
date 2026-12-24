import { useState, useEffect } from 'react';
import {
  FiBook,
  FiCalendar,
  FiUsers,
  FiAward,
  FiSave,
  FiUser,
  FiRefreshCw,
  FiLoader,
} from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import Select from 'react-select';
import { useExamStore } from '../../store/examStore';
import useClassesStore from '../../store/classesStore';
import useStudentsStore from '../../store/studentsStore';
import { useSubjectStore } from '../../store/subjectsStore';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { guardHoliday } from '../../utils/holidayGuard';
import { useFocusRefresh } from '../../utils/useFocusRefresh';

const CLASS_EXAM_TOAST_ID = 'store-exam-create-class'; // shared with the store

const selectStyles = {
  control: (base, state) => ({
    ...base,
    minHeight: '48px',
    borderRadius: '1rem',
    borderColor: state.isFocused ? '#10b981' : '#e2e8f0',
    backgroundColor: state.isFocused ? '#ffffff' : '#f8fafc',
    padding: '4px 8px',
    boxShadow: state.isFocused ? '0 0 0 4px rgba(16,185,129,0.12)' : 'none',
    transition: 'all 0.15s ease',
  }),
  valueContainer: (base) => ({ ...base, padding: '4px 8px' }),
  placeholder: (base) => ({ ...base, color: '#94a3b8' }),
  singleValue: (base) => ({ ...base, color: '#1e293b' }),
  menu: (base) => ({
    ...base,
    borderRadius: '1rem',
    overflow: 'hidden',
    boxShadow: '0 20px 40px -12px rgba(6,78,59,0.25)',
    zIndex: 40,
  }),
  menuList: (base) => ({ ...base, padding: '4px' }),
  option: (base, state) => ({
    ...base,
    borderRadius: '0.75rem',
    backgroundColor: state.isSelected
      ? '#059669'
      : state.isFocused
      ? '#ecfdf5'
      : 'transparent',
    color: state.isSelected ? '#ffffff' : '#1e293b',
    cursor: 'pointer',
    padding: '10px 12px',
  }),
  clearIndicator: (base) => ({ ...base, color: '#94a3b8' }),
  dropdownIndicator: (base) => ({ ...base, color: '#64748b' }),
  indicatorSeparator: (base) => ({ ...base, backgroundColor: 'transparent' }),
};

const inputCls =
  'w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm';

const cellInputCls =
  'w-28 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100';

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6';

const Field = ({ label, icon: Icon, required, children }) => (
  <div className="space-y-2">
    <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
      {Icon && <Icon className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />}
      {label}
      {required && <span className="text-rose-500">*</span>}
    </label>
    {children}
  </div>
);

const CreateClassExam = () => {
  const { createClassExam, isLoading } = useExamStore();
  const { classes, fetchClasses } = useClassesStore();
  const { students, fetchStudentsByClass } = useStudentsStore();
  const { subjects, getAllSubjects } = useSubjectStore();
  const { academicYears, fetchAcademicYears } = useSubjectStore();
  const { t, language } = useTeacherLanguage();

  const [formData, setFormData] = useState({
    examType: null,
    date: '',
    classId: null,
    subjectId: null,
    academicYear: null,
    totalMarks: '',
  });

  const [studentMarks, setStudentMarks] = useState({});
  const [refreshKey, setRefreshKey] = useState(0);

  const marksAreDirty = Object.values(studentMarks).some((value) => Number(value) !== 0);
  useFocusRefresh(() => setRefreshKey((key) => key + 1), () => !marksAreDirty);

  useEffect(() => {
    fetchClasses();
    getAllSubjects();
    fetchAcademicYears();
  }, []);

  useEffect(() => {
    if (!formData.academicYear && academicYears.length > 0) {
      const activeYear = academicYears.find((y) => y.isActive);
      if (activeYear) {
        setFormData((prev) => ({
          ...prev,
          academicYear: { value: activeYear.name, label: activeYear.name, ...activeYear },
        }));
      }
    }
  }, [academicYears]);

  useEffect(() => {
    if (formData.classId?.value) {
      fetchStudentsByClass(formData.classId.value).then((res) => {
        if (res?.success) {
          const initialMarks = {};
          res.students.forEach((student) => {
            initialMarks[student._id] = 0;
          });
          setStudentMarks(initialMarks);
        }
      });
    }
  }, [formData.classId, refreshKey]);

  const examTypeOptions = [
    { value: 'mid-term', label: '📝 imtixan shahri 1' },
    { value: 'final', label: '🎯 imtixan wayn' },
    { value: 'quiz', label: '⚡ imtixan shahri 2' },
    { value: 'assignment', label: '📚 imtixan yar' },
  ];

  const classOptions = classes.map((cls) => ({
    value: cls._id,
    label: cls.name,
  }));

  const subjectOptions = subjects.map((sub) => ({
    value: sub._id,
    label: sub.name,
  }));

  const academicYearOptions = academicYears.map((y) => ({
    value: y.name,
    label: `${y.name} (${new Date(y.startDate).toLocaleDateString()} → ${new Date(
      y.endDate
    ).toLocaleDateString()})`,
    ...y,
  }));

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelect = (name, selectedOption) => {
    setFormData((prev) => ({
      ...prev,
      [name]: selectedOption,
    }));
  };

  const handleMarkChange = (studentId, value) => {
    if (value === '' || (!isNaN(value) && value >= 0)) {
      setStudentMarks((prev) => ({
        ...prev,
        [studentId]:
          value === ''
            ? ''
            : Math.min(Number(value), Number(formData.totalMarks || Infinity)),
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { examType, date, classId, subjectId, totalMarks } = formData;

    if (
      !examType?.value ||
      !date ||
      !classId?.value ||
      !subjectId?.value ||
      !totalMarks ||
      !formData.academicYear?.value
    ) {
      toast.error('Fadlan buuxi meelaha loo baahan yahay');
      return;
    }

    if (Object.values(studentMarks).some((mark) => mark === '' || isNaN(mark))) {
      toast.error('Fadlan geli qiime sax ah ardayda oo dhan');
      return;
    }

    const marksList = Object.entries(studentMarks).map(([studentId, obtainedMarks]) => ({
      studentId,
      obtainedMarks: Number(obtainedMarks),
    }));

    const proceed = await guardHoliday({ date, classId: classId.value });
    if (!proceed) return;

    try {
      toast.loading('Diiwaangelinaya saniyadaha fasalka...', { id: CLASS_EXAM_TOAST_ID });
      const result = await createClassExam({
        examType: examType.value,
        date,
        classId: classId.value,
        subjectId: subjectId.value,
        totalMarks: Number(totalMarks),
        marksList,
        academicYear: formData.academicYear.value,
      });

      toast.dismiss(CLASS_EXAM_TOAST_ID);
      if (result?.success) {
        toast.success('Imtixanka Fasalka si Fican Ayaa Loo Abuuray');
        setFormData({
          examType: null,
          date: '',
          classId: null,
          subjectId: null,
          totalMarks: '',
        });
        setStudentMarks({});
      }
    } catch (error) {
      console.error('Error creating exam:', error);
      toast.dismiss(CLASS_EXAM_TOAST_ID);
    }
  };

  // Helper function to get progress color
  const getProgressColor = (percentage) => {
    if (percentage >= 80) return 'bg-emerald-500';
    if (percentage >= 60) return 'bg-teal-500';
    if (percentage >= 40) return 'bg-amber-500';
    return 'bg-rose-500';
  };

  const hasStudents = students?.length > 0;
  const canSubmit = !isLoading && hasStudents;

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)',
            backgroundSize: '22px 22px',
          }}
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
              <FiBook className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                Abuur Imtixan Fasalka
              </h1>
              <p className="mt-2 max-w-2xl text-base text-emerald-100 sm:text-lg">
                Deji xogta imtixanka mar keliya oo geli dhammaan dhibcaha ardayda fasalka
              </p>
            </div>
          </div>
          <span className="hidden w-fit items-center gap-2 rounded-full bg-white/15 px-5 py-2.5 text-sm font-semibold ring-1 ring-white/30 backdrop-blur md:inline-flex">
            <FiAward className="h-4 w-4 shrink-0" aria-hidden="true" />
            Diiwaan gelinta Imtixanka
          </span>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-28 sm:px-5 lg:px-8">
        {/* Floating form card overlapping the hero */}
        <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
          <form id="create-class-exam-form" onSubmit={handleSubmit} className="space-y-6">
            {/* Form fields */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              <Field label="Nooca Imtixanka" icon={FiBook} required>
                <Select
                  options={examTypeOptions}
                  value={formData.examType}
                  onChange={(option) => handleSelect('examType', option)}
                  placeholder="Dooro nooca imtixanka..."
                  isClearable
                  styles={selectStyles}
                />
              </Field>

              <Field label="Taariikhda Imtixanka" icon={FiCalendar} required>
                <input
                  type="date"
                  name="date"
                  value={formData.date}
                  onChange={handleChange}
                  className={inputCls}
                  required
                />
              </Field>

              <Field label="Fasalka" icon={FiUsers} required>
                <Select
                  options={classOptions}
                  value={formData.classId}
                  onChange={(option) => handleSelect('classId', option)}
                  placeholder="Dooro fasalka..."
                  isClearable
                  styles={selectStyles}
                />
                <button
                  type="button"
                  onClick={() => setRefreshKey((key) => key + 1)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50"
                >
                  <FiRefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> {t('refresh')}
                </button>
              </Field>

              <Field label={t('subject') || 'Mawduuca'} icon={FiBook} required>
                <Select
                  options={subjectOptions}
                  value={formData.subjectId}
                  onChange={(option) => handleSelect('subjectId', option)}
                  placeholder={t('selectSubject') || 'Dooro mawduuca...'}
                  isClearable
                  styles={selectStyles}
                />
              </Field>

              <Field label={t('academicYear') || 'Sanadka Dugsiga'} icon={FiCalendar} required>
                <Select
                  options={academicYearOptions}
                  value={formData.academicYear}
                  onChange={(option) => handleSelect('academicYear', option)}
                  placeholder={t('selectAcademicYear') || '-- Dooro Sanadka Dugsiga --'}
                  isClearable={false}
                  styles={selectStyles}
                />
              </Field>

              <Field label="Dhibcaha Guud" icon={FiAward} required>
                <input
                  type="number"
                  name="totalMarks"
                  min="1"
                  placeholder="Tusaale: 100"
                  value={formData.totalMarks}
                  onChange={handleChange}
                  className={inputCls}
                  required
                />
              </Field>
            </div>

            {/* Students marks section */}
            {hasStudents && (
              <section className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="flex flex-wrap items-center gap-2 text-lg font-bold text-slate-900">
                    <FiUsers className="h-5 w-5 shrink-0 text-emerald-500" aria-hidden="true" />
                    <span>Dhibcaha Ardayda</span>
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                      {students.length} Arday
                    </span>
                  </h3>
                  {formData.totalMarks && (
                    <span className="inline-flex w-fit items-center gap-2 rounded-full bg-slate-100 px-4 py-1.5 text-sm font-semibold text-slate-600">
                      Guud: {formData.totalMarks} dhibcood
                    </span>
                  )}
                </div>

                {/* Mobile card view */}
                <div className="block space-y-3 md:hidden">
                  {students.map((student) => {
                    const obtainedMark = studentMarks[student._id] || 0;
                    const percentage = formData.totalMarks
                      ? (obtainedMark / formData.totalMarks) * 100
                      : 0;

                    return (
                      <div
                        key={student._id}
                        className="rounded-2xl border-l-4 border-emerald-500 bg-white p-4 shadow-sm ring-1 ring-slate-200"
                      >
                        <div className="mb-3 flex items-start justify-between gap-3">
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-white">
                              <FiUser className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900">
                                {student.fullname}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                Roll: {student.rollNumber || '-'}
                              </p>
                            </div>
                          </div>

                          <div className="w-28 shrink-0">
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Dhibcaha
                            </label>
                            <input
                              type="number"
                              value={studentMarks[student._id] ?? ''}
                              onChange={(e) => handleMarkChange(student._id, e.target.value)}
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                              min="0"
                              max={formData.totalMarks || ''}
                              placeholder="0"
                            />
                          </div>
                        </div>

                        {formData.totalMarks && obtainedMark > 0 && (
                          <div className="mt-2">
                            <div className="mb-1 flex justify-between text-xs font-medium text-slate-600">
                              <span>Horumarka</span>
                              <span>{Math.round(percentage)}%</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className={`h-2 rounded-full transition-all duration-300 ${getProgressColor(percentage)}`}
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop table view */}
                <div className="hidden overflow-hidden rounded-2xl ring-1 ring-slate-200 md:block">
                  <div className="overflow-x-auto">
                    <table className="qa-table w-full text-sm">
                      <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-4 py-3">#</th>
                          <th className="px-4 py-3">Magaca Ardayga</th>
                          <th className="px-4 py-3">Lambarka Roll</th>
                          <th className="px-4 py-3">Dhibcaha Laga Helay</th>
                          {formData.totalMarks && (
                            <th className="px-4 py-3">Horumarka</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {students.map((student, idx) => {
                          const obtainedMark = studentMarks[student._id] || 0;
                          const percentage = formData.totalMarks
                            ? (obtainedMark / formData.totalMarks) * 100
                            : 0;

                          return (
                            <tr key={student._id} className="hover:bg-emerald-50/40">
                              <td className="px-4 py-3 text-sm text-slate-500">
                                {idx + 1}
                              </td>
                              <td className="px-4 py-3 font-semibold text-slate-900">
                                {student.fullname}
                              </td>
                              <td className="px-4 py-3 text-sm text-slate-500">
                                {student.rollNumber || '-'}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <input
                                    type="number"
                                    value={studentMarks[student._id] ?? ''}
                                    onChange={(e) => handleMarkChange(student._id, e.target.value)}
                                    className={cellInputCls}
                                    min="0"
                                    max={formData.totalMarks || ''}
                                    placeholder="0"
                                  />
                                  {formData.totalMarks && (
                                    <span className="text-xs text-slate-500">
                                      / {formData.totalMarks}
                                    </span>
                                  )}
                                </div>
                              </td>
                              {formData.totalMarks && (
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-3">
                                    <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-200">
                                      <div
                                        className={`h-2 rounded-full transition-all duration-300 ${getProgressColor(percentage)}`}
                                        style={{ width: `${percentage}%` }}
                                      />
                                    </div>
                                    <span className="min-w-[45px] text-xs font-semibold text-slate-600">
                                      {Math.round(percentage)}%
                                    </span>
                                  </div>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

            {/* Empty state */}
            {students?.length === 0 && formData.classId?.value && (
              <div className="rounded-3xl border-2 border-dashed border-emerald-200 bg-emerald-50/50 py-14 text-center">
                <FiUsers className="mx-auto mb-4 h-12 w-12 text-emerald-400" aria-hidden="true" />
                <p className="text-lg font-bold text-slate-900">Ma jiraan arday ku jira fasalkan</p>
                <p className="mt-1 text-sm text-slate-600">Fadlan hubi fasalka ama ku dar arday</p>
              </div>
            )}

            {/* Desktop submit button inside card */}
            <div className="hidden justify-end border-t border-slate-100 pt-4 sm:flex">
              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 py-3 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <FiLoader className="h-5 w-5 animate-spin" aria-hidden="true" />
                    Abuurka...
                  </>
                ) : (
                  <>
                    <FiSave className="h-5 w-5" aria-hidden="true" />
                    Gudbi Imtixanka
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      </main>

      {/* Sticky bottom action bar (mobile) */}
      <div className="sticky bottom-0 z-30 flex items-center gap-2 border-t border-slate-200 bg-white/90 px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
        <button
          type="submit"
          form="create-class-exam-form"
          disabled={!canSubmit}
          className="flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-4 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? (
            <>
              <FiLoader className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />
              Abuurka...
            </>
          ) : (
            <>
              <FiSave className="mr-2 h-5 w-5" aria-hidden="true" />
              Gudbi Imtixanka
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default CreateClassExam;