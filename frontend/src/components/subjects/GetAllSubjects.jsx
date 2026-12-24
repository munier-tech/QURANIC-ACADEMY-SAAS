import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiEdit, FiTrash2, FiBookOpen, FiBook, FiEye, FiCheck, FiX, FiSearch, FiRotateCcw } from "react-icons/fi";
import Select from "react-select";
import { toast } from "react-hot-toast";
import { useSubjectStore } from "../../store/subjectsStore";
import { useTeacherLanguage } from "../../context/TeacherLanguageContext";

const EDIT_TOAST_ID = "store-subject-update";
const DELETE_TOAST_ID = "store-subject-delete";

/* ----------------------------- shared styles ----------------------------- */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = "rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6";
const labelCls = "mb-1.5 block text-sm font-semibold text-slate-700";
const inputCls =
  "w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm";
const primaryBtnCls =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryBtnCls =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-200 px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400 disabled:opacity-50";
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

const CHIP_TONES = {
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  sky: "bg-teal-50 text-teal-700 ring-teal-200",
  slate: "bg-slate-100 text-slate-600 ring-slate-200",
};

const Chip = ({ tone = "slate", children }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${CHIP_TONES[tone]}`}>
    {children}
  </span>
);

const StatCard = ({ label, value, tone }) => {
  const tones = {
    hero: "bg-gradient-to-br from-emerald-700 to-amber-600 text-white shadow-lg shadow-emerald-500/30",
    emerald: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
    slate: "bg-slate-50 text-slate-700 ring-1 ring-slate-200",
  };
  return (
    <div className={`rounded-2xl p-4 ${tones[tone]}`}>
      <p className={`text-sm font-semibold ${tone === "hero" ? "text-emerald-100" : "opacity-80"}`}>{label}</p>
      <p className="mt-1 text-3xl font-extrabold tracking-tight">{value}</p>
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
    <div dir={dir} className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
              <FiBookOpen className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                {t('subjectsPageTitle')}
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-emerald-100 sm:text-base">{t('subjectsPageDescription')}</p>
            </div>
          </div>
          <button
            onClick={() => navigate("/AddSubjects")}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white/15 px-6 text-sm font-semibold ring-1 ring-white/30 backdrop-blur transition hover:bg-white/25 md:w-auto"
          >
            <FiBook className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t('subjectsPageCreate')}
          </button>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">

          {isLoading ? (
            <div className={`${cardCls} flex items-center justify-center gap-3 py-20 text-sm font-medium text-slate-600`} role="status">
              <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-t-2 border-emerald-600" />
              {t('subjectsPageLoading')}
            </div>
          ) : (
            <>
              {/* Stats — overlapping the hero */}
              <section className="relative z-10 -mt-12 grid gap-3 sm:-mt-14 sm:grid-cols-3">
                <StatCard tone="hero" label={t('allSubjects')} value={totalCount} />
                <StatCard tone="emerald" label={t('subjectsPageActive')} value={activeCount} />
                <StatCard tone="slate" label={t('subjectsPageInactive')} value={totalCount - activeCount} />
              </section>

              {/* Filters card */}
              <section className={cardCls}>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1fr_16rem_16rem_auto] xl:items-end">
                  <div>
                    <label className={labelCls}>{t('search')}</label>
                    <div className="relative">
                      <FiSearch className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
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
                    className={`${secondaryBtnCls} w-full xl:w-auto`}
                  >
                    <FiRotateCcw className="h-4 w-4" aria-hidden="true" />
                    {t('subjectsPageReset')}
                  </button>
                </div>
              </section>

              {/* Edit panel */}
              {editId && (
                <section className="rounded-3xl bg-amber-50/60 p-4 shadow-sm ring-1 ring-amber-200 sm:p-6">
                  <h3 className="mb-4 flex items-center gap-3 text-base font-bold text-amber-900">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 ring-1 ring-amber-200">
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
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => { setEditId(null); setEditData(emptyEdit); }}
                        className={`${secondaryBtnCls} flex-1`}
                      >
                        {t('subjectsPageCancel')}
                      </button>
                      <button type="submit" className={`${primaryBtnCls} flex-1`}>
                        {t('subjectsPageSave')}
                      </button>
                    </div>
                  </form>
                </section>
              )}

              {/* Table card */}
              <section className={`${cardCls} overflow-hidden p-0 sm:p-0`}>
                <div className="overflow-x-auto">
                  <table className="qa-table w-full text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className={thCls}>NO</th>
                        <th className={thCls}>{t('subjectsPageName')}</th>
                        <th className={thCls}>{t('subjectsPageDetails')}</th>
                        <th className={thCls}>{t('status') || 'Xaalad'}</th>
                        <th className={`${thCls} text-right`}>{t('actions') || 'Actions'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filtered.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="px-5 py-14 text-center">
                            <div className="flex flex-col items-center gap-2">
                              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-500 ring-1 ring-emerald-200">
                                <FiBookOpen className="h-6 w-6" aria-hidden="true" />
                              </span>
                              <p className="text-sm font-semibold text-slate-700">{t('subjectsPageEmpty')}</p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        filtered.map((subject, index) => (
                          <tr key={subject._id} className="transition hover:bg-emerald-50/40">
                            <td className="whitespace-nowrap px-4 py-3">
                              <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-emerald-50 px-2 text-sm font-bold text-emerald-700 ring-1 ring-emerald-200">
                                {index + 1}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                              <span dir="auto" style={{ fontFamily: /[\u0600-\u06FF]/.test(subject.name || "") ? "'Amiri','Scheherazade New','Noto Naskh Arabic',serif" : undefined }}>
                                {subject.name}
                              </span>
                              {subject.code && <span className="ml-2 font-mono text-xs text-slate-400">({subject.code})</span>}
                            </td>
                            <td className="px-4 py-3">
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
                            <td className="whitespace-nowrap px-4 py-3">
                              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
                                subject.isActive ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-600 ring-slate-200'
                              }`}>
                                <span className={`h-2 w-2 rounded-full ${subject.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} aria-hidden="true" />
                                {subject.isActive ? t('subjectsPageActive') : t('subjectsPageInactive')}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              <div className="flex items-center justify-end gap-0.5">
                                <button
                                  onClick={() => { setViewId(subject._id); }}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-teal-600 transition hover:bg-teal-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                                  title={t('viewDetails') || 'View Details'}
                                  aria-label={t('viewDetails') || 'View Details'}
                                >
                                  <FiEye className="h-4 w-4" aria-hidden="true" />
                                </button>
                                <button
                                  onClick={() => handleEditClick(subject)}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-emerald-700 transition hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                                  title={t('editSubject') || 'Edit'}
                                  aria-label={t('editSubject') || 'Edit'}
                                >
                                  <FiEdit className="h-4 w-4" aria-hidden="true" />
                                </button>
                                <button
                                  onClick={() => handleToggleActive(subject)}
                                  className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                                    subject.isActive ? 'text-slate-600 hover:bg-slate-100' : 'text-emerald-600 hover:bg-emerald-50'
                                  }`}
                                  title={subject.isActive ? t('subjectsPageInactive') : t('subjectsPageActive')}
                                  aria-label={subject.isActive ? t('subjectsPageInactive') : t('subjectsPageActive')}
                                >
                                  {subject.isActive ? <FiCheck className="h-4 w-4" aria-hidden="true" /> : <FiX className="h-4 w-4" aria-hidden="true" />}
                                </button>
                                <button
                                  onClick={() => handleDelete(subject._id)}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-rose-600 transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                                  title={t('deleteSubject') || 'Delete'}
                                  aria-label={t('deleteSubject') || 'Delete'}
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
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default GetAllSubjects;