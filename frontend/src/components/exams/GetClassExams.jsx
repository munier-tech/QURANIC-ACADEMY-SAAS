import { useEffect, useMemo, useState } from "react";
import { useExamStore } from "../../store/examStore";
import { useSubjectStore } from "../../store/subjectsStore";
import useClassesStore from "../../store/classesStore";
import useStudentsStore from "../../store/studentsStore";
import DateRangeFilter from "../common/DateRangeFilter";
import RecordExportActions from "../common/RecordExportActions";
import { FiSearch, FiBook, FiUser, FiAward, FiCalendar, FiEdit2, FiSave, FiX } from "react-icons/fi";
import PrintButton from "../common/PrintButton";
import { toast } from "react-hot-toast";

const UPDATE_MARKS_TOAST_ID = 'store-exam-update';

// Somali translations
const translations = {
  title: "Natiijooyinka Imtixaannada Fasalka",
  searchTitle: "Raadi Natiijooyinka",
  selectClass: "Dooro Fasalka",
  selectYear: "Sannadka Waxbarashada (ikhtiyaari)",
  selectSubject: "Dooro Mawduuca",
  selectExamType: "Dooro Nooca Imtixaanka",
  searchButton: "Raadi",
  loading: "Soo dejinta natiijooyinka...",
  noResults: "Natiijooyin lama helin",
  tableHeaders: {
    rank: "Kaalinta",
    student: "Arday",
    obtained: "Qiimaha",
    total: "Wadarta",
    date: "Taariikhda",
    grade: "Darajada",
    actions: "Tallaabo"
  },
  examTypes: {
    "mid-term": "Imtixaan Shahri 1",
    "final": "Imtixaan wayn",
    "quiz": "Imtixaan Shahri 2",
    "assignment": "Imtixaan yar"
  },
};

/* ------------------------------------------------------------------ */
/* System design (emerald + gold), same look as the admin pages        */
/* ------------------------------------------------------------------ */
const cardCls = "rounded-2xl bg-white shadow-sm ring-1 ring-emerald-100";
const labelCls = "mb-1.5 block text-sm font-semibold text-stone-700";
const inputCls =
  "w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100";
const inputErrorCls =
  "w-full rounded-xl border-2 border-rose-400 bg-rose-50/40 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition focus:border-rose-500 focus:bg-white focus:ring-4 focus:ring-rose-100";
const cellInputCls =
  "rounded-lg border-2 border-stone-300 bg-stone-50 px-2 py-1 text-sm outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100";
const primaryBtnCls =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-900/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";
const thCls = "px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-emerald-900";
const tdCls = "whitespace-nowrap px-5 py-4 text-sm text-stone-800";

const SectionTitle = ({ icon: Icon, children }) => (
  <h2 className="mb-4 flex items-center gap-3 text-lg font-semibold text-stone-900">
    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
      <Icon className="h-4 w-4" aria-hidden="true" />
    </span>
    {children}
  </h2>
);

const rankBadge = (rank) =>
  rank <= 3
    ? "bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950 shadow shadow-amber-500/30"
    : "bg-emerald-50 text-emerald-800";

const GetClassExams = ({ reportMode = "both" }) => {
  const {
    exams,
    loading,
    error,
    isLoading,
    getExamsByClassAndYear,
    getStudentExamsByDateRange,
    updateExam
  } = useExamStore();
  const { subjects, getAllSubjects } = useSubjectStore();
  const { classes, fetchClasses } = useClassesStore();
  const { students, fetchStudents } = useStudentsStore();

  const [form, setForm] = useState({
    classId: "",
    academicYear: "",
    subjectId: "",
    examType: "",
  });
  const [yearError, setYearError] = useState("");
  const [classDateRange, setClassDateRange] = useState(null);
  const [selectedStudent, setSelectedStudent] = useState("");
  const [studentDateRange, setStudentDateRange] = useState(null);
  const [studentExams, setStudentExams] = useState([]);
  const [studentLoading, setStudentLoading] = useState(false);
  const [studentError, setStudentError] = useState("");
  const [editingExamId, setEditingExamId] = useState(null);
  const [editForm, setEditForm] = useState({
    obtainedMarks: "",
    totalMarks: "",
    date: "",
  });

  useEffect(() => {
    getAllSubjects();
    fetchClasses();
    fetchStudents();
  }, [getAllSubjects, fetchClasses, fetchStudents]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });

    // Validate academic year format on change
    if (name === "academicYear") {
      const yearRegex = /^\d{4}\/\d{4}$/;
      if (!yearRegex.test(value) && value !== "") {
        setYearError("Fadlan geli qaabkan: yyyy/yyyy (tusaale: 2024/2025)");
      } else {
        setYearError("");
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (yearError) {
      toast.error("Fadlan sax qaladka sanadka waxbarashada.");
      return;
    }
    getExamsByClassAndYear({
      ...form,
      ...(classDateRange && {
        startDate: classDateRange.startDate,
        endDate: classDateRange.endDate
      })
    });
  };

  const handleClassRangeApply = async (range) => {
    setClassDateRange(range);
    if (!form.classId) {
      toast.error("Fadlan dooro fasalka marka hore.");
      return;
    }
    if (yearError) {
      toast.error("Fadlan sax sanadka waxbarashada.");
      return;
    }

    const result = await getExamsByClassAndYear({
      ...form,
      startDate: range.startDate,
      endDate: range.endDate
    });
    if (!result?.success) toast.error(result?.error || "Failed to fetch class exams");
  };

  const handleStudentRangeApply = async (range) => {
    setStudentDateRange(range);
    if (!selectedStudent) {
      setStudentExams([]);
      setStudentError("Fadlan dooro ardayga marka hore.");
      return;
    }

    setStudentLoading(true);
    setStudentExams([]);
    setStudentError("");
    const result = await getStudentExamsByDateRange(
      selectedStudent,
      range.startDate,
      range.endDate
    );
    if (result.success) {
      setStudentExams(result.exams);
    } else {
      setStudentExams([]);
      setStudentError(result.error);
    }
    setStudentLoading(false);
  };

  const formatDateInput = (date) => {
    if (!date) return "";
    return new Date(date).toISOString().slice(0, 10);
  };

  const startEdit = (exam) => {
    setEditingExamId(exam._id);
    setEditForm({
      obtainedMarks: exam?.obtainedMarks ?? exam?.marks ?? "",
      totalMarks: exam?.totalMarks ?? exam?.total ?? "",
      date: formatDateInput(exam?.date),
    });
  };

  const cancelEdit = () => {
    setEditingExamId(null);
    setEditForm({
      obtainedMarks: "",
      totalMarks: "",
      date: "",
    });
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm((prev) => ({ ...prev, [name]: value }));
  };

  const saveEdit = async (exam) => {
    const obtainedMarks = Number(editForm.obtainedMarks);
    const totalMarks = Number(editForm.totalMarks);

    if (editForm.obtainedMarks === "" || editForm.totalMarks === "" || !editForm.date) {
      toast.error("Fadlan buuxi dhibcaha iyo taariikhda");
      return;
    }

    if (Number.isNaN(obtainedMarks) || Number.isNaN(totalMarks) || obtainedMarks < 0 || totalMarks < 1) {
      toast.error("Fadlan geli dhibco sax ah");
      return;
    }

    if (obtainedMarks > totalMarks) {
      toast.error("Dhibcaha la helay kama badnaan karaan wadarta");
      return;
    }

    toast.loading("Cusboonaysiinaya dhibcaha...", { id: UPDATE_MARKS_TOAST_ID });
    const result = await updateExam(exam._id, {
      obtainedMarks,
      totalMarks,
      date: editForm.date,
    });
    toast.dismiss(UPDATE_MARKS_TOAST_ID);

    if (result?.success) {
      cancelEdit();
    }
  };

  const getPercentage = (exam) => {
    const obtained = Number(exam?.obtainedMarks ?? exam?.marks ?? 0);
    const total = Number(exam?.totalMarks ?? exam?.total ?? 0);

    return total > 0 ? (obtained / total) * 100 : 0;
  };

  const rankedExams = useMemo(() => {
    const sortedExams = [...(exams || [])].sort((a, b) => getPercentage(b) - getPercentage(a));

    return sortedExams.reduce((ranked, exam, index) => {
      const previousExam = sortedExams[index - 1];
      const previousRankedExam = ranked[index - 1];
      const rank = index > 0 && getPercentage(exam) === getPercentage(previousExam)
        ? previousRankedExam.rank
        : index + 1;

      ranked.push({ ...exam, rank });
      return ranked;
    }, []);
  }, [exams]);

  // Calculate grade with color
  const getGrade = (obtained, total) => {
    const percentage = (obtained / total) * 100;
    let grade, color;

    if (percentage >= 90 && percentage <= 100) {
      grade = 'A+';
      color = 'text-green-600';
    } else if (percentage >= 80) {
      grade = 'A';
      color = 'text-emerald-600';
    } else if (percentage >= 70) {
      grade = 'B+';
      color = 'text-yellow-600';
    } else if (percentage >= 60) {
      grade = 'B';
      color = 'text-orange-600';
    } else if  (percentage >= 50) {
      grade = 'C';
      color = 'text-emerald-600';
    }
     else if  (percentage >= 40) {
      grade = 'E';
      color = 'text-emerald-600';
    }
    else {
      grade = 'F';
      color = 'text-red-600';
    }

    return <span className={`font-bold ${color}`}>{grade}</span>;
  };

  return (
    <div className="w-full space-y-6 px-3 py-4 sm:px-5 sm:py-6 lg:px-8">
      {/* Page title */}
      <header className={`${cardCls} flex items-center gap-4 px-6 py-5`}>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-700 to-teal-600 text-white shadow-lg shadow-emerald-700/30">
          <FiBook className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-semibold text-stone-900">
          {reportMode === "student" ? "Student Examination Report" : translations.title}
        </h1>
      </header>

      {/* Search Form */}
      {reportMode !== "student" && (
      <section className={`${cardCls} p-5 sm:p-7`}>
        <SectionTitle icon={FiSearch}>{translations.searchTitle}</SectionTitle>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className={labelCls}>{translations.selectClass}</label>
            <select
              name="classId"
              value={form.classId}
              onChange={handleChange}
              className={inputCls}
              required
            >
              <option value="">{translations.selectClass}</option>
              {(classes || []).map((cls) => (
                <option key={cls._id} value={cls._id}>
                  {cls.name} ({cls.level})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>{translations.selectYear}</label>
            <input
              type="text"
              name="academicYear"
              value={form.academicYear}
              onChange={handleChange}
              placeholder="e.g., 2024/2025"
              className={yearError ? inputErrorCls : inputCls}
            />
            {yearError && (
              <p className="mt-1.5 text-sm font-medium text-rose-600">{yearError}</p>
            )}
          </div>

          <div>
            <label className={labelCls}>{translations.selectSubject}</label>
            <select
              name="subjectId"
              value={form.subjectId}
              onChange={handleChange}
              className={inputCls}
            >
              <option value="">{translations.selectSubject}</option>
              {(subjects || []).map((sub) => (
                <option key={sub._id} value={sub._id}>
                  {sub.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>{translations.selectExamType}</label>
            <select
              name="examType"
              value={form.examType}
              onChange={handleChange}
              className={inputCls}
            >
              <option value="">{translations.selectExamType}</option>
              {Object.entries(translations.examTypes).map(([key, value]) => (
                <option key={key} value={key}>{value}</option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={yearError !== ""}
            className={`${primaryBtnCls} md:col-span-2 xl:col-span-4`}
          >
            <FiSearch aria-hidden="true" /> {translations.searchButton}
          </button>
        </form>

        <div className="mt-5 rounded-xl bg-emerald-50/60 p-4 ring-1 ring-emerald-100">
          <DateRangeFilter
            title="Class Examination Report Period"
            onApply={handleClassRangeApply}
            disabled={loading}
            languageAware={reportMode !== "both"}
          />
        </div>
      </section>
      )}

      {reportMode !== "class" && (
        <section className={`${cardCls} p-5 sm:p-7`}>
          <SectionTitle icon={FiUser}>Student Examination Report</SectionTitle>

          <label htmlFor="exam-student" className={labelCls}>
            Select student
          </label>
          <select
            id="exam-student"
            value={selectedStudent}
            onChange={(event) => {
              setSelectedStudent(event.target.value);
              setStudentDateRange(null);
              setStudentExams([]);
              setStudentError("");
            }}
            className={`${inputCls} mb-5 md:max-w-md`}
          >
            <option value="">Select a student</option>
            {(students || []).filter((student) => student.isActive !== false).map((student) => (
              <option key={student._id} value={student._id}>
                {student.fullname}{student.class?.name ? ` — ${student.class.name}` : ""}
              </option>
            ))}
          </select>

          <div className="rounded-xl bg-emerald-50/60 p-4 ring-1 ring-emerald-100">
            <DateRangeFilter
              title="Student Examination Report Period"
              onApply={handleStudentRangeApply}
              disabled={studentLoading}
              languageAware={reportMode !== "both"}
            />
          </div>

          {studentLoading && <p className="mt-4 text-sm font-medium text-emerald-700">Loading student report…</p>}
          {studentError && (
            <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-700" role="alert">{studentError}</p>
          )}
          {studentDateRange && selectedStudent && !studentLoading && !studentError && (
            <div className="mt-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-stone-600">
                  {students.find((student) => student._id === selectedStudent)?.fullname} · {studentDateRange.label}
                </p>
                <p className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900">
                  {studentExams.length} exams · Average: {studentExams.length
                    ? (studentExams.reduce((sum, exam) => sum + getPercentage(exam), 0) / studentExams.length).toFixed(1)
                    : "0.0"}%
                </p>
              </div>
              {studentExams.length === 0 ? (
                <p className="py-3 text-sm text-stone-500">No examination records were found for this period.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl ring-1 ring-emerald-100">
                  <table className="qa-table min-w-full divide-y divide-emerald-100">
                    <thead className="bg-emerald-50"><tr>
                      <th className={thCls}>Exam</th>
                      <th className={thCls}>Subject</th>
                      <th className={thCls}>Class</th>
                      <th className={thCls}>Date</th>
                      <th className={thCls}>Marks</th>
                      <th className={thCls}>Percentage</th>
                      <th className={thCls}>Result</th>
                      <th className={thCls}>Report</th>
                    </tr></thead>
                    <tbody className="divide-y divide-stone-100 bg-white">
                      {studentExams.map((exam) => {
                        const percentage = getPercentage(exam);
                        return (
                          <tr key={exam._id} className="transition hover:bg-amber-50/40">
                            <td className={tdCls}>{exam.name || translations.examTypes[exam.examType] || exam.examType}</td>
                            <td className={tdCls}>{exam.subjectId?.name || "—"}</td>
                            <td className={tdCls}>{exam.class?.name || "—"}</td>
                            <td className={tdCls}>{exam.date ? new Date(exam.date).toLocaleDateString() : "—"}</td>
                            <td className={tdCls}>{exam.obtainedMarks ?? exam.marks ?? "—"} / {exam.totalMarks ?? exam.total ?? "—"}</td>
                            <td className={tdCls}>{percentage.toFixed(1)}%</td>
                            <td className={tdCls}>{getGrade(Number(exam.obtainedMarks ?? exam.marks ?? 0), Number(exam.totalMarks ?? exam.total ?? 100))}</td>
                            <td className={tdCls}>
                              <RecordExportActions
                                title="Faah-faahinta Imtixaanka Ardayga"
                                fileName={`exam-${exam.name || exam.examType}-${selectedStudent}-${formatDateInput(exam.date)}`}
                                fields={[
                                  { label: 'Student', value: students.find((student) => student._id === selectedStudent)?.fullname || '—' },
                                  { label: 'Exam', value: exam.name || translations.examTypes[exam.examType] || exam.examType },
                                  { label: 'Subject', value: exam.subjectId?.name || '—' },
                                  { label: 'Class', value: exam.class?.name || '—' },
                                  { label: 'Date', value: exam.date ? new Date(exam.date).toLocaleDateString() : '—' },
                                  { label: 'Marks', value: `${exam.obtainedMarks ?? exam.marks ?? '—'} / ${exam.totalMarks ?? exam.total ?? '—'}` },
                                  { label: 'Percentage', value: `${percentage.toFixed(1)}%` },
                                  { label: 'Result', value: getGrade(Number(exam.obtainedMarks ?? exam.marks ?? 0), Number(exam.totalMarks ?? exam.total ?? 100)) },
                                ]}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Results Section */}
      {reportMode !== "student" && (
      <section className={`${cardCls} overflow-hidden`}>
        {loading && (
          <div className="flex items-center justify-center p-6 text-sm font-medium text-emerald-700">
            <svg className="mr-3 h-5 w-5 animate-spin" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            {translations.loading}
          </div>
        )}

        {error && (
          <div className="m-4 rounded-xl bg-rose-50 p-3 text-center text-sm font-medium text-rose-700" role="alert">
            {error}
          </div>
        )}

        {rankedExams.length > 0 ? (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 bg-gradient-to-r from-emerald-50 to-amber-50/50 px-5 py-4">
              <p className="text-sm font-semibold text-emerald-900">
                {rankedExams.length} arday
              </p>
              {(() => {
                const tableRows = rankedExams.map((exam) => {
                  const percentage = ((exam?.obtainedMarks || 0) / (exam?.totalMarks || 100)) * 100;
                  let grade = 'F';
                  if (percentage >= 90) grade = 'A';
                  else if (percentage >= 80) grade = 'B';
                  else if (percentage >= 70) grade = 'C';
                  else if (percentage >= 60) grade = 'D';

                  return '<tr>' +
                    '<td>' + exam.rank + '</td>' +
                    '<td>' + (exam?.student?.fullname || "N/A") + '</td>' +
                    '<td>' + (exam?.student?.class?.name || "") + '</td>' +
                    '<td>' + (exam?.obtainedMarks ?? exam?.marks ?? "N/A") + '</td>' +
                    '<td>' + (exam?.totalMarks ?? exam?.total ?? "N/A") + '</td>' +
                    '<td class="grade-' + grade + '">' + grade + '</td>' +
                    '<td>' + (exam?.date ? new Date(exam.date).toLocaleDateString('so-SO') : "N/A") + '</td>' +
                    '</tr>';
                }).join('');

                return (
                  <PrintButton
                    title="Natiijooyinka Imtixaannada Fasalka"
                    subtitle={`${classes.find(c => c._id === form.classId)?.name || 'Ma jiro'} - ${classDateRange?.label || form.academicYear || 'All available dates'} - ${subjects.find(s => s._id === form.subjectId)?.name || 'Ma jiro'} - ${translations.examTypes[form.examType] || 'Ma jiro'}`}
                    className="bg-emerald-700 hover:bg-emerald-800"
                  >
                    {`
                      <div class="info-section">
                        <div class="info-label">Macluumaadka Imtixaanka</div>
                        <div class="info-grid">
                          <div class="info-item">
                            <span class="info-key">Fasalka:</span>
                            <span class="info-value">${classes.find(c => c._id === form.classId)?.name || 'Ma jiro'}</span>
                          </div>
                          <div class="info-item">
                            <span class="info-key">Sannadka Waxbarashada:</span>
                            <span class="info-value">${form.academicYear}</span>
                          </div>
                          <div class="info-item">
                            <span class="info-key">Mawduuca:</span>
                            <span class="info-value">${subjects.find(s => s._id === form.subjectId)?.name || 'Ma jiro'}</span>
                          </div>
                          <div class="info-item">
                            <span class="info-key">Nooca Imtixaanka:</span>
                            <span class="info-value">${translations.examTypes[form.examType] || 'Ma jiro'}</span>
                          </div>
                          <div class="info-item">
                            <span class="info-key">Wadarta Ardayda:</span>
                            <span class="info-value">${rankedExams.length}</span>
                          </div>
                          <div class="info-item">
                            <span class="info-key">Celceliska Dhibcaha:</span>
                            <span class="info-value">${rankedExams.length > 0 ? Math.round((rankedExams.reduce((sum, exam) => sum + (exam?.obtainedMarks || 0), 0) / rankedExams.length)) : 0}%</span>
                          </div>
                        </div>
                      </div>
                      
                      <div class="summary-stats">
                        <div class="stat-item">
                          <div class="stat-number">${rankedExams.filter(exam => {
                            const percentage = ((exam?.obtainedMarks || 0) / (exam?.totalMarks || 100)) * 100;
                            return percentage >= 90;
                          }).length}</div>
                          <div class="stat-label">Darajada A</div>
                        </div>
                        <div class="stat-item">
                          <div class="stat-number">${rankedExams.filter(exam => {
                            const percentage = ((exam?.obtainedMarks || 0) / (exam?.totalMarks || 100)) * 100;
                            return percentage >= 80 && percentage < 90;
                          }).length}</div>
                          <div class="stat-label">Darajada B</div>
                        </div>
                        <div class="stat-item">
                          <div class="stat-number">${rankedExams.filter(exam => {
                            const percentage = ((exam?.obtainedMarks || 0) / (exam?.totalMarks || 100)) * 100;
                            return percentage >= 70 && percentage < 80;
                          }).length}</div>
                          <div class="stat-label">Darajada C</div>
                        </div>
                        <div class="stat-item">
                          <div class="stat-number">${rankedExams.filter(exam => {
                            const percentage = ((exam?.obtainedMarks || 0) / (exam?.totalMarks || 100)) * 100;
                            return percentage < 70;
                          }).length}</div>
                          <div class="stat-label">Ka Hooseeya C</div>
                        </div>
                      </div>
                      
                      <table className="qa-table">
                        <thead>
                          <tr>
                            <th>Kaalinta</th>
                            <th>Magaca Ardayga</th>
                            <th>Fasalka</th>
                            <th>Dhibcaha La Helay</th>
                            <th>Wadarta</th>
                            <th>Darajada</th>
                            <th>Taariikhda</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${tableRows}
                        </tbody>
                      </table>
                    `}
                  </PrintButton>
                );
              })()}
            </div>
            <div className="overflow-x-auto">
              <table className="qa-table min-w-full divide-y divide-emerald-100">
                <thead className="bg-emerald-50">
                  <tr>
                    <th className={thCls}>
                      {translations.tableHeaders.rank}
                    </th>
                    <th className={thCls}>
                      <FiUser className="mr-1 inline" /> {translations.tableHeaders.student}
                    </th>
                    <th className={thCls}>
                      {translations.tableHeaders.obtained}
                    </th>
                    <th className={thCls}>
                      {translations.tableHeaders.total}
                    </th>
                    <th className={thCls}>
                      <FiAward className="mr-1 inline" /> {translations.tableHeaders.grade}
                    </th>
                    <th className={thCls}>
                      <FiCalendar className="mr-1 inline" /> {translations.tableHeaders.date}
                    </th>
                    <th className={thCls}>
                      {translations.tableHeaders.actions}
                    </th>
                    <th className={thCls}>Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 bg-white">
                  {rankedExams.map((exam) => {
                    const isEditing = editingExamId === exam._id;

                    return (
                      <tr key={exam._id} className="transition hover:bg-amber-50/40">
                        <td className={tdCls}>
                          <span className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-sm font-bold ${rankBadge(exam.rank)}`}>
                            {exam.rank}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4">
                          <div className="text-sm font-semibold text-stone-900">
                            {exam?.student?.fullname || "N/A"}
                          </div>
                          <div className="text-xs text-stone-500">
                            {exam?.student?.class?.name || ""}
                          </div>
                        </td>
                        <td className={tdCls}>
                          {isEditing ? (
                            <input
                              type="number"
                              name="obtainedMarks"
                              min="0"
                              max={editForm.totalMarks || ""}
                              value={editForm.obtainedMarks}
                              onChange={handleEditChange}
                              className={`${cellInputCls} w-24`}
                            />
                          ) : (
                            exam?.obtainedMarks ?? exam?.marks ?? "N/A"
                          )}
                        </td>
                        <td className={tdCls}>
                          {isEditing ? (
                            <input
                              type="number"
                              name="totalMarks"
                              min="1"
                              value={editForm.totalMarks}
                              onChange={handleEditChange}
                              className={`${cellInputCls} w-24`}
                            />
                          ) : (
                            exam?.totalMarks ?? exam?.total ?? "N/A"
                          )}
                        </td>
                        <td className={tdCls}>
                          {getGrade(
                            isEditing ? Number(editForm.obtainedMarks || 0) : (exam?.obtainedMarks || 0),
                            isEditing ? Number(editForm.totalMarks || 100) : (exam?.totalMarks || 100)
                          )}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm text-stone-600">
                          {isEditing ? (
                            <input
                              type="date"
                              name="date"
                              value={editForm.date}
                              onChange={handleEditChange}
                              className={cellInputCls}
                            />
                          ) : (
                            exam?.date ? new Date(exam.date).toLocaleDateString('so-SO') : "N/A"
                          )}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm">
                          {isEditing ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => saveEdit(exam)}
                                disabled={isLoading}
                                className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-700 to-teal-600 px-3 py-1.5 font-semibold text-white shadow transition hover:brightness-110 disabled:opacity-60"
                              >
                                <FiSave /> Kaydi
                              </button>
                              <button
                                type="button"
                                onClick={cancelEdit}
                                className="inline-flex items-center gap-1 rounded-lg border-2 border-stone-300 px-3 py-1.5 font-semibold text-stone-700 transition hover:bg-stone-100"
                              >
                                <FiX /> Jooji
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEdit(exam)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                            >
                              <FiEdit2 /> Tafatir
                            </button>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm">
                          <RecordExportActions
                            title="Faah-faahinta Imtixaanka Fasalka"
                            fileName={`exam-${exam.student?.fullname || 'student'}-${exam.name || exam.examType}-${formatDateInput(exam.date)}`}
                            fields={[
                              { label: 'Student', value: exam.student?.fullname || '—' },
                              { label: 'Class', value: exam.student?.class?.name || classes.find((item) => item._id === form.classId)?.name || '—' },
                              { label: 'Exam', value: exam.name || translations.examTypes[exam.examType] || exam.examType },
                              { label: 'Subject', value: subjects.find((subject) => subject._id === form.subjectId)?.name || '—' },
                              { label: 'Date', value: exam.date ? new Date(exam.date).toLocaleDateString() : '—' },
                              { label: 'Marks', value: `${exam.obtainedMarks ?? exam.marks ?? '—'} / ${exam.totalMarks ?? exam.total ?? '—'}` },
                              { label: 'Grade', value: getGrade(Number(exam.obtainedMarks ?? exam.marks ?? 0), Number(exam.totalMarks ?? exam.total ?? 100)) },
                            ]}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          !loading && (
            <div className="flex flex-col items-center gap-2 p-10 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <FiBook className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="text-sm font-semibold text-stone-900">{translations.noResults}</h3>
              <p className="text-sm text-stone-500">Fadlan dooro fasalka, mawduuca, iyo nooca imtixaanka</p>
            </div>
          )
        )}
      </section>
      )}
    </div>
  );
};

export default GetClassExams;