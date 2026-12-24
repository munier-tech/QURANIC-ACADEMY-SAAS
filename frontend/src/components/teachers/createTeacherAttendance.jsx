// src/components/teachers/createTeacherAttendance.jsx
// Genuine Teacher Attendance creation page (replaces the misrouted teacher-creation form).
import React, { useState, useEffect } from 'react';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

import useTeachersStore from '../../store/teachersStore';
import axios from '../../config/axios';
import { toast } from 'react-hot-toast';
import dayjs from 'dayjs';
import {
  Clock, Loader2, Save, UserCheck, UserX, RefreshCw, Calendar, Phone,
} from 'lucide-react';

const CREATE_TOAST_ID = 'teacher-attendance-create';

const cardCls = 'rounded-2xl border border-emerald-200 bg-white shadow-sm shadow-emerald-900/10';
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900';
const inputCls =
  'w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-4 py-2.5 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25 disabled:cursor-not-allowed disabled:bg-emerald-50 disabled:text-emerald-700';
const selectCls = inputCls;
const thCls = 'whitespace-nowrap px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-emerald-950';
const tdCls = 'whitespace-nowrap px-4 py-3 text-sm font-medium text-emerald-900';

const STATUS_TONES = {
  present: 'bg-emerald-100 text-emerald-900 ring-emerald-300',
  absent: 'bg-rose-100 text-rose-800 ring-rose-300',
  late: 'bg-amber-100 text-amber-900 ring-amber-300',
};

const STATUS_OPTIONS = [
  { value: 'present', labelKey: 'present', icon: <UserCheck className="h-3 w-3" /> },
  { value: 'absent', labelKey: 'absent', icon: <UserX className="h-3 w-3" /> },
  { value: 'late', labelKey: 'late', icon: <Clock className="h-3 w-3" /> },
];

const CreateTeacherAttendance = () => {
  const { t, language } = useTeacherLanguage();
  const { teachers, fetchTeachers } = useTeachersStore();

  const [date, setDate] = useState(dayjs().format('YYYY-MM-DD'));
  // records[teacherId] = { status, notes, checkIn, checkOut, saving, saved, error }
  const [records, setRecords] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchTeachers();
    const next = {};
    (teachers || []).forEach((t) => {
      next[t._id] = { status: 'present', notes: '', checkIn: '', checkOut: '', saving: false, saved: false, error: null };
    });
    setRecords(next);
  }, [teachers, fetchTeachers]);

  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const setField = (teacherId, field, value) => {
    setRecords((prev) => {
      const cur = prev[teacherId];
      if (!cur) return prev;
      return { ...prev, [teacherId]: { ...cur, [field]: value, error: null } };
    });
  };

  const handleStatusChange = (teacherId, value) => setField(teacherId, 'status', value);
  const handleNotesChange = (teacherId, e) => setField(teacherId, 'notes', e.target.value);
  const handleCheckInChange = (teacherId, e) => setField(teacherId, 'checkIn', e.target.value);
  const handleCheckOutChange = (teacherId, e) => setField(teacherId, 'checkOut', e.target.value);

  const isValidDate = (d) => d && !isNaN(new Date(d).getTime());

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isValidDate(date)) {
      toast.error(t('teacherAttendanceDateRequired') || 'Fadlan geli taariikhda xaadiriska');
      return;
    }
    const ids = Object.keys(records);
    if (ids.length === 0) {
      toast.error(t('noTeachersAvailable') || 'Macallimiin lama helin');
      return;
    }
    for (const id of ids) {
      if (!records[id].status) {
        toast.error(t('teacherStatusRequired') || 'Fadlan dooro xaaladda xaadiriska macallim kasta');
        return;
      }
    }

    setSubmitting(true);
    let succeeded = 0;
    let failed = 0;
    const details = [];

    for (const id of ids) {
      const r = records[id];
      setRecords((prev) => ({ ...prev, [id]: { ...prev[id], saving: true } }));
      try {
        await axios.post('/teachersAttendance/create', {
          teacherId: id,
          date,
          status: r.status,
          notes: r.notes || '',
          checkIn: r.checkIn || null,
          checkOut: r.checkOut || null,
        });
        setRecords((prev) => ({ ...prev, [id]: { ...prev[id], saving: false, saved: true, error: null } }));
        succeeded += 1;
        details.push({ id, ok: true });
      } catch (err) {
        const message = apiErr(err, t('attendanceSaveError') || 'Qalad ayaa dhacay');
        setRecords((prev) => ({ ...prev, [id]: { ...prev[id], saving: false, saved: false, error: message } }));
        failed += 1;
        details.push({ id, ok: false, message });
      }
    }

    setSubmitting(false);
    if (failed === 0) {
      toast.success(succeeded === 1 ? (t('attendanceSaved') || 'Macallin xaadirka u diiwaangeliyay') : (t('attendanceSavedAll') || `${succeeded} macallim xaadirka u diiwaangeliyeen`));
    } else if (succeeded === 0) {
      toast.error(t('attendanceAllFailed') || 'Xaadiriska lama diiwaangeliyo');
    } else {
      toast.warning(`${succeeded} way diiwaangeliyeen, ${failed} way fashileen`);
    }
  };

  const statusLabel = (value) => {
    const o = STATUS_OPTIONS.find((s) => s.value === value);
    return o ? (t(o.labelKey) || o.value) : value;
  };

  return (
    <div dir={dir} className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white">
      <div className="mx-auto w-full max-w-7xl px-3 py-6 sm:px-6">
        <div className="mb-6 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-lg shadow-emerald-700/30">
            <Calendar className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-emerald-950">{t('teacherAttendanceRecordTitle') || 'Diiwaangelinta Xaadiriska Macallimiinta'}</h1>
            <p className="text-sm font-medium text-emerald-800">{t('teacherAttendanceRecordSubtitle') || 'Dooro taariikhda, dooro xaaladda xaadiriska ee macallim kasta, iyo kaydi.'}</p>
          </div>
        </div>

        <form onSubmit={handleSave} className={`${cardCls} p-5 sm:p-6`}>
          <div className="mb-6 flex items-center gap-4 border-b border-emerald-200 pb-4">
            <div>
              <label className={labelCls}>{t('attendanceDate') || 'Taariikhda Xaadiriska'}</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputCls}
                max={dayjs().format('YYYY-MM-DD')}
              />
            </div>
            <div className="flex-1"></div>
            <button
              type="button"
              onClick={() => {
                setDate(dayjs().format('YYYY-MM-DD'));
                setSubmitting(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 px-3 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              <RefreshCw className="h-4 w-4" /> {t('today') || 'Maanta'}
            </button>
          </div>

          {teachers.length === 0 ? (
            <div className="rounded-lg border border-dashed border-emerald-300 bg-emerald-50/30 p-10 text-center">
              <p className="text-emerald-800">{t('noTeachersAvailable') || 'Macallimiin lama helin. Fadlan macallin ku dar hore ka socon /getAllTeachers.'}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="qa-table min-w-full divide-y divide-emerald-100">
                <thead className="bg-emerald-100/70 sticky top-0 z-10">
                  <tr>
                    <th className={thCls}>{t('teacherColumn') || 'Macallin'}</th>
                    <th className={thCls}>{t('teacherNumber') || 'Lambarka'}</th>
                    <th className={thCls}>{t('statusLabel') || 'Xaaladda Xaadiriska'}</th>
                    <th className={thCls}>{t('timeIn') || 'Check In'}</th>
                    <th className={thCls}>{t('timeOut') || 'Check Out'}</th>
                    <th className={thCls}>{t('comments') || 'Qoraal'}</th>
                    <th className={`${thCls} text-center`}>{t('state') || 'Xaalad'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100 bg-white">
                  {(teachers || []).map((teacher) => {
                    const r = records[teacher._id] || { status: 'present', notes: '', checkIn: '', checkOut: '', saving: false, saved: false, error: null };
                    const statusTone = STATUS_TONES[r.status] || STATUS_TONES.present;
                    return (
                      <tr key={teacher._id} className="transition hover:bg-emerald-50/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-emerald-600 to-emerald-800 text-sm font-bold text-white shadow-md">
                              {(teacher.name || 'M').charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-emerald-950">{teacher.name}</div>
                              <div className="text-xs font-medium text-emerald-800">{teacher.email || ''}</div>
                            </div>
                          </div>
                        </td>
                        <td className={tdCls}>
                          <span className="font-mono text-xs font-semibold text-emerald-900">{teacher.number || '—'}</span>
                        </td>
                        <td className={tdCls}>
                          <select
                            value={r.status}
                            onChange={(e) => handleStatusChange(teacher._id, e.target.value)}
                            className={`${selectCls} w-auto max-w-[140px]`}
                          >
                            {STATUS_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>{t(o.labelKey) || o.label}</option>
                            ))}
                          </select>
                        </td>
                        <td className={tdCls}>
                          <input
                            type="tel"
                            value={r.checkIn || ''}
                            onChange={(e) => handleCheckInChange(teacher._id, e.target.value)}
                            placeholder="06:00"
                            className="w-full rounded-xl border border-emerald-300 bg-white px-2 py-1.5 text-xs font-medium text-emerald-950 outline-none focus:border-emerald-600"
                          />
                        </td>
                        <td className={tdCls}>
                          <input
                            type="tel"
                            value={r.checkOut || ''}
                            onChange={(e) => handleCheckOutChange(teacher._id, e.target.value)}
                            placeholder="14:00"
                            className="w-full rounded-xl border border-emerald-300 bg-white px-2 py-1.5 text-xs font-medium text-emerald-950 outline-none focus:border-emerald-600"
                          />
                        </td>
                        <td className={tdCls}>
                          <input
                            type="text"
                            value={r.notes || ''}
                            onChange={(e) => handleNotesChange(teacher._id, e.target.value)}
                            placeholder={t('notes') || 'Qoraal'}
                            className="w-full rounded-xl border border-emerald-300 bg-white px-2 py-1.5 text-xs font-medium text-emerald-950 outline-none focus:border-emerald-600"
                          />
                        </td>
                        <td className={`${tdCls} text-center`}>
                          {r.saving ? (
                            <Loader2 className="w-4 h-4 animate-spin text-emerald-600 mx-auto" />
                          ) : r.saved ? (
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-900 ring-emerald-200`}>
                              <UserCheck className="h-3 w-3" /> {t('saved') || 'Kayday'}
                            </span>
                          ) : r.error ? (
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold bg-rose-100 text-rose-800 ring-rose-200`}>
                              <UserX className="h-3 w-3" /> {t('error') || 'Fashil'}
                            </span>
                          ) : (
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusTone}`}>
                              {statusLabel(r.status)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-5 flex justify-end gap-2.5 border-t border-emerald-200 pt-5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              disabled={submitting}
              className="rounded-xl border border-emerald-300 px-5 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {t('reset') || 'Dir celin'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900 disabled:from-emerald-300 disabled:to-emerald-300 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('saving') || 'Kaydaya…'}
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  {t('saveAttendance') || 'Kaydi Xaadiriskadu'}
                </>
              )}
            </button>
          </div>
        </form>

        {teachers.length > 0 && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-xs font-medium text-emerald-800">
              {t('attendanceDuplicateNote') || 'Qaybta server ayaa ka qeybgalayaa inaan la diiwaangelin cawaanahay macallin kasta iyo taariikhda kasta. Haddi uu diiwaangeliya hore, xaadiriska way fashilnaayo.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default CreateTeacherAttendance;
