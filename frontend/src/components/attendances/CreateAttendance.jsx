import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiCalendar, FiCheck, FiX, FiClock, FiUsers, FiBookOpen, FiCheckCircle, FiRefreshCw, FiUser } from 'react-icons/fi';
import { format } from 'date-fns';
import useClassesStore from '../../store/classesStore';
import useStudentsStore from '../../store/studentsStore';
import useAttendanceStore from '../../store/attendanceStore';
import useTeachersStore from '../../store/teachersStore';
import useAuthStore from '../../store/authStore';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { toast } from 'react-hot-toast';
import { guardHoliday } from '../../utils/holidayGuard';
import { useFocusRefresh } from '../../utils/useFocusRefresh';

const SAVE_TOAST_ID = 'attendance-create-form';

// Full class strings so Tailwind can detect them at build time.
const STATUS_OPTIONS = [
  {
    key: 'present',
    labelKey: 'attendanceCreatePresent',
    Icon: FiCheck,
    active: 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30',
    row: 'border-l-emerald-500',
    stat: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
  {
    key: 'absent',
    labelKey: 'attendanceCreateAbsent',
    Icon: FiX,
    active: 'bg-rose-500 text-white shadow-md shadow-rose-500/30',
    row: 'border-l-rose-500',
    stat: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
  {
    key: 'late',
    labelKey: 'attendanceCreateLate',
    Icon: FiClock,
    active: 'bg-amber-400 text-amber-950 shadow-md shadow-amber-400/40',
    row: 'border-l-amber-400',
    stat: 'bg-amber-50 text-amber-700 ring-amber-200',
  },
  {
    key: 'excused',
    labelKey: 'attendanceCreateExcused',
    Icon: FiCalendar,
    active: 'bg-teal-500 text-white shadow-md shadow-teal-500/30',
    row: 'border-l-teal-500',
    stat: 'bg-teal-50 text-teal-700 ring-teal-200',
  },
];

const getInitials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

const CreateAttendance = () => {
  const { t, language } = useTeacherLanguage();
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Using stores
  const { classes, fetchClasses } = useClassesStore();
  const { fetchStudentsByClass } = useStudentsStore();
  const { teachers, fetchTeachers } = useTeachersStore();
  const { user } = useAuthStore();
  const { createAttendance, recordIndividualAttendance, creating } = useAttendanceStore();
  const [individual, setIndividual] = useState({ studentId: '', date: '', status: 'present', note: '' });
  const defaultTeacherId = user?.role === 'teacher' ? user.teacherId || '' : '';

  useEffect(() => {
    fetchClasses();
    if (user?.role !== 'teacher') fetchTeachers();
  }, [fetchClasses, fetchTeachers, user?.role]);

  useEffect(() => {
    if (selectedClassId) {
      let active = true;
      setAttendanceRecords([]);
      setLoadingStudents(true);
      fetchStudentsByClass(selectedClassId).then((result) => {
        if (!active) return;
        setLoadingStudents(false);
        if (!result?.success) return;
        setAttendanceRecords((result.students || []).filter((s) => s.isActive !== false).map((student) => ({
          student: student._id,
          status: 'present',
          name: student.fullname,
          age: student.age,
          gender: student.gender,
          teacher: '',
          note: '',
        })));
      }).catch(() => {
        if (active) setLoadingStudents(false);
      });
      return () => { active = false; };
    } else {
      setAttendanceRecords([]);
      setLoadingStudents(false);
    }
  }, [selectedClassId, fetchStudentsByClass, refreshKey]);

  const rosterIsDirty = attendanceRecords.some(
    (record) => record.status !== 'present' || record.teacher || record.note,
  );
  useFocusRefresh(() => setRefreshKey((key) => key + 1), () => !rosterIsDirty);

  const handleStatusChange = (studentId, status) => {
    setAttendanceRecords((prev) =>
      prev.map((record) => record.student !== studentId ? record : status === 'excused'
        ? { ...record, status, teacher: record.teacher || defaultTeacherId, note: record.note || '' }
        : { ...record, status, teacher: '', note: '' })
    );
  };

  const handleMarkAll = (status) => {
    setAttendanceRecords((prev) => prev.map((record) => status === 'excused'
      ? { ...record, status, teacher: record.teacher || defaultTeacherId }
      : { ...record, status, teacher: '', note: '' }));
  };

  const handleDateChange = (e) => {
    if (!e.target.value) return;
    setSelectedDate(new Date(`${e.target.value}T00:00:00`));
  };

  const handleSubmit = async () => {
    if (!selectedClassId || !selectedDate || attendanceRecords.length === 0) {
      toast.error(t('attendanceCreateRequired'));
      return;
    }
    if (attendanceRecords.some((record) => record.status === 'excused' && !record.teacher && !defaultTeacherId)) {
      toast.error(t('attendanceCreateTeacherRequired'));
      return;
    }

    // Central holiday check (madrasa / class / Thursday-Friday weekly rule).
    const proceed = await guardHoliday({ date: format(selectedDate, 'yyyy-MM-dd'), classId: selectedClassId });
    if (!proceed) return;

    try {
      toast.loading(t('attendanceCreateSaving'), { id: SAVE_TOAST_ID });
      const attendanceData = {
        classId: selectedClassId,
        date: format(selectedDate, 'yyyy-MM-dd'),
        students: attendanceRecords.map(({ student, status, note, teacher }) => ({
          student,
          status,
          note: status === 'excused' ? note : '',
          ...(status === 'excused' ? { teacher: defaultTeacherId || teacher } : {}),
        })),
      };

      const result = await createAttendance(attendanceData);
      toast.dismiss(SAVE_TOAST_ID);

      if (result.success) {
        toast.success(t('attendanceCreateSuccess'));
        // Reset form
        setSelectedClassId('');
        setSelectedDate(new Date());
        setAttendanceRecords([]);
      } else if (!result.duplicate) {
        toast.error(t('attendanceCreateError'));
      }
    } catch {
      toast.dismiss(SAVE_TOAST_ID);
      toast.error(t('attendanceCreateError'));
    }
  };

  const submitIndividual = async () => {
    if (!selectedClassId) return;
    if (!individual.studentId) {
      toast.error(t('attendanceIndividualStudent') + ' *');
      return;
    }
    const date = individual.date || format(selectedDate, 'yyyy-MM-dd');
    const proceed = await guardHoliday({ date, classId: selectedClassId });
    if (!proceed) return;

    const result = await recordIndividualAttendance({
      classId: selectedClassId,
      date,
      studentId: individual.studentId,
      status: individual.status,
      note: individual.status === 'excused' ? individual.note : '',
    });
    if (result.success) {
      setIndividual({ studentId: '', date: '', status: 'present', note: '' });
      setRefreshKey((key) => key + 1);
    }
  };

  const getGenderTranslation = (gender) => gender === 'male' ? t('male') : t('female');

  const counts = STATUS_OPTIONS.reduce((acc, { key }) => {
    acc[key] = attendanceRecords.filter((r) => r.status === key).length;
    return acc;
  }, {});

  const hasStudents = attendanceRecords.length > 0;

  return (
    // Full width: no container / mx-auto, so the page runs edge to edge.
    <div className="w-full min-h-screen bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate mx-3 mt-3 w-auto overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-4 py-4 text-white shadow-lg sm:mx-5 sm:px-6 lg:mx-8 lg:px-8">
        <div className="pointer-events-none absolute -left-24 -top-24 h-56 w-56 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-56 w-56 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)',
            backgroundSize: '22px 22px',
          }}
          aria-hidden="true"
        />

        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between"
        >
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-14 sm:w-14">
              <FiCheckCircle className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">{t('attendanceCreateTitle')}</h1>
          </div>

          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold ring-1 ring-white/25 backdrop-blur">
            <FiCalendar aria-hidden="true" />
            {new Intl.DateTimeFormat(language === 'ar' ? 'ar' : language === 'so' ? 'so-SO' : 'en-US', { day: '2-digit', month: 'short', year: 'numeric' }).format(selectedDate)}
          </span>
        </motion.div>
      </header>

      <main className={`w-full px-3 sm:px-5 lg:px-8 ${user?.role === 'teacher' ? 'pb-44' : 'pb-28'}`}>
        {/* Filters card overlaps the hero */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="-mt-5 rounded-3xl bg-white p-5 shadow-xl ring-1 ring-slate-200 sm:-mt-6 sm:p-7"
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="attendance-class" className="mb-2 block text-sm font-semibold text-slate-700">
                {t('attendanceCreateClass')}
              </label>
              <div className="relative">
                <FiBookOpen className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
                <select
                  id="attendance-class"
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-11 pr-4 text-base font-medium text-slate-900 transition focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-100"
                >
                  <option value="">{t('attendanceCreateClass')}</option>
                  {classes.map((cls) => (
                    <option key={cls._id} value={cls._id}>
                      {cls.name} ({cls.level})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setRefreshKey((key) => key + 1)}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50"
              >
                <FiRefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> {t('refresh')}
              </button>
            </div>

            <div>
              <label htmlFor="attendance-date" className="mb-2 block text-sm font-semibold text-slate-700">
                {t('attendanceCreateDate')}
              </label>
              <div className="relative">
                <FiCalendar className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
                <input
                  id="attendance-date"
                  type="date"
                  value={format(selectedDate, 'yyyy-MM-dd')}
                  onChange={handleDateChange}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-11 pr-4 text-base font-medium text-slate-900 transition focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-100"
                />
              </div>
            </div>
          </div>
        </motion.section>

        {/* Empty states */}
        {!selectedClassId && classes.length === 0 && (
          <div className="mt-8 rounded-3xl border-2 border-dashed border-slate-300 py-14 text-center text-slate-500">
            {t('attendanceCreateNoClasses')}
          </div>
        )}

        {!selectedClassId && classes.length > 0 && (
          <div className="mt-8 flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-emerald-200 bg-emerald-50/50 py-14 text-center text-emerald-700">
            <FiUsers className="h-10 w-10" aria-hidden="true" />
            <p className="text-lg font-semibold">{t('attendanceCreateChooseClassHint')}</p>
          </div>
        )}

        {selectedClassId && !loadingStudents && attendanceRecords.length === 0 && (
          <div className="mt-8 rounded-3xl border-2 border-dashed border-slate-300 py-14 text-center text-slate-500">
            {t('attendanceCreateNoStudents')}
          </div>
        )}

        {/* Individual (make-up) attendance */}
        {selectedClassId && !loadingStudents && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 rounded-3xl border border-emerald-200 bg-emerald-50/40 p-5"
          >
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-emerald-900">
              <FiUser className="h-5 w-5" aria-hidden="true" />
              {t('attendanceIndividualTitle')}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-sm font-semibold text-slate-700">
                {t('attendanceIndividualStudent')}
                <select
                  value={individual.studentId}
                  onChange={(e) => setIndividual((current) => ({ ...current, studentId: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
                >
                  <option value="">{t('attendanceIndividualStudent')}</option>
                  {attendanceRecords.map((record) => (
                    <option key={record.student} value={record.student}>{record.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">
                {t('attendanceCreateDate')}
                <input
                  type="date"
                  value={individual.date || format(selectedDate, 'yyyy-MM-dd')}
                  onChange={(e) => setIndividual((current) => ({ ...current, date: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
                />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                {t('status')}
                <select
                  value={individual.status}
                  onChange={(e) => setIndividual((current) => ({ ...current, status: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.key} value={option.key}>{t(option.labelKey)}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">
                {t('attendanceCreateLeaveReason')}
                <input
                  type="text"
                  maxLength={500}
                  value={individual.note}
                  onChange={(e) => setIndividual((current) => ({ ...current, note: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={submitIndividual}
              disabled={creating || attendanceRecords.length === 0}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-50"
            >
              <FiCheckCircle aria-hidden="true" />
              {t('attendanceIndividualAdd')}
            </button>
          </motion.section>
        )}

        {/* Students */}
        {hasStudents && (
          <section className="mt-8">
            {/* Summary + quick action */}
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-sm font-bold text-white">
                <FiUsers aria-hidden="true" />
                {attendanceRecords.length} {t('attendanceCreateStudents')}
              </span>
              {STATUS_OPTIONS.map(({ key, labelKey, Icon, stat }) => (
                <span
                  key={key}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold ring-1 ${stat}`}
                >
                  <Icon aria-hidden="true" />
                  {t(labelKey)}: {counts[key]}
                </span>
              ))}
              <button
                type="button"
                onClick={() => handleMarkAll('present')}
                className="ml-auto inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-300 transition hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <FiCheck aria-hidden="true" />
                {t('attendanceCreateMarkAllPresent')}
              </button>
            </div>

            {/* Column labels (desktop only) */}
            <div className="hidden px-5 pb-2 text-sm font-semibold text-slate-500 lg:grid lg:grid-cols-[minmax(0,2fr)_6rem_8rem_minmax(0,3fr)] lg:gap-4">
              <span>{t('attendanceCreateStudentName')}</span>
              <span>{t('attendanceCreateAge')}</span>
              <span>{t('attendanceCreateGender')}</span>
              <span>{t('attendanceCreateStatus')}</span>
            </div>

            <ul className="space-y-3">
              {attendanceRecords.map((record, index) => {
                const current = STATUS_OPTIONS.find((s) => s.key === record.status);
                return (
                  <motion.li
                    key={record.student}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(index, 10) * 0.03 }}
                    className={`grid grid-cols-1 items-center gap-3 rounded-2xl border-l-4 bg-white p-4 shadow-sm ring-1 ring-slate-200 transition-colors lg:grid-cols-[minmax(0,2fr)_6rem_8rem_minmax(0,3fr)] lg:gap-4 lg:px-5 ${current?.row ?? ''}`}
                  >
                    {/* Name */}
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-sm font-bold text-white">
                        {getInitials(record.name)}
                      </span>
                      <span className="truncate text-base font-bold text-slate-900">{record.name}</span>
                    </div>

                    {/* Age + gender (inline on mobile) */}
                    <div className="flex items-center gap-2 text-sm text-slate-600 lg:contents">
                      <span className="lg:block">
                        <span className="font-semibold text-slate-600 lg:hidden">{t('attendanceCreateAge')}: </span>
                        {record.age}
                      </span>
                      <span>
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
                            record.gender === 'male' ? 'bg-teal-50 text-teal-700' : 'bg-pink-50 text-pink-700'
                          }`}
                        >
                          {getGenderTranslation(record.gender)}
                        </span>
                      </span>
                    </div>

                    {/* Status buttons */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label={`${t('attendanceCreateStatus')}: ${record.name}`}>
                      {STATUS_OPTIONS.map(({ key, labelKey, Icon, active }) => {
                        const isActive = record.status === key;
                        return (
                          <motion.button
                            key={key}
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={() => handleStatusChange(record.student, key)}
                            aria-pressed={isActive}
                            className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                              isActive ? active : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            <Icon aria-hidden="true" /> {t(labelKey)}
                          </motion.button>
                        );
                      })}
                    </div>

                    {record.status === 'excused' && (
                      <div className="grid gap-3 rounded-xl border border-teal-200 bg-teal-50 p-3 sm:grid-cols-2 lg:col-span-4">
                        <div>
                          <label htmlFor={`attendance-leave-teacher-${record.student}`} className="mb-1.5 block text-sm font-semibold text-slate-800">
                            {t('attendanceCreateTeacher')} <span className="text-rose-600">*</span>
                          </label>
                          {user?.role === 'teacher' ? (
                            <input
                              id={`attendance-leave-teacher-${record.student}`}
                              value={teachers.find((teacher) => teacher._id === defaultTeacherId)?.name || user.username || ''}
                              readOnly
                              required
                              aria-label={t('attendanceCreateTeacher')}
                              className="w-full rounded-lg border border-slate-300 bg-slate-100 px-3 py-2.5 text-base text-slate-800"
                            />
                          ) : (
                            <select
                              id={`attendance-leave-teacher-${record.student}`}
                              required
                              value={record.teacher || ''}
                              onChange={(event) => setAttendanceRecords((current) => current.map((item) => item.student === record.student ? { ...item, teacher: event.target.value } : item))}
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900"
                            >
                              <option value="">{t('attendanceCreateSelectTeacher')}</option>
                              {teachers.map((teacher) => <option key={teacher._id} value={teacher._id}>{teacher.name}</option>)}
                            </select>
                          )}
                        </div>
                        <div>
                          <label htmlFor={`attendance-leave-reason-${record.student}`} className="mb-1.5 block text-sm font-semibold text-slate-800">{t('attendanceCreateLeaveReason')}</label>
                          <input
                            id={`attendance-leave-reason-${record.student}`}
                            type="text"
                            maxLength={500}
                            value={record.note || ''}
                            onChange={(event) => setAttendanceRecords((current) => current.map((item) => item.student === record.student ? { ...item, note: event.target.value } : item))}
                            placeholder={t('attendanceCreateLeaveReasonPlaceholder')}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-500"
                          />
                        </div>
                      </div>
                    )}
                  </motion.li>
                );
              })}
            </ul>
          </section>
        )}
      </main>

      {/* Sticky submit bar */}
      {hasStudents && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          className={`fixed inset-x-0 z-30 border-t border-slate-200 bg-white/90 px-3 py-3 backdrop-blur sm:px-5 lg:bottom-0 lg:z-20 lg:px-8 ${
            user?.role === 'teacher' ? 'bottom-[calc(5.25rem+env(safe-area-inset-bottom))]' : 'bottom-0'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="hidden text-sm font-semibold text-slate-600 sm:block">
              {counts.present} / {attendanceRecords.length} {t('attendanceCreatePresent')}
            </p>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={handleSubmit}
              disabled={creating}
              className={`flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:opacity-60 sm:w-auto ${
                creating ? 'cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              {creating ? (
                <>
                  <svg className="h-5 w-5 animate-spin text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  {t('attendanceCreateSaving')}
                </>
              ) : (
                <>
                  <FiCheckCircle aria-hidden="true" />
                  {t('attendanceCreateSubmit')}
                </>
              )}
            </motion.button>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default CreateAttendance;
