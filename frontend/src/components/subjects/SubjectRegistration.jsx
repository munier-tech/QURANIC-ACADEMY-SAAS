import { useEffect, useState, useCallback } from "react";
import Select from "react-select";
import { FiBook, FiUsers, FiUserPlus, FiTrash2, FiEye, FiPower, FiSearch, FiSave, FiX } from "react-icons/fi";
import { toast } from "react-hot-toast";
import { useSubjectStore } from "../../store/subjectsStore";
import useStudentsStore from "../../store/studentsStore";
import { useTeacherLanguage } from "../../context/TeacherLanguageContext";

/* ------------------------------------------------------------------ */
/* System design (emerald + gold)                                      */
/* ------------------------------------------------------------------ */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = "rounded-2xl bg-white shadow-sm ring-1 ring-emerald-100";
const labelCls = "mb-1.5 block text-sm font-semibold text-stone-700";
const inputCls =
  "w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100";
const primaryBtnCls =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-900/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryBtnCls =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-stone-300 bg-white px-5 text-sm font-bold text-stone-700 transition hover:bg-stone-100 disabled:opacity-50";
const dangerBtnCls =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-rose-200 bg-white px-5 text-sm font-bold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50";
const thCls = "px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-emerald-900";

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
  multiValue: (base) => ({ ...base, backgroundColor: "#ecfdf5", color: "#047857", borderRadius: 8, border: "1px solid #a7f3d0" }),
  multiValueLabel: (base) => ({ ...base, color: "#065f46", fontWeight: 600 }),
  multiValueRemove: (base) => ({ ...base, color: "#047857", ":hover": { color: "#047857", backgroundColor: "#d1fae5" } }),
  singleValue: (base) => ({ ...base, color: "#1c1917", fontSize: 16 }),
  placeholder: (base) => ({ ...base, color: "#78716c", fontSize: 16 }),
  menu: (base) => ({ ...base, zIndex: 9999, borderRadius: 12, overflow: "hidden" }),
};

const Chip = ({ children, tone = "emerald" }) => {
  const tones = {
    emerald: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    amber: "bg-amber-100 text-amber-900 ring-amber-200",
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
  const [selectedClass, setSelectedClass] = useState(null); // null = all classes
  const [availableStudents, setAvailableStudents] = useState([]);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [assignStatusFilter, setAssignStatusFilter] = useState(""); // '' | 'true' | 'false'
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

  // Load students when subject/class changes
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

  // Load registrations from the backend with the current manage filters.
  // (Search is applied client-side; the rest are pushed to the API.)
  const loadRegistrations = useCallback(() => {
    return getSubjectRegistrations({
      subject: regFilterSubject || undefined,
      class: regFilterClass || undefined,
      isActive: regFilterStatus || undefined,
    });
  }, [getSubjectRegistrations, regFilterSubject, regFilterClass, regFilterStatus]);

  // ---------- Panel 1: Assign ----------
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

  // ---------- Panel 2: Registrations ----------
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
    <div dir={dir} className="w-full space-y-6 px-3 py-4 sm:px-5 sm:py-6 lg:px-8">
      {/* Banner */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-700 px-6 py-5 text-white shadow-md ring-1 ring-amber-300/30">
        <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: STAR_PATTERN }} />
        <div className="relative flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-emerald-950 shadow-lg shadow-amber-500/30">
            <FiBook className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold">{t('studentSubjectRegistration') || 'Diiwaangelinta Maaddooyinka'}</h1>
            <p className="text-sm text-emerald-100">
              {t('registrationDescription') || 'Ku qor ama ka saar ardayda maaddooyinka fasalka.'}
            </p>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="inline-flex rounded-xl bg-emerald-50 p-1 ring-1 ring-emerald-100">
        {tabs.map(({ key, icon: Icon, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActivePanel(key)}
            aria-pressed={activePanel === key}
            className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-bold transition ${
              activePanel === key
                ? "bg-gradient-to-r from-emerald-700 to-teal-600 text-white shadow-md shadow-emerald-900/20"
                : "text-emerald-900 hover:bg-emerald-100"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {/* ================= PANEL 1: ASSIGN ================= */}
      {activePanel === "assign" && (
        <div className="space-y-6">
          <section className={`${cardCls} p-5 sm:p-7`}>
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
                <p className="mt-1.5 text-xs text-stone-500">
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
                  className={`flex min-h-[46px] cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-2 text-sm font-bold transition focus-within:ring-4 focus-within:ring-emerald-200 ${
                    assignAll
                      ? "border-emerald-700 bg-emerald-700 text-white shadow-md shadow-emerald-900/20"
                      : "border-stone-300 bg-stone-50 text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={assignAll}
                    onChange={(e) => {
                      setAssignAll(e.target.checked);
                      if (e.target.checked) setSelectedStudents([]);
                    }}
                    className="h-5 w-5 rounded accent-amber-400"
                  />
                  {assignAll ? "Dhammaan la doortay" : "Dooro dhammaan"}
                </label>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-emerald-50/50 p-5 shadow-sm ring-1 ring-emerald-100 sm:p-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-3 text-lg font-semibold text-stone-900">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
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
                <div className="rounded-xl bg-emerald-100/70 px-4 py-3 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200">
                  {t('assignAllStudentsHint') || `All ${availableStudents.length} students in the selected scope will be assigned.`}
                </div>
              )}
              {availableStudents.length === 0 && !assignLoading && (
                <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 ring-1 ring-amber-200">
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
                  <svg className="-ml-1 h-4 w-4 animate-spin text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Assigning…
                </>
              ) : (
                <>
                  <FiSave aria-hidden="true" />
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
          <section className={`${cardCls} p-5`}>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <div>
                <label className={labelCls}>{t('search')}</label>
                <div className="relative">
                  <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" aria-hidden="true" />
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

          <section className={`${cardCls} overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 bg-gradient-to-r from-emerald-50 to-amber-50/50 px-5 py-4">
              <p className="text-sm font-semibold text-emerald-900">{filteredRegs.length} diiwaan</p>
            </div>
            <div className="overflow-x-auto">
              <table className="qa-table min-w-full divide-y divide-emerald-100">
                <thead className="bg-emerald-50">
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
                <tbody className="divide-y divide-stone-100 bg-white">
                  {filteredRegs.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="px-5 py-14 text-center">
                        <div className="flex flex-col items-center gap-2">
                          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                            <FiUsers className="h-6 w-6" aria-hidden="true" />
                          </span>
                          <p className="text-sm font-semibold text-stone-800">{t('noRegistrations') || 'No subject registrations found.'}</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredRegs.map((reg, index) => (
                      <tr key={reg._id} className="transition hover:bg-amber-50/40">
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-emerald-50 px-2 text-sm font-bold text-emerald-800">
                            {index + 1}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 font-semibold text-stone-900">
                          <span dir="auto">{reg.fullname}</span>
                          {reg.code && <span className="ml-1 font-mono text-xs text-stone-400">({reg.code})</span>}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm text-stone-700">
                          {reg.className || "—"}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm text-stone-700">
                          <span dir="auto" style={{ fontFamily: /[\u0600-\u06FF]/.test(reg.subjectName || "") ? "'Amiri','Scheherazade New','Noto Naskh Arabic',serif" : undefined }}>
                            {reg.subjectName}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm text-stone-600">{formatDate(reg.assignedAt)}</td>
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
                            reg.isActive ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-stone-100 text-stone-600 ring-stone-200'
                          }`}>
                            <span className={`h-2 w-2 rounded-full ${reg.isActive ? 'bg-emerald-500' : 'bg-stone-400'}`} aria-hidden="true" />
                            {reg.isActive ? t('active') : t('inactive')}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => toast(t('viewDetails') || 'View details')}
                              className="rounded-lg p-2 text-teal-600 transition hover:bg-teal-50 hover:text-teal-800"
                              title={t('viewDetails') || 'View'}
                              aria-label={t('viewDetails') || 'View'}
                            >
                              <FiEye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleRegToggle(reg)}
                              className={`rounded-lg p-2 transition hover:bg-stone-100 ${
                                reg.isActive ? 'text-stone-600 hover:text-stone-900' : 'text-emerald-600 hover:text-emerald-900'
                              }`}
                              title={reg.isActive ? t('inactive') : t('active')}
                              aria-label={reg.isActive ? t('inactive') : t('active')}
                            >
                              <FiPower className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleRegRemove(reg)}
                              className="rounded-lg p-2 text-rose-600 transition hover:bg-rose-50 hover:text-rose-800"
                              title={t('removeStudents') || 'Remove'}
                              aria-label={t('removeStudents') || 'Remove'}
                            >
                              <FiTrash2 className="h-4 w-4" />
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
  );
};

export default SubjectRegistration;
