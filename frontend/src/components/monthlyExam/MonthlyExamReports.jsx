import { useEffect, useState } from 'react'
import { Loader2, Printer, FileText } from 'lucide-react'
import axios from '../../config/axios'
import useMonthlyExamStore from '../../store/monthlyExamStore'
import { useTeacherLanguage } from '../../context/TeacherLanguageContext'
import RecordExportActions from '../common/RecordExportActions'

const toYmd = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '')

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
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
      <h2 className="text-2xl font-bold text-stone-800">
        {mode === 'class' ? t('monthlyExamClassReport') : t('monthlyExamStudentReport')}
      </h2>
      <p className="mb-6 mt-1 text-sm text-stone-500">{t('monthlyExam')}</p>

      <div className="mb-6 grid grid-cols-1 gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('monthlyExamSelectClass')}</label>
          <select className={inputCls} value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">{t('choose')}</option>
            {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </div>

        {mode === 'student' && (
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('monthlyExamSelectStudent')}</label>
            <select className={inputCls} value={studentId} onChange={(e) => setStudentId(e.target.value)} disabled={!classId}>
              <option value="">{t('choose')}</option>
              {classStudents.map((s) => <option key={s._id} value={s._id}>{s.fullname}</option>)}
            </select>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('monthlyExamExam')}</label>
          <select className={inputCls} value={examId} onChange={(e) => setExamId(e.target.value)}>
            <option value="">{t('monthlyExamAll')}</option>
            {exams.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('monthlyExamStart')}</label>
          <input type="date" className={inputCls} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('monthlyExamEnd')}</label>
          <input type="date" className={inputCls} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>

        <div className="flex items-end gap-2 lg:col-span-4">
          <button
            disabled={!canRun || loading}
            onClick={run}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('searchBtn')}
          </button>
          {result && (
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-stone-300 px-5 py-2.5 text-sm font-bold text-stone-700 hover:bg-stone-100"
            >
              <Printer className="h-4 w-4" /> {t('monthlyExamPrint')}
            </button>
          )}
        </div>
      </div>

      {!result && !loading && (
        <div className="rounded-2xl bg-white p-12 text-center text-stone-500 ring-1 ring-stone-200">
          <FileText className="mx-auto mb-3 h-8 w-8 text-stone-300" />
          {t('monthlyExamNoRecords')}
        </div>
      )}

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
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label={t('monthlyExamTotal')} value={result.summary.total} />
                <Stat label={t('monthlyExamPresent')} value={result.summary.attended} />
                <Stat label={t('monthlyExamAverage')} value={result.summary.average} />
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
              <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
                <p className="text-lg font-bold text-stone-800">{result.student?.fullname}</p>
                <p className="text-sm text-stone-500">
                  {result.student?.studentId} · {result.student?.class?.name || ''}
                </p>
                <p className="mt-2 text-sm font-semibold text-emerald-700">
                  {t('monthlyExamAverage')}: {result.average}
                </p>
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
    </div>
  )
}

const inputCls =
  'w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:bg-white focus:ring-4 focus:ring-emerald-100'

function Stat({ label, value, tone = 'stone' }) {
  const tones = {
    stone: 'text-stone-800',
    emerald: 'text-emerald-700',
    rose: 'text-rose-600',
  }
  return (
    <div className="rounded-xl bg-white p-4 text-center shadow-sm ring-1 ring-stone-200">
      <p className={`text-2xl font-bold ${tones[tone]}`}>{value}</p>
      <p className="mt-1 text-xs font-medium text-stone-500">{label}</p>
    </div>
  )
}

function ReportTable({ columns, rows }) {
  const { t } = useTeacherLanguage()
  if (!rows || rows.length === 0) {
    return <div className="rounded-2xl bg-white p-10 text-center text-stone-500 ring-1 ring-stone-200">{t('monthlyExamNoRecords')}</div>
  }
  return (
    <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
      <table className="qa-table w-full text-sm">
        <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
          <tr>
            {columns.map((c) => <th key={c.key} className="px-3 py-2.5">{c.label}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {rows.map((r, i) => (
            <tr key={i} className="hover:bg-stone-50/60">
              {columns.map((c) => (
                <td key={c.key} className="px-3 py-2 text-stone-700">
                  {c.fmt ? c.fmt(r[c.key]) : r[c.key] ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}