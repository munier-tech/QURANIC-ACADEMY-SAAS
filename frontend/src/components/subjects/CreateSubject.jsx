import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import Select from "react-select";
import { FiBook, FiSave, FiCalendar, FiUser } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { useSubjectStore } from "../../store/subjectsStore";
import { useTeacherLanguage } from "../../context/TeacherLanguageContext";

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

/* ------------------------------------------------------------------ */
/* System design (emerald + gold)                                      */
/* ------------------------------------------------------------------ */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = "rounded-2xl bg-white shadow-sm ring-1 ring-emerald-100";
const labelCls = "mb-1.5 block text-sm font-semibold text-stone-700";
const inputCls =
  "w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100";
const inputErrorCls =
  "w-full rounded-xl border-2 border-rose-400 bg-rose-50/40 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition focus:border-rose-500 focus:bg-white focus:ring-4 focus:ring-rose-100";
const primaryBtnCls =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-900/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60";
const secondaryBtnCls =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-stone-300 bg-white px-5 text-sm font-bold text-stone-700 transition hover:bg-stone-100 disabled:opacity-50";

const selectStyles = {
  control: (base, state) => ({
    ...base,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: state.isFocused ? "#059669" : "#d6d3d1",
    backgroundColor: state.isFocused ? "#ffffff" : "#fafaf9",
    boxShadow: state.isFocused ? "0 0 0 4px rgba(16, 185, 129, 0.15)" : "none",
    fontSize: 16,
    ":hover": { borderColor: state.isFocused ? "#059669" : "#a8a29e" },
  }),
  option: (base, { isFocused, isSelected }) => ({
    ...base,
    backgroundColor: isSelected ? "#047857" : isFocused ? "#ecfdf5" : "white",
    color: isSelected ? "white" : "#1c1917",
    cursor: "pointer",
  }),
  singleValue: (base) => ({ ...base, color: "#1c1917", fontSize: 16 }),
  placeholder: (base) => ({ ...base, color: "#78716c", fontSize: 16 }),
  menu: (base) => ({ ...base, zIndex: 9999, borderRadius: 12, overflow: "hidden" }),
};

const PageBanner = ({ icon: Icon, title, subtitle }) => (
  <header className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-700 px-6 py-5 text-white shadow-md ring-1 ring-amber-300/30">
    <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: STAR_PATTERN }} />
    <div className="relative flex items-center gap-4">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-emerald-950 shadow-lg shadow-amber-500/30">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-sm text-emerald-100">{subtitle}</p>
      </div>
    </div>
  </header>
);

const SectionHeading = ({ icon: Icon, children }) => (
  <h3 className="mb-4 flex items-center gap-2 border-b border-emerald-100 pb-2 text-sm font-bold uppercase tracking-wide text-emerald-800">
    <Icon className="h-4 w-4 text-amber-500" aria-hidden="true" /> {children}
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
      toast.error(err.response?.data?.message || t('subjectSaveError'));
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
    <div dir={dir} className="w-full space-y-6 px-3 py-4 sm:px-5 sm:py-6 lg:px-8">
      <PageBanner
        icon={FiBook}
        title={t('subjectCreateTitle')}
        subtitle={t('subjectCreateSubtitle')}
      />

      <form onSubmit={handleSubmit} className={`${cardCls} space-y-8 p-5 sm:p-7`}>
        {/* Subject info */}
        <section>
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
              <p className="mt-1.5 text-xs text-stone-500">
                {t('subjectYearHint')}
              </p>
              <FieldError>{errors.academicYear}</FieldError>
            </div>
          </div>
        </section>

        {/* Teacher and class */}
        <section>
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
                <p className="mt-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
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
              <p className="mt-1.5 text-xs text-stone-500">
                {t('subjectClassHint')}
              </p>
              <FieldError>{errors.classRestriction}</FieldError>
            </div>
          </div>
        </section>

        {/* Dates and status */}
        <section>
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
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 px-5 py-2.5 text-sm font-bold transition focus-within:ring-4 focus-within:ring-emerald-200 ${
                        selected
                          ? "border-emerald-700 bg-emerald-700 text-white shadow-md shadow-emerald-900/20"
                          : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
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

        {/* Form Actions */}
        <div className="flex flex-wrap justify-end gap-3 border-t border-emerald-100 pt-5">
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
                <svg className="-ml-1 h-4 w-4 animate-spin text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                {t('subjectSaving')}
              </>
            ) : (
              <>
                <FiSave aria-hidden="true" />
                {t('subjectCreateButton')}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateSubject;
