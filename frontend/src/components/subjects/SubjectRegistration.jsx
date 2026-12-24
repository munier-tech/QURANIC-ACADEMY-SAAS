import { useEffect, useState, useCallback } from "react";
import Select from "react-select";
import { FiBook, FiUsers, FiUserPlus, FiTrash2, FiEye, FiPower, FiSearch, FiSave, FiX, FiRefreshCw } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { useSubjectStore } from "../../store/subjectsStore";
import useStudentsStore from "../../store/studentsStore";
import { useTeacherLanguage } from "../../context/TeacherLanguageContext";

/* ----------------------------- shared styles ----------------------------- */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = "rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6";
const labelCls = "mb-1.5 block text-sm font-semibold text-slate-700";
const inputCls =
  "w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm";
const primaryBtnCls =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryBtnCls =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-200 px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400 disabled:opacity-50";
const dangerBtnCls =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50";
const thCls = "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500";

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
  multiValue: (base) => ({ ...base, backgroundColor: "#ecfdf5", color: "#047857", borderRadius: 10, border: "1px solid #a7f3d0" }),
  multiValueLabel: (base) => ({ ...base, color: "#065f46", fontWeight: 600 }),
  multiValueRemove: (base) => ({ ...base, color: "#047857", ":hover": { color: "#047857", backgroundColor: "#d1fae5" } }),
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

const Chip = ({ children, tone = "emerald" }) => {
  const tones = {
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ring-1 ${tones[tone]}`}>{children}</span>
  );
};

const ASSIGN_TOAST_ID = "subject-registration-assign";
const REG_LOAD_ID = "subject-registration-load";

const SubjectRegistration = () => {
  const {
    subjects,
    classes,
    registrations,
    getSubjectRegistrations,
    toggleSubjectRegistrationActive,
    assignStudentsToSubject,
    removeStudentFromSubject,
    fetchClasses,
    getAllSubjects,
    isLoading,
  } = useSubjectStore();
  const {
    fetchStudents,
    fetchStudentsByClass,
  } = useStudentsStore();
  const { language, t } = useTeacherLanguage();

  const [activePanel, setActivePanel] = useState("assign");
  const [assignLoading, setAssignLoading] = useState(false);

  // Panel 1 state
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedClass, setSelectedClass] = useState(null);
  const [availableStudents, setAvailableStudents] = useState([]);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [assignStatusFilter, setAssignStatusFilter] = useState("");
  const [assignAll, setAssignAll] = useState(false);
  const [assignedAt, setAssignedAt] = useState("");

  // Panel 2 state
  const [regSearch, setRegSearch] = useState("");
  const [regFilterSubject, setRegFilterSubject] = useState("");
  const [regFilterClass, setRegFilterClass] = useState("");
  const [regFilterStudent, setRegFilterStudent] = useState("");
  const [regFilterStatus, setRegFilterStatus] = useState("");

  useEffect(() => {
    fetchClasses();
    getAllSubjects();
  }, [fetchClasses, getAllSubjects]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (selectedClass) {
        const res = await fetchStudentsByClass(selectedClass.value);
        if (!cancelled) setAvailableStudents((res?.students || []).filter(s => s.isActive !== false));
      } else {
        await fetchStudents(assignStatusFilter === '' ? undefined : assignStatusFilter === 'true' ? 'active' : 'inactive');
        if (!cancelled) {
          const list = useStudentsStore.getState().students || [];
          setAvailableStudents(list);
        }
      }
    };
    load();
    return () => { cancelled = true; };
  }, [selectedClass, assignStatusFilter, fetchStudentsByClass, fetchStudents]);

  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const loadRegistrations = useCallback(() => {
    return getSubjectRegistrations({
      subject: regFilterSubject || undefined,
      class: regFilterClass || undefined,
      isActive: regFilterStatus || undefined,
    });
  }, [getSubjectRegistrations, regFilterSubject, regFilterClass, regFilterStatus]);

  /* ---------- Panel 1: Assign ---------- */
  const handleAssign = async () => {
    const subjectId = selectedSubject?.value;
    if (!subjectId) {
      toast.error(t('selectSubject') || 'Please select a subject');
      return;
    }
    const ids = assignAll ? availableStudents.map((s) => s._id) : selectedStudents.map((s) => s._id || s.value?._id);
    if (!ids.length) {
      toast.error(t('selectStudents') || 'Please select students');
      return;
    }
    setAssignLoading(true);
    try {
      const res = await assignStudentsToSubject(subjectId, {
        studentIds: ids,
        classId: selectedClass ? selectedClass.value : null,
        assignedAt: assignedAt || undefined,
      });
      if (res.success) {
        setSelectedStudents([]);
        setAssignAll(false);
        toast.success(res.message || t('registrationCreated') || 'Students assigned successfully');
        await loadRegistrations();
      }
    } finally {
      setAssignLoading(false);
    }
  };

  const handleRemoveAssign = async () => {
    const subjectId = selectedSubject?.value;
    if (!subjectId) {
      toast.error(t('selectSubject') || 'Please select a subject');
      return;
    }
    const ids = selectedStudents.map((s) => s._id || s.value?._id);
    if (!ids.length) {
      toast.error(t('selectStudents') || 'Please select students');
      return;
    }
    setAssignLoading(true);
    try {
      for (const id of ids) {
        await removeStudentFromSubject(subjectId, id);
      }
      setSelectedStudents([]);
      toast.success(t('registrationRemoved') || 'Students removed from subject');
      await loadRegistrations();
    } finally {
      setAssignLoading(false);
    }
  };

  /* ---------- Panel 2: Registrations ---------- */
  const filteredRegs = (registrations || [])
    .filter((r) => !regSearch || (r.fullname || "").toLowerCase().includes(regSearch.toLowerCase()) || (r.subjectName || "").toLowerCase().includes(regSearch.toLowerCase()))
    .filter((r) => !regFilterSubject || r.subjectId === regFilterSubject)
    .filter((r) => !regFilterStudent || (r.studentId && String(r.studentId) === regFilterStudent))
    .filter((r) => regFilterStatus === "" || r.isActive === (regFilterStatus === 'true'));

  const formatDate = (d) => {
    if (!d) return "—";
    const date = new Date(d);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
  };

  const handleRegToggle = async (reg) => {
    const res = await toggleSubjectRegistrationActive(reg._id, !reg.isActive);
    if (res.success) {
      getSubjectRegistrations({
        subject: regFilterSubject,
        class: regFilterClass,
        student: regFilterStudent,
        isActive: regFilterStatus || undefined,
        search: regSearch,
      });
    }
  };

  const handleRegRemove = async (reg) => {
    if (!window.confirm(t('deleteConfirm') || 'Remove this student from the subject?')) return;
    await removeStudentFromSubject(reg.subjectId, reg.studentId);
    getSubjectRegistrations({
      subject: regFilterSubject,
      class: regFilterClass,
      student: regFilterStudent,
      isActive: regFilterStatus || undefined,
      search: regSearch,
    });
  };

  useEffect(() => {
    loadRegistrations();
  }, [loadRegistrations]);

  const subjectOptions = (subjects || []).map((s) => ({ label: s.name, value: s._id, ...s }));
  const classOptions = [
    { label: t('allClasses'), value: "all" },
    ...(classes || []).map((c) => ({ label: c.name, value: c._id, ...c })),
  ];

  const tabs = [
    { key: "assign", icon: FiUsers, label: t('assignStudents') || 'Ku Dar Ardayda' },
    { key: "read", icon: FiBook, label: t('manageSubjects') || 'Maareynta Qaybanta' },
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
              {t('studentSubjectRegistration') || 'Diiwaangelinta Maaddooyinka'}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-emerald-100 sm:text-base">
              {t('registrationDescription') || 'Ku qor ama ka saar ardayda maaddooyinka fasalka.'}
            </p>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">

          {/* Connected tab control — floats over the hero */}
          <div className="relative z-10 -mt-12 flex w-full justify-center sm:-mt-14">
            <div className="inline-flex rounded-2xl bg-white/90 p-1 shadow-xl shadow-emerald-950/10 ring-1 ring-slate-200 backdrop-blur">
              {tabs.map(({ key, icon: Icon, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActivePanel(key)}
                  aria-pressed={activePanel === key}
                  className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition ${
                    activePanel === key
                      ? "bg-gradient-to-r from-emerald-700 to-amber-600 text-white shadow-lg shadow-emerald-500/30"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* ================= PANEL 1: ASSIGN ================= */}
          {activePanel === "assign" && (
            <div className="space-y-6">
              <section className={cardCls}>
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
                  <div>
                    <label className={labelCls}>
                      {t('subject') || 'Maaddo'} <span className="text-rose-500">*</span>
                    </label>
                    <Select
                      options={subjectOptions}
                      value={selectedSubject}
                      onChange={(o) => {
                        setSelectedSubject(o);
                        setSelectedClass(null);
                        setSelectedStudents([]);
                        setAssignAll(false);
                      }}
                      placeholder={t('selectSubject') || '-- Dooro Maaddo --'}
                      styles={selectStyles}
                      isClearable
                    />
                  </div>

                  <div>
                    <label className={labelCls}>{t('className') || 'Fasal'}</label>
                    <Select
                      options={classOptions}
                      value={selectedClass ? { label: selectedClass.label, value: selectedClass.value } : { label: t('allClasses'), value: "all" }}
                      onChange={(o) => {
                        setSelectedClass(o && o.value === "all" ? null : o);
                        setSelectedStudents([]);
                        setAssignAll(false);
                      }}
                      placeholder={t('subjSelectClassBtn') || '-- Dhammaan --'}
                      styles={selectStyles}
                      isClearable
                    />
                    <p className="mt-1.5 text-xs text-slate-500">
                      {t('classScopeHint') || 'All applicable classes or one specific class.'}
                    </p>
                  </div>

                  <div>
                    <label className={labelCls}>{t('registrationDate') || 'Taariikhda Qaynta'}</label>
                    <input
                      type="date"
                      value={assignedAt}
                      onChange={(e) => setAssignedAt(e.target.value)}
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <span className={labelCls}>{t('assignAllStudents') || 'Assign all students'}</span>
                    <label
                      className={`flex min-h-[48px] cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-2 text-sm font-bold transition focus-within:ring-4 focus-within:ring-emerald-200 ${
                        assignAll
                          ? "border-emerald-600 bg-emerald-600 text-white shadow-lg shadow-emerald-500/30"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-emerald-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={assignAll}
                        onChange={(e) => {
                          setAssignAll(e.target.checked);
                          if (e.target.checked) setSelectedStudents([]);
                        }}
                        className="h-5 w-5 rounded accent-emerald-600"
                      />
                      {assignAll ? "Dhammaan la doortay" : "Dooro dhammaan"}
                    </label>
                  </div>
                </div>
              </section>

              <section className={cardCls}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="flex items-center gap-3 text-base font-bold text-slate-900">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                      <FiUserPlus className="h-4 w-4" aria-hidden="true" />
                    </span>
                    {t('selectStudents') || 'Select Students'}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip>{availableStudents.length} arday</Chip>
                    <Chip tone="amber">{assignAll ? availableStudents.length : selectedStudents.length} la doortay</Chip>
                  </div>
                </div>

                <div className="mb-4 md:max-w-xs">
                  <label className={labelCls}>{t('xaalad') || 'Xaalad'}</label>
                  <Select
                    options={[
                      { label: t('allStatuses') || 'All statuses', value: "" },
                      { label: t('active') || 'Firfircoon', value: "true" },
                      { label: t('inactive') || 'Ka-baxay', value: "false" },
                    ]}
                    value={assignStatusFilter === "" ? { label: t('allStatuses') || 'All statuses', value: "" } : assignStatusFilter === "true" ? { label: t('active') || 'Firfircoon', value: "true" } : { label: t('inactive') || 'Ka-baxay', value: "false" }}
                    onChange={(o) => setAssignStatusFilter(o ? o.value : "")}
                    placeholder={t('xaalad') || 'Xaalad'}
                    styles={selectStyles}
                    isClearable
                    menuPlacement="auto"
                  />
                </div>

                <div className="space-y-3">
                  {!assignAll && (
                    <Select
                      isMulti
                      options={availableStudents.map((s) => ({
                        label: `${s.fullname}${s.studentId ? ` (${s.studentId})` : ''}${s.class?.name ? ` - ${s.class.name}` : ''}`,
                        value: s,
                        ...s,
                      }))}
                      value={selectedStudents}
                      onChange={(opts) => setSelectedStudents(opts || [])}
                      placeholder={selectedStudents.length ? `${selectedStudents.length} ${t('selectedStudents') || 'selected'}` : t('selectStudentsPlaceholder') || '-- Select students --'}
                      styles={selectStyles}
                    />
                  )}
                  {assignAll && (
                    <div className="rounded-2xl bg-emerald-50/70 px-4 py-3 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">
                      {t('assignAllStudentsHint') || `All ${availableStudents.length} students in the selected scope will be assigned.`}
                    </div>
                  )}
                  {availableStudents.length === 0 && !assignLoading && (
                    <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 ring-1 ring-amber-200">
                      {t('noStudentsAvailable') || 'No students available for the selected scope.'}
                    </p>
                  )}
                </div>
              </section>

              <div className="flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSubject(null);
                    setSelectedClass(null);
                    setSelectedStudents([]);
                    setAssignAll(false);
                    setAssignedAt("");
                  }}
                  disabled={assignLoading}
                  className={secondaryBtnCls}
                >
                  <FiX className="h-4 w-4" aria-hidden="true" />
                  {t('subjCancelBtn') || 'Ka Noqo'}
                </button>
                <button
                  type="button"
                  onClick={handleRemoveAssign}
                  disabled={assignLoading || !selectedSubject || selectedStudents.length === 0}
                  className={dangerBtnCls}
                >
                  <FiTrash2 className="h-4 w-4" aria-hidden="true" />
                  {t('removeStudents') || 'Ka Saar'}
                </button>
                <button
                  type="button"
                  onClick={handleAssign}
                  disabled={assignLoading || !selectedSubject}
                  className={primaryBtnCls}
                >
                  {assignLoading ? (
                    <>
                      <FiRefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Assigning…
                    </>
                  ) : (
                    <>
                      <FiSave className="h-4 w-4" aria-hidden="true" />
                      {t('assignToSubject') || 'Ku Dar / Assign'}
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* ================= PANEL 2: READ REGISTRATIONS ================= */}
          {activePanel === "read" && (
            <div className="space-y-6">
              <section className={cardCls}>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <div>
                    <label className={labelCls}>{t('search')}</label>
                    <div className="relative">
                      <FiSearch className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
                      <input
                        type="text"
                        placeholder={t('searchRegistrations') || 'Search student or subject...'}
                        value={regSearch}
                        onChange={(e) => setRegSearch(e.target.value)}
                        className={`${inputCls} pl-11`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>{t('subject') || 'Maaddo'}</label>
                    <Select
                      options={[{ label: t('allSubjects'), value: "" }, ...subjectOptions]}
                      value={regFilterSubject ? { label: subjects?.find((s) => s._id === regFilterSubject)?.name || regFilterSubject, value: regFilterSubject } : { label: t('allSubjects'), value: "" }}
                      onChange={(o) => setRegFilterSubject(o ? o.value : "")}
                      placeholder={t('filterBySubject') || 'Filter by subject'}
                      styles={selectStyles}
                      isClearable
                      menuPlacement="auto"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{t('className') || 'Fasal'}</label>
                    <Select
                      options={[{ label: t('allClasses'), value: "" }, ...classOptions.slice(1)]}
                      value={regFilterClass ? { label: classes?.find((c) => c._id === regFilterClass)?.name || regFilterClass, value: regFilterClass } : { label: t('allClasses'), value: "" }}
                      onChange={(o) => setRegFilterClass(o ? o.value : "")}
                      placeholder={t('filterByClass') || 'Filter by class'}
                      styles={selectStyles}
                      isClearable
                      menuPlacement="auto"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{t('xaalad') || 'Xaalad'}</label>
                    <Select
                      options={[
                        { label: t('active') || 'Firfircoon', value: "true" },
                        { label: t('inactive') || 'Ka-baxay', value: "false" },
                      ]}
                      value={regFilterStatus ? { label: regFilterStatus === 'true' ? t('active') : t('inactive'), value: regFilterStatus } : null}
                      onChange={(o) => setRegFilterStatus(o ? o.value : "")}
                      placeholder={t('xaalad') || 'Xaalad'}
                      styles={selectStyles}
                      isClearable
                      menuPlacement="auto"
                    />
                  </div>
                </div>
              </section>

              <section className={`${cardCls} overflow-hidden p-0 sm:p-0`}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-4">
                  <p className="text-sm font-semibold text-slate-700">{filteredRegs.length} diiwaan</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="qa-table w-full text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className={thCls}>NO</th>
                        <th className={thCls}>{t('student') || 'Arday'}</th>
                        <th className={thCls}>{t('className') || 'Fasal'}</th>
                        <th className={thCls}>{t('subject') || 'Maaddo'}</th>
                        <th className={thCls}>{t('registrationDate') || 'Taariikh'}</th>
                        <th className={thCls}>{t('status') || 'Active'}</th>
                        <th className={`${thCls} text-right`}>{t('actions') || 'Actions'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRegs.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="px-5 py-14 text-center">
                            <div className="flex flex-col items-center gap-2">
                              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-500 ring-1 ring-emerald-200">
                                <FiUsers className="h-6 w-6" aria-hidden="true" />
                              </span>
                              <p className="text-sm font-semibold text-slate-700">{t('noRegistrations') || 'No subject registrations found.'}</p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        filteredRegs.map((reg, index) => (
                          <tr key={reg._id} className="transition hover:bg-emerald-50/40">
                            <td className="whitespace-nowrap px-4 py-3">
                              <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-emerald-50 px-2 text-sm font-bold text-emerald-700 ring-1 ring-emerald-200">
                                {index + 1}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                              <span dir="auto">{reg.fullname}</span>
                              {reg.code && <span className="ml-1 font-mono text-xs text-slate-400">({reg.code})</span>}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-700">
                              {reg.className || "—"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-700">
                              <span dir="auto" style={{ fontFamily: /[\u0600-\u06FF]/.test(reg.subjectName || "") ? "'Amiri','Scheherazade New','Noto Naskh Arabic',serif" : undefined }}>
                                {reg.subjectName}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600">{formatDate(reg.assignedAt)}</td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
                                reg.isActive ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-600 ring-slate-200'
                              }`}>
                                <span className={`h-2 w-2 rounded-full ${reg.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} aria-hidden="true" />
                                {reg.isActive ? t('active') : t('inactive')}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              <div className="flex items-center justify-end gap-0.5">
                                <button
                                  onClick={() => toast(t('viewDetails') || 'View details')}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-teal-600 transition hover:bg-teal-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                                  title={t('viewDetails') || 'View'}
                                  aria-label={t('viewDetails') || 'View'}
                                >
                                  <FiEye className="h-4 w-4" aria-hidden="true" />
                                </button>
                                <button
                                  onClick={() => handleRegToggle(reg)}
                                  className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                                    reg.isActive ? 'text-slate-600 hover:bg-slate-100' : 'text-emerald-600 hover:bg-emerald-50'
                                  }`}
                                  title={reg.isActive ? t('inactive') : t('active')}
                                  aria-label={reg.isActive ? t('inactive') : t('active')}
                                >
                                  <FiPower className="h-4 w-4" aria-hidden="true" />
                                </button>
                                <button
                                  onClick={() => handleRegRemove(reg)}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-rose-600 transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                                  title={t('removeStudents') || 'Remove'}
                                  aria-label={t('removeStudents') || 'Remove'}
                                >
                                  <FiTrash2 className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default SubjectRegistration;