import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Save, Upload, ArrowLeft, ClipboardList, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import useExamModuleStore from '../../store/examModuleStore';
import useClassesStore from '../../store/classesStore';
import useAuthStore from '../../store/authStore';
import { useFocusRefresh } from '../../utils/useFocusRefresh';

const cardCls = 'rounded-2xl bg-white shadow-sm ring-1 ring-emerald-200';
const inputCls =
  'w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-4 py-2.5 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25';
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900';
const thCls = 'whitespace-nowrap px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-emerald-950';
const tdCls = 'whitespace-nowrap px-4 py-3 text-sm font-medium text-emerald-900';

export default function MarksEntry() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTeacherLanguage();
  const { user } = useAuthStore();
  const base = user?.role === 'teacher' ? '/teacher/exams' : '/exams';
  const { fetchExam, fetchResults, saveResults, publishExam, saving } = useExamModuleStore();
  const { classes, fetchClasses, getClassStudents } = useClassesStore();

  const [exam, setExam] = useState(null);
  const [classId, setClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [rows, setRows] = useState({});
  const [maxMarks, setMaxMarks] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const examRef = useRef(null);
  examRef.current = exam;

  useEffect(() => {
    (async () => {
      const ex = await fetchExam(id);
      setExam(ex);
      fetchClasses();
      const first = ex?.classes?.[0]?._id || ex?.classes?.[0] || ex?.class?._id || ex?.class || '';

      setClassId(String(first));
      setLoading(false);
    })();
  }, [id, fetchExam, fetchClasses]);

  const assignedClasses = useMemo(() => {
    const ids = exam?.classes?.length ? exam.classes.map((c) => String(c?._id ?? c)) : (exam?.class ? [String(exam.class?._id ?? exam.class)] : []);

    if (ids.length) return ids;
    // Legacy exams created before class assignment: allow any class.
    return classes.map((c) => String(c._id));
  }, [exam, classes]);

  useEffect(() => {
    if (!classId && assignedClasses.length) setClassId(assignedClasses[0]);
  }, [classId, assignedClasses]);

  useEffect(() => {
    if (!classId || !id) return;
    let cancelled = false;
    setStudentsLoading(true);
    setStudents([]);
    setRows({});
    (async () => {
      const res = await getClassStudents(classId);
      if (cancelled) return;
      const list = (res?.students || []).filter((s) => s.isActive !== false);
      setStudents(list);
      setStudentsLoading(false);

      const data = await fetchResults(id, classId);
      if (cancelled) return;
      if (!data) return;
      setMaxMarks(data.maxMarks ?? examRef.current?.totalMarks ?? null);
      const map = {};
      (data.results || []).forEach((r) => {
        map[String(r.student?._id || r.student)] = {
          marks: r.marks ?? '',
          status: r.status || 'present',
          notes: r.notes || '',
        };
      });
      setRows(map);
    })();
    return () => { cancelled = true; };
  }, [classId, id, refreshKey]);

  const rowsAreDirty = Object.values(rows).some(
    (row) => (row.marks !== '' && row.marks !== null && row.marks !== undefined) || row.status !== 'present' || row.notes,
  );
  useFocusRefresh(() => setRefreshKey((key) => key + 1), () => !rowsAreDirty);

  const setRow = (sid, key, value) =>
    setRows((prev) => {
      const current = prev[sid] || { marks: '', status: 'present', notes: '' };
      return { ...prev, [sid]: { ...current, [key]: value } };
    });

  const entered = students.filter((s) => {
    const r = rows[String(s._id)];
    if (!r) return false;
    if (r.status !== 'present') return true;
    return r.marks !== '' && r.marks !== null && r.marks !== undefined;
  }).length;
  const incomplete = students.length - entered;

  const save = async () => {
    const payload = students.map((s) => {
      const r = rows[String(s._id)] || {};
      return {
        student: s._id,
        marks: r.status === 'present' && r.marks !== '' ? Number(r.marks) : null,
        status: r.status || 'present',
        notes: r.notes || '',
      };
    });
    const res = await saveResults(id, classId, payload);
    if (res.success) setMaxMarks(res.maxMarks ?? maxMarks);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white p-6">
        <div className={`${cardCls} mx-auto max-w-6xl px-6 py-14 text-center`}>
          <div className="mx-auto flex max-w-xs flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-300 border-t-emerald-700" />
            <span className="text-sm font-medium text-emerald-900">{t('loading') || '...'}</span>
          </div>
        </div>
      </div>
    );
  }
  if (!exam) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white p-6">
        <div className={`${cardCls} mx-auto max-w-6xl px-6 py-14 text-center`}>
          <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
              <AlertCircle className="h-7 w-7" />
            </div>
            <p className="text-lg font-bold text-emerald-950">{t('noResults')}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white">
      <div className="mx-auto w-full max-w-6xl px-3 py-6 sm:px-6">

        {/* Back link */}
        <button
          onClick={() => navigate(base)}
          className="mb-4 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-bold text-emerald-800 transition hover:bg-emerald-100 hover:text-emerald-950"
        >
          <ArrowLeft className="h-4 w-4" /> {t('examsList')}
        </button>

        {/* Header card */}
        <header className={`${cardCls} mb-5 p-5`}>
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-md shadow-emerald-700/25">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-emerald-950">{exam.displayName || exam.name || t('exam')}</h1>
              <p className="text-xs font-medium text-emerald-800">{t('marksEntry') || 'Marks Entry'}</p>
            </div>
          </div>

          {/* Meta grid */}
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
            {[
              [t('subject'), exam.subjectId?.name || '—'],
              [t('academicYear'), exam.academicYear || '—'],
              [t('term'), exam.termName || exam.term?.name || '—'],
              [t('date'), exam.date ? new Date(exam.date).toLocaleDateString() : '—'],
              [t('examType'), t(`type${(exam.type || 'written').charAt(0).toUpperCase() + (exam.type || 'written').slice(1)}`) || exam.type],
              [t('maxGrade'), maxMarks ?? exam.totalMarks ?? '—'],
            ].map(([label, value], i) => (
              <div key={i}>
                <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">{label}</p>
                <p className="font-bold text-emerald-950">{value}</p>
              </div>
            ))}
          </div>

          {/* Actions row */}
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div className="min-w-[220px]">
              <label className={labelCls}>{t('class')}</label>
              <select className={inputCls} value={classId} onChange={(e) => setClassId(e.target.value)}>
                {assignedClasses.length === 0 && <option value="">{t('noResults')}</option>}
                {assignedClasses.map((cid) => (
                  <option key={cid} value={cid}>
                    {classes.find((c) => String(c._id) === String(cid))?.name || cid}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setRefreshKey((key) => key + 1)}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              <RefreshCw className="h-4 w-4" /> {t('refresh')}
            </button>
            <button
              onClick={save}
              disabled={saving || !classId}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900 disabled:from-emerald-300 disabled:to-emerald-300"
            >
              <Save className="h-4 w-4" /> {t('save')}
            </button>
            <button
              onClick={() => publishExam(id, true)}
              disabled={incomplete > 0 || students.length === 0 || exam.published}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-700 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-700 hover:to-emerald-800 disabled:from-emerald-300 disabled:to-emerald-300"
            >
              <Upload className="h-4 w-4" /> {exam.published ? t('published') : t('publishAction')}
            </button>

            {/* Progress pill */}
            <div className="ml-auto flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                {t('withResults')}: {entered}/{students.length}
              </span>
              <span className="h-3 w-px bg-emerald-300" />
              <span className="inline-flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                {t('fail')}: {incomplete}
              </span>
            </div>
          </div>
        </header>

        {/* Table card */}
        <section className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="qa-table w-full">
              <thead className="bg-emerald-100/70">
                <tr>
                  <th className={thCls}>{t('no')}</th>
                  <th className={thCls}>{t('student')}</th>
                  <th className={thCls}>{t('studentId')}</th>
                  <th className={thCls}>{t('darajada')}</th>
                  <th className={thCls}>{t('status')}</th>
                  <th className={thCls}>{t('notes')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100 bg-white">
                {studentsLoading ? (
                  <tr>
                    <td colSpan="6" className="px-4 py-10 text-center">
                      <div className="mx-auto flex max-w-xs flex-col items-center gap-3">
                        <div className="h-6 w-6 animate-spin rounded-full border-2 border-emerald-300 border-t-emerald-700" />
                        <span className="text-sm font-medium text-emerald-900">{t('loading') || '...'}</span>
                      </div>
                    </td>
                  </tr>
                ) : students.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-4 py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                          <ClipboardList className="h-7 w-7" />
                        </div>
                        <p className="text-sm font-medium text-emerald-900">{t('noResults')}</p>
                      </div>
                    </td>
                  </tr>
                ) : students.map((s, idx) => {
                  const r = rows[String(s._id)] || { marks: '', status: 'present', notes: '' };
                  return (
                    <tr key={s._id} className="transition hover:bg-emerald-50/70">
                      <td className={tdCls}>{idx + 1}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-emerald-950">{s.fullname}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-emerald-900/80">{s.studentId || '—'}</td>
                      <td className={tdCls}>
                        <input
                          type="number"
                          min="0"
                          max={maxMarks ?? ''}
                          value={r.marks}
                          disabled={r.status !== 'present'}
                          onChange={(e) => setRow(String(s._id), 'marks', e.target.value)}
                          className="w-24 rounded-lg border border-emerald-300 bg-emerald-50/40 px-2.5 py-1.5 text-sm font-bold text-emerald-950 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25 disabled:cursor-not-allowed disabled:bg-emerald-50 disabled:text-emerald-400"
                        />
                      </td>
                      <td className={tdCls}>
                        <select
                          value={r.status}
                          onChange={(e) => setRow(String(s._id), 'status', e.target.value)}
                          className="rounded-lg border border-emerald-300 bg-emerald-50/40 px-2.5 py-1.5 text-sm font-semibold text-emerald-950 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25"
                        >
                          <option value="present">{t('withResults')}</option>
                          <option value="absent">{t('absent')}</option>
                           <option value="excused">{t('excused')}</option>
                        </select>
                      </td>
                      <td className={tdCls}>
                        <input
                          value={r.notes}
                          onChange={(e) => setRow(String(s._id), 'notes', e.target.value)}
                          className="w-full min-w-[160px] rounded-lg border border-emerald-300 bg-emerald-50/40 px-2.5 py-1.5 text-sm font-medium text-emerald-950 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}