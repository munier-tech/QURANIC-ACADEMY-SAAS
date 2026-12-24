import { useEffect, useState } from 'react'
import { Loader2, Save, Percent, Scale, CheckCircle2 } from 'lucide-react'
import toast from 'react-hot-toast'
import useMonthlyExamStore from '../../store/monthlyExamStore'
import { useTeacherLanguage } from '../../context/TeacherLanguageContext'
import { translateError } from '../../utils/saveToast'

const inputCls =
  'w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm'

const cellInputCls =
  'w-28 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100'

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6'

export default function MonthlyExamGrading() {
  const { t, language } = useTeacherLanguage()
  const { grading, saving, fetchGrading, saveGrading } = useMonthlyExamStore()
  const [form, setForm] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    (async () => {
      const r = await fetchGrading()
      if (r?.success) {
        setForm(r.grading || { change: { max: 0, weight: 0 }, tajweed: { max: 0, weight: 0 }, tawaqquf: { max: 0, weight: 0 }, passPercent: 50, requireAttendance: false })
      } else {
        setForm({ change: { max: 0, weight: 0 }, tajweed: { max: 0, weight: 0 }, tawaqquf: { max: 0, weight: 0 }, passPercent: 50, requireAttendance: false })
      }
      setLoading(false)
    })()
  }, [fetchGrading])

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-slate-50">
        <div className="flex items-center justify-center gap-2 py-24 text-slate-500" role="status">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> {t('loading')}
        </div>
      </div>
    )
  }

  if (!form) return null

  const setField = (group, key, value) =>
    setForm((f) => ({ ...f, [group]: { ...f[group], [key]: value } }))

  const components = [
    { key: 'change', label: t('monthlyExamChange'), tone: 'emerald' },
    { key: 'tajweed', label: t('monthlyExamTajweed'), tone: 'teal' },
    { key: 'tawaqquf', label: t('monthlyExamTawaqquf'), tone: 'amber' },
  ]

  const totalWeight = components.reduce((sum, c) => sum + (Number(form[c.key]?.weight) || 0), 0)
  const weightValid = totalWeight === 100

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen w-full bg-slate-50">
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

        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
            <Scale className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              {t('monthlyExamGrading')}
            </h1>
            <p className="mt-2 max-w-2xl text-base text-emerald-100 sm:text-lg">
              {t('monthlyExamGradingDesc')}
            </p>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        {/* Floating card overlapping the hero */}
        <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
          {/* Weight total chip */}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 ${
                weightValid
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                  : 'bg-amber-50 text-amber-800 ring-amber-200'
              }`}
            >
              <Percent className="h-4 w-4 shrink-0" aria-hidden="true" />
              {totalWeight}%
            </span>
            {!weightValid && (
              <span className="text-sm text-slate-500">({t('monthlyExamWeight')} = 100%)</span>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
            <div className="overflow-x-auto">
              <table className="qa-table w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">{t('monthlyExamGrade')}</th>
                    <th className="px-4 py-3">{t('monthlyExamMax')}</th>
                    <th className="px-4 py-3">{t('monthlyExamWeight')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {components.map((c) => (
                    <tr key={c.key} className="hover:bg-emerald-50/40">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              c.tone === 'emerald'
                                ? 'bg-emerald-500'
                                : c.tone === 'teal'
                                ? 'bg-teal-500'
                                : 'bg-amber-500'
                            }`}
                            aria-hidden="true"
                          />
                          {c.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="1"
                          className={cellInputCls}
                          value={form[c.key]?.max ?? ''}
                          onChange={(e) => setField(c.key, 'max', e.target.value)}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          className={cellInputCls}
                          value={form[c.key]?.weight ?? ''}
                          onChange={(e) => setField(c.key, 'weight', e.target.value)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">{t('monthlyExamPassPercent')}</label>
              <input
                type="number"
                min="0"
                max="100"
                className={inputCls}
                value={form.passPercent ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, passPercent: e.target.value }))}
              />
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-slate-50 px-4 py-3.5 text-sm font-medium text-slate-700 ring-1 ring-slate-200 transition hover:bg-emerald-50/60">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                checked={Boolean(form.requireAttendance)}
                onChange={(e) => setForm((f) => ({ ...f, requireAttendance: e.target.checked }))}
              />
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                {t('monthlyExamRequireAttendance')}
              </span>
            </label>
          </div>

          {/* Desktop save button inside the card */}
          <div className="mt-6 hidden justify-end sm:flex">
            <button
              disabled={saving}
              onClick={async () => {
                const r = await saveGrading(form)
                if (r.success) toast.success(t('monthlyExamGradingSaved'))
                else toast.error(translateError(r.code, r.message))
              }}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 py-3 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
              {t('monthlyExamSaveGrading')}
            </button>
          </div>
        </section>
      </main>

      {/* Sticky bottom action bar (mobile) */}
      <div className="sticky bottom-0 z-30 flex items-center gap-2 border-t border-slate-200 bg-white/90 px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
        <button
          disabled={saving}
          onClick={async () => {
            const r = await saveGrading(form)
            if (r.success) toast.success(t('monthlyExamGradingSaved'))
            else toast.error(translateError(r.code, r.message))
          }}
          className="flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-4 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:opacity-50"
        >
          {saving ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />
              {t('monthlyExamSaveGrading')}
            </>
          ) : (
            <>
              <Save className="mr-2 h-5 w-5" aria-hidden="true" />
              {t('monthlyExamSaveGrading')}
            </>
          )}
        </button>
      </div>
    </div>
  )
}