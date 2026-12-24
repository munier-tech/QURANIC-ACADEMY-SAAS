import { useState, useEffect } from "react";
import Select from "react-select";
import { useExamStore } from "../../store/examStore";
import { toast } from "react-hot-toast";
import {
  FiCalendar,
  FiBook,
  FiUser,
  FiAward,
  FiSave,
  FiLoader,
  FiInfo,
} from "react-icons/fi";
import useStudentsStore from "../../store/studentsStore";
import useTeachersStore from "../../store/teachersStore";
import { useSubjectStore } from "../../store/subjectsStore";
import useClassesStore from "../../store/classesStore";
import { useTeacherLanguage } from "../../context/TeacherLanguageContext";
import { guardHoliday } from "../../utils/holidayGuard";

const CREATE_TOAST_ID = "store-exam-create"; // shared with the store, so one toast

// react-select styling to match the rounded emerald inputs used across the app
const selectStyles = {
  control: (base, state) => ({
    ...base,
    minHeight: "52px",
    borderRadius: "1rem",
    borderColor: state.isFocused ? "#10b981" : "#e2e8f0",
    backgroundColor: state.isFocused ? "#ffffff" : "#f8fafc",
    padding: "4px 8px",
    boxShadow: state.isFocused ? "0 0 0 4px rgba(16,185,129,0.12)" : "none",
    transition: "all 0.15s ease",
  }),
  valueContainer: (base) => ({ ...base, padding: "4px 8px" }),
  placeholder: (base) => ({ ...base, color: "#94a3b8" }),
  singleValue: (base) => ({ ...base, color: "#1e293b" }),
  menu: (base) => ({
    ...base,
    borderRadius: "1rem",
    overflow: "hidden",
    boxShadow: "0 20px 40px -12px rgba(6,78,59,0.25)",
    zIndex: 40,
  }),
  menuList: (base) => ({ ...base, padding: "4px" }),
  option: (base, state) => ({
    ...base,
    borderRadius: "0.75rem",
    backgroundColor: state.isSelected
      ? "#059669"
      : state.isFocused
      ? "#ecfdf5"
      : "transparent",
    color: state.isSelected ? "#ffffff" : "#1e293b",
    cursor: "pointer",
    padding: "10px 12px",
  }),
  clearIndicator: (base) => ({ ...base, color: "#94a3b8" }),
  dropdownIndicator: (base) => ({ ...base, color: "#64748b" }),
  indicatorSeparator: (base) => ({ ...base, backgroundColor: "transparent" }),
};

const inputCls =
  "w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm";

const cardCls = "rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6";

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

const CreateExam = () => {
  const { createExam, isLoading, error, successMessage, clearMessages } = useExamStore();
  const { students, fetchStudents } = useStudentsStore();
  const { classes, fetchClasses } = useClassesStore();
  const { teachers, fetchTeachers } = useTeachersStore();
  const { subjects, getAllSubjects, academicYears, fetchAcademicYears } = useSubjectStore();
  const { t, language } = useTeacherLanguage();

  const [formData, setFormData] = useState({
    obtainedMarks: "",
    totalMarks: "",
    date: "",
    examType: "",
  });
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedClass, setSelectedClass] = useState(null);
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [selectedAcademicYear, setSelectedAcademicYear] = useState(null);

  useEffect(() => {
    const initializeData = async () => {
      try {
        await Promise.all([
          fetchStudents(),
          fetchClasses(),
          getAllSubjects(),
          fetchTeachers(),
          fetchAcademicYears(),
        ]);
      } catch (err) {
        toast.error(t("examsInitError"));
        console.error("Initialization error:", err);
      }
    };
    initializeData();
  }, []);

  useEffect(() => {
    if (!selectedAcademicYear && academicYears.length > 0) {
      const activeYear = academicYears.find((y) => y.isActive);
      if (activeYear) {
        setSelectedAcademicYear({
          value: activeYear.name,
          label: activeYear.name,
          ...activeYear,
        });
      }
    }
  }, [academicYears]);

  useEffect(() => {
    if (selectedStudent && selectedStudent.classId && Array.isArray(classes)) {
      const studentClass = classes.find((c) => c._id === selectedStudent.classId);
      setSelectedClass(
        studentClass ? { value: studentClass._id, label: studentClass.name } : null
      );
    } else {
      setSelectedClass(null);
    }
  }, [selectedStudent, classes]);

  const studentOptions = Array.isArray(students)
    ? students
        .filter((s) => s.isActive !== false)
        .map((s) => ({
          value: s._id,
          label: `${s.fullname || "Unknown"} (${s.class?.name || "No Class"})`,
          classId: s.class?._id || s.class,
        }))
    : [];

  const subjectOptions = Array.isArray(subjects)
    ? subjects.map((sub) => ({ value: sub._id, label: sub.name }))
    : [];

  const teacherOptions = Array.isArray(teachers)
    ? teachers.map((t) => ({
        value: t._id,
        label: `${t.name || "No Name"} (${t.subject?.name || "No Subject"})`,
      }))
    : [];

  const classOptions = Array.isArray(classes)
    ? classes.map((c) => ({ value: c._id, label: c.name }))
    : [];

  const academicYearOptions = Array.isArray(academicYears)
    ? academicYears.map((y) => ({
        value: y.name,
        label: `${y.name} (${new Date(y.startDate).toLocaleDateString()} → ${new Date(
          y.endDate
        ).toLocaleDateString()})`,
        ...y,
      }))
    : [];

  const examTypeOptions = [
    { value: "mid-term", label: "Imtixan Shari 1" },
    { value: "final", label: "Imtixan Yar" },
    { value: "quiz", label: "Imtixan Shahri 2" },
    { value: "assignment", label: "Imtixan Wayn" },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    clearMessages();

    if (
      !selectedStudent ||
      !selectedSubject ||
      !selectedTeacher ||
      !selectedAcademicYear ||
      !formData.obtainedMarks ||
      !formData.totalMarks ||
      !formData.examType
    ) {
      toast.error(t("examsRequiredFields"));
      return;
    }

    if (parseFloat(formData.obtainedMarks) > parseFloat(formData.totalMarks)) {
      toast.error(t("examsMarksExceedTotal"));
      return;
    }

    const payload = {
      student: selectedStudent.value,
      class: selectedClass?.value,
      teacher: selectedTeacher.value,
      subjectId: selectedSubject.value,
      obtainedMarks: Number(formData.obtainedMarks),
      totalMarks: Number(formData.totalMarks),
      date: formData.date || new Date().toISOString().split("T")[0],
      examType: formData.examType,
      academicYear: selectedAcademicYear.value,
    };

    const proceed = await guardHoliday({
      date: formData.date,
      classId: selectedClass?.value,
    });
    if (!proceed) return;

    try {
      toast.loading("Diiwaangelinaya imtixaanka...", { id: CREATE_TOAST_ID });
      await createExam(payload);
      toast.dismiss(CREATE_TOAST_ID);
      if (!error) {
        setFormData({ obtainedMarks: "", totalMarks: "", date: "", examType: "" });
        setSelectedStudent(null);
        setSelectedSubject(null);
        setSelectedTeacher(null);
        setSelectedClass(null);
        setSelectedAcademicYear(null);
        toast.success("Exam created successfully!");
      }
    } catch (err) {
      console.error("Exam creation error:", err);
      toast.dismiss(CREATE_TOAST_ID);
      toast.error(error || "Failed to create exam");
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const percentage =
    formData.obtainedMarks && formData.totalMarks && Number(formData.totalMarks) > 0
      ? ((Number(formData.obtainedMarks) / Number(formData.totalMarks)) * 100).toFixed(1)
      : null;

  return (
    <div dir={language === "ar" ? "rtl" : "ltr"} className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)",
            backgroundSize: "22px 22px",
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
                Create New Exam Record
              </h1>
              <p className="mt-2 max-w-2xl text-base text-emerald-100 sm:text-lg">
                Record a student's marks for a subject and exam type.
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        {/* Floating card overlapping the hero */}
        <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Field label="Student" icon={FiUser} required>
                <Select
                  options={studentOptions}
                  value={selectedStudent}
                  onChange={setSelectedStudent}
                  placeholder="Select student..."
                  isClearable
                  required
                  styles={selectStyles}
                />
              </Field>

              <Field label="Class" icon={FiBook}>
                <Select
                  options={classOptions}
                  value={selectedClass}
                  onChange={setSelectedClass}
                  isDisabled={!selectedStudent}
                  placeholder={selectedStudent ? "Auto-selected class" : "Select student first"}
                  isClearable
                  styles={selectStyles}
                />
              </Field>

              <Field
                label={t("academicYear") || "Academic Year"}
                icon={FiCalendar}
                required
              >
                <Select
                  options={academicYearOptions}
                  value={selectedAcademicYear}
                  onChange={setSelectedAcademicYear}
                  placeholder={t("selectAcademicYear") || "-- Select Academic Year --"}
                  isClearable={false}
                  styles={selectStyles}
                />
              </Field>

              <Field label="Subject" icon={FiBook} required>
                <Select
                  options={subjectOptions}
                  value={selectedSubject}
                  onChange={setSelectedSubject}
                  placeholder="Select subject..."
                  isClearable
                  required
                  styles={selectStyles}
                />
              </Field>

              <Field label="Teacher" icon={FiUser} required>
                <Select
                  options={teacherOptions}
                  value={selectedTeacher}
                  onChange={setSelectedTeacher}
                  placeholder="Select teacher..."
                  isClearable
                  required
                  styles={selectStyles}
                />
              </Field>

              <Field label="Obtained Marks" icon={FiAward} required>
                <input
                  type="number"
                  name="obtainedMarks"
                  min="0"
                  value={formData.obtainedMarks}
                  onChange={handleInputChange}
                  className={inputCls}
                  placeholder="Enter obtained marks"
                  required
                />
              </Field>

              <Field label="Total Marks" icon={FiAward} required>
                <input
                  type="number"
                  name="totalMarks"
                  min="1"
                  value={formData.totalMarks}
                  onChange={handleInputChange}
                  className={inputCls}
                  placeholder="Enter total marks"
                  required
                />
              </Field>

              <Field label="Exam Date" icon={FiCalendar}>
                <input
                  type="date"
                  name="date"
                  value={formData.date}
                  onChange={handleInputChange}
                  className={inputCls}
                />
              </Field>

              <Field label="Exam Type" icon={FiBook} required>
                <Select
                  options={examTypeOptions}
                  value={examTypeOptions.find((opt) => opt.value === formData.examType)}
                  onChange={(opt) =>
                    setFormData((prev) => ({ ...prev, examType: opt.value }))
                  }
                  placeholder="Select exam type..."
                  required
                  styles={selectStyles}
                />
              </Field>
            </div>

            {/* Live percentage chip */}
            {percentage !== null && (
              <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">
                <FiInfo className="shrink-0" aria-hidden="true" />
                {percentage}% — {formData.obtainedMarks} / {formData.totalMarks}
              </div>
            )}

            {error && (
              <div className="rounded-2xl bg-rose-50 px-5 py-4 text-sm font-medium text-rose-700 ring-1 ring-rose-200">
                {error}
              </div>
            )}
            {successMessage && (
              <div className="rounded-2xl bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-700 ring-1 ring-emerald-200">
                {successMessage}
              </div>
            )}

            {/* Submit button inside the card (desktop) */}
            <button
              type="submit"
              disabled={isLoading}
              className="hidden w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-6 py-4 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-50 sm:flex"
            >
              {isLoading ? (
                <>
                  <FiLoader className="h-5 w-5 animate-spin" /> Processing...
                </>
              ) : (
                <>
                  <FiSave className="h-5 w-5" /> Create Exam
                </>
              )}
            </button>
          </form>
        </section>
      </main>

      {/* Sticky bottom action bar (mobile) */}
      <div className="sticky bottom-0 z-30 flex items-center gap-2 border-t border-slate-200 bg-white/90 px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
        <button
          type="submit"
          form="create-exam-form"
          disabled={isLoading}
          className="flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-4 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:opacity-50"
        >
          {isLoading ? (
            <>
              <FiLoader className="mr-2 h-5 w-5 animate-spin" /> Processing...
            </>
          ) : (
            <>
              <FiSave className="mr-2 h-5 w-5" /> Create Exam
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default CreateExam;