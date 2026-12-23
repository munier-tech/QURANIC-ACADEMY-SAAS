import { useEffect, useState } from 'react'
import { PlusCircle, Loader2, CalendarDays, Users, CheckCircle2, X, ArrowLeft } from 'lucide-react'
import toast from 'react-hot-toast'
import useMonthlyExamStore from '../../store/monthlyExamStore'
import useAuthStore from '../../store/authStore'
import { useTeacherLanguage } from '../../context/TeacherLanguageContext'

const SESSIONS = ['all', 'subax', 'galab', 'fiid']
const ATT = ['Xaadir', 'Maqan', 'Fasax']

const toYmd = (d) => {
  if (!d) return ''
  const dt = new Date(d)
  if (Number.isNaN(dt.getTime())) return ''
  return dt.toISOString().slice(0, 10)
}

const statusKey = (s) =>
  s === 'Dhammaaday' ? 'monthlyExamStatusFinished' : s === 'Socda' ? 'monthlyExamStatusOngoing' : 'monthlyExamStatusUpcoming'

const statusClass = (s) =>
  s === 'Dhammaaday'
    ? 'bg-stone-100 text-stone-600 ring-stone-200'
    : s === 'Socda'
      ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
      : 'bg-amber-50 text-amber-700 ring-amber-200'

const num = (v) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

const pickTawq = (obj) => {
  if (!obj || typeof obj !== 'object') return undefined
  const entry = Object.entries(obj).find(([k]) => k.startsWith('taw'))
  return entry ? entry[1] : undefined
}

const gradeFrom = (grading, r) => {
  if (!grading) return 0
  const part = (m, cfg) => {
    const max = num(cfg?.max) || 1
    const weight = num(cfg?.weight)
    return (num(m) / max) * weight
  }
  const total = part(r.change, grading.change) + part(r.tajweed, grading.tajweed) + part(r.tawaqquf, pickTawq(grading))
  return Math.max(0, Math.min(100, Math.round(total)))
}

export default function MonthlyExams() {
  const { t } = useTeacherLanguage()
  const { user } = useAuthStore()
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin' || user?.role === 'school_owner'
  const { exams, loading, fetchExams, fetchClasses, fetchAcademicYears, fetchGrading, grading, createExam, updateExam, deactivateExam, saving } =
    useMonthlyExamStore()

  const [classes, setClasses] = useState([])
  const [years, setYears] = useState([])
  const [showCreate, setShowCreate] = useState(false)
  const [editing, setEditing] = useState(null)
  const [detailId, setDetailId] = useState(null)

  useEffect(() => {
    fetchExams()
    fetchGrading()
    fetchClasses().then((r) => r.success && setClasses(r.classes))
    fetchAcademicYears().then((r) => r.success && setYears(r.years))
  }, [fetchExams, fetchGrading, fetchClasses, fetchAcademicYears])

  const openExam = (id) => setDetailId(id)

  if (detailId) {
    return <ExamDetail id={detailId} onBack={() => setDetailId(null)} grading={grading} />
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-stone-800">{t('monthlyExams')}</h2>
          <p className="text-sm text-stone-500">{t('monthlyExam')}</p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-900/20 transition hover:brightness-110"
          >
            <PlusCircle className="h-4 w-4" />
            {t('monthlyExamCreate')}
          </button>
        )}
      </div>

      {!grading && (
        <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
          {t('monthlyExamGradingMissing')}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-stone-500">
            <Loader2 className="h-5 w-5 animate-spin" /> {t('loading')}
          </div>
        ) : exams.length === 0 ? (
          <div className="py-16 text-center text-stone-500">{t('monthlyExamNoExams')}</div>
        ) : (
          <table className="qa-table w-full text-sm">
            <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-4 py-3">{t('monthlyExamName')}</th>
                <th className="px-4 py-3">{t('monthlyExamStatus')}</th>
                <th className="px-4 py-3 text-center">{t('monthlyExamClasses')}</th>
                <th className="px-4 py-3 text-center">{t('monthlyExamAssigned')}</th>
                <th className="px-4 py-3 text-center">{t('monthlyExamRegistered')}</th>
                <th className="px-4 py-3 text-center">{t('monthlyExamCompleted')}</th>
                <th className="px-4 py-3 text-right">{t('monthlyExamActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {exams.map((e) => (
                <tr key={e._id} className="hover:bg-stone-50/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-stone-800">{e.name}</p>
                    <p className="text-xs text-stone-500">
                      {toYmd(e.startDate)} → {toYmd(e.endDate)} · {t(`monthlyExamSession${(e.session || 'all')[0].toUpperCase()}${(e.session || 'all').slice(1)}`)}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${statusClass(e.status)}`}>
                      {t(statusKey(e.status))}
                    </span>
                    {!e.isActive && (
                      <span className="ml-2 inline-flex rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-500">
                        {t('monthlyExamInactive')}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">{e.classes?.length || 0}</td>
                  <td className="px-4 py-3 text-center">{e.assignedStudents ?? 0}</td>
                  <td className="px-4 py-3 text-center">{e.registered ?? 0}</td>
                  <td className="px-4 py-3 text-center">{e.completed ?? 0}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => openExam(e._id)}
                        className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                      >
                        {t('monthlyExamView')}
                      </button>
                      {isAdmin && (
                        <button
                          onClick={() => setEditing(e)}
                          className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-100"
                        >
                          {t('edit')}
                        </button>
                      )}
                      {isAdmin && e.isActive && (
                        <button
                          onClick={async () => {
                            if (!window.confirm(t('monthlyExamDeactivate') + '?')) return
                            const r = await deactivateExam(e._id)
                            if (r.success) { toast.success(t('monthlyExamDeactivate')); fetchExams() }
                            else toast.error(r.message)
                          }}
                          className="rounded-lg bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-600 transition hover:bg-stone-200"
                        >
                          {t('monthlyExamDeactivate')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showCreate && (
        <CreateExamModal
          classes={classes}
          years={years}
          saving={saving}
          onClose={() => setShowCreate(false)}
          onSubmit={async (payload) => {
            const r = await createExam(payload)
            if (r.success) { toast.success(t('monthlyExamCreated')); setShowCreate(false); fetchExams() }
            else toast.error(r.message || t('monthlyExamCreateError'))
          }}
        />
      )}

      {editing && (
        <CreateExamModal
          exam={editing}
          classes={classes}
          years={years}
          saving={saving}
          onClose={() => setEditing(null)}
          onSubmit={async (payload) => {
            const r = await updateExam(editing._id, payload)
            if (r.success) { toast.success(t('saveSuccess')); setEditing(null); fetchExams() }
            else toast.error(r.message || t('saveError'))
          }}
        />
      )}
    </div>
  )
}

function CreateExamModal({ exam, classes, years, saving, onClose, onSubmit }) {
  const { t } = useTeacherLanguage()
  const [form, setForm] = useState({
    name: exam?.name || '',
    academicYear: exam?.academicYear?._id || exam?.academicYear || years[0]?._id || '',
    startDate: exam ? toYmd(exam.startDate) : toYmd(new Date()),
    endDate: exam ? toYmd(exam.endDate) : toYmd(new Date()),
    session: exam?.session || 'all',
    classes: exam?.classIds || [],
  })

  useEffect(() => {
    if (!form.academicYear && years.length) {
      setForm((f) => ({ ...f, academicYear: years[0]._id }))
    }
  }, [years, form.academicYear])

  const toggleClass = (id) =>
    setForm((f) => ({
      ...f,
      classes: f.classes.includes(id) ? f.classes.filter((c) => c !== id) : [...f.classes, id],
    }))

  const valid = form.name.trim() && form.academicYear && form.startDate && form.endDate && form.classes.length > 0

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="f-pop max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-stone-800">{t('monthlyExamCreate')}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100" aria-label={t('close')}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <Field label={t('monthlyExamName')}>
            <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label={t('monthlyExamAcademicYear')}>
                <select className={inputCls} value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })}>
                  <option value="">{t('choose')}</option>
                  {years.map((y) => <option key={y._id} value={y._id}>{y.name}</option>)}
                </select>
              </Field>
            </div>
            <Field label={t('monthlyExamSession')}>
              <select className={inputCls} value={form.session} onChange={(e) => setForm({ ...form, session: e.target.value })}>
                {SESSIONS.map((s) => (
                  <option key={s} value={s}>
                    {t(`monthlyExamSession${s[0].toUpperCase()}${s.slice(1)}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('monthlyExamStart')}>
              <input type="date" className={inputCls} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            </Field>
            <Field label={t('monthlyExamEnd')}>
              <input type="date" className={inputCls} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </Field>
          </div>

          <Field label={t('monthlyExamClasses')}>
            <div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto rounded-xl border border-stone-200 p-2">
              {classes.length === 0 && <p className="col-span-2 text-xs text-stone-500">{t('noClassesAvailable')}</p>}
              {classes.map((c) => (
                <label key={c._id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-stone-50">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500"
                    checked={form.classes.includes(c._id)}
                    onChange={() => toggleClass(c._id)}
                  />
                  <span className="truncate text-stone-700">{c.name}</span>
                </label>
              ))}
            </div>
          </Field>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onClose} className="rounded-xl border-2 border-stone-300 px-5 py-2.5 text-sm font-bold text-stone-700 hover:bg-stone-100">
            {t('cancelBtn')}
          </button>
          <button
            disabled={!valid || saving}
            onClick={() => onSubmit(form)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('save')}
          </button>
        </div>
      </div>
    </div>
  )
}

const inputCls =
  'w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:bg-white focus:ring-4 focus:ring-emerald-100'

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-stone-700">{label}</label>
      {children}
    </div>
  )
}

function ExamDetail({ id, onBack, grading }) {
  const { t } = useTeacherLanguage()
  const { current, loading, fetchExam, saveRecord, saving } = useMonthlyExamStore()
  const [draft, setDraft] = useState({})

  useEffect(() => { fetchExam(id) }, [fetchExam, id])

  useEffect(() => {
    if (!current) return
    const d = {}
    current.classes.forEach((cls) => {
      cls.students.forEach(({ student, record }) => {
        d[`${cls.class?._id}:${student._id}`] = {
          attendance: record?.attendance || 'Xaadir',
          change: record?.change ?? '',
          tajweed: record?.tajweed ?? '',
          tawaqquf: record?.tawaqquf ?? '',
        }
      })
    })
    setDraft(d)
  }, [current])

  const setField = (key, field, value) =>
    setDraft((prev) => ({ ...prev, [key]: { ...prev[key], [field]: value } }))

  if (loading || !current) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-stone-500">
        <Loader2 className="h-5 w-5 animate-spin" /> {t('loading')}
      </div>
    )
  }

  const exam = current.exam

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <button onClick={onBack} className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:underline">
        <ArrowLeft className="h-4 w-4" /> {t('back')}
      </button>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
        <div>
          <h2 className="text-xl font-bold text-stone-800">{exam.name}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-stone-500">
            <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{toYmd(exam.startDate)} → {toYmd(exam.endDate)}</span>
            <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{t('monthlyExamRegistered')}: {current.registered}</span>
            <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />{t('monthlyExamCompleted')}: {current.completed}</span>
          </p>
        </div>
        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ${statusClass(exam.status)}`}>
          {t(statusKey(exam.status))}
        </span>
      </div>

      {!grading && (
        <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
          {t('monthlyExamGradingMissing')}
        </div>
      )}

      {current.classes.length === 0 && (
        <div className="rounded-2xl bg-white p-10 text-center text-stone-500 ring-1 ring-stone-200">{t('monthlyExamNoRecords')}</div>
      )}

      <div className="space-y-8">
        {current.classes.map((cls) => (
          <div key={cls.class?._id} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
            <div className="flex items-center justify-between bg-stone-50 px-4 py-3">
              <h3 className="font-bold text-stone-800">{cls.class?.name}</h3>
              <span className="text-xs text-stone-500">{cls.students.length} {t('students')}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="qa-table w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="px-4 py-2">{t('monthlyExamStudent')}</th>
                    <th className="px-2 py-2">{t('monthlyExamAttendance')}</th>
                    <th className="px-2 py-2 w-24">{t('monthlyExamChange')}</th>
                    <th className="px-2 py-2 w-24">{t('monthlyExamTajweed')}</th>
                    <th className="px-2 py-2 w-24">{t('monthlyExamTawaqquf')}</th>
                    <th className="px-2 py-2 w-20 text-center">{t('monthlyExamGrade')}</th>
                    <th className="px-4 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {cls.students.map(({ student }) => {
                    const key = `${cls.class?._id}:${student._id}`
                    const row = draft[key] || { attendance: 'Xaadir', change: '', tajweed: '', tawaqquf: '' }
                    const preview = gradeFrom(grading, row)
                    return (
                      <tr key={student._id} className="hover:bg-stone-50/50">
                        <td className="px-4 py-2">
                          <p className="font-medium text-stone-800">{student.fullname}</p>
                          <p className="text-xs text-stone-500">{student.studentId}</p>
                        </td>
                        <td className="px-2 py-2">
                          <select
                            className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs"
                            value={row.attendance}
                            onChange={(e) => setField(key, 'attendance', e.target.value)}
                          >
                            {ATT.map((a) => (
                              <option key={a} value={a}>
                                {a === 'Xaadir' ? t('monthlyExamPresent') : a === 'Maqan' ? t('monthlyExamAbsent') : t('monthlyExamExcused')}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min="0"
                            max={grading?.change?.max ?? 100}
                            className="w-20 rounded-lg border border-stone-300 px-2 py-1 text-xs"
                            value={row.change}
                            onChange={(e) => setField(key, 'change', e.target.value)}
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min="0"
                            max={grading?.tajweed?.max ?? 100}
                            className="w-20 rounded-lg border border-stone-300 px-2 py-1 text-xs"
                            value={row.tajweed}
                            onChange={(e) => setField(key, 'tajweed', e.target.value)}
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min="0"
                            max={grading?.tawaqquf?.max ?? 100}
                            className="w-20 rounded-lg border border-stone-300 px-2 py-1 text-xs"
                            value={row.tawaqquf}
                            onChange={(e) => setField(key, 'tawaqquf', e.target.value)}
                          />
                        </td>
                        <td className="px-2 py-2 text-center font-semibold text-emerald-700">{grading ? preview : '—'}</td>
                        <td className="px-4 py-2 text-right">
                          <button
                            disabled={!grading || saving}
                            onClick={async () => {
                              const r = await saveRecord(id, {
                                student: student._id,
                                date: toYmd(new Date()),
                                attendance: row.attendance,
                                change: Number(row.change) || 0,
                                tajweed: Number(row.tajweed) || 0,
                                tawaqquf: Number(row.tawaqquf) || 0,
                              })
                              if (r.success) toast.success(t('monthlyExamRecordSaved'))
                              else toast.error(r.message || t('monthlyExamRecordError'))
                            }}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {t('monthlyExamSaveRecord')}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}