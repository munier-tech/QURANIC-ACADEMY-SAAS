import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiEdit, FiTrash2, FiBookOpen, FiBook, FiEye, FiCheck, FiX, FiSearch, FiRotateCcw } from "react-icons/fi";
import Select from "react-select";
import { toast } from "react-hot-toast";
import { useSubjectStore } from "../../store/subjectsStore";
import { useTeacherLanguage } from "../../context/TeacherLanguageContext";

const EDIT_TOAST_ID = "store-subject-update";
const DELETE_TOAST_ID = "store-subject-delete";

/* ------------------------------------------------------------------ */
/* System design (emerald + gold)                                      */
/* ------------------------------------------------------------------ */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = "rounded-2xl bg-white shadow-sm ring-1 ring-emerald-100";
const labelCls = "mb-1.5 block text-sm font-semibold text-stone-700";
const inputCls =
  "w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100";
const primaryBtnCls =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-5 text-sm font-bold text-white shadow-lg shadow-emerald-900/25 transition hover:brightness-110 disabled:opacity-60";
const secondaryBtnCls =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-stone-300 bg-white px-4 text-sm font-bold text-stone-700 transition hover:bg-stone-100 disabled:opacity-50";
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
  singleValue: (base) => ({ ...base, color: "#1c1917", fontSize: 16 }),
  placeholder: (base) => ({ ...base, color: "#78716c", fontSize: 16 }),
  menu: (base) => ({ ...base, zIndex: 9999, borderRadius: 12, overflow: "hidden" }),
};

const CHIP_TONES = {
  emerald: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  amber: "bg-amber-50 text-amber-900 ring-amber-200",
  sky: "bg-teal-50 text-teal-800 ring-teal-200",
  slate: "bg-stone-100 text-stone-700 ring-stone-200",
};

const Chip = ({ tone = "slate", children }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${CHIP_TONES[tone]}`}>
    {children}
  </span>
);

const StatCard = ({ label, value, tone }) => {
  const tones = {
    hero: "bg-gradient-to-br from-emerald-700 to-teal-600 text-white shadow-lg shadow-emerald-900/20",
    emerald: "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200",
    slate: "bg-stone-50 text-stone-800 ring-1 ring-stone-200",
  };
  return (
    <div className={`rounded-2xl p-5 ${tones[tone]}`}>
      <p className={`text-sm font-semibold ${tone === "hero" ? "text-emerald-100" : "text-stone-600"}`}>{label}</p>
      <p className="mt-1 text-3xl font-extrabold">{value}</p>
    </div>
  );
};

const emptyEdit = { name: "", code: "", academicYear: "", teacher: null, classRestriction: null, startDate: "", endDate: "", isActive: true };

const GetAllSubjects = () => {
  const {
    subjects,
    academicYears,
    getAllSubjects,
    deleteSubject,
    updateSubject,
    fetchAcademicYears,
    isLoading,
    error,
    successMessage,
    clearMessages,
  } = useSubjectStore();
  const { language, t } = useTeacherLanguage();
  const navigate = useNavigate();

  const [editId, setEditId] = useState(null);
  const [editData, setEditData] = useState(emptyEdit);
  const [viewId, setViewId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  useEffect(() => {
    fetchAcademicYears();
    getAllSubjects({});
  }, [fetchAcademicYears, getAllSubjects]);

  useEffect(() => {
    if (successMessage) {
      toast.success(successMessage);
      clearMessages();
      getAllSubjects({ search: searchQuery, academicYear: filterYear, isActive: filterStatus ? filterStatus === 'true' : undefined });
    }
    if (error) {
      toast.error(error);
      clearMessages();
    }
  }, [successMessage, error, clearMessages, getAllSubjects, searchQuery, filterYear, filterStatus]);

  const handleEditClick = (subject) => {
    setEditId(subject._id);
    setEditData({
      name: subject.name || "",
      code: subject.code || "",
      academicYear: subject.academicYear || "",
      teacher: subject.teacher ? { label: subject.teacher.name || subject.teacher, value: subject.teacher } : null,
      classRestriction: subject.classRestriction ? { label: subject.classRestriction.name || subject.classRestriction, value: subject.classRestriction } : null,
      startDate: subject.startDate ? new Date(subject.startDate).toISOString().split("T")[0] : "",
      endDate: subject.endDate ? new Date(subject.endDate).toISOString().split("T")[0] : "",
      isActive: subject.isActive !== false,
      // Keep the current approval, so saving an edit does not un-approve the subject
      isApproved: subject.isApproved === true,
    });
  };

  const handleUpdate = async () => {
    if (!editData.name.trim()) {
      toast.error(t('subjectNameRequired') || 'Subject name is required');
      return;
    }
    try {
      toast.loading("Cusboonaysiinaya maadada...", { id: EDIT_TOAST_ID });
      const result = await updateSubject(editId, {
        name: editData.name,
        code: editData.code || "",
        teacher: editData.teacher ? editData.teacher.value : null,
        academicYear: editData.academicYear,
        classRestriction: editData.classRestriction ? editData.classRestriction.value : null,
        startDate: editData.startDate || null,
        endDate: editData.endDate || null,
        isActive: editData.isActive === true,
        isApproved: editData.isApproved === true,
      });
      toast.dismiss(EDIT_TOAST_ID);
      if (result.success) {
        setEditId(null);
        setEditData(emptyEdit);
        getAllSubjects({ search: searchQuery, academicYear: filterYear, isActive: filterStatus ? filterStatus === 'true' : undefined });
      }
    } catch {
      toast.dismiss(EDIT_TOAST_ID);
      toast.error(t('subjectsPageSaveError'));
    }
  };

  const handleDelete = async (id) => {
    if (!id) return;
    if (!window.confirm(t('subjectsPageDeleteConfirm'))) return;
    try {
      toast.loading(`${t('subjectsPageDelete')}…`, { id: DELETE_TOAST_ID });
      const result = await deleteSubject(id);
      toast.dismiss(DELETE_TOAST_ID);
      if (result.success) {
        getAllSubjects({ search: searchQuery, academicYear: filterYear, isActive: filterStatus ? filterStatus === 'true' : undefined });
      }
    } finally {
      toast.dismiss(DELETE_TOAST_ID);
    }
  };

  const handleToggleActive = async (subject) => {
    try {
      const result = await updateSubject(subject._id, { isActive: !subject.isActive });
      if (result.success) {
        toast.success(subject.isActive ? t('subjectsPageDeactivated') : t('subjectsPageActivated'));
        getAllSubjects({ search: searchQuery, academicYear: filterYear, isActive: filterStatus ? filterStatus === 'true' : undefined });
      }
    } catch {
      toast.error(t('subjectsPageSaveError'));
    }
  };

  const filtered = (subjects || [])
    .filter((s) => !searchQuery || (s.name || "").toLowerCase().includes(searchQuery.toLowerCase()))
    .filter((s) => !filterYear || s.academicYear === filterYear)
    .filter((s) => filterStatus === "" || s.isActive === (filterStatus === 'true'));

  const totalCount = (subjects || []).length;
  const activeCount = (subjects || []).filter((s) => s.isActive).length;

  const formatDate = (d) => {
    if (!d) return "—";
    const date = new Date(d);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
  };

  const dir = language === 'ar' ? 'rtl' : 'ltr';

  return (
    <div dir={dir} className="w-full space-y-6 px-3 py-4 sm:px-5 sm:py-6 lg:px-8">
      {/* Banner */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-700 px-6 py-5 text-white shadow-md ring-1 ring-amber-300/30">
        <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: STAR_PATTERN }} />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-emerald-950 shadow-lg shadow-amber-500/30">
              <FiBookOpen className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold">{t('subjectsPageTitle')}</h1>
              <p className="text-sm text-emerald-100">{t('subjectsPageDescription')}</p>
            </div>
          </div>
          <button
            onClick={() => navigate("/AddSubjects")}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 px-5 text-sm font-bold text-emerald-950 shadow-lg shadow-amber-500/30 transition hover:brightness-105"
          >
            <FiBook className="h-4 w-4" aria-hidden="true" />
            {t('subjectsPageCreate')}
          </button>
        </div>
      </header>

      {isLoading ? (
        <div className={`${cardCls} flex items-center justify-center gap-3 py-20 text-sm font-medium text-emerald-700`}>
          <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          {t('subjectsPageLoading')}
        </div>
      ) : (
        <>
          {/* Stats */}
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard tone="hero" label={t('allSubjects')} value={totalCount} />
            <StatCard tone="emerald" label={t('subjectsPageActive')} value={activeCount} />
            <StatCard tone="slate" label={t('subjectsPageInactive')} value={totalCount - activeCount} />
          </div>

          {/* Filters */}
          <section className={`${cardCls} p-5`}>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1fr_16rem_16rem_auto] xl:items-end">
              <div>
                <label className={labelCls}>{t('search')}</label>
                <div className="relative">
                  <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" aria-hidden="true" />
                  <input
                    type="text"
                    placeholder={t('subjectsPageSearchPlaceholder')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`${inputCls} pl-11`}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>{t('academicYear') || 'Academic Year'}</label>
                <Select
                  options={[{ label: t('allAcademicYears') || 'All years', value: "" }, ...(academicYears || []).map((y) => ({ label: y.name, value: y.name }))]}
                  value={filterYear ? { label: filterYear, value: filterYear } : { label: t('allAcademicYears') || 'All years', value: "" }}
                  onChange={(o) => setFilterYear(o ? o.value : "")}
                  placeholder={t('subjectsPageFilterYear')}
                  styles={selectStyles}
                  isClearable
                  menuPlacement="auto"
                />
              </div>
              <div>
                <label className={labelCls}>{t('status') || 'Xaalad'}</label>
                <Select
                  options={[
                    { label: t('subjectsPageAllStatuses'), value: "" },
                    { label: t('subjectsPageActive'), value: "true" },
                    { label: t('subjectsPageInactive'), value: "false" },
                  ]}
                  value={filterStatus ? { label: filterStatus === 'true' ? t('subjectsPageActive') : t('subjectsPageInactive'), value: filterStatus } : { label: t('subjectsPageAllStatuses'), value: "" }}
                  onChange={(o) => setFilterStatus(o ? o.value : "")}
                  placeholder={t('subjectsPageFilterStatus')}
                  styles={selectStyles}
                  isClearable
                  menuPlacement="auto"
                />
              </div>
              <button
                onClick={() => {
                  setSearchQuery("");
                  setFilterYear("");
                  setFilterStatus("");
                  getAllSubjects({});
                }}
                className={`${secondaryBtnCls} min-h-[46px]`}
              >
                <FiRotateCcw className="h-4 w-4" aria-hidden="true" />
                {t('subjectsPageReset')}
              </button>
            </div>
          </section>

          {/* Edit panel */}
          {editId && (
            <section className="rounded-2xl bg-amber-50/60 p-5 shadow-sm ring-1 ring-amber-300 sm:p-6">
              <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-amber-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-300 to-amber-500 text-emerald-950">
                  <FiEdit className="h-4 w-4" aria-hidden="true" />
                </span>
                {t('subjectsPageEdit')}
              </h3>
              <form onSubmit={(e) => { e.preventDefault(); handleUpdate(); }} className="grid grid-cols-1 items-end gap-4 md:grid-cols-2 xl:grid-cols-4">
                <div>
                  <label className={labelCls}>{t('subjectsPageName')} <span className="text-rose-500">*</span></label>
                  <input
                    type="text"
                    value={editData.name}
                    onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>{t('academicYear') || 'Academic Year'}</label>
                  <Select
                    options={[{ label: editData.academicYear || 'Keep current', value: editData.academicYear }, ...(academicYears || []).map((y) => ({ label: y.name, value: y.name }))]}
                    value={editData.academicYear ? { label: editData.academicYear, value: editData.academicYear } : null}
                    onChange={(o) => setEditData({ ...editData, academicYear: o ? o.value : editData.academicYear })}
                    placeholder={t('subjectsPageChooseYear')}
                    styles={selectStyles}
                    isClearable
                  />
                </div>
                <div>
                  <label className={labelCls}>{t('status') || 'Xaaladda'}</label>
                  <Select
                    options={[
                      { label: t('subjectsPageActive'), value: true },
                      { label: t('subjectsPageInactive'), value: false },
                    ]}
                    value={editData.isActive === true ? { label: t('subjectsPageActive'), value: true } : { label: t('subjectsPageInactive'), value: false }}
                    onChange={(o) => setEditData({ ...editData, isActive: o ? o.value === true : false })}
                    placeholder={t('status') || 'Xaaladda'}
                    styles={selectStyles}
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => { setEditId(null); setEditData(emptyEdit); }}
                    className={`${secondaryBtnCls} min-h-[46px] flex-1`}
                  >
                    {t('subjectsPageCancel')}
                  </button>
                  <button type="submit" className={`${primaryBtnCls} min-h-[46px] flex-1`}>
                    {t('subjectsPageSave')}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Table */}
          <section className={`${cardCls} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="qa-table min-w-full divide-y divide-emerald-100">
                <thead className="bg-emerald-50">
                  <tr>
                    <th className={thCls}>NO</th>
                    <th className={thCls}>{t('subjectsPageName')}</th>
                    <th className={thCls}>{t('subjectsPageDetails')}</th>
                    <th className={thCls}>{t('status') || 'Xaalad'}</th>
                    <th className={`${thCls} text-right`}>{t('actions') || 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 bg-white">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-5 py-14 text-center">
                        <div className="flex flex-col items-center gap-2">
                          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                            <FiBookOpen className="h-6 w-6" aria-hidden="true" />
                          </span>
                          <p className="text-sm font-semibold text-stone-800">{t('subjectsPageEmpty')}</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filtered.map((subject, index) => (
                      <tr key={subject._id} className="transition hover:bg-amber-50/40">
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-emerald-50 px-2 text-sm font-bold text-emerald-800">
                            {index + 1}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 font-semibold text-stone-900">
                          <span dir="auto" style={{ fontFamily: /[\u0600-\u06FF]/.test(subject.name || "") ? "'Amiri','Scheherazade New','Noto Naskh Arabic',serif" : undefined }}>
                            {subject.name}
                          </span>
                          {subject.code && <span className="ml-2 font-mono text-xs text-stone-400">({subject.code})</span>}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap gap-1.5">
                            <Chip tone="emerald">{t('academicYear')}: {subject.academicYear || "—"}</Chip>
                            {subject.teacher && (
                              <Chip tone="sky">
                                {t('subjectsPageTeacher')}: {typeof subject.teacher === 'object' ? subject.teacher.name : subject.teacher}
                              </Chip>
                            )}
                            {subject.classRestriction && (
                              <Chip tone="amber">
                                {t('subjectsPageClass')}: {typeof subject.classRestriction === 'object' ? subject.classRestriction.name : subject.classRestriction}
                              </Chip>
                            )}
                            <Chip>{t('subjectsPageStartDate')}: {formatDate(subject.startDate)}</Chip>
                            {subject.endDate && <Chip>{t('subjectsPageEndDate')}: {formatDate(subject.endDate)}</Chip>}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
                            subject.isActive ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-stone-100 text-stone-600 ring-stone-200'
                          }`}>
                            <span className={`h-2 w-2 rounded-full ${subject.isActive ? 'bg-emerald-500' : 'bg-stone-400'}`} aria-hidden="true" />
                            {subject.isActive ? t('subjectsPageActive') : t('subjectsPageInactive')}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => { setViewId(subject._id); }}
                              className="rounded-lg p-2 text-teal-600 transition hover:bg-teal-50 hover:text-teal-800"
                              title={t('viewDetails') || 'View Details'}
                              aria-label={t('viewDetails') || 'View Details'}
                            >
                              <FiEye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleEditClick(subject)}
                              className="rounded-lg p-2 text-emerald-700 transition hover:bg-emerald-50 hover:text-emerald-900"
                              title={t('editSubject') || 'Edit'}
                              aria-label={t('editSubject') || 'Edit'}
                            >
                              <FiEdit className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleToggleActive(subject)}
                              className={`rounded-lg p-2 transition hover:bg-stone-100 ${
                                subject.isActive ? 'text-stone-600 hover:text-stone-900' : 'text-emerald-600 hover:text-emerald-900'
                              }`}
                              title={subject.isActive ? t('subjectsPageInactive') : t('subjectsPageActive')}
                              aria-label={subject.isActive ? t('subjectsPageInactive') : t('subjectsPageActive')}
                            >
                              {subject.isActive ? <FiCheck className="h-4 w-4" /> : <FiX className="h-4 w-4" />}
                            </button>
                            <button
                              onClick={() => handleDelete(subject._id)}
                              className="rounded-lg p-2 text-rose-600 transition hover:bg-rose-50 hover:text-rose-800"
                              title={t('deleteSubject') || 'Delete'}
                              aria-label={t('deleteSubject') || 'Delete'}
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
        </>
      )}
    </div>
  );
};

export default GetAllSubjects;
