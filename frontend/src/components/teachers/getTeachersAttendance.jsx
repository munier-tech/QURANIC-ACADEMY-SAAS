import { useEffect, useState } from 'react';
import useTeacherAttendanceStore from '../../store/teacherAttendanceStore';
import useTeachersStore from '../../store/teachersStore';
import dayjs from 'dayjs';
import { toast } from 'react-hot-toast';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import {
  ClipboardList, Search, RotateCcw, Calendar as CalendarIcon, Users,
  UserCheck, UserX, Clock, FileText, Loader2,
} from 'lucide-react';

const SEARCH_TOAST_ID = 'teacher-attendance-search';

const cardCls = 'rounded-2xl border border-emerald-200 bg-white shadow-sm shadow-emerald-900/10';
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900';
const inputCls =
  'w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-4 py-2.5 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25';
const thCls = 'whitespace-nowrap px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-emerald-950';
const tdCls = 'whitespace-nowrap px-4 py-3 text-sm font-medium text-emerald-900';

const STATUS_TONES = {
  present: 'bg-emerald-100 text-emerald-900 ring-emerald-300',
  absent: 'bg-rose-100 text-rose-800 ring-rose-300',
  late: 'bg-amber-100 text-amber-900 ring-amber-300',
  on_leave: 'bg-teal-100 text-teal-900 ring-teal-300',
};
const GetTeacherAttendanceByDate = () => {
  const { t, language } = useTeacherLanguage();
  const { attendanceRecords, getAttendanceByDate, loading, error } = useTeacherAttendanceStore();
  const { teachers, fetchTeachers } = useTeachersStore();

  const [dateRange, setDateRange] = useState({
    from: dayjs().subtract(7, 'day').format('YYYY-MM-DD'),
    to: dayjs().format('YYYY-MM-DD'),
  });
  const [selectedTeacher, setSelectedTeacher] = useState('');

  const groupedRecords = (attendanceRecords || []).reduce((acc, record) => {
    const dateKey = dayjs(record.date).format('YYYY-MM-DD');
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(record);
    return acc;
  }, {});

  const handleSearch = () => {
    if (!dateRange.from || !dateRange.to) {
      toast.error(t('teacherAttendanceDateRangeRequired'));
      return;
    }
    toast.loading(t('teacherAttendanceLoading'), { id: SEARCH_TOAST_ID });
    getAttendanceByDate({ from: dateRange.from, to: dateRange.to, teacherId: selectedTeacher || null })
      .catch(() => {})
      .finally(() => toast.dismiss(SEARCH_TOAST_ID));
  };

  const handleClearFilters = () => {
    setSelectedTeacher('');
    setDateRange({
      from: dayjs().subtract(7, 'day').format('YYYY-MM-DD'),
      to: dayjs().format('YYYY-MM-DD'),
    });
    toast.loading(t('teacherAttendanceLoading'), { id: SEARCH_TOAST_ID });
    getAttendanceByDate({
      from: dayjs().subtract(7, 'day').format('YYYY-MM-DD'),
      to: dayjs().format('YYYY-MM-DD'),
    }).catch(() => {}).finally(() => toast.dismiss(SEARCH_TOAST_ID));
  };

  useEffect(() => {
    fetchTeachers();
    getAttendanceByDate({
      from: dayjs().subtract(7, 'day').format('YYYY-MM-DD'),
      to: dayjs().format('YYYY-MM-DD'),
    });
  }, []);

  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white">
      <div className="mx-auto w-full max-w-7xl px-3 py-6 sm:px-6">

        {/* Header */}
        <div className="mb-6 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-lg shadow-emerald-700/30">
            <ClipboardList className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-emerald-950">{t('teacherAttendanceHistoryTitle')}</h1>
            <p className="text-sm font-medium text-emerald-800">{t('teacherAttendanceHistorySubtitle')}</p>
          </div>
        </div>

        {/* ============ FILTERS ============ */}
        <div className={`${cardCls} mb-5 p-5`}>
          <div className="mb-4 flex items-center gap-2 border-b border-emerald-200 pb-3">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-950">{t('teacherAttendanceFilters')}</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className={labelCls}>{t('teacherAttendanceFrom')}</label>
              <input
                type="date"
                value={dateRange.from}
                onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })}
                className={inputCls}
                max={dayjs().format('YYYY-MM-DD')}
              />
            </div>
            <div>
              <label className={labelCls}>{t('teacherAttendanceTo')}</label>
              <input
                type="date"
                value={dateRange.to}
                onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })}
                className={inputCls}
                max={dayjs().format('YYYY-MM-DD')}
                min={dateRange.from}
              />
            </div>
            <div>
              <label className={labelCls}>{t('teacherColumn')}</label>
              <select
                value={selectedTeacher}
                onChange={(e) => setSelectedTeacher(e.target.value)}
                className={inputCls}
              >
                <option value="">{t('teacherAttendanceAll')}</option>
                {teachers.map((t) => (
                  <option key={t._id} value={t._id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end gap-2">
              <button
                onClick={handleSearch}
                disabled={loading}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900 disabled:from-emerald-300 disabled:to-emerald-300"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                {loading ? t('teacherAttendanceSearching') : t('teacherAttendanceSearch')}
              </button>
              <button
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 px-3 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
              >
                <RotateCcw className="h-4 w-4" /> {t('teacherAttendanceReset')}
              </button>
            </div>
          </div>
        </div>

        {/* ============ RESULTS ============ */}
        {loading ? (
          <div className={`${cardCls} px-6 py-14 text-center`}>
            <div className="mx-auto flex max-w-xs flex-col items-center gap-3">
              <div className="h-10 w-10 animate-spin rounded-full border-2 border-emerald-300 border-t-emerald-700" />
              <span className="text-sm font-medium text-emerald-900">{t('teacherAttendanceLoading')}</span>
            </div>
          </div>
        ) : (attendanceRecords || []).length === 0 ? (
          <div className={`${cardCls} px-6 py-14 text-center`}>
            <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <CalendarIcon className="h-7 w-7" />
              </div>
              <p className="text-sm font-medium text-emerald-900">
                {t('teacherAttendanceEmpty')}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {Object.entries(groupedRecords)
              .sort(([dateA], [dateB]) => dayjs(dateB).diff(dayjs(dateA)))
              .map(([date, records]) => (
                <div key={date} className={`${cardCls} overflow-hidden`}>
                  {/* Date header */}
                  <div className="flex items-center justify-between gap-3 border-b border-emerald-200 bg-emerald-50/60 px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-emerald-700 ring-1 ring-emerald-200">
                        <CalendarIcon className="h-4 w-4" />
                      </div>
                      <h3 className="text-base font-bold text-emerald-950">
                      {new Date(date).toLocaleDateString(language === 'ar' ? 'ar' : language === 'so' ? 'so-SO' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                      </h3>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-emerald-900 ring-1 ring-emerald-300">
                      {t('teacherAttendanceCount', { count: records.length })}
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="qa-table min-w-full divide-y divide-emerald-100">
                      <thead className="bg-emerald-100/70">
                        <tr>
                          <th className={thCls}>{t('teacherColumn')}</th>
                          <th className={thCls}>{t('statusLabel')}</th>
                          <th className={thCls}>{t('timeColumn')}</th>
                          <th className={thCls}>{t('comments')}</th>
                          <th className={thCls}>{t('teacherAttendanceRecordedBy')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-100 bg-white">
                        {records.map((record) => {
                          const initial = (record.teacher?.name || 'M').charAt(0).toUpperCase();
                          const statusTone = STATUS_TONES[record.status] || STATUS_TONES.present;
                          const statusLabel = ({ present: t('presentShort'), absent: t('absentShort'), late: t('lateShort'), on_leave: t('onLeaveShort') })[record.status] || record.status;
                          return (
                            <tr key={record._id} className="transition hover:bg-emerald-50/70">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-emerald-600 to-emerald-800 text-sm font-bold text-white shadow-md">
                                    {initial}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-sm font-semibold text-emerald-950">{record.teacher?.name || 'N/A'}</div>
                                    <div className="text-xs font-medium text-emerald-800">{record.teacher?.email || ''}</div>
                                  </div>
                                </div>
                              </td>
                              <td className={tdCls}>
                                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${statusTone}`}>
                                  {record.status === 'present' ? <UserCheck className="h-3 w-3" />
                                    : record.status === 'absent' ? <UserX className="h-3 w-3" />
                                    : <Clock className="h-3 w-3" />}
                                  {statusLabel}
                                </span>
                              </td>
                              <td className={tdCls}>
                                {record.checkIn ? (
                                  <span className="font-mono text-xs font-semibold text-emerald-900">
                                    {record.checkIn} {record.checkOut && `→ ${record.checkOut}`}
                                  </span>
                                ) : (
                                  <span className="text-emerald-700/60">—</span>
                                )}
                              </td>
                              <td className={`px-4 py-3 text-sm font-medium text-emerald-900 max-w-xs`}>
                                {record.notes || <span className="text-emerald-700/60">—</span>}
                              </td>
                              <td className={tdCls}>
                                <span className="inline-flex items-center gap-1.5">
                                  <FileText className="h-3.5 w-3.5 text-emerald-700" />
                                  {record.recordedBy?.name || 'System'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default GetTeacherAttendanceByDate;
