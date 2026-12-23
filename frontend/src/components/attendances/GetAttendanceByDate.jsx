import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiArrowLeft,
  FiEdit2,
  FiTrash2,
  FiCheck,
  FiX,
  FiClock,
  FiChevronDown,
  FiSearch,
  FiBarChart2,
  FiCalendar,
  FiUser,
} from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import dayjs from 'dayjs';
import useAttendanceStore from '../../store/attendanceStore';
import useClassesStore from '../../store/classesStore';
import useStudentsStore from '../../store/studentsStore';
import useTeachersStore from '../../store/teachersStore';
import useAuthStore from '../../store/authStore';
import DateRangeFilter from '../common/DateRangeFilter';
import PrintButton from '../common/PrintButton';
import RecordExportActions from '../common/RecordExportActions';
import axios from '../../config/axios';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';

const UPDATE_TOAST_ID = 'attendance-update-status';
const DELETE_TOAST_ID = 'store-attendance-delete';

// Full class strings so Tailwind can detect them at build time.
const STATUS_STYLES = {
  present: { label: 'Xaadir', Icon: FiCheck, badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  absent: { label: 'Maqan', Icon: FiX, badge: 'bg-rose-50 text-rose-700 ring-rose-200' },
  late: { label: 'Habsan', Icon: FiClock, badge: 'bg-amber-50 text-amber-700 ring-amber-200' },
  excused: { label: 'Fasax', Icon: FiCheck, badge: 'bg-teal-50 text-teal-700 ring-teal-200' },
};

const StatusBadge = ({ status, label }) => {
  const style = STATUS_STYLES[status];
  const Icon = style?.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 ${
        style?.badge || 'bg-slate-100 text-slate-700 ring-slate-200'
      }`}
    >
      {Icon && <Icon aria-hidden="true" />}
      {label || style?.label || 'Unknown status'}
    </span>
  );
};

const StatTile = ({ label, value, tone }) => (
  <div className={`rounded-2xl p-4 ring-1 ${tone}`}>
    <p className="text-sm font-semibold opacity-80">{label}</p>
    <p className="mt-1 text-3xl font-extrabold tracking-tight">{value}</p>
  </div>
);

const TONES = {
  neutral: 'bg-slate-50 text-slate-800 ring-slate-200',
  present: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  absent: 'bg-rose-50 text-rose-800 ring-rose-200',
  late: 'bg-amber-50 text-amber-800 ring-amber-200',
  excused: 'bg-teal-50 text-teal-800 ring-teal-200',
  rate: 'bg-gradient-to-br from-emerald-600 to-amber-600 text-white ring-transparent shadow-lg shadow-emerald-500/30',
};

const cardClass = 'rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-7';
const inputClass =
  'w-full rounded-2xl border-2 border-slate-400 bg-white px-4 py-3 text-base font-semibold text-slate-950 placeholder:text-slate-500 transition focus:border-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-100';

const getInitials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

const formatLocalizedDate = (value, language, options = { year: 'numeric', month: 'long', day: 'numeric' }) => {
  if (!value) return '—';
  const locale = language === 'ar' ? 'ar' : language === 'so' ? 'so-SO' : 'en-US';
  return new Date(value).toLocaleDateString(locale, options);
};

// Same formula as before: (present + late) / (records - excused)
const calcRate = (list) => {
  if (!list.length) return 0;
  const attended = list.filter((item) => ['present', 'late'].includes(item.status)).length;
  const excused = list.filter((item) => item.status === 'excused').length;
  return Math.round((attended / Math.max(list.length - excused, 1)) * 100);
};

const AttendanceByDate = ({ reportMode = 'both' }) => {
  const navigate = useNavigate();
  const { t, language } = useTeacherLanguage();

  // Zustand stores
  const {
    fetchAttendanceClassReport,
    fetchAttendanceStudentReport,
    updateAttendance,
    deleteAttendance,
    updating,
    deleting,
  } = useAttendanceStore();
  const { classes, fetchClasses } = useClassesStore();
  const { students, fetchStudents } = useStudentsStore();
  const { teachers, fetchTeachers } = useTeachersStore();
  const { user } = useAuthStore();
  const attendanceStatusLabel = (status) => ({
    present: t('attendanceReportPresent'),
    late: t('attendanceReportLate'),
    absent: t('attendanceReportAbsent'),
    excused: t('attendanceReportExcused'),
  })[status] || status || '—';

  // Local state
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedDate, setSelectedDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [classDateRange, setClassDateRange] = useState(null);
  const [classAttendanceRecords, setClassAttendanceRecords] = useState([]);
  const [classReportLoading, setClassReportLoading] = useState(false);
  const [attendance, setAttendance] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editedStatus, setEditedStatus] = useState('');
  const [editedLeaveTeacher, setEditedLeaveTeacher] = useState('');
  const [editedLeaveReason, setEditedLeaveReason] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isClassDropdownOpen, setIsClassDropdownOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState('');
  const [studentDateRange, setStudentDateRange] = useState(null);
  const [studentAttendanceRecords, setStudentAttendanceRecords] = useState([]);
  const [studentReportLoading, setStudentReportLoading] = useState(false);
  const [studentReportError, setStudentReportError] = useState('');
  const [studentReportClassId, setStudentReportClassId] = useState('');
  const [studentAttendanceStatistics, setStudentAttendanceStatistics] = useState(null);
  const [studentReportPage, setStudentReportPage] = useState(1);
  const [studentReportExporting, setStudentReportExporting] = useState(false);
  const [schoolProfile, setSchoolProfile] = useState({ name: 'Madarasadda Quranic Academy Al-xakiim' });

  // Fetch classes on mount
  useEffect(() => {
    fetchClasses();
    fetchStudents();
    fetchTeachers();
    axios.get('/settings/school-profile')
      .then(({ data }) => setSchoolProfile(data?.profile || { name: 'Madarasadda Quranic Academy Al-xakiim' }))
      .catch(() => {});
  }, [fetchClasses, fetchStudents, fetchTeachers]);

  // Find the selected class details
  const classDetails = classes.find((c) => c._id === selectedClass);

  const handleClassRangeApply = async (range) => {
    setClassDateRange(range);
    if (!selectedClass) {
      toast.error('Fadlan dooro fasalka marka hore');
      return;
    }

    setClassReportLoading(true);
    setClassAttendanceRecords([]);
    setAttendance(null);
    try {
      const response = await fetchAttendanceClassReport(selectedClass, range.startDate, range.endDate);
      if (response.success) {
        const records = response.attendance || [];
        setClassAttendanceRecords(records);
        setAttendance(records[0] || null);
        if (records[0]?.date) {
          setSelectedDate(dayjs(records[0].date).format('YYYY-MM-DD'));
        }
      } else {
        setClassAttendanceRecords([]);
        setAttendance(null);
        toast.error(response.message);
      }
    } catch (error) {
      console.error('Error fetching class attendance report:', error);
      toast.error('Khalad ayaa dhacay markii la soo gelinayay xogta xaadiriska');
      setClassAttendanceRecords([]);
      setAttendance(null);
    } finally {
      setClassReportLoading(false);
    }
  };

  const handleStudentRangeApply = async (range) => {
    setStudentDateRange(range);
    if (!selectedStudent) {
      setStudentAttendanceRecords([]);
      setStudentReportError(t('selectStudentFirst'));
      return;
    }

    setStudentReportLoading(true);
    setStudentAttendanceRecords([]);
    setStudentReportError('');
    try {
      const response = await fetchAttendanceStudentReport(selectedStudent, range.startDate, range.endDate);
      if (response.success) {
        setStudentAttendanceRecords(response.attendance);
        setStudentAttendanceStatistics(response.statistics || null);
        setStudentReportPage(1);
      } else {
        setStudentAttendanceRecords([]);
        setStudentReportError(t('couldNotLoadReport'));
        setStudentAttendanceStatistics(null);
      }
    } catch (error) {
      console.error('Error fetching student attendance report:', error);
      setStudentAttendanceRecords([]);
      setStudentReportError(t('couldNotLoadReport'));
      setStudentAttendanceStatistics(null);
    } finally {
      setStudentReportLoading(false);
    }
  };

  const exportStudentAttendancePdf = async () => {
    const student = students.find((item) => item._id === selectedStudent);
    if (!student || !studentDateRange || studentReportLoading || studentReportExporting) return;
    setStudentReportExporting(true);
    let pageRoot;
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
      const summary = studentAttendanceStatistics || {
        classAttendanceDays: new Set(studentAttendanceRecords.map((record) => dayjs(record.date).format('YYYY-MM-DD'))).size,
        recordedStudentDays: studentAttendanceRecords.length,
        unrecordedStudentDays: 0,
        present: countBy(studentAttendanceRecords, 'present'),
        late: countBy(studentAttendanceRecords, 'late'),
        absent: countBy(studentAttendanceRecords, 'absent'),
        excused: countBy(studentAttendanceRecords, 'excused'),
        attendanceRate: calcRate(studentAttendanceRecords),
      };
      const generatedAt = new Date();
      const groups = [];
      let offset = 0;
      while (offset < studentAttendanceRecords.length) {
        const pageCapacity = offset === 0 ? 8 : 12;
        groups.push(studentAttendanceRecords.slice(offset, offset + pageCapacity));
        offset += pageCapacity;
      }
      if (!groups.length) groups.push([]);
      const pageCount = groups.length;
      const logo = schoolProfile.logoUrl
        ? `<img src="${escapeHtml(schoolProfile.logoUrl)}" alt="" style="width:68px;height:68px;object-fit:contain;border-radius:50%" />`
        : '<div style="width:68px;height:68px;border-radius:50%;background:#e6f4ec;color:#176b43;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700">ML</div>';
      const statusLabel = attendanceStatusLabel;
      const rowsFor = (records, offset) => records.map((record, index) => `<tr style="background:${index % 2 ? '#f4f7f5' : '#fff'}"><td>${offset + index + 1}</td><td>${escapeHtml(formatLocalizedDate(record.date, language))}</td><td>${escapeHtml(statusLabel(record.status))}</td><td>${escapeHtml(record.note || '—')}</td><td>${escapeHtml(record.teacher?.name || '—')}</td></tr>`).join('');
      const header = () => `<header style="display:flex;align-items:center;gap:18px;border-bottom:3px solid #176b43;padding-bottom:16px;margin-bottom:18px">${logo}<div style="flex:1;text-align:center"><div style="font-size:23px;font-weight:700;color:#174f37">${escapeHtml(schoolProfile.name || 'Madarasadda Quranic Academy Al-xakiim')}</div><div style="font-size:12px;color:#52635a;margin-top:5px">${escapeHtml([schoolProfile.address, schoolProfile.phone, schoolProfile.email].filter(Boolean).join(' · '))}</div><div style="font-size:19px;font-weight:700;color:#176b43;margin-top:8px">${escapeHtml(t('attendanceReportTitle'))}</div></div></header><section style="display:grid;grid-template-columns:1fr 1fr;gap:8px 22px;background:#f3f8f5;border:1px solid #d6e5dc;border-radius:7px;padding:12px 15px;margin-bottom:14px;font-size:13px"><div><b>${escapeHtml(t('attendanceReportStudentName'))}:</b> ${escapeHtml(student.fullname || t('attendanceReportSelectStudent'))}</div><div><b>${escapeHtml(t('attendanceReportClass'))}:</b> ${escapeHtml(reportClassName)}</div><div><b>${escapeHtml(t('attendanceReportRange'))}:</b> ${escapeHtml(studentDateRange.label)}</div><div><b>${escapeHtml(t('attendanceReportGenerated'))}:</b> ${escapeHtml(generatedAt.toLocaleString(language === 'ar' ? 'ar' : language === 'so' ? 'so-SO' : 'en-US'))}</div></section>`;
      const summaryHtml = `<section style="margin-bottom:14px"><h2 style="color:#176b43;font-size:16px;margin:0 0 8px">${escapeHtml(t('attendanceReportSummary'))}</h2><table style="width:100%;border-collapse:collapse;font-size:12px"><tbody>${[
        [t('attendanceReportClassDays'), summary.classAttendanceDays], [t('attendanceReportRecorded'), summary.recordedStudentDays],
        [t('attendanceReportUnrecorded'), summary.unrecordedStudentDays], [t('attendanceReportPresent'), summary.present],
        [t('attendanceReportLate'), summary.late], [t('attendanceReportAbsent'), summary.absent],
        [t('attendanceReportExcused'), summary.excused], [t('attendanceReportRate'), `${summary.attendanceRate}%`],
      ].map(([label, value], index) => `<tr style="background:${index % 2 ? '#f4f7f5' : '#fff'}"><th style="text-align:start;width:55%;padding:7px 9px;border:1px solid #d7e1da;color:#27553d">${escapeHtml(label)}</th><td style="padding:7px 9px;border:1px solid #d7e1da">${escapeHtml(value)}</td></tr>`).join('')}</tbody></table><p style="font-size:10px;color:#647168;margin:7px 0 0">${escapeHtml(t('attendanceReportCalendarNote'))}</p></section>`;
      const tableHtml = (records, offset) => `<table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:11px"><thead><tr style="background:#176b43;color:white"><th style="width:7%;padding:8px">${escapeHtml(t('attendanceReportNumber'))}</th><th style="width:22%;padding:8px;text-align:start">${escapeHtml(t('attendanceReportDate'))}</th><th style="width:20%;padding:8px;text-align:start">${escapeHtml(t('attendanceReportStatus'))}</th><th style="width:31%;padding:8px;text-align:start">${escapeHtml(t('attendanceReportNote'))}</th><th style="width:20%;padding:8px;text-align:start">${escapeHtml(t('attendanceReportTeacher'))}</th></tr></thead><tbody>${rowsFor(records, offset)}</tbody></table>`;
      const pageHtml = (content, page) => `<div dir="${language === 'ar' ? 'rtl' : 'ltr'}" style="box-sizing:border-box;width:1123px;height:794px;padding:34px 44px 30px;background:#fff;color:#26352c;font:14px Arial,'Noto Sans Arabic',sans-serif;position:relative;overflow:hidden">${header()}${content}<footer style="position:absolute;left:44px;right:44px;bottom:12px;border-top:1px solid #d7e1da;padding-top:7px;display:flex;justify-content:space-between;color:#637168;font-size:10px"><span>${escapeHtml(schoolProfile.name || 'Madarasadda Quranic Academy Al-xakiim')}${schoolProfile.website ? ` · ${escapeHtml(schoolProfile.website)}` : ''}</span><span>${escapeHtml(t('attendanceReportFooterPage'))} ${page} ${escapeHtml(t('attendanceReportFooterOf'))} ${pageCount}</span></footer></div>`;

      pageRoot = document.createElement('div');
      pageRoot.style.cssText = 'position:fixed;left:-12000px;top:0;z-index:-1';
      document.body.appendChild(pageRoot);
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
      for (let index = 0; index < groups.length; index += 1) {
        const records = groups[index];
        const rowOffset = index === 0 ? 0 : 8 + (index - 1) * 12;
        const content = `${index === 0 ? summaryHtml : ''}<h2 style="color:#176b43;font-size:15px;margin:10px 0 7px">${escapeHtml(t('attendanceReportRecords'))} (${studentAttendanceRecords.length})</h2>${records.length ? tableHtml(records, rowOffset) : `<p style="padding:24px;text-align:center;color:#66756c;border:1px solid #d7e1da">${escapeHtml(t('attendanceReportNoRecords'))}</p>`}`;
        pageRoot.innerHTML = pageHtml(content, index + 1);
        const image = await html2canvas(pageRoot.firstElementChild, { scale: 1.5, useCORS: true, backgroundColor: '#ffffff', logging: false });
        if (index) pdf.addPage();
        pdf.addImage(image.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 297, 210, undefined, 'FAST');
      }
      const filename = `${(student.fullname || 'student').normalize('NFKD').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '') || 'student'}-attendance-report.pdf`;
      pdf.save(filename);
      toast.success(t('quranPdfDownloadSuccess'));
    } catch (exportError) {
      console.error('Failed to export student attendance report:', exportError);
      toast.error(t('quranPdfDownloadError'));
    } finally {
      pageRoot?.remove();
      setStudentReportExporting(false);
    }
  };

  // Handle status update
  const handleUpdateStatus = async (studentId) => {
    if (!editedStatus) return;
    const responsibleTeacher = user?.role === 'teacher' ? user.teacherId : editedLeaveTeacher;
    if (editedStatus === 'excused' && !responsibleTeacher) {
      toast.error(t('attendanceCreateTeacherRequired'));
      return;
    }

    try {
      toast.loading('Cusbooneysiinaya xaadiriska...', { id: UPDATE_TOAST_ID });
      const updatedStudents = attendance.students.map((student) =>
        student.student._id === studentId ? {
          ...student,
          status: editedStatus,
          teacher: editedStatus === 'excused' ? responsibleTeacher : null,
          note: editedStatus === 'excused' ? editedLeaveReason : '',
        } : student
      );

      const updatedAttendance = {
        ...attendance,
        students: updatedStudents,
      };

      const result = await updateAttendance(attendance._id, updatedAttendance);
      if (!result?.success) throw new Error(result?.message || 'Attendance update failed');
      const savedAttendance = result.attendance || updatedAttendance;
      toast.dismiss(UPDATE_TOAST_ID);
      setAttendance(savedAttendance);
      setClassAttendanceRecords((records) =>
        records.map((record) => (record._id === savedAttendance._id ? savedAttendance : record))
      );
      setEditingId(null);
      setEditedLeaveTeacher('');
      setEditedLeaveReason('');
      toast.success('Xaaladda xaadiriska si guul leh ayaa loo cusbooneysiiyay');
    } catch (error) {
      toast.dismiss(UPDATE_TOAST_ID);
      toast.error('Khalad ayaa dhacay markii la cusbooneysiinayay xaadiriska');
      console.error('Error updating attendance:', error);
    }
  };

  // Handle delete attendance
  const handleDeleteAttendance = async () => {
    const confirmation = window.confirm('Ma hubtaa inaad rabto inaad tirtirto xaadiriska maalintan?');
    if (!confirmation) return;

    try {
      toast.loading('Tirtiraya xaadiriska...', { id: DELETE_TOAST_ID });
      await deleteAttendance(attendance?._id);
      toast.dismiss(DELETE_TOAST_ID);
      toast.success('Xaadiriska si guul leh ayaa loo tirtiray');
      setClassAttendanceRecords((records) => records.filter((record) => record._id !== attendance?._id));
      setAttendance(null);
    } catch (error) {
      toast.dismiss(DELETE_TOAST_ID);
      toast.error('Khalad ayaa dhacay markii la tirtirayay xaadiriska');
      console.error('Error deleting attendance:', error);
    }
  };

  // Filter students based on search query
  const filteredStudents =
    attendance?.students?.filter((student) => {
      if (!searchQuery.trim()) return true;
      return student.student?.fullname?.toLowerCase().includes(searchQuery.toLowerCase());
    }) || [];

  const classPeriodEntries = classAttendanceRecords.flatMap((record) => record.students || []);
  const countBy = (list, status) => list.filter((item) => item.status === status).length;
  const classPeriodPresent = countBy(classPeriodEntries, 'present');
  const classPeriodAbsent = countBy(classPeriodEntries, 'absent');
  const classPeriodLate = countBy(classPeriodEntries, 'late');
  const classPeriodExcused = countBy(classPeriodEntries, 'excused');
  const classPeriodRate = calcRate(classPeriodEntries);
  const studentReportClassDays = new Set(studentAttendanceRecords.map((record) => dayjs(record.date).format('YYYY-MM-DD'))).size;
  const studentReportSummary = studentAttendanceStatistics || {
    classAttendanceDays: studentReportClassDays,
    recordedStudentDays: studentAttendanceRecords.length,
    unrecordedStudentDays: 0,
    present: countBy(studentAttendanceRecords, 'present'),
    late: countBy(studentAttendanceRecords, 'late'),
    absent: countBy(studentAttendanceRecords, 'absent'),
    excused: countBy(studentAttendanceRecords, 'excused'),
    attendanceRate: calcRate(studentAttendanceRecords),
  };
  const studentReportPageCount = Math.max(1, Math.ceil(studentAttendanceRecords.length / 10));
  const visibleStudentAttendanceRecords = studentAttendanceRecords.slice((studentReportPage - 1) * 10, studentReportPage * 10);
  const reportStudent = students.find((student) => student._id === selectedStudent);
  const reportClassName = reportStudent?.class?.name || classes.find((cls) => cls._id === (reportStudent?.class?._id || reportStudent?.class))?.name || '—';

  const showHero = reportMode !== 'student';

  return (
    // Full width: no container / mx-auto, so the page runs edge to edge.
    <div className="w-full bg-slate-50">
      {/* Full-bleed hero */}
      {showHero && (
        <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-10 lg:px-12">
          <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
          <div
            className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
            style={{
              backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)',
              backgroundSize: '22px 22px',
            }}
            aria-hidden="true"
          />

          <button
            onClick={() => navigate('/classes')}
            className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold ring-1 ring-white/25 backdrop-blur transition hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <FiArrowLeft aria-hidden="true" />
            Dib ugu noqo fasalka
          </button>

          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
              <FiBarChart2 className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">Raadi Xaadiriska Fasalka</h1>
          </div>
        </header>
      )}

      <main className={`w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8 ${showHero ? '-mt-12 sm:-mt-14' : 'pt-6'}`}>
        {/* Class attendance report */}
        {reportMode !== 'student' && (
          <>
            <section className={`${cardClass} relative z-10 shadow-xl`}>
              {/* Class dropdown */}
              <div className="relative mb-6 w-full md:max-w-md">
                <label htmlFor="class" className="mb-2 block text-sm font-semibold text-slate-700">
                  Dooro Fasalka
                </label>
                <button
                  id="class"
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={isClassDropdownOpen}
                  onClick={() => setIsClassDropdownOpen(!isClassDropdownOpen)}
                  className={`${inputClass} flex items-center justify-between text-left`}
                >
                  <span className={classDetails ? 'text-slate-900' : 'text-slate-500'}>
                    {classDetails?.name || 'Dooro Fasalka'}
                  </span>
                  <FiChevronDown
                    className={`ml-2 shrink-0 text-emerald-500 transition-transform ${isClassDropdownOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {isClassDropdownOpen && (
                  <div
                    role="listbox"
                    className="absolute z-30 mt-2 max-h-64 w-full overflow-auto rounded-2xl bg-white p-1.5 shadow-2xl ring-1 ring-slate-200"
                  >
                    {classes.map((cls) => (
                      <button
                        key={cls._id}
                        type="button"
                        role="option"
                        aria-selected={selectedClass === cls._id}
                        onClick={() => {
                          setSelectedClass(cls._id);
                          setClassAttendanceRecords([]);
                          setAttendance(null);
                          setIsClassDropdownOpen(false);
                        }}
                        className={`block w-full rounded-xl px-4 py-2.5 text-left text-sm font-medium transition ${
                          selectedClass === cls._id
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-700 hover:bg-emerald-50'
                        }`}
                      >
                        {cls.name} - {cls.level}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <DateRangeFilter
                title="Class Attendance Report Period"
                onApply={handleClassRangeApply}
                disabled={classReportLoading}
                languageAware={reportMode !== 'both'}
              />
            </section>

            {selectedClass && classDateRange && (
              <section className={cardClass}>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{classDetails?.name} — Class Attendance Report</h2>
                    <p className="mt-1 inline-flex items-center gap-2 text-sm font-medium text-slate-500">
                      <FiCalendar aria-hidden="true" />
                      {classDateRange.label}
                    </p>
                  </div>
                  {classReportLoading && (
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-600">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />
                      Loading report…
                    </span>
                  )}
                </div>

                {classAttendanceRecords.length === 0 && !classReportLoading ? (
                  <p className="rounded-2xl border-2 border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                    No attendance records were found for this period.
                  </p>
                ) : (
                  <>
                    <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
                      <StatTile label="Attendance records" value={classAttendanceRecords.length} tone={TONES.neutral} />
                      <StatTile label="Recorded student-days" value={classPeriodEntries.length} tone={TONES.neutral} />
                      <StatTile label="Present" value={classPeriodPresent} tone={TONES.present} />
                      <StatTile label="Absent" value={classPeriodAbsent} tone={TONES.absent} />
                      <StatTile label="Late" value={classPeriodLate} tone={TONES.late} />
                      <StatTile label="Excused" value={classPeriodExcused} tone={TONES.excused} />
                      <StatTile label="Attendance rate" value={`${classPeriodRate}%`} tone={TONES.rate} />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                      {classAttendanceRecords.map((record) => {
                        const records = record.students || [];
                        const present = countBy(records, 'present');
                        const absent = countBy(records, 'absent');
                        const late = countBy(records, 'late');
                        const excused = countBy(records, 'excused');
                        const rate = calcRate(records);
                        const isSelected = attendance?._id === record._id;
                        return (
                          <button
                            key={record._id}
                            type="button"
                            onClick={() => {
                              setAttendance(record);
                              setSelectedDate(dayjs(record.date).format('YYYY-MM-DD'));
                            }}
                            aria-pressed={isSelected}
                            className={`group rounded-2xl p-4 text-left ring-1 transition hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 motion-reduce:hover:translate-y-0 ${
                              isSelected
                                ? 'bg-emerald-50 ring-2 ring-emerald-500'
                                : 'bg-white ring-slate-200 hover:ring-emerald-300'
                            }`}
                          >
                            <span className="block font-bold text-slate-900">
                              {dayjs(record.date).format('dddd, MMMM D, YYYY')}
                            </span>
                            <span className="mt-2 block text-sm text-slate-600">
                              {records.length} records · Present {present} · Absent {absent} · Late {late} · Excused {excused}
                            </span>
                            <span className="mt-3 flex items-center gap-3">
                              <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                                <span
                                  className="block h-full rounded-full bg-gradient-to-r from-emerald-600 to-amber-500"
                                  style={{ width: `${rate}%` }}
                                />
                              </span>
                              <span className="text-sm font-bold text-emerald-700">{rate}%</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </section>
            )}

            {/* Attendance Results */}
            {attendance && (
              <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
                <div className="p-5 sm:p-7">
                  <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                        {classDetails?.name} - {dayjs(selectedDate).format('dddd, MMMM D, YYYY')}
                      </h2>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {Object.entries(STATUS_STYLES).map(([key, style]) => (
                          <span
                            key={key}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ring-1 ${style.badge}`}
                          >
                            <style.Icon aria-hidden="true" />
                            {countBy(attendance.students, key)} {style.label}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <PrintButton
                        title="Qoraal Xaadiriska"
                        subtitle={`${classDetails?.name} - ${dayjs(selectedDate).format('dddd, MMMM D, YYYY')}`}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        {`
                    <div class="info-section">
                      <div class="info-label">Macluumaadka Fasalka</div>
                      <div class="info-grid">
                        <div class="info-item">
                          <span class="info-key">Fasalka:</span>
                          <span class="info-value">${classDetails?.name || 'Ma jiro'}</span>
                        </div>
                        <div class="info-item">
                          <span class="info-key">Taariikhda:</span>
                          <span class="info-value">${dayjs(selectedDate).format('dddd, MMMM D, YYYY')}</span>
                        </div>
                        <div class="info-item">
                          <span class="info-key">Wadarta Ardayda:</span>
                          <span class="info-value">${attendance.students.length}</span>
                        </div>
                        <div class="info-item">
                          <span class="info-key">Heerka Xaadiriska:</span>
                          <span class="info-value">${Math.round((attendance.students.filter(s => ['present', 'late'].includes(s.status)).length / Math.max(attendance.students.filter(s => s.status !== 'excused').length, 1)) * 100)}%</span>
                        </div>
                      </div>
                    </div>
                    
                    <div class="summary-stats">
                      <div class="stat-item">
                        <div class="stat-number">${attendance.students.filter(s => s.status === 'present').length}</div>
                        <div class="stat-label">Xaadir</div>
                      </div>
                      <div class="stat-item">
                        <div class="stat-number">${attendance.students.filter(s => s.status === 'absent').length}</div>
                        <div class="stat-label">Maqan</div>
                      </div>
                      <div class="stat-item">
                        <div class="stat-number">${attendance.students.filter(s => s.status === 'late').length}</div>
                        <div class="stat-label">Soo Daahay</div>
                      </div>
                      <div class="stat-item">
                        <div class="stat-number">${attendance.students.filter(s => s.status === 'excused').length}</div>
                        <div class="stat-label">Fasax</div>
                      </div>
                    </div>
                    
                    <table className="qa-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Magaca Ardayga</th>
                          <th>Xaaladda</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${filteredStudents.map((student, index) => `
                          <tr>
                            <td>${index + 1}</td>
                            <td>${student.student?.fullname || 'Ma jiro'}</td>
                            <td class="status-${student.status}">
                              ${student.status === 'present' ? 'Xaadir' : student.status === 'absent' ? 'Maqan' : student.status === 'excused' ? 'Fasax' : 'Soo Daahay'}
                            </td>
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>
                  `}
                      </PrintButton>
                      <button
                        onClick={handleDeleteAttendance}
                        disabled={deleting}
                        className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-rose-500/30 transition hover:bg-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200 disabled:opacity-50"
                      >
                        <FiTrash2 aria-hidden="true" />
                        {deleting ? 'Tirtirka...' : 'Tirtir Xaadiriska'}
                      </button>
                    </div>
                  </div>

                  <div className="relative mb-5">
                    <FiSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Raadi ardayga..."
                      className={`${inputClass} pl-11`}
                    />
                  </div>

                  <div className="overflow-x-auto rounded-2xl ring-1 ring-slate-200">
                    <table className="qa-table min-w-full divide-y divide-slate-200">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="px-5 py-3 text-left text-sm font-semibold text-slate-500">#</th>
                          <th className="px-5 py-3 text-left text-sm font-semibold text-slate-500">Magaca</th>
                          <th className="px-5 py-3 text-left text-sm font-semibold text-slate-500">Xaaladda</th>
                          <th className="px-5 py-3 text-left text-sm font-semibold text-slate-500">Ficil</th>
                          <th className="px-5 py-3 text-left text-sm font-semibold text-slate-500">Report</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {filteredStudents.length === 0 ? (
                          <tr>
                            <td colSpan="5" className="px-5 py-10 text-center text-sm text-slate-500">
                              Ardayda aad raadineyso ma helin
                            </td>
                          </tr>
                        ) : (
                          filteredStudents.map((student, index) => {
                            const isEditing = editingId === student.student?._id;
                            return (
                              <tr key={student.student?._id} className="transition-colors hover:bg-emerald-50/40">
                                <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-400">{index + 1}</td>
                                <td className="whitespace-nowrap px-5 py-3.5">
                                  <div className="flex items-center gap-3">
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-sm font-bold text-white">
                                      {getInitials(student.student?.fullname)}
                                    </span>
                                    <span className="text-sm font-bold text-slate-900">
                                      {student.student?.fullname || 'Arday aan la garanayn'}
                                    </span>
                                  </div>
                                </td>
                                <td className="whitespace-nowrap px-5 py-3.5">
                                  {isEditing ? (
                                    <select
                                      value={editedStatus || student.status}
                                      onChange={(e) => {
                                        const nextStatus = e.target.value;
                                        setEditedStatus(nextStatus);
                                        setEditedLeaveTeacher(nextStatus === 'excused' ? (student.teacher?._id || (user?.role === 'teacher' ? user.teacherId : '')) : '');
                                        setEditedLeaveReason(nextStatus === 'excused' ? (student.note || '') : '');
                                      }}
                                      className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-100"
                                    >
                                      <option value="present">{t('attendanceReportPresent')}</option>
                                      <option value="absent">{t('attendanceReportAbsent')}</option>
                                      <option value="late">{t('attendanceReportLate')}</option>
                                      <option value="excused">{t('attendanceReportExcused')}</option>
                                    </select>
                                  ) : (
                                    <StatusBadge status={student.status} label={attendanceStatusLabel(student.status)} />
                                  )}
                                  {!isEditing && student.status === 'excused' && (
                                    <div className="mt-2 max-w-sm space-y-0.5 text-sm text-slate-700">
                                      {student.note && <p>{t('attendanceReportNote')}: {student.note}</p>}
                                      {student.teacher?.name && <p>{t('attendanceReportTeacher')}: {student.teacher.name}</p>}
                                    </div>
                                  )}
                                  {isEditing && editedStatus === 'excused' && (
                                    <div className="mt-2 min-w-60 space-y-2 rounded-lg bg-teal-50 p-2">
                                      {user?.role === 'teacher' ? (
                                        <input readOnly required aria-label={t('attendanceCreateTeacher')} value={teachers.find((teacher) => teacher._id === user.teacherId)?.name || user.username || ''} className="w-full rounded-lg border-2 border-slate-400 bg-slate-100 px-3 py-2 text-base font-medium text-slate-900" />
                                      ) : (
                                        <select required value={editedLeaveTeacher} onChange={(event) => setEditedLeaveTeacher(event.target.value)} aria-label={t('attendanceCreateTeacher')} className="w-full rounded-lg border-2 border-slate-400 bg-white px-3 py-2 text-base font-medium text-slate-900">
                                          <option value="">{t('attendanceCreateSelectTeacher')}</option>
                                          {teachers.map((teacher) => <option key={teacher._id} value={teacher._id}>{teacher.name}</option>)}
                                        </select>
                                      )}
                                      <input value={editedLeaveReason} onChange={(event) => setEditedLeaveReason(event.target.value)} maxLength={500} placeholder={t('attendanceCreateLeaveReason')} aria-label={t('attendanceCreateLeaveReason')} className="w-full rounded-lg border-2 border-slate-400 bg-white px-3 py-2 text-base font-medium text-slate-900 placeholder:text-slate-600" />
                                    </div>
                                  )}
                                </td>
                                <td className="whitespace-nowrap px-5 py-3.5">
                                  {isEditing ? (
                                    <div className="flex gap-2">
                                      <button
                                        onClick={() => handleUpdateStatus(student.student?._id)}
                                        disabled={updating}
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-50"
                                      >
                                        <FiCheck aria-hidden="true" />
                                        Kaydi
                                      </button>
                                      <button
                                        onClick={() => setEditingId(null)}
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-200"
                                      >
                                        <FiX aria-hidden="true" />
                                        Jooji
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      onClick={() => {
                                        setEditingId(student.student?._id);
                                        setEditedStatus(student.status);
                                        setEditedLeaveTeacher(student.teacher?._id || (user?.role === 'teacher' ? user.teacherId : ''));
                                        setEditedLeaveReason(student.note || '');
                                      }}
                                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100"
                                    >
                                      <FiEdit2 aria-hidden="true" />
                                      Wax ka beddel
                                    </button>
                                  )}
                                </td>
                                <td className="whitespace-nowrap px-5 py-3.5">
                                  <RecordExportActions
                                    title="Faah-faahinta Xaadiriska"
                                    fileName={`attendance-${student.student?.fullname || 'student'}-${dayjs(selectedDate).format('YYYY-MM-DD')}`}
                                    fields={[
                                      { label: 'Date', value: dayjs(selectedDate).format('YYYY-MM-DD') },
                                      { label: 'Class', value: classDetails?.name || '—' },
                                      { label: 'Student', value: student.student?.fullname || '—' },
                                      { label: 'Status', value: STATUS_STYLES[student.status]?.label || student.status },
                                      { label: 'Note', value: student.note || '—' },
                                    ]}
                                  />
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        {reportMode !== 'class' && (
          <section className="rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-7">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <h2 className="text-2xl font-extrabold text-emerald-950">{t('attendanceReportTitle')}</h2>
                <p className="mt-1 text-base text-slate-700">{t('attendanceReportDescription')}</p>
              </div>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                <p className="mb-2 text-sm font-bold uppercase tracking-wide text-emerald-900">{t('attendanceReportActions')}</p>
                <button type="button" onClick={exportStudentAttendancePdf} disabled={!selectedStudent || !studentDateRange || studentReportLoading || studentReportExporting} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-base font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
                  <FiCalendar aria-hidden="true" />{studentReportExporting ? t('attendanceReportPreparing') : t('attendanceReportExport')}
                </button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="attendance-report-class" className="mb-2 block text-base font-bold text-slate-900">{t('attendanceReportClass')}</label>
                <select id="attendance-report-class" value={studentReportClassId} onChange={(event) => { setStudentReportClassId(event.target.value); setSelectedStudent(''); setStudentDateRange(null); setStudentAttendanceRecords([]); setStudentAttendanceStatistics(null); setStudentReportError(''); setStudentReportPage(1); }} className={inputClass}>
                  <option value="">{t('attendanceReportAllClasses')}</option>
                  {classes.map((cls) => <option key={cls._id} value={cls._id}>{cls.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="attendance-report-student" className="mb-2 block text-base font-bold text-slate-900">{t('attendanceReportStudent')}</label>
                <select id="attendance-report-student" value={selectedStudent} onChange={(event) => { setSelectedStudent(event.target.value); setStudentDateRange(null); setStudentAttendanceRecords([]); setStudentAttendanceStatistics(null); setStudentReportError(''); setStudentReportPage(1); }} className={inputClass}>
                  <option value="">{t('attendanceReportSelectStudent')}</option>
                  {students.filter((student) => !studentReportClassId || String(student.class?._id || student.class) === studentReportClassId).filter((student) => student.isActive !== false).map((student) => <option key={student._id} value={student._id}>{student.fullname}{student.class?.name ? ` — ${student.class.name}` : ''}</option>)}
                </select>
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-slate-50 p-4">
              <DateRangeFilter title={t('attendanceReportPeriod')} onApply={handleStudentRangeApply} disabled={studentReportLoading || !selectedStudent} languageAware />
            </div>
            {studentReportLoading && <p className="mt-5 text-base font-semibold text-emerald-800" role="status">{t('loadingReport')}</p>}
            {studentReportError && <p className="mt-5 rounded-2xl bg-rose-50 px-4 py-3 text-base font-semibold text-rose-700 ring-1 ring-rose-200" role="alert">{t('couldNotLoadReport')}</p>}

            {studentDateRange && selectedStudent && !studentReportLoading && !studentReportError && (
              <div className="mt-6">
                <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                    <p className="text-sm font-bold text-emerald-800">{t('attendanceReportStudentName')}</p>
                    <p className="mt-1 break-words text-3xl font-black leading-tight text-emerald-950 sm:text-4xl">{reportStudent?.fullname || '—'}</p>
                    <p className="mt-1 text-base font-semibold text-emerald-800">{t('attendanceReportClass')}: {reportClassName} · {studentDateRange.label}</p>
                  </div>
                  <p className="text-base font-semibold text-emerald-900">{studentAttendanceRecords.length} {t('records')}</p>
                </div>

                <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-7">
                  {[
                    [t('attendanceReportClassDays'), studentReportSummary.classAttendanceDays],
                    [t('attendanceReportRecorded'), studentReportSummary.recordedStudentDays],
                    [t('attendanceReportUnrecorded'), studentReportSummary.unrecordedStudentDays],
                    [t('attendanceReportPresent'), studentReportSummary.present],
                    [t('attendanceReportLate'), studentReportSummary.late],
                    [t('attendanceReportAbsent'), studentReportSummary.absent],
                    [t('attendanceReportExcused'), studentReportSummary.excused],
                    [t('attendanceReportRate'), `${studentReportSummary.attendanceRate}%`],
                  ].map(([label, value]) => <div key={label} className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 text-sm"><span className="font-medium text-slate-700">{label}</span><div className="mt-1 text-2xl font-extrabold text-emerald-900">{value}</div></div>)}
                </div>
                <p className="mb-5 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">{t('attendanceReportCalendarNote')}</p>

                {studentAttendanceRecords.length === 0 ? (
                  <p className="rounded-2xl border-2 border-dashed border-slate-200 py-10 text-center text-base text-slate-600">{t('attendanceReportNoRecords')}</p>
                ) : (
                  <>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-slate-900">{t('attendanceReportRecords')}</h3>
                      <span className="text-sm text-slate-600">{studentAttendanceRecords.length} {t('records')}</span>
                    </div>
                    <div className="overflow-x-auto rounded-2xl border border-slate-200">
                      <table className="qa-table min-w-full divide-y divide-slate-200">
                        <thead className="bg-emerald-800 text-white"><tr>
                          {[t('attendanceReportNumber'), t('attendanceReportDate'), t('attendanceReportStatus'), t('attendanceReportNote'), t('attendanceReportTeacher')].map((label) => <th key={label} className="whitespace-nowrap px-4 py-3 text-start text-sm font-semibold">{label}</th>)}
                        </tr></thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {visibleStudentAttendanceRecords.map((record, index) => <tr key={`${record._id}-${record.date}`} className={(studentReportPage * 10 - 10 + index) % 2 ? 'bg-slate-50' : 'bg-white'}>
                            <td className="px-4 py-3 text-sm text-slate-500">{(studentReportPage - 1) * 10 + index + 1}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-slate-900">{formatLocalizedDate(record.date, language)}</td>
                            <td className="px-4 py-3"><StatusBadge status={record.status} label={attendanceStatusLabel(record.status)} /></td>
                            <td className="max-w-xs px-4 py-3 text-sm text-slate-700">{record.note || '—'}</td>
                            <td className="px-4 py-3 text-sm text-slate-700">{record.teacher?.name || '—'}</td>
                          </tr>)}
                        </tbody>
                      </table>
                    </div>
                    {studentReportPageCount > 1 && <div className="mt-4 flex items-center justify-end gap-3">
                      <button type="button" disabled={studentReportPage <= 1} onClick={() => setStudentReportPage((page) => Math.max(1, page - 1))} className="rounded-lg border border-slate-400 bg-white px-4 py-2.5 text-base font-bold text-slate-800 disabled:opacity-50">‹ {t('attendanceReportPrevious')}</button>
                      <span className="text-sm font-medium text-slate-600">{studentReportPage} / {studentReportPageCount}</span>
                      <button type="button" disabled={studentReportPage >= studentReportPageCount} onClick={() => setStudentReportPage((page) => Math.min(studentReportPageCount, page + 1))} className="rounded-lg border border-slate-400 bg-white px-4 py-2.5 text-base font-bold text-slate-800 disabled:opacity-50">{t('attendanceReportNext')} ›</button>
                    </div>}
                  </>
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};

export default AttendanceByDate;
