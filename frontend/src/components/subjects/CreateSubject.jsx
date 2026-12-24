import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import Select from "react-select";
import { FiBook, FiSave, FiCalendar, FiUser, FiRefreshCw } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { useSubjectStore } from "../../store/subjectsStore";
import { useTeacherLanguage } from "../../context/TeacherLanguageContext";
import { extractApiError, translateError } from "../../utils/saveToast";

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const SUBJECT_CATALOG = [
  { labelKey: 'subjectCatalogHigaad', value: 'Higaad' },
  { labelKey: 'subjectCatalogQuran', value: 'Quraan' },
  { labelKey: 'subjectCatalogDictation', value: 'إملاء' },
  { labelKey: 'subjectCatalogTajweed', value: 'التجويد' },
  { labelKey: 'subjectCatalogCalligraphy', value: 'الخط' },
  { labelKey: 'subjectCatalogCreed', value: 'العقيدة' },
  { labelKey: 'subjectCatalogReading', value: 'القراءة' },
];

const CREATE_TOAST_ID = "store-subject-create";

/* ----------------------------- shared styles ----------------------------- */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = "rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6";
const labelCls = "mb-1.5 block text-sm font-semibold text-slate-700";
const inputCls =
  "w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm";
const inputErrorCls =
  "w-full min-h-[48px] rounded-2xl border-2 border-rose-400 bg-rose-50/40 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-rose-500 focus:bg-white focus:ring-4 focus:ring-rose-100 sm:text-sm";
const primaryBtnCls =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryBtnCls =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-200 px-6 text-sm font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400 disabled:opacity-50";

const selectStyles = {
  control: (base, state) => ({
    ...base,
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: state.isFocused ? "#10b981" : "#e2e8f0",
    backgroundColor: state.isFocused ? "#ffffff" : "#f8fafc",
    boxShadow: state.isFocused ? "0 0 0 4px rgba(16, 185, 129, 0.12)" : "none",
    fontSize: 14,
    ":hover": { borderColor: state.isFocused ? "#10b981" : "#cbd5e1" },
  }),
  option: (base, { isFocused, isSelected }) => ({
    ...base,
    borderRadius: 12,
    backgroundColor: isSelected ? "#059669" : isFocused ? "#ecfdf5" : "white",
    color: isSelected ? "white" : "#0f172a",
    cursor: "pointer",
    padding: "10px 12px",
  }),
  singleValue: (base) => ({ ...base, color: "#0f172a", fontSize: 14, fontWeight: 500 }),
  placeholder: (base) => ({ ...base, color: "#94a3b8", fontSize: 14 }),
  menu: (base) => ({
    ...base,
    zIndex: 9999,
    borderRadius: 16,
    overflow: "hidden",
    boxShadow: "0 20px 40px -12px rgba(6, 78, 59, 0.25)",
  }),
  menuList: (base) => ({ ...base, padding: 4 }),
  clearIndicator: (base) => ({ ...base, color: "#94a3b8" }),
  dropdownIndicator: (base) => ({ ...base, color: "#64748b" }),
  indicatorSeparator: (base) => ({ ...base, backgroundColor: "transparent" }),
};

const SectionHeading = ({ icon: Icon, children }) => (
  <h3 className="mb-4 flex items-center gap-3 border-b border-slate-200 pb-3 text-base font-bold text-slate-900">
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
      <Icon className="h-4 w-4" aria-hidden="true" />
    </span>
    {children}
  </h3>
);

const FieldError = ({ children }) =>
  children ? <p className="mt-1.5 text-sm font-medium text-rose-600">{children}</p> : null;

const CreateSubject = () => {
  const {
    createSubject,
    isLoading,
    error,
    successMessage,
    clearMessages,
    fetchAcademicYears,
    fetchTeachers,
    fetchClasses,
    academicYears,
    teachers,
    classes,
  } = useSubjectStore();
  const { language, t } = useTeacherLanguage();
  const navigate = useNavigate();
  const subjectOptions = SUBJECT_CATALOG.map((subject) => ({ ...subject, label: t(subject.labelKey) }));

  const [formData, setFormData] = useState({
    name: "",
    academicYear: "",
    teacher: null,
    classRestriction: null,
    startDate: "",
    endDate: "",
    isActive: true,
  });

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [teachersLoading, setTeachersLoading] = useState(true);
  const [teachersError, setTeachersError] = useState(false);

  useEffect(() => {
    if (successMessage) {
      toast.success(successMessage);
      clearMessages();
      navigate("/AllSubjects");
    }
    if (error) {
      toast.error(error);
      clearMessages();
    }
  }, [successMessage, error, clearMessages, navigate]);

  useEffect(() => {
    fetchAcademicYears();
    setTeachersLoading(true);
    setTeachersError(false);
    Promise.resolve(fetchTeachers())
      .then((list) => {
        if (Array.isArray(list) && list.length === 0) setTeachersError(true);
      })
      .finally(() => setTeachersLoading(false));
    fetchClasses();
  }, [fetchAcademicYears, fetchTeachers, fetchClasses]);

  useEffect(() => {
    if (!formData.academicYear && academicYears.length > 0) {
      const activeYear = academicYears.find((y) => y.isActive);
      if (activeYear) {
        setFormData((prev) => ({ ...prev, academicYear: activeYear.name }));
      }
    }
  }, [academicYears]);

  const handleChange = useCallback((field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  }, [errors]);

  const validateForm = useCallback(() => {
    const newErrors = {};
    if (!formData.name) {
      newErrors.name = t('subjectNameRequired');
    }
    if (!formData.academicYear) {
      newErrors.academicYear = t('subjectYearRequired');
    }
    if (formData.startDate && formData.endDate && new Date(formData.endDate) < new Date(formData.startDate)) {
      newErrors.endDate = t('subjectEndBeforeStart');
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [formData, t]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      toast.loading(t('subjectSaving'), { id: CREATE_TOAST_ID });
      const result = await createSubject({
        name: formData.name,
        code: "",
        teacher: formData.teacher ? formData.teacher.value : null,
        academicYear: formData.academicYear,
        classRestriction: formData.classRestriction ? formData.classRestriction.value : null,
        startDate: formData.startDate || null,
        endDate: formData.endDate || null,
        isActive: formData.isActive,
        isApproved: false,
      });
      toast.dismiss(CREATE_TOAST_ID);
      if (result.success) {
        setIsSubmitting(false);
      }
    } catch (err) {
      toast.dismiss(CREATE_TOAST_ID);
      toast.error(apiErr(err, t('subjectSaveError')));
      setIsSubmitting(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const statusOptions = [
    { value: true, label: t('subjectActive') },
    { value: false, label: t('subjectInactive') },
  ];

  return (
    <div dir={dir} className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />

        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
            <FiBook className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              {t('subjectCreateTitle')}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-emerald-100 sm:text-base">
              {t('subjectCreateSubtitle')}
            </p>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-28 sm:px-5 lg:px-8">
        <form
          id="create-subject-form"
          onSubmit={handleSubmit}
          className="mx-auto w-full max-w-5xl space-y-6"
        >
          {/* Subject info */}
          <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
            <SectionHeading icon={FiBook}>{t('subjectInfoHeading')}</SectionHeading>
            <div className="grid gap-5 md:grid-cols-2">
              {/* A. Maaddo */}
              <div>
                <label className={labelCls}>
                  {t('subjectNameLabel')} <span className="text-rose-500">*</span>
                </label>
                <Select
                  options={subjectOptions}
                  value={formData.name ? subjectOptions.find((o) => o.value === formData.name) : null}
                  onChange={(o) => handleChange("name", o ? o.value : "")}
                  placeholder={t('subjectSelectSubject')}
                  styles={selectStyles}
                  menuPlacement="auto"
                  isClearable={false}
                />
                <FieldError>{errors.name}</FieldError>
              </div>

              {/* B. Academic Year */}
              <div>
                <label className={labelCls}>
                  {t('academicYear') || 'Academic Year'} <span className="text-rose-500">*</span>
                </label>
                <Select
                  options={academicYears.map((y) => ({ label: `${y.name} (${new Date(y.startDate).toLocaleDateString()} → ${new Date(y.endDate).toLocaleDateString()})`, value: y.name, ...y }))}
                  value={formData.academicYear ? { label: academicYears.find((y) => y.name === formData.academicYear)?.name || formData.academicYear, value: formData.academicYear } : null}
                  onChange={(o) => handleChange("academicYear", o ? o.value : "")}
                  placeholder={t('subjectSelectYear')}
                  styles={selectStyles}
                  isClearable={false}
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  {t('subjectYearHint')}
                </p>
                <FieldError>{errors.academicYear}</FieldError>
              </div>
            </div>
          </section>

          {/* Teacher and class */}
          <section className={cardCls}>
            <SectionHeading icon={FiUser}>{t('subjectTeacherClassHeading')}</SectionHeading>
            <div className="grid gap-5 md:grid-cols-2">
              {/* C. Macalin (optional teacher) */}
              <div>
                <label className={labelCls}>
                  {t('subjectTeacherOptional')}
                </label>
                <Select
                  options={teachers.map((tchr) => ({
                    label: `${tchr.name}${tchr.number ? ` (${tchr.number})` : ''}`,
                    value: tchr._id,
                    ...tchr,
                  }))}
                  value={formData.teacher ? { label: teachers.find((tchr) => String(tchr._id) === String(formData.teacher))?.name || formData.teacher, value: formData.teacher } : null}
                  onChange={(o) => handleChange("teacher", o ? o.value : null)}
                  placeholder={t('subjectSelectTeacher')}
                  styles={selectStyles}
                  isLoading={teachersLoading}
                  isClearable
                  noOptionsMessage={() =>
                    teachersLoading
                      ? t('loading')
                      : teachersError
                        ? t('subjectNoTeachers')
                        : t('noTeachersFound')
                  }
                />
                {teachersError && !teachersLoading && (
                  <p className="mt-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
                    {t('subjectNoTeachers')}
                  </p>
                )}
                <FieldError>{errors.teacher}</FieldError>
              </div>

              {/* D. Fasal Xaddidan (optional class) */}
              <div>
                <label className={labelCls}>
                  {t('subjectClassOptional')}
                </label>
                <Select
                  options={classes.map((cls) => ({ label: cls.name, value: cls._id, ...cls }))}
                  value={formData.classRestriction ? { label: classes.find((cls) => String(cls._id) === String(formData.classRestriction))?.name || formData.classRestriction, value: formData.classRestriction } : null}
                  onChange={(o) => handleChange("classRestriction", o ? o.value : null)}
                  placeholder={t('subjectSelectClass')}
                  styles={selectStyles}
                  isClearable
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  {t('subjectClassHint')}
                </p>
                <FieldError>{errors.classRestriction}</FieldError>
              </div>
            </div>
          </section>

          {/* Dates and status */}
          <section className={cardCls}>
            <SectionHeading icon={FiCalendar}>{t('subjectDatesStatusHeading')}</SectionHeading>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {/* E. Bilowga (start date) */}
              <div>
                <label className={labelCls}>
                  {t('subjectStartDate')} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  name="startDate"
                  value={formData.startDate}
                  onChange={(e) => handleChange("startDate", e.target.value)}
                  className={errors.startDate ? inputErrorCls : inputCls}
                />
                <FieldError>{errors.startDate}</FieldError>
              </div>

              {/* F. Dhamaadka (optional end date) */}
              <div>
                <label className={labelCls}>
                  {t('subjectEndDateOptional')}
                </label>
                <input
                  type="date"
                  name="endDate"
                  value={formData.endDate}
                  onChange={(e) => handleChange("endDate", e.target.value)}
                  className={errors.endDate ? inputErrorCls : inputCls}
                />
                <FieldError>{errors.endDate}</FieldError>
              </div>

              {/* G. Firfircoon (active/inactive) */}
              <div>
                <span className={labelCls}>{t('subjectStatus')}</span>
                <div className="flex flex-wrap gap-3">
                  {statusOptions.map(({ value, label }) => {
                    const selected = formData.isActive === value;
                    return (
                      <label
                        key={String(value)}
                        className={`flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl border-2 px-5 text-sm font-bold transition focus-within:ring-4 focus-within:ring-emerald-200 ${
                          selected
                            ? "border-emerald-600 bg-emerald-600 text-white shadow-lg shadow-emerald-500/30"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-emerald-50"
                        }`}
                      >
                        <input
                          type="radio"
                          name="isActive"
                          className="sr-only"
                          checked={selected}
                          onChange={() => handleChange("isActive", value)}
                        />
                        {label}
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Desktop actions inside form */}
          <div className="hidden flex-wrap justify-end gap-3 sm:flex">
            <button
              type="button"
              onClick={() => navigate("/AllSubjects")}
              disabled={isSubmitting}
              className={secondaryBtnCls}
            >
              {t('subjectCancel')}
            </button>
            <button type="submit" disabled={isSubmitting} className={primaryBtnCls}>
              {isSubmitting ? (
                <>
                  <FiRefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {t('subjectSaving')}
                </>
              ) : (
                <>
                  <FiSave className="h-4 w-4" aria-hidden="true" />
                  {t('subjectCreateButton')}
                </>
              )}
            </button>
          </div>
        </form>
      </main>

      {/* Sticky bottom action bar (mobile) */}
      <div className="sticky bottom-0 z-30 flex items-center gap-2 border-t border-slate-200 bg-white/90 px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
        <button
          type="button"
          onClick={() => navigate("/AllSubjects")}
          disabled={isSubmitting}
          className="flex min-h-[48px] items-center justify-center rounded-2xl bg-slate-200 px-5 font-semibold text-slate-700 transition hover:bg-slate-300 disabled:opacity-50"
        >
          {t('subjectCancel')}
        </button>
        <button
          type="submit"
          form="create-subject-form"
          disabled={isSubmitting}
          className="flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-4 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <FiRefreshCw className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />
              {t('subjectSaving')}
            </>
          ) : (
            <>
              <FiSave className="mr-2 h-5 w-5" aria-hidden="true" />
              {t('subjectCreateButton')}
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default CreateSubject;