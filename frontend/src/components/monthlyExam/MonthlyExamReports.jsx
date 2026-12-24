import { useEffect, useState } from 'react'
import { Loader2, Printer, FileText, Search } from 'lucide-react'
import axios from '../../config/axios'
import useMonthlyExamStore from '../../store/monthlyExamStore'
import { useTeacherLanguage } from '../../context/TeacherLanguageContext'
import RecordExportActions from '../common/RecordExportActions'

const toYmd = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '')

const inputCls =
  'w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm'

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6'

export default function MonthlyExamReports({ mode = 'class' }) {
  const { t, language } = useTeacherLanguage()
  const { classReport, studentReport } = useMonthlyExamStore()

  const [classes, setClasses] = useState([])
  const [students, setStudents] = useState([])
  const [exams, setExams] = useState([])
  const [classId, setClassId] = useState('')
  const [studentId, setStudentId] = useState('')
  const [examId, setExamId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)

  useEffect(() => {
    axios.get('/classes/getAll').then(({ data }) => setClasses(data.classes || [])).catch(() => {})
    axios.get('/students/getAll', { params: { status: 'active' } }).then(({ data }) => setStudents(data.students || [])).catch(() => {})
    axios.get('/monthly-exams').then(({ data }) => setExams(data.exams || [])).catch(() => {})
  }, [])

  useEffect(() => {
    setStudentId('')
    setResult(null)
  }, [classId])

  const run = async () => {
    setLoading(true)
    setResult(null)
    const params = {}
    if (examId) params.examId = examId
    if (startDate) params.startDate = startDate
    if (endDate) params.endDate = endDate
    const r = mode === 'class'
      ? await classReport({ ...params, classId })
      : await studentReport({ ...params, studentId })
    setLoading(false)
    if (r.success) setResult(r)
  }

  const canRun = mode === 'class' ? Boolean(classId) : Boolean(studentId)
  const classStudents = students.filter((s) => String(s.class?._id) === String(classId))

  const exportConfig = result
    ? mode === 'class'
      ? {
          title: t('monthlyExamClassReport'),
          subtitle: `${t('monthlyExam')} · ${result.rows.length} ${t('records')}`,
          fileName: 'monthly-exam-class-report',
          fields: [
            { label: t('monthlyExamTotal'), value: result.summary.total },
            { label: t('monthlyExamPresent'), value: result.summary.attended },
            { label: t('monthlyExamAverage'), value: result.summary.average },
            { label: t('monthlyExamPassed'), value: result.summary.passed },
            { label: t('monthlyExamFailed'), value: result.summary.failed },
          ],
          dataTable: {
            headers: [
              t('code'), t('monthlyExamStudent'), t('monthlyExamExam'), t('monthlyExamDate'),
              t('monthlyExamChange'), t('monthlyExamTajweed'), t('monthlyExamTawaqquf'),
              t('monthlyExamGrade'), t('monthlyExamStatus'),
            ],
            rows: result.rows.map((r) => [
              r.code, r.student, r.exam, toYmd(r.date), r.change, r.tajweed, r.tawaqquf,
              r.grade, r.passed ? t('monthlyExamPassed') : t('monthlyExamFailed'),
            ]),
          },
        }
      : {
          title: t('monthlyExamStudentReport'),
          subtitle: result.student?.fullname || '',
          fileName: 'monthly-exam-student-report',
          fields: [
            { label: t('monthlyExamStudent'), value: result.student?.fullname },
            { label: t('code'), value: result.student?.studentId },
            { label: t('monthlyExamClasses'), value: result.student?.class?.name },
            { label: t('monthlyExamAverage'), value: result.average },
          ],
          dataTable: {
            headers: [
              t('monthlyExamExam'), t('monthlyExamDate'), t('monthlyExamClasses'),
              t('monthlyExamChange'), t('monthlyExamTajweed'), t('monthlyExamTawaqquf'),
              t('monthlyExamGrade'),
            ],
            rows: result.rows.map((r) => [
              r.exam, toYmd(r.date), r.className, r.change, r.tajweed, r.tawaqquf, r.grade,
            ]),
          },
        }
    : null

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12 print:hidden">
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

        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
            <FileText className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              {mode === 'class' ? t('monthlyExamClassReport') : t('monthlyExamStudentReport')}
            </h1>
            <p className="mt-2 max-w-2xl text-base text-emerald-100 sm:text-lg">
              {t('monthlyExam')}
            </p>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        {/* Floating filter card overlapping the hero */}
        <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14 print:hidden`}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">{t('monthlyExamSelectClass')}</label>
              <select className={inputCls} value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">{t('choose')}</option>
                {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>

            {mode === 'student' && (
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">{t('monthlyExamSelectStudent')}</label>
                <select className={inputCls} value={studentId} onChange={(e) => setStudentId(e.target.value)} disabled={!classId}>
                  <option value="">{t('choose')}</option>
                  {classStudents.map((s) => <option key={s._id} value={s._id}>{s.fullname}</option>)}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">{t('monthlyExamExam')}</label>
              <select className={inputCls} value={examId} onChange={(e) => setExamId(e.target.value)}>
                <option value="">{t('monthlyExamAll')}</option>
                {exams.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">{t('monthlyExamStart')}</label>
              <input type="date" className={inputCls} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">{t('monthlyExamEnd')}</label>
              <input type="date" className={inputCls} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>

            <div className="flex items-end gap-2 lg:col-span-4">
              <button
                disabled={!canRun || loading}
                onClick={run}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-6 py-3 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:opacity-50 sm:w-auto"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
                {t('searchBtn')}
              </button>
              {result && (
                <button
                  onClick={() => window.print()}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-200 px-6 py-3 font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400 print:hidden"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" /> {t('monthlyExamPrint')}
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Empty state */}
        {!result && !loading && (
          <div className="rounded-3xl border-2 border-dashed border-emerald-200 bg-emerald-50/50 py-14 text-center print:hidden">
            <FileText className="mx-auto mb-4 h-12 w-12 text-emerald-400" aria-hidden="true" />
            <p className="text-slate-600">{t('monthlyExamNoRecords')}</p>
          </div>
        )}

        {/* Loading state */}
        {loading && (
          <div className="rounded-3xl bg-white py-14 text-center shadow-sm ring-1 ring-slate-200 print:hidden" role="status">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-emerald-600" aria-hidden="true" />
            <p className="mt-4 font-medium text-slate-600">{t('loading')}</p>
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="space-y-6">
            {exportConfig && (
              <div className="flex justify-end print:hidden">
                <RecordExportActions
                  {...exportConfig}
                  showImage={false}
                  direction={language === 'ar' ? 'rtl' : 'ltr'}
                  locale={language === 'ar' ? 'ar' : language === 'so' ? 'so-SO' : 'en-US'}
                  generatedLabel={t('recordPrintedOn')}
                />
              </div>
            )}

            {mode === 'class' ? (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <Stat label={t('monthlyExamTotal')} value={result.summary.total} tone="slate" />
                  <Stat label={t('monthlyExamPresent')} value={result.summary.attended} tone="emerald" />
                  <Stat label={t('monthlyExamAverage')} value={result.summary.average} tone="amber" />
                  <Stat label={t('monthlyExamPassed')} value={result.summary.passed} tone="emerald" />
                  <Stat label={t('monthlyExamFailed')} value={result.summary.failed} tone="rose" />
                </div>

                <ReportTable
                  columns={[
                    { key: 'code', label: t('code') },
                    { key: 'student', label: t('monthlyExamStudent') },
                    { key: 'exam', label: t('monthlyExamExam') },
                    { key: 'date', label: t('monthlyExamDate'), fmt: (v) => toYmd(v) },
                    { key: 'change', label: t('monthlyExamChange') },
                    { key: 'tajweed', label: t('monthlyExamTajweed') },
                    { key: 'tawaqquf', label: t('monthlyExamTawaqquf') },
                    { key: 'grade', label: t('monthlyExamGrade') },
                    { key: 'passed', label: t('monthlyExamStatus'), fmt: (v) => (v ? t('monthlyExamPassed') : t('monthlyExamFailed')) },
                  ]}
                  rows={result.rows}
                />
              </>
            ) : (
              <>
                <div className={`${cardCls} flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between`}>
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold text-slate-900">{result.student?.fullname}</p>
                    <p className="text-sm text-slate-500">
                      {result.student?.studentId} · {result.student?.class?.name || ''}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 self-start rounded-full bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-200 sm:self-auto">
                    {t('monthlyExamAverage')}: {result.average}
                  </div>
                </div>

                <ReportTable
                  columns={[
                    { key: 'exam', label: t('monthlyExamExam') },
                    { key: 'date', label: t('monthlyExamDate'), fmt: (v) => toYmd(v) },
                    { key: 'className', label: t('monthlyExamClasses') },
                    { key: 'change', label: t('monthlyExamChange') },
                    { key: 'tajweed', label: t('monthlyExamTajweed') },
                    { key: 'tawaqquf', label: t('monthlyExamTawaqquf') },
                    { key: 'grade', label: t('monthlyExamGrade') },
                  ]}
                  rows={result.rows}
                />
              </>
            )}
          </div>
        )}
      </main>
    </div>
  )
}

function Stat({ label, value, tone = 'slate' }) {
  const tones = {
    slate: 'bg-slate-50 text-slate-800 ring-slate-200',
    emerald: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    rose: 'bg-rose-50 text-rose-800 ring-rose-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  }
  return (
    <div className={`rounded-2xl p-4 ring-1 ${tones[tone]}`}>
      <div className="text-sm font-semibold opacity-80">{label}</div>
      <div className="mt-1 text-3xl font-extrabold tracking-tight">{value}</div>
    </div>
  )
}

function ReportTable({ columns, rows }) {
  const { t } = useTeacherLanguage()
  if (!rows || rows.length === 0) {
    return (
      <div className="rounded-3xl bg-white p-10 text-center text-slate-500 ring-1 ring-slate-200">
        {t('monthlyExamNoRecords')}
      </div>
    )
  }
  return (
    <div className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
      <div className="overflow-x-auto">
        <table className="qa-table w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {columns.map((c) => <th key={c.key} className="px-4 py-3">{c.label}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r, i) => (
              <tr key={i} className="hover:bg-emerald-50/40">
                {columns.map((c) => (
                  <td key={c.key} className="px-4 py-2.5 text-slate-700">
                    {c.fmt ? c.fmt(r[c.key]) : r[c.key] ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}