import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays, Check, ClipboardList, Eye, Filter, GraduationCap, LoaderCircle, Pencil,
  Plus, RotateCcw, Settings2, Trash2, Users, X,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import axios from '../../config/axios';
import useAuthStore from '../../store/authStore';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';

const CATEGORY_OPTIONS = ['DEMBI', 'DADAAL'];
const LEVEL_OPTIONS = ['HIGH', 'MEDIUM', 'LOW'];
const STATUS_OPTIONS = ['DRAFT', 'FINAL'];

const formatDate = (value) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
const TODAY = () => formatDate(new Date());

// Default report range: the last month up to today.
const defaultRange = () => {
  const end = new Date();
  const start = new Date(end);
  start.setMonth(end.getMonth() - 1);
  return { startDate: formatDate(start), endDate: formatDate(end) };
};

const EMPTY_RECORD = () => ({
  classId: '',
  studentId: '',
  date: TODAY(),
  category: 'DEMBI',
  type: '',
  incidentLevel: 'MEDIUM',
  status: 'DRAFT',
  comment: '',
});
const inputClass = 'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100';
const isAdminRole = (role) => ['admin', 'super_admin', 'school_owner'].includes(role);
const normalizedCategory = (record) => record.category || 'DEMBI';
const normalizedLevel = (record) => record.incidentLevel || 'MEDIUM';
const normalizedStatus = (record) => record.status || 'FINAL';
const studentClassId = (student) => student?.class?._id || student?.class || '';
const getInitials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase();

// Full class strings so Tailwind can detect them at build time.
const CATEGORY_TONE = {
  DEMBI: 'bg-rose-50 text-rose-700 ring-rose-200',
  DADAAL: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
};
const LEVEL_TONE = {
  HIGH: 'bg-red-50 text-red-700 ring-red-200',
  MEDIUM: 'bg-amber-50 text-amber-800 ring-amber-200',
  LOW: 'bg-teal-50 text-teal-700 ring-teal-200',
};
const STATUS_TONE = {
  DRAFT: 'bg-slate-100 text-slate-700 ring-slate-200',
  FINAL: 'bg-teal-50 text-teal-700 ring-teal-200',
};
const CATEGORY_ACTIVE = {
  DEMBI: 'bg-rose-500 text-white shadow-md shadow-rose-500/30',
  DADAAL: 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30',
};
const LEVEL_ACTIVE = {
  HIGH: 'bg-red-500 text-white shadow-md shadow-red-500/30',
  MEDIUM: 'bg-amber-400 text-amber-950 shadow-md shadow-amber-400/40',
  LOW: 'bg-teal-500 text-white shadow-md shadow-teal-500/30',
};
const STATUS_ACTIVE = {
  DRAFT: 'bg-slate-700 text-white shadow-md shadow-slate-500/30',
  FINAL: 'bg-teal-600 text-white shadow-md shadow-teal-500/30',
};

const API_ERROR_KEYS = {
  'Select a valid class and student.': 'disciplineRequired',
  'Select Dembi or Dadaal.': 'disciplineCategoryRequired',
  'Select a valid incident level.': 'disciplineLevelRequired',
  'Select Draft or Final.': 'disciplineStatusRequired',
  'Select a discipline event.': 'disciplineEventRequired',
  'Enter a valid date.': 'disciplineDateInvalid',
  'Teachers must provide a comment.': 'disciplineTeacherCommentRequired',
  'Comments must be 2000 characters or fewer.': 'disciplineCommentTooLong',
  'Not authorized for this class.': 'disciplineUnauthorized',
  'Class not found.': 'disciplineClassNotFound',
  'The selected student does not belong to this class.': 'disciplineStudentClassMismatch',
  'Select an event from the chosen category.': 'disciplineEventCategoryMismatch',
  'An event with this name already exists in this category.': 'disciplineDuplicateType',
  'Built-in Dembi events cannot be renamed.': 'disciplineProtectedType',
  'Built-in Dembi events cannot be deleted.': 'disciplineProtectedType',
  'Enter an event name up to 120 characters.': 'disciplineTypeNameInvalid',
  'This event is used by historical records and cannot be deleted.': 'disciplineTypeInUse',
};
const apiErrorText = (error, t, fallback) => {
  const message = error.response?.data?.message;
  return API_ERROR_KEYS[message] ? t(API_ERROR_KEYS[message]) : t(fallback);
};

const DisciplineManagement = () => {
  const { user } = useAuthStore();
  const { t, language } = useTeacherLanguage();
  const isAdmin = isAdminRole(user?.role);
  const [classes, setClasses] = useState([]);
  const [types, setTypes] = useState([]);
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formModal, setFormModal] = useState(null);
  const [detail, setDetail] = useState(null);
  const [manageTypes, setManageTypes] = useState(false);
  const [typeCategory, setTypeCategory] = useState('DEMBI');
  const [typeName, setTypeName] = useState('');
  const [editingTypeId, setEditingTypeId] = useState('');
  const [editingTypeName, setEditingTypeName] = useState('');
  // The report page only filters by class, student and a start / end date.
  const [filters, setFilters] = useState(() => ({
    classId: '',
    studentId: '',
    ...defaultRange(),
  }));

  const loadTypes = useCallback(async () => {
    const response = await axios.get('/discipline/types');
    setTypes(response.data.types || []);
  }, []);

  const loadReport = useCallback(async (nextFilters) => {
    const params = {};
    for (const key of ['classId', 'studentId', 'startDate', 'endDate']) {
      if (nextFilters[key]) params[key] = nextFilters[key];
    }
    const response = await axios.get('/discipline/report', { params });
    setRecords(response.data.records || []);
  }, []);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      setLoading(true);
      try {
        const [classResponse, typeResponse, studentResponse] = await Promise.all([
          axios.get('/classes/getAll'),
          axios.get('/discipline/types'),
          axios.get('/discipline/students'),
        ]);
        if (!active) return;
        setClasses(classResponse.data.classes || []);
        setTypes(typeResponse.data.types || []);
        setStudents(studentResponse.data.students || []);
      } catch (error) {
        toast.error(apiErrorText(error, t, 'disciplineLoadError'));
      } finally {
        if (active) setLoading(false);
      }
    };
    initialize();
    return () => { active = false; };
  }, [t]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        if (filters.startDate && filters.endDate && filters.endDate < filters.startDate) {
          toast.error(t('invalidDateOrder'));
          return;
        }
        setLoading(true);
        await loadReport(filters);
        if (!active) return;
      } catch (error) {
        if (active) toast.error(apiErrorText(error, t, 'disciplineLoadError'));
      } finally {
        if (active) setLoading(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [filters, loadReport, t]);

  const modalClassId = formModal?.data.classId || '';
  const isFormOpen = Boolean(formModal);
  useEffect(() => {
    if (!isFormOpen) return undefined;
    let active = true;
    const request = modalClassId ? axios.get('/discipline/students', { params: { classId: modalClassId } }) : Promise.resolve({ data: { students: [] } });
    request.then((response) => {
      if (active) setStudents((current) => {
        const rows = response.data.students || [];
        const others = current.filter((student) => !rows.some((row) => row._id === student._id));
        return [...others, ...rows];
      });
    }).catch((error) => toast.error(apiErrorText(error, t, 'disciplineLoadError')));
    return () => { active = false; };
  }, [isFormOpen, modalClassId, t]);

  const reportStudents = useMemo(() => (
    filters.classId
      ? students.filter((student) => String(studentClassId(student)) === String(filters.classId))
      : students
  ), [filters.classId, students]);
  const summary = useMemo(() => ({
    total: records.length,
    dembi: records.filter((record) => normalizedCategory(record) === 'DEMBI').length,
    dadaal: records.filter((record) => normalizedCategory(record) === 'DADAAL').length,
    high: records.filter((record) => normalizedLevel(record) === 'HIGH').length,
    medium: records.filter((record) => normalizedLevel(record) === 'MEDIUM').length,
    low: records.filter((record) => normalizedLevel(record) === 'LOW').length,
    draft: records.filter((record) => normalizedStatus(record) === 'DRAFT').length,
    final: records.filter((record) => normalizedStatus(record) === 'FINAL').length,
  }), [records]);

  const openCreate = () => setFormModal({ mode: 'create', data: EMPTY_RECORD() });
  const openEdit = (record) => setFormModal({
    mode: 'edit',
    id: record._id,
    data: {
      classId: record.class?._id || studentClassId(record.student),
      studentId: record.student?._id || record.student || '',
      date: String(record.date || '').slice(0, 10),
      category: normalizedCategory(record),
      type: record.type || '',
      incidentLevel: normalizedLevel(record),
      status: normalizedStatus(record),
      comment: record.comment || record.note || record.reason || '',
    },
  });
  const changeForm = (field, value) => setFormModal((current) => ({
    ...current,
    data: {
      ...current.data,
      [field]: value,
      ...(field === 'category' ? { type: '' } : {}),
      ...(field === 'classId' ? { studentId: '' } : {}),
    },
  }));

  const saveRecord = async (event) => {
    event.preventDefault();
    const data = formModal.data;
    if (!data.classId || !data.studentId || !data.date || !data.category || !data.type || !data.incidentLevel || !data.status) {
      toast.error(t('disciplineRequired'));
      return;
    }
    if (user?.role === 'teacher' && !data.comment.trim()) {
      toast.error(t('disciplineTeacherCommentRequired'));
      return;
    }
    setSaving(true);
    try {
      if (formModal.mode === 'create') {
        await axios.post('/discipline/create', data);
        toast.success(t('disciplineCreated'));
      } else {
        await axios.put(`/discipline/${formModal.id}`, data);
        toast.success(t('disciplineUpdated'));
      }
      setFormModal(null);
      await loadReport(filters);
    } catch (error) {
      toast.error(apiErrorText(error, t, 'disciplineSaveError'));
    } finally {
      setSaving(false);
    }
  };

  const removeRecord = async (record) => {
    if (!window.confirm(t('disciplineDeleteConfirm'))) return;
    try {
      await axios.delete(`/discipline/${record._id}`);
      setRecords((current) => current.filter((item) => item._id !== record._id));
      setDetail(null);
      toast.success(t('disciplineDeleted'));
    } catch (error) {
      toast.error(apiErrorText(error, t, 'disciplineDeleteError'));
    }
  };

  const resetFilters = () => setFilters({ classId: '', studentId: '', ...defaultRange() });

  const createType = async (event) => {
    event.preventDefault();
    if (!typeName.trim()) return toast.error(t('disciplineTypeNameRequired'));
    try {
      await axios.post('/discipline/types', { category: typeCategory, name: typeName.trim() });
      setTypeName('');
      await loadTypes();
      toast.success(t('disciplineTypeCreated'));
    } catch (error) {
      toast.error(apiErrorText(error, t, 'disciplineTypeSaveError'));
    }
  };

  const saveTypeEdit = async (typeId) => {
    if (!editingTypeName.trim()) return toast.error(t('disciplineTypeNameRequired'));
    try {
      await axios.put(`/discipline/types/${typeId}`, { name: editingTypeName.trim() });
      setEditingTypeId('');
      setEditingTypeName('');
      await loadTypes();
      toast.success(t('disciplineTypeUpdated'));
    } catch (error) {
      toast.error(apiErrorText(error, t, 'disciplineTypeSaveError'));
    }
  };

  const removeType = async (type) => {
    if (!window.confirm(t('disciplineTypeDeleteConfirm'))) return;
    try {
      await axios.delete(`/discipline/types/${type._id}`);
      await loadTypes();
      toast.success(t('disciplineTypeDeleted'));
    } catch (error) {
      toast.error(apiErrorText(error, t, 'disciplineTypeDeleteError'));
    }
  };

  const setFilter = (key, value) => setFilters((current) => ({
    ...current,
    [key]: value,
    ...(key === 'classId' ? { studentId: '' } : {}),
  }));

  const categoryLabel = (category) => t(category === 'DADAAL' ? 'disciplineDadaal' : 'disciplineDembi');
  const levelLabel = (level) => t(`discipline${level[0]}${level.slice(1).toLowerCase()}`);
  const statusLabel = (status) => t(status === 'DRAFT' ? 'disciplineDraft' : 'disciplineFinal');
  const dateText = (value) => new Date(value).toLocaleDateString(language === 'ar' ? 'ar' : language === 'en' ? 'en' : 'so');
  const recordClassName = (record, student) => record.class?.name || student?.class?.name || classes.find((item) => item._id === studentClassId(student))?.name || '—';
  const recordStudent = (record) => (record.student && typeof record.student === 'object' ? record.student : null);

  const categoryOptions = CATEGORY_OPTIONS.map((value) => ({ value, label: categoryLabel(value), active: CATEGORY_ACTIVE[value] }));
  const levelOptions = LEVEL_OPTIONS.map((value) => ({ value, label: levelLabel(value), active: LEVEL_ACTIVE[value] }));
  const statusOptions = STATUS_OPTIONS.map((value) => ({ value, label: statusLabel(value), active: STATUS_ACTIVE[value] }));

  const stats = [
    { label: t('disciplineTotal'), value: summary.total, tone: 'bg-gradient-to-br from-emerald-600 to-emerald-600 text-white ring-transparent shadow-lg shadow-emerald-500/30' },
    { label: categoryLabel('DEMBI'), value: summary.dembi, tone: 'bg-rose-50 text-rose-800 ring-rose-200' },
    { label: categoryLabel('DADAAL'), value: summary.dadaal, tone: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
    { label: levelLabel('HIGH'), value: summary.high, tone: 'bg-red-50 text-red-800 ring-red-200' },
    { label: levelLabel('MEDIUM'), value: summary.medium, tone: 'bg-amber-50 text-amber-800 ring-amber-200' },
    { label: levelLabel('LOW'), value: summary.low, tone: 'bg-teal-50 text-teal-800 ring-teal-200' },
    { label: statusLabel('DRAFT'), value: summary.draft, tone: 'bg-slate-100 text-slate-800 ring-slate-200' },
    { label: statusLabel('FINAL'), value: summary.final, tone: 'bg-teal-50 text-teal-800 ring-teal-200' },
  ];

  const rowActions = (record) => (
    <div className="flex gap-1">
      <IconButton title={t('disciplineView')} onClick={() => setDetail(record)}><Eye className="h-4 w-4" /></IconButton>
      <IconButton title={t('disciplineEdit')} onClick={() => { setDetail(null); openEdit(record); }}><Pencil className="h-4 w-4" /></IconButton>
      <IconButton title={t('disciplineDelete')} tone="danger" onClick={() => removeRecord(record)}><Trash2 className="h-4 w-4" /></IconButton>
    </div>
  );

  return (
    <main dir={language === 'ar' ? 'rtl' : 'ltr'} className="min-h-full w-full bg-slate-50 px-2 pb-28 pt-3 sm:px-4 sm:pt-5 lg:px-6">
      {/* Summary */}
      <section className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        {stats.map(({ label, value, tone }) => (
          <div key={label} className={`rounded-2xl p-4 ring-1 ${tone}`}>
            <p className="text-xs font-semibold opacity-80">{label}</p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight">{value}</p>
          </div>
        ))}
      </section>

      {/* Filters */}
      <section className="mb-5 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/30">
              <Filter className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="text-xl font-extrabold text-slate-900">{t('disciplineReport')}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <button type="button" onClick={() => setManageTypes(true)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"><Settings2 className="h-4 w-4" />{t('disciplineManageTypes')}</button>
            )}
            <button type="button" onClick={resetFilters} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"><RotateCcw className="h-4 w-4" />{t('disciplineResetFilters')}</button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <FilterField label={t('disciplineClass')}>
            <span className="relative block">
              <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
              <select className={`${inputClass} pl-10`} value={filters.classId} onChange={(event) => setFilter('classId', event.target.value)}>
                <option value="">{t('disciplineAllClasses')}</option>
                {classes.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
              </select>
            </span>
          </FilterField>
          <FilterField label={t('disciplineStudent')}>
            <span className="relative block">
              <GraduationCap className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
              <select className={`${inputClass} pl-10`} value={filters.studentId} onChange={(event) => setFilter('studentId', event.target.value)}>
                <option value="">{t('disciplineAllStudents')}</option>
                {reportStudents.map((item) => <option key={item._id} value={item._id}>{item.fullname}</option>)}
              </select>
            </span>
          </FilterField>
          <FilterField label={t('disciplineStartDate')}>
            <span className="relative block">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
              <input className={`${inputClass} pl-10`} type="date" value={filters.startDate} max={filters.endDate || undefined} onChange={(event) => setFilter('startDate', event.target.value)} />
            </span>
          </FilterField>
          <FilterField label={t('disciplineEndDate')}>
            <span className="relative block">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
              <input className={`${inputClass} pl-10`} type="date" value={filters.endDate} min={filters.startDate || undefined} onChange={(event) => setFilter('endDate', event.target.value)} />
            </span>
          </FilterField>
        </div>
      </section>

      {/* Records */}
      <section className="rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
        {loading ? (
          <div className="flex items-center justify-center gap-3 py-16 text-emerald-700" role="status">
            <LoaderCircle className="h-6 w-6 animate-spin" aria-hidden="true" />
          </div>
        ) : records.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-16 text-center text-slate-500">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-500"><ClipboardList className="h-8 w-8" aria-hidden="true" /></span>
            <p className="font-semibold">{t('disciplineNoRecords')}</p>
          </div>
        ) : (
          <>
            {/* Phones: cards */}
            <ul className="space-y-3 p-3 md:hidden">
              {records.map((record) => {
                const student = recordStudent(record);
                const category = normalizedCategory(record);
                const level = normalizedLevel(record);
                const status = normalizedStatus(record);
                return (
                  <li key={record._id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-sm font-bold text-white">{getInitials(student?.fullname) || '?'}</span>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-900">{student?.fullname || '—'}</p>
                          <p className="truncate text-xs text-slate-500">{recordClassName(record, student)} · {dateText(record.date)}</p>
                        </div>
                      </div>
                      {rowActions(record)}
                    </div>
                    <p className="mt-3 text-sm font-semibold text-slate-800">{record.type || record.reason || '—'}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Pill tone={CATEGORY_TONE[category]}>{categoryLabel(category)}</Pill>
                      <Pill tone={LEVEL_TONE[level]}>{levelLabel(level)}</Pill>
                      <Pill tone={STATUS_TONE[status]}>{statusLabel(status)}</Pill>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Tablet / desktop: table */}
            <div className="hidden overflow-x-auto md:block">
              <table className={`qa-table w-full min-w-[900px] ${language === 'ar' ? 'text-right' : 'text-left'} text-sm`}>
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <tr>
                    {[t('disciplineStudent'), t('disciplineClass'), t('disciplineDate'), t('disciplineKind'), t('disciplineEvent'), t('disciplineLevel'), t('disciplineStatusColumn'), t('disciplineAction')].map((heading) => <th key={heading} className="px-4 py-3.5 first:rounded-ss-3xl last:rounded-se-3xl">{heading}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {records.map((record) => {
                    const student = recordStudent(record);
                    const category = normalizedCategory(record);
                    const level = normalizedLevel(record);
                    const status = normalizedStatus(record);
                    return (
                      <tr key={record._id} className="transition-colors hover:bg-emerald-50/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-sm font-bold text-white">{getInitials(student?.fullname) || '?'}</span>
                            <span className="font-bold text-slate-900">{student?.fullname || '—'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{recordClassName(record, student)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">{dateText(record.date)}</td>
                        <td className="px-4 py-3"><Pill tone={CATEGORY_TONE[category]}>{categoryLabel(category)}</Pill></td>
                        <td className="px-4 py-3 font-medium text-slate-800">{record.type || record.reason || '—'}</td>
                        <td className="px-4 py-3"><Pill tone={LEVEL_TONE[level]}>{levelLabel(level)}</Pill></td>
                        <td className="px-4 py-3"><Pill tone={STATUS_TONE[status]}>{statusLabel(status)}</Pill></td>
                        <td className="px-4 py-3">{rowActions(record)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Floating register button (bottom corner; flips to the left in Arabic / RTL) */}
      <button
        type="button"
        onClick={openCreate}
        aria-label={t('disciplineRegister')}
        className={`fixed bottom-5 z-40 inline-flex min-h-14 items-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-5 text-base font-extrabold text-white shadow-xl shadow-emerald-500/40 transition hover:scale-105 hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 motion-reduce:transition-none motion-reduce:hover:scale-100 ${language === 'ar' ? 'left-5' : 'right-5'}`}
      >
        <Plus className="h-6 w-6" aria-hidden="true" />
        {t('disciplineRegister')}
      </button>

      {/* Create / edit: keeps every field */}
      {formModal && (
        <Modal title={t(formModal.mode === 'create' ? 'disciplineRegister' : 'disciplineEdit')} closeLabel={t('close')} onClose={() => setFormModal(null)} widthClass="max-w-4xl">
          <form onSubmit={saveRecord} className="p-5 sm:p-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <FilterField label={t('disciplineClass')}>
                <select className={inputClass} required value={formModal.data.classId} onChange={(event) => changeForm('classId', event.target.value)}>
                  <option value="">{t('disciplineSelectClass')}</option>
                  {classes.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
                </select>
              </FilterField>
              <FilterField label={t('disciplineStudent')}>
                <select className={inputClass} required disabled={!formModal.data.classId} value={formModal.data.studentId} onChange={(event) => changeForm('studentId', event.target.value)}>
                  <option value="">{t('disciplineSelectStudent')}</option>
                  {students.filter((item) => String(studentClassId(item)) === String(formModal.data.classId) && item.isActive !== false).map((item) => <option key={item._id} value={item._id}>{item.fullname}</option>)}
                </select>
              </FilterField>

              <Segmented className="sm:col-span-2" label={t('disciplineCategory')} value={formModal.data.category} options={categoryOptions} onChange={(value) => changeForm('category', value)} />

              <FilterField label={t('disciplineEvent')}>
                <select className={inputClass} required value={formModal.data.type} onChange={(event) => changeForm('type', event.target.value)}>
                  <option value="">{t('disciplineChoose')}</option>
                  {types.filter((item) => item.category === formModal.data.category).map((item) => <option key={item._id} value={item.name}>{item.name}</option>)}
                  {formModal.data.type && !types.some((item) => item.category === formModal.data.category && item.name === formModal.data.type) && <option value={formModal.data.type}>{formModal.data.type}</option>}
                </select>
              </FilterField>
              <FilterField label={t('disciplineDate')}>
                <span className="relative block"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" /><input className={`${inputClass} pl-10`} type="date" required value={formModal.data.date} onChange={(event) => changeForm('date', event.target.value)} /></span>
              </FilterField>

              <Segmented label={t('disciplineIncidentLevel')} value={formModal.data.incidentLevel} options={levelOptions} onChange={(value) => changeForm('incidentLevel', value)} />
              <Segmented label={t('disciplineStatus')} value={formModal.data.status} options={statusOptions} onChange={(value) => changeForm('status', value)} />

              <FilterField label={t('disciplineComment')} className="sm:col-span-2">
                <textarea className={`${inputClass} min-h-24 py-3`} rows={3} maxLength={2000} required={user?.role === 'teacher'} value={formModal.data.comment} onChange={(event) => changeForm('comment', event.target.value)} placeholder={t(user?.role === 'teacher' ? 'disciplineCommentRequired' : 'disciplineCommentOptional')} />
              </FilterField>
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setFormModal(null)} className="min-h-11 rounded-xl border border-slate-300 px-5 font-bold text-slate-700 transition hover:bg-slate-50">{t('cancel')}</button>
              <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-amber-600 px-6 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:opacity-60">{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{t('save')}</button>
            </div>
          </form>
        </Modal>
      )}

      {manageTypes && isAdmin && (
        <Modal title={t('disciplineManageTypes')} closeLabel={t('close')} onClose={() => setManageTypes(false)}>
          <div className="space-y-4 p-5">
            <Segmented label={t('disciplineCategory')} value={typeCategory} options={categoryOptions} onChange={setTypeCategory} />
            <form onSubmit={createType} className="flex flex-col gap-2 sm:flex-row">
              <input className={inputClass} maxLength={120} value={typeName} onChange={(event) => setTypeName(event.target.value)} placeholder={t('disciplineTypeName')} />
              <button type="submit" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 font-bold text-white transition hover:bg-emerald-800"><Plus className="h-4 w-4" />{t('disciplineAddType')}</button>
            </form>
            <div className="max-h-[45vh] space-y-2 overflow-y-auto">
              {types.filter((item) => item.category === typeCategory).map((item) => (
                <div key={item._id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-3">
                  {editingTypeId === item._id
                    ? <input className={`${inputClass} min-w-0 flex-1`} value={editingTypeName} onChange={(event) => setEditingTypeName(event.target.value)} />
                    : <span className="min-w-0 flex-1 font-semibold text-slate-800">{item.name}{item.isSystemType && <small className="ml-2 text-slate-400">{t('disciplineBuiltIn')}</small>}</span>}
                  {editingTypeId === item._id
                    ? <button type="button" onClick={() => saveTypeEdit(item._id)} className="rounded-lg p-2 text-emerald-700 hover:bg-emerald-50" aria-label={t('save')}><Check className="h-4 w-4" /></button>
                    : <button type="button" disabled={item.isSystemType} onClick={() => { setEditingTypeId(item._id); setEditingTypeName(item.name); }} className="rounded-lg p-2 text-amber-700 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-30" aria-label={t('disciplineEdit')}><Pencil className="h-4 w-4" /></button>}
                  <button type="button" disabled={item.isSystemType} onClick={() => removeType(item)} className="rounded-lg p-2 text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-30" aria-label={t('disciplineDelete')}><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
              {types.filter((item) => item.category === typeCategory).length === 0 && <p className="py-6 text-center text-sm text-slate-500">{t('disciplineNoTypes')}</p>}
            </div>
          </div>
        </Modal>
      )}

      {detail && (
        <Modal title={t('disciplineDetails')} closeLabel={t('close')} onClose={() => setDetail(null)}>
          <dl className="grid gap-3 p-5 sm:grid-cols-2">
            <Detail label={t('disciplineCategory')} value={categoryLabel(normalizedCategory(detail))} />
            <Detail label={t('disciplineStudent')} value={detail.student?.fullname} />
            <Detail label={t('disciplineDate')} value={dateText(detail.date)} />
            <Detail label={t('disciplineClass')} value={detail.class?.name || detail.student?.class?.name} />
            <Detail label={t('disciplineEvent')} value={detail.type || detail.reason} />
            <Detail label={t('disciplineIncidentLevel')} value={levelLabel(normalizedLevel(detail))} />
            <Detail label={t('disciplineStatus')} value={statusLabel(normalizedStatus(detail))} />
            <Detail label={t('disciplineComment')} value={detail.comment || detail.note || detail.reason} />
          </dl>
          <div className="flex justify-end gap-2 border-t border-slate-100 p-4">
            <button type="button" onClick={() => { const selected = detail; setDetail(null); openEdit(selected); }} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-amber-50 px-4 font-bold text-amber-800 transition hover:bg-amber-100"><Pencil className="h-4 w-4" />{t('disciplineEdit')}</button>
            <button type="button" onClick={() => removeRecord(detail)} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-rose-50 px-4 font-bold text-rose-800 transition hover:bg-rose-100"><Trash2 className="h-4 w-4" />{t('disciplineDelete')}</button>
          </div>
        </Modal>
      )}
    </main>
  );
};

const FilterField = ({ label, children, className = '' }) => (
  <label className={`grid min-w-0 gap-1.5 text-sm font-semibold text-slate-700 ${className}`}>{label}{children}</label>
);

const Pill = ({ tone, children }) => (
  <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${tone}`}>{children}</span>
);

// Coloured pill buttons: used for Qaybta, Heerka dhacdada and Xaaladda in the create form.
const Segmented = ({ label, value, options, onChange, className = '' }) => (
  <fieldset className={`grid min-w-0 gap-1.5 ${className}`}>
    <legend className="mb-1.5 text-sm font-semibold text-slate-700">{label}</legend>
    <div role="radiogroup" aria-label={label} className="flex gap-1.5 rounded-2xl bg-slate-100 p-1">
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`min-h-10 flex-1 rounded-xl px-2 text-sm font-extrabold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${active ? option.active : 'text-slate-600 hover:bg-white/70'}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  </fieldset>
);

const IconButton = ({ children, title, onClick, tone = 'default' }) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    onClick={onClick}
    className={`rounded-lg p-2 text-slate-500 transition ${tone === 'danger' ? 'hover:bg-rose-50 hover:text-rose-600' : 'hover:bg-emerald-50 hover:text-emerald-700'}`}
  >
    {children}
  </button>
);

const Modal = ({ title, closeLabel, onClose, children, widthClass = 'max-w-2xl' }) => (
  <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-label={title} className={`max-h-[94vh] w-full ${widthClass} overflow-y-auto rounded-3xl bg-white shadow-2xl`}>
      <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-3xl bg-gradient-to-r from-emerald-800 to-amber-600 px-5 py-4 text-white">
        <h2 className="text-lg font-extrabold">{title}</h2>
        <button type="button" onClick={onClose} aria-label={closeLabel} className="rounded-lg p-2 transition hover:bg-white/15"><X className="h-5 w-5" /></button>
      </div>
      {children}
    </section>
  </div>
);

const Detail = ({ label, value }) => (
  <div className="rounded-xl bg-slate-50 p-3">
    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
    <dd className="mt-1 break-words font-bold text-slate-900">{value || '—'}</dd>
  </div>
);

export default DisciplineManagement;