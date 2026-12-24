import { useEffect, useState } from 'react'
import { PlusCircle, Loader2, CalendarDays, Users, CheckCircle2, X, ArrowLeft } from 'lucide-react'
import toast from 'react-hot-toast'
import useMonthlyExamStore from '../../store/monthlyExamStore'
import useAuthStore from '../../store/authStore'
import { useTeacherLanguage } from '../../context/TeacherLanguageContext'
import { translateError } from '../../utils/saveToast'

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

const inputCls =
  'w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm'

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6'

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</label>
      {children}
    </div>
  )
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
    <div className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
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

        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
              <CalendarDays className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                {t('monthlyExams')}
              </h1>
              <p className="mt-2 max-w-2xl text-base text-emerald-100 sm:text-lg">
                {t('monthlyExam')}
              </p>
            </div>
          </div>
          {isAdmin && (
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white/15 px-6 text-sm font-semibold ring-1 ring-white/30 backdrop-blur transition hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white md:w-auto"
            >
              <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('monthlyExamCreate')}
            </button>
          )}
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        {/* Floating table card overlapping the hero */}
        <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
          {!grading && (
            <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
              {t('monthlyExamGradingMissing')}
            </div>
          )}

          <div className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-slate-500" role="status">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> {t('loading')}
              </div>
            ) : exams.length === 0 ? (
              <div className="py-16 text-center text-slate-500">{t('monthlyExamNoExams')}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="qa-table w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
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
                  <tbody className="divide-y divide-slate-100">
                    {exams.map((e) => (
                      <tr key={e._id} className="hover:bg-emerald-50/40">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{e.name}</p>
                          <p className="text-xs text-slate-500">
                            {toYmd(e.startDate)} → {toYmd(e.endDate)} · {t(`monthlyExamSession${(e.session || 'all')[0].toUpperCase()}${(e.session || 'all').slice(1)}`)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${statusClass(e.status)}`}>
                            {t(statusKey(e.status))}
                          </span>
                          {!e.isActive && (
                            <span className="ml-2 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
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
                              className="min-h-[40px] rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                            >
                              {t('monthlyExamView')}
                            </button>
                            {isAdmin && (
                              <button
                                onClick={() => setEditing(e)}
                                className="min-h-[40px] rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-100"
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
                                  else toast.error(translateError(r.code, r.message))
                                }}
                                className="min-h-[40px] rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-200"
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
              </div>
            )}
          </div>
        </section>
      </main>

      {showCreate && (
        <CreateExamModal
          classes={classes}
          years={years}
          saving={saving}
          onClose={() => setShowCreate(false)}
          onSubmit={async (payload) => {
            const r = await createExam(payload)
            if (r.success) { toast.success(t('monthlyExamCreated')); setShowCreate(false); fetchExams() }
            else toast.error(translateError(r.code, r.message || t('monthlyExamCreateError')))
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
            else toast.error(translateError(r.code, r.message || t('saveError')))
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-gradient-to-r from-emerald-700 to-amber-600 px-5 py-4 text-white">
          <h3 className="text-lg font-bold">{t('monthlyExamCreate')}</h3>
          <button
            onClick={onClose}
            className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-white/15"
            aria-label={t('close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-4 sm:p-6">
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
            <div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-2">
              {classes.length === 0 && <p className="col-span-2 text-xs text-slate-500">{t('noClassesAvailable')}</p>}
              {classes.map((c) => (
                <label key={c._id} className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-sm hover:bg-emerald-50">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    checked={form.classes.includes(c._id)}
                    onChange={() => toggleClass(c._id)}
                  />
                  <span className="truncate text-slate-700">{c.name}</span>
                </label>
              ))}
            </div>
          </Field>
        </div>

        {/* Footer */}
        <div className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-slate-50 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex sm:justify-end sm:gap-3 sm:px-6">
          <button
            onClick={onClose}
            className="min-h-[48px] rounded-2xl bg-slate-200 px-6 font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400"
          >
            {t('cancelBtn')}
          </button>
          <button
            disabled={!valid || saving}
            onClick={() => onSubmit(form)}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('save')}
          </button>
        </div>
      </div>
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
      <div className="flex min-h-screen items-center justify-center gap-2 bg-slate-50 text-slate-500" role="status">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> {t('loading')}
      </div>
    )
  }

  const exam = current.exam

  return (
    <div className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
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

        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur transition hover:bg-white/25"
              aria-label={t('back')}
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
                {exam.name}
              </h1>
              <p className="mt-2 flex flex-wrap items-center gap-3 text-xs text-emerald-100 sm:text-sm">
                <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{toYmd(exam.startDate)} → {toYmd(exam.endDate)}</span>
                <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{t('monthlyExamRegistered')}: {current.registered}</span>
                <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />{t('monthlyExamCompleted')}: {current.completed}</span>
              </p>
            </div>
          </div>
          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ${statusClass(exam.status)}`}>
            {t(statusKey(exam.status))}
          </span>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
          {!grading && (
            <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
              {t('monthlyExamGradingMissing')}
            </div>
          )}

          {current.classes.length === 0 && (
            <div className="rounded-2xl bg-slate-50 p-10 text-center text-slate-500 ring-1 ring-slate-200">
              {t('monthlyExamNoRecords')}
            </div>
          )}

          <div className="space-y-6">
            {current.classes.map((cls) => (
              <div key={cls.class?._id} className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
                <div className="flex items-center justify-between bg-slate-50 px-4 py-3">
                  <h3 className="font-bold text-slate-900">{cls.class?.name}</h3>
                  <span className="text-xs text-slate-500">{cls.students.length} {t('students')}</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="qa-table w-full text-sm">
                    <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-2">{t('monthlyExamStudent')}</th>
                        <th className="px-2 py-2">{t('monthlyExamAttendance')}</th>
                        <th className="w-24 px-2 py-2">{t('monthlyExamChange')}</th>
                        <th className="w-24 px-2 py-2">{t('monthlyExamTajweed')}</th>
                        <th className="w-24 px-2 py-2">{t('monthlyExamTawaqquf')}</th>
                        <th className="w-20 px-2 py-2 text-center">{t('monthlyExamGrade')}</th>
                        <th className="px-4 py-2" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cls.students.filter(({ student }) => student.isActive === true).map(({ student }) => {
                        const key = `${cls.class?._id}:${student._id}`
                        const row = draft[key] || { attendance: 'Xaadir', change: '', tajweed: '', tawaqquf: '' }
                        const preview = gradeFrom(grading, row)
                        return (
                          <tr key={student._id} className="hover:bg-emerald-50/40">
                            <td className="px-4 py-2">
                              <p className="font-medium text-slate-900">{student.fullname}</p>
                              <p className="text-xs text-slate-500">{student.studentId}</p>
                            </td>
                            <td className="px-2 py-2">
                              <select
                                className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-xs outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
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
                                className="w-20 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-xs outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                                value={row.change}
                                onChange={(e) => setField(key, 'change', e.target.value)}
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="number"
                                min="0"
                                max={grading?.tajweed?.max ?? 100}
                                className="w-20 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-xs outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                                value={row.tajweed}
                                onChange={(e) => setField(key, 'tajweed', e.target.value)}
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="number"
                                min="0"
                                max={grading?.tawaqquf?.max ?? 100}
                                className="w-20 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-xs outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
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
                                  else toast.error(translateError(r.code, r.message || t('monthlyExamRecordError')))
                                }}
                                className="min-h-[40px] rounded-xl bg-gradient-to-r from-emerald-700 to-amber-600 px-4 py-1.5 text-xs font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:opacity-50"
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
        </section>
      </main>
    </div>
  )
}