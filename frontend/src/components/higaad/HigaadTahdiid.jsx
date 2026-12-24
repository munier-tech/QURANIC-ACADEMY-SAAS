import { useEffect, useMemo, useState } from 'react';
import { BookOpenCheck, CalendarDays, Eye, LoaderCircle, Pencil, Plus, Search, Trash2, Users, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import axios from '../../config/axios';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';
import RecordExportActions from '../common/RecordExportActions';
import { guardHoliday } from '../../utils/holidayGuard';

const EMPTY_FORM = {
  type: 'STUDENT',
  classId: '',
  studentId: '',
  date: '',
  currentPointText: '',
  targetPointText: '',
  status: 'SOCDA',
};

const getToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const getDateRange = (preset) => {
  const end = new Date();
  const start = new Date(end);
  if (preset === 'DAILY') start.setDate(end.getDate());
  else if (preset === 'WEEKLY') start.setDate(end.getDate() - 6);
  else if (preset === 'MONTHLY') start.setMonth(end.getMonth() - 1);
  else if (['3MONTHS', '6MONTHS', '9MONTHS'].includes(preset)) start.setMonth(end.getMonth() - Number(preset[0]));
  else if (preset === 'YEARLY') start.setFullYear(end.getFullYear() - 1);
  const format = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return { startDate: format(start), endDate: format(end) };
};

const createReportFilter = () => ({
  classId: '',
  studentId: '',
  preset: 'MONTHLY',
  ...getDateRange('MONTHLY'),
  applied: null,
});

const DATE_PRESETS = ['DAILY', 'WEEKLY', 'MONTHLY', '3MONTHS', '6MONTHS', '9MONTHS', 'YEARLY', 'CUSTOM'];
const STATUS_OPTIONS = [
  { value: 'SOCDA', labelKey: 'higaadProgressing' },
  { value: 'DHAMMAADAY', labelKey: 'higaadCompleted' },
  { value: 'HAKADAY', labelKey: 'higaadPaused' },
];

const inputClass = 'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const HigaadTahdiid = () => {
  const { t, language } = useTeacherLanguage();
  const [records, setRecords] = useState([]);
  const [classes, setClasses] = useState([]);
  const [points, setPoints] = useState([]);
  const [students, setStudents] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [modal, setModal] = useState(null);
  const [detail, setDetail] = useState(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeView, setActiveView] = useState('records');
  const [recordDate, setRecordDate] = useState(getToday);
  const [classReport, setClassReport] = useState(createReportFilter);
  const [studentReport, setStudentReport] = useState(createReportFilter);
  const [classReportRecords, setClassReportRecords] = useState([]);
  const [studentReportRecords, setStudentReportRecords] = useState([]);
  const [classReportLoading, setClassReportLoading] = useState(false);
  const [studentReportLoading, setStudentReportLoading] = useState(false);

  const loadPage = async () => {
    try {
      const [recordResponse, classResponse, pointResponse] = await Promise.all([
        axios.get('/higaad/tahdiid'),
        axios.get('/higaad/tahdiid/classes'),
        axios.get('/higaad/learning-points'),
      ]);
      setRecords(recordResponse.data.records || []);
      setClasses(classResponse.data.classes || []);
      setPoints(pointResponse.data.points || []);
      const studentResponse = await axios.get('/higaad/tahdiid/students');
      setStudents(studentResponse.data.students || []);
    } catch (error) {
      toast.error(apiErr(error, t('higaadLoadError')));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPage();
  }, []);

  useEffect(() => {
    const loadClassStudents = async () => {
      if (!modal || form.type !== 'STUDENT' || !form.classId) {
        setStudents([]);
        return;
      }
      try {
        const response = await axios.get('/higaad/tahdiid/students', { params: { classId: form.classId } });
        setStudents(response.data.students || []);
      } catch (error) {
        setStudents([]);
        toast.error(apiErr(error, t('higaadLoadStudentsError')));
      }
    };
    loadClassStudents();
  }, [modal, form.classId, form.type]);

  const filteredRecords = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase();
    return records.filter((record) => {
      const name = record.type === 'GROUP' ? record.class?.name : record.student?.fullname;
      const matchesSearch = !normalized
        || [name, record.currentPoint?.name || record.currentPointText, record.targetPoint?.name || record.targetPointText]
          .some((value) => String(value || '').toLocaleLowerCase().includes(normalized));
      return matchesSearch
        && (!typeFilter || record.type === typeFilter)
        && (!statusFilter || record.status === statusFilter);
    });
  }, [records, search, typeFilter, statusFilter]);

  const openCreate = () => {
    setForm({ ...EMPTY_FORM, date: getToday() });
    setModal('create');
  };

  const openEdit = (record) => {
    setForm({
      type: record.type,
      classId: record.class?._id || '',
      studentId: record.student?._id || '',
      date: record.date ? String(record.date).slice(0, 10) : '',
      currentPointText: record.currentPoint?.name || record.currentPointText || '',
      targetPointText: record.targetPoint?.name || record.targetPointText || '',
      status: record.status,
    });
    setModal({ type: 'edit', id: record._id });
  };

  const submitForm = async (event) => {
    event.preventDefault();
    if (!form.classId || !form.date || !form.currentPointText.trim() || !form.targetPointText.trim() || (form.type === 'STUDENT' && !form.studentId)) {
      toast.error(t('higaadFillRequired'));
      return;
    }
    const proceed = await guardHoliday({ date: form.date, classId: form.classId });
    if (!proceed) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        studentId: form.type === 'STUDENT' ? form.studentId : '',
      };
      if (modal === 'create') {
        await axios.post('/higaad/tahdiid', payload);
        toast.success(t('higaadCreateSuccess'));
      } else {
        await axios.put(`/higaad/tahdiid/${modal.id}`, payload);
        toast.success(t('higaadUpdateSuccess'));
      }
      setModal(null);
      await loadPage();
    } catch (error) {
      toast.error(apiErr(error, t('higaadSaveError')));
    } finally {
      setSaving(false);
    }
  };

  const deleteRecord = async (record) => {
    const name = record.type === 'GROUP' ? record.class?.name : record.student?.fullname;
    if (!window.confirm(`${t('confirmDelete')} ${name || ''}?`)) return;
    try {
      await axios.delete(`/higaad/tahdiid/${record._id}`);
      setRecords((current) => current.filter((item) => item._id !== record._id));
      if (detail?._id === record._id) setDetail(null);
      toast.success(t('recordDeleteSuccess'));
    } catch (error) {
      toast.error(t('recordDeleteError'));
    }
  };

  const statusLabel = (value) => {
    const option = STATUS_OPTIONS.find((item) => item.value === value);
    return option ? t(option.labelKey) : value || 'â€”';
  };
  const formatDate = (value) => value
    ? new Date(value).toLocaleDateString(language === 'ar' ? 'ar' : language === 'so' ? 'so-SO' : 'en-US')
    : 'â€”';
  const statusColor = (value) => value === 'DHAMMAADAY'
    ? 'bg-emerald-50 text-emerald-800'
    : value === 'HAKADAY'
      ? 'bg-amber-50 text-amber-800'
      : 'bg-teal-50 text-teal-800';

  const setReportPreset = (reportType, preset) => {
    const update = reportType === 'class' ? setClassReport : setStudentReport;
    const clearRows = reportType === 'class' ? setClassReportRecords : setStudentReportRecords;
    update((current) => ({
      ...current,
      preset,
      ...(preset === 'CUSTOM' ? {} : getDateRange(preset)),
      applied: null,
    }));
    clearRows([]);
  };

  const applyReport = async (reportType) => {
    const state = reportType === 'class' ? classReport : studentReport;
    if (reportType === 'class' && !state.classId) {
      toast.error(t('selectClassFirst'));
      return;
    }
    if (reportType === 'student' && !state.studentId) {
      toast.error(t('selectStudentFirst'));
      return;
    }
    if (!state.startDate || !state.endDate) {
      toast.error(t('selectBothDates'));
      return;
    }
    if (state.endDate < state.startDate) {
      toast.error(t('invalidDateOrder'));
      return;
    }
    const setReportLoading = reportType === 'class' ? setClassReportLoading : setStudentReportLoading;
    const setReportRows = reportType === 'class' ? setClassReportRecords : setStudentReportRecords;
    try {
      setReportLoading(true);
      const params = {
        startDate: state.startDate,
        endDate: state.endDate,
        ...(reportType === 'class' ? { classId: state.classId } : { studentId: state.studentId }),
      };
      const response = await axios.get('/higaad/tahdiid/report', { params });
      setReportRows(response.data.records || []);
      const setter = reportType === 'class' ? setClassReport : setStudentReport;
      setter((current) => ({ ...current, applied: { startDate: state.startDate, endDate: state.endDate } }));
    } catch (error) {
      toast.error(apiErr(error, t('couldNotLoadReport')));
    } finally {
      setReportLoading(false);
    }
  };

  const resetReport = (reportType) => {
    const setter = reportType === 'class' ? setClassReport : setStudentReport;
    const setRows = reportType === 'class' ? setClassReportRecords : setStudentReportRecords;
    setter(createReportFilter());
    setRows([]);
  };

  const renderDateFilters = (reportType, state, setState, loadingReport) => (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label={t('reportingPeriod')}>
          <select className={inputClass} value={state.preset} onChange={(event) => setReportPreset(reportType, event.target.value)}>
            {DATE_PRESETS.map((preset) => <option key={preset} value={preset}>{({
              DAILY: t('daily'), WEEKLY: t('weekly'), MONTHLY: t('monthly'), '3MONTHS': t('threeMonths'),
              '6MONTHS': t('sixMonths'), '9MONTHS': t('nineMonths'), YEARLY: t('yearly'), CUSTOM: t('customRange'),
            })[preset]}</option>)}
          </select>
        </Field>
        <Field label={t('startDate')}>
          <input
            className={inputClass}
            type="date"
            required
            value={state.startDate}
            onChange={(event) => {
              setState((current) => ({ ...current, preset: 'CUSTOM', startDate: event.target.value, applied: null }));
              (reportType === 'class' ? setClassReportRecords : setStudentReportRecords)([]);
            }}
          />
        </Field>
        <Field label={t('endDate')}>
          <input
            className={inputClass}
            type="date"
            required
            min={state.startDate || undefined}
            value={state.endDate}
            onChange={(event) => {
              setState((current) => ({ ...current, preset: 'CUSTOM', endDate: event.target.value, applied: null }));
              (reportType === 'class' ? setClassReportRecords : setStudentReportRecords)([]);
            }}
          />
        </Field>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-600">{state.applied ? `${t('selectedPeriod')}: ${state.applied.startDate} â€” ${state.applied.endDate}` : t('selectReportPeriod')}</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => resetReport(reportType)} className="min-h-10 rounded-xl border border-slate-300 px-4 font-bold text-slate-700 hover:bg-slate-50">{t('reset')}</button>
          <button type="button" onClick={() => applyReport(reportType)} disabled={loadingReport} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 font-bold text-white hover:bg-emerald-800 disabled:opacity-60">{loadingReport && <LoaderCircle className="h-4 w-4 animate-spin" />}{t('apply')}</button>
        </div>
      </div>
    </>
  );

  const reportPeriod = (state) => (state.applied ? `${state.applied.startDate} â€” ${state.applied.endDate}` : '');
  const classReportName = classes.find((item) => item._id === classReport.classId)?.name || t('halaqaClass');
  const studentReportName = students.find((item) => item._id === studentReport.studentId)?.fullname || t('student');
  const recordName = (record) => (record.type === 'GROUP' ? record.class?.name : record.student?.fullname) || 'â€”';
  const rowFileName = (record) => {
    const value = new Date(record.date);
    return Number.isNaN(value.getTime()) ? 'record' : value.toISOString().slice(0, 10);
  };
  const reportTable = (rows, reportLoading, emptyMessage, meta) => (
    <div className="mt-5 rounded-2xl bg-white ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">{meta.subjectName}</p>
            <p className="text-xs font-medium text-slate-500">{reportPeriod(meta.state) || t('selectReportPeriod')}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{rows.length} {t('records')}</span>
          <RecordExportActions
            title={meta.title}
            subtitle={meta.subtitle}
            fileName={`${meta.filePrefix}-${meta.state.applied?.startDate || ''}-${meta.state.applied?.endDate || ''}`}
            fields={[
              { label: meta.subjectLabel, value: meta.subjectName },
              { label: t('reportingPeriod'), value: reportPeriod(meta.state) || 'â€”' },
              { label: t('records'), value: String(rows.length) },
            ]}
            dataTable={{
              headers: [t('date'), `${t('student')} / Koox`, t('higaadCurrentPoint'), t('higaadTargetPoint'), t('higaadStatus')],
              rows: rows.map((record) => [
                formatDate(record.date),
                recordName(record),
                record.currentPoint?.name || record.currentPointText || 'â€”',
                record.targetPoint?.name || record.targetPointText || 'â€”',
                statusLabel(record.status),
              ]),
            }}
          />
        </div>
      </div>
      <div className="overflow-x-auto">
      <table className="qa-table w-full min-w-[850px] text-sm">
          <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500"><tr>
            <th className="px-4 py-3">{t('date')}</th><th className="px-4 py-3">{t('student')} / Koox</th>
            <th className="px-4 py-3">{t('higaadCurrentPoint')}</th><th className="px-4 py-3">{t('higaadTargetPoint')}</th>
            <th className="px-4 py-3">{t('higaadStatus')}</th><th className="px-4 py-3">{t('reports')}</th>
          </tr></thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((record) => <tr key={record._id}>
              <td className="whitespace-nowrap px-4 py-3">{formatDate(record.date)}</td>
              <td className="px-4 py-3 font-semibold">{recordName(record)}</td>
              <td className="px-4 py-3">{record.currentPoint?.name || record.currentPointText || 'â€”'}</td>
              <td className="px-4 py-3">{record.targetPoint?.name || record.targetPointText || 'â€”'}</td>
              <td className="px-4 py-3">{statusLabel(record.status)}</td>
              <td className="px-4 py-3">
                <RecordExportActions
                  title={`${t('higaadTahdiidRecords')} — ${recordName(record)}`}
                  subtitle={`${meta.subjectName} — ${reportPeriod(meta.state)}`}
                  fileName={`higaad-tahdiid-${recordName(record)}-${rowFileName(record)}`}
                  fields={[
                    { label: t('date'), value: formatDate(record.date) },
                    { label: t('student'), value: record.type === 'GROUP' ? `${record.class?.name || 'â€”'} (Koox)` : record.student?.fullname || 'â€”' },
                    { label: t('halaqaClass'), value: record.class?.name || 'â€”' },
                    { label: t('higaadCurrentPoint'), value: record.currentPoint?.name || record.currentPointText || 'â€”' },
                    { label: t('higaadTargetPoint'), value: record.targetPoint?.name || record.targetPointText || 'â€”' },
                    { label: t('higaadStatus'), value: statusLabel(record.status) },
                    { label: t('reportingPeriod'), value: reportPeriod(meta.state) || 'â€”' },
                  ]}
                />
              </td>
            </tr>)}
            {!reportLoading && !rows.length && <tr><td className="px-4 py-10 text-center text-slate-500" colSpan="6">{emptyMessage}</td></tr>}
            {reportLoading && <tr><td className="px-4 py-8 text-center text-emerald-700" colSpan="6"><LoaderCircle className="mx-auto h-5 w-5 animate-spin" /></td></tr>}
          </tbody>
      </table>
      </div>
    </div>
  );

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="min-h-full w-full bg-slate-50 p-3 sm:p-6">
      <header className="mb-6 flex flex-col gap-4 rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-700 p-6 text-white shadow-xl sm:flex-row sm:items-end sm:justify-between sm:p-8">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25"><BookOpenCheck aria-hidden="true" /></span>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-emerald-100">Quranic Academy</p>
            <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">Tahdiid-Higaad</h1>
            <p className="mt-1 text-sm text-emerald-100">{t('higaadDescription')}</p>
          </div>
        </div>
        <button type="button" onClick={openCreate} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 font-bold text-emerald-800 shadow-sm transition hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
          <Plus className="h-4 w-4" aria-hidden="true" /> {t('higaadNewTahdiid')}
        </button>
      </header>

      <nav className="mb-4 flex flex-wrap gap-2" aria-label={t('higaadTahdiidRecords')}>
        {[
          ['records', t('higaadTahdiidRecords')],
          ['class-report', t('classReport')],
          ['student-report', t('studentReport')],
        ].map(([key, label]) => (
          <button key={key} type="button" onClick={() => setActiveView(key)} className={`min-h-10 rounded-xl px-4 text-sm font-bold transition ${activeView === key ? 'bg-emerald-700 text-white shadow-sm' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-emerald-50'}`}>{label}</button>
        ))}
      </nav>

      {activeView === 'records' && <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
        <div className="mb-5 grid gap-3 md:grid-cols-[minmax(0,1fr)_190px_190px]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input className={`${inputClass} pl-10`} value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('higaadSearchPlaceholder')} aria-label={t('higaadSearchLabel')} />
          </label>
          <select className={inputClass} value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label={t('higaadFilterType')}>
            <option value="">{t('higaadAllTypes')}</option>
            <option value="STUDENT">{t('higaadTypeStudent')}</option>
            <option value="GROUP">{t('higaadTypeGroup')}</option>
          </select>
          <select className={inputClass} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label={t('higaadFilterStatus')}>
            <option value="">{t('higaadAllStatuses')}</option>
            {STATUS_OPTIONS.map((item) => <option key={item.value} value={item.value}>{t(item.labelKey)}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="qa-table w-full min-w-[900px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="rounded-l-xl px-4 py-3">{t('higaadColType')}</th>
                <th className="px-4 py-3">{t('higaadColStudentGroup')}</th>
                <th className="px-4 py-3">{t('higaadColDate')}</th>
                <th className="px-4 py-3">{t('higaadColCurrent')}</th>
                <th className="px-4 py-3">{t('higaadColTarget')}</th>
                <th className="px-4 py-3">{t('higaadColStatus')}</th>
                <th className="rounded-r-xl px-4 py-3 text-right">{t('higaadColActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.map((record) => (
                <tr key={record._id} className="hover:bg-emerald-50/40">
                  <td className="px-4 py-3"><span className={`rounded-full px-3 py-1 text-xs font-bold ${record.type === 'GROUP' ? 'bg-emerald-50 text-emerald-800' : 'bg-cyan-50 text-cyan-800'}`}>{record.type === 'GROUP' ? t('higaadTypeGroup') : t('higaadTypeStudent')}</span></td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{record.type === 'GROUP' ? record.class?.name : record.student?.fullname}</td>
                  <td className="whitespace-nowrap px-4 py-3">{record.date ? new Date(record.date).toLocaleDateString() : 'â€”'}</td>
                  <td className="px-4 py-3 text-slate-700">{record.currentPoint?.name || record.currentPointText || 'â€”'}</td>
                  <td className="px-4 py-3 text-slate-700">{record.targetPoint?.name || record.targetPointText || 'â€”'}</td>
                  <td className="px-4 py-3"><span className={`rounded-full px-3 py-1 text-xs font-bold ${statusColor(record.status)}`}>{statusLabel(record.status)}</span></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => setDetail(record)} aria-label={t('higaadDetails')} className="rounded-lg p-2 text-slate-500 hover:bg-teal-50 hover:text-teal-700"><Eye className="h-4 w-4" /></button>
                      <button type="button" onClick={() => openEdit(record)} aria-label={t('edit')} className="rounded-lg p-2 text-slate-500 hover:bg-amber-50 hover:text-amber-700"><Pencil className="h-4 w-4" /></button>
                      <button type="button" onClick={() => deleteRecord(record)} aria-label={t('delete')} className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && filteredRecords.length === 0 && <tr><td className="px-4 py-12 text-center text-slate-500" colSpan="7">{t('higaadNoRecords')}</td></tr>}
              {loading && <tr><td className="px-4 py-10 text-center text-emerald-700" colSpan="7"><LoaderCircle className="mx-auto h-5 w-5 animate-spin" /></td></tr>}
            </tbody>
          </table>
        </div>
      </section>}

      {activeView === 'class-report' && (
        <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
          <Field label={t('halaqaClass')}>
            <select className={inputClass} value={classReport.classId} onChange={(event) => { setClassReport((current) => ({ ...current, classId: event.target.value, applied: null })); setClassReportRecords([]); }}>
              <option value="">{t('selectClass')}</option>
              {classes.map((item) => <option key={item._id} value={item._id}>{item.name}{item.level ? ` — ${item.level}` : ''}</option>)}
            </select>
          </Field>
          <div className="mt-4">{renderDateFilters('class', classReport, setClassReport, classReportLoading)}</div>
          {classReport.applied
            ? reportTable(classReportRecords, classReportLoading, t('noHigaadTahdiidClassRecords'), {
              title: `${t('classReport')} —ƒâ€š— ${t('higaad')}`,
              subtitle: `${classReportName} —ƒâ€š— ${reportPeriod(classReport)}`,
              filePrefix: 'higaad-tahdiid-class',
              subjectLabel: t('halaqaClass'),
              subjectName: classReportName,
              state: classReport,
            })
            : <p className="mt-5 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">{t('selectReportPeriod')}</p>}
        </section>
      )}

      {activeView === 'student-report' && (
        <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
          <Field label={t('student')}>
            <select className={inputClass} value={studentReport.studentId} onChange={(event) => { setStudentReport((current) => ({ ...current, studentId: event.target.value, applied: null })); setStudentReportRecords([]); }}>
              <option value="">{t('selectStudent')}</option>
              {students.map((student) => <option key={student._id} value={student._id}>{student.fullname}{student.class?.name ? ` — ${student.class.name}` : ''}</option>)}
            </select>
          </Field>
          <div className="mt-4">{renderDateFilters('student', studentReport, setStudentReport, studentReportLoading)}</div>
          {studentReportRecords.length > 0 && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <SummaryItem label={t('records')} value={studentReportRecords.length} />
              <SummaryItem label={t('higaadProgressing')} value={studentReportRecords.filter((item) => item.status === 'SOCDA').length} />
              <SummaryItem label={t('higaadCompleted')} value={studentReportRecords.filter((item) => item.status === 'DHAMMAADAY').length} />
              <SummaryItem label={t('higaadPaused')} value={studentReportRecords.filter((item) => item.status === 'HAKADAY').length} />
            </div>
          )}
          {studentReport.applied
            ? reportTable(studentReportRecords, studentReportLoading, t('noHigaadTahdiidStudentRecords'), {
              title: `${t('studentReport')} —ƒâ€š— ${t('higaad')}`,
              subtitle: `${studentReportName} —ƒâ€š— ${reportPeriod(studentReport)}`,
              filePrefix: 'higaad-tahdiid-student',
              subjectLabel: t('student'),
              subjectName: studentReportName,
              state: studentReport,
            })
            : <p className="mt-5 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">{t('selectReportPeriod')}</p>}
        </section>
      )}

      {modal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
          <section dir={language === 'ar' ? 'rtl' : 'ltr'} role="dialog" aria-modal="true" aria-labelledby="higaad-tahdiid-title" className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between bg-gradient-to-r from-emerald-700 to-emerald-700 px-5 py-4 text-white">
              <h2 id="higaad-tahdiid-title" className="text-lg font-extrabold">{modal === 'create' ? t('createHigaadTahdiid') : t('editHigaadTahdiid')}</h2>
              <button type="button" onClick={() => setModal(null)} aria-label={t('higaadClose')} className="rounded-lg p-2 hover:bg-white/15"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={submitForm} className="space-y-4 p-5">
              <Field label={t('higaadType')}>
                <select className={inputClass} value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value, studentId: '' }))}>
                  <option value="STUDENT">{t('student')}</option>
                  <option value="GROUP">{t('higaadGroup')}</option>
                </select>
              </Field>
              <Field label={form.type === 'GROUP' ? `${t('higaadGroup')} / ${t('halaqaClass')}` : t('halaqaClass')}>
                <select className={inputClass} required value={form.classId} onChange={(event) => setForm((current) => ({ ...current, classId: event.target.value, studentId: '' }))}>
                  <option value="">{t('selectClass')}</option>
                  {classes.map((item) => <option key={item._id} value={item._id}>{item.name}{item.level ? ` — ${item.level}` : ''}</option>)}
                </select>
              </Field>
              <Field label={t('date')}>
                <span className="relative block"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className={`${inputClass} pl-10`} type="date" required value={form.date} onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))} /></span>
              </Field>
              {form.type === 'STUDENT' && (
                <Field label={t('student')}>
                  <select className={inputClass} required disabled={!form.classId} value={form.studentId} onChange={(event) => setForm((current) => ({ ...current, studentId: event.target.value }))}>
                    <option value="">{form.classId && !students.length ? t('noStudentsInHigaadClass') : t('selectStudent')}</option>
                    {students.filter((student) => student.isActive === true).map((student) => <option key={student._id} value={student._id}>{student.fullname}</option>)}
                  </select>
                </Field>
              )}
              {form.type === 'GROUP' && <p className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800"><Users className="h-4 w-4 shrink-0" />{t('higaadGroupUsesClass')}</p>}
              <datalist id="higaad-point-suggestions">
                {points.map((point) => <option key={point._id} value={point.name} />)}
              </datalist>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t('higaadCurrentPoint')}>
                  <input className={inputClass} type="text" list="higaad-point-suggestions" autoComplete="off" maxLength={200} required placeholder={t('enterHigaadCurrentPoint')} value={form.currentPointText} onChange={(event) => setForm((current) => ({ ...current, currentPointText: event.target.value }))} />
                </Field>
                <Field label={t('higaadTargetPoint')}>
                  <input className={inputClass} type="text" list="higaad-point-suggestions" autoComplete="off" maxLength={200} required placeholder={t('enterHigaadTargetPoint')} value={form.targetPointText} onChange={(event) => setForm((current) => ({ ...current, targetPointText: event.target.value }))} />
                </Field>
              </div>
              <Field label={t('higaadStatus')}>
                <select className={inputClass} value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}>
                  {STATUS_OPTIONS.map((item) => <option key={item.value} value={item.value}>{t(item.labelKey)}</option>)}
                </select>
              </Field>
              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setModal(null)} className="min-h-11 rounded-xl border border-slate-300 px-5 font-semibold text-slate-700 hover:bg-slate-50">{t('cancel')}</button>
                <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-5 font-bold text-white hover:bg-emerald-800 disabled:opacity-60">{saving && <LoaderCircle className="h-4 w-4 animate-spin" />}{t('save')}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {detail && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetail(null); }}>
          <section dir={language === 'ar' ? 'rtl' : 'ltr'} role="dialog" aria-modal="true" aria-labelledby="higaad-tahdiid-detail-title" className="w-full max-w-lg rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between rounded-t-3xl bg-gradient-to-r from-emerald-700 to-emerald-700 px-5 py-4 text-white">
              <h2 id="higaad-tahdiid-detail-title" className="text-lg font-extrabold">{t('higaadDetailTitle')}</h2>
              <button type="button" onClick={() => setDetail(null)} aria-label={t('higaadClose')} className="rounded-lg p-2 hover:bg-white/15"><X className="h-5 w-5" /></button>
            </div>
            <dl className="grid gap-3 p-5 sm:grid-cols-2">
              <Detail label={t('higaadType')} value={detail.type === 'GROUP' ? t('higaadTypeGroup') : t('student')} />
              <Detail label={t('student')} value={detail.type === 'GROUP' ? detail.class?.name : detail.student?.fullname} />
              <Detail label={t('date')} value={formatDate(detail.date)} />
              <Detail label={t('higaadCurrentPoint')} value={detail.currentPoint?.name || detail.currentPointText} />
              <Detail label={t('higaadTargetPoint')} value={detail.targetPoint?.name || detail.targetPointText} />
              <Detail label={t('higaadStatus')} value={statusLabel(detail.status)} />
            </dl>
          </section>
        </div>
      )}
    </div>
  );
};

const Field = ({ label, children }) => (
  <label className="grid gap-1.5 text-sm font-semibold text-slate-700">{label}{children}</label>
);

const Detail = ({ label, value }) => (
  <div className="rounded-xl bg-slate-50 p-3">
    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
    <dd className="mt-1 font-bold text-slate-900">{value || 'â€”'}</dd>
  </div>
);

const SummaryItem = ({ label, value }) => (
  <div className="rounded-xl bg-slate-50 p-3">
    <p className="text-xs font-semibold text-slate-500">{label}</p>
    <p className="mt-1 text-2xl font-extrabold text-slate-900">{value}</p>
  </div>
);

export default HigaadTahdiid;
