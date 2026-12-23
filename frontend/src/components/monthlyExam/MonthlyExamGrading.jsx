import { useEffect, useState } from 'react'
import { Loader2, Save } from 'lucide-react'
import toast from 'react-hot-toast'
import useMonthlyExamStore from '../../store/monthlyExamStore'
import { useTeacherLanguage } from '../../context/TeacherLanguageContext'

const inputCls =
  'w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:bg-white focus:ring-4 focus:ring-emerald-100'

export default function MonthlyExamGrading() {
  const { t } = useTeacherLanguage()
  const { grading, saving, fetchGrading, saveGrading } = useMonthlyExamStore()
  const [form, setForm] = useState(null)

  useEffect(() => { fetchGrading() }, [fetchGrading])

  useEffect(() => {
    if (grading) setForm(grading)
  }, [grading])

  if (!form) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-stone-500">
        <Loader2 className="h-5 w-5 animate-spin" /> {t('loading')}
      </div>
    )
  }

  const setField = (group, key, value) =>
    setForm((f) => ({ ...f, [group]: { ...f[group], [key]: value } }))

  const components = [
    { key: 'change', label: t('monthlyExamChange') },
    { key: 'tajweed', label: t('monthlyExamTajweed') },
    { key: 'tawaqquf', label: t('monthlyExamTawaqquf') },
  ]

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <h2 className="text-2xl font-bold text-stone-800">{t('monthlyExamGrading')}</h2>
      <p className="mb-6 mt-1 text-sm text-stone-500">{t('monthlyExamGradingDesc')}</p>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
        <table className="qa-table w-full text-sm">
          <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3">{t('monthlyExamGrade')}</th>
              <th className="px-4 py-3">{t('monthlyExamMax')}</th>
              <th className="px-4 py-3">{t('monthlyExamWeight')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {components.map((c) => (
              <tr key={c.key}>
                <td className="px-4 py-3 font-semibold text-stone-800">{c.label}</td>
                <td className="px-4 py-3">
                  <input
                    type="number"
                    min="1"
                    className="w-28 rounded-lg border border-stone-300 px-3 py-1.5"
                    value={form[c.key]?.max ?? ''}
                    onChange={(e) => setField(c.key, 'max', e.target.value)}
                  />
                </td>
                <td className="px-4 py-3">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className="w-28 rounded-lg border border-stone-300 px-3 py-1.5"
                    value={form[c.key]?.weight ?? ''}
                    onChange={(e) => setField(c.key, 'weight', e.target.value)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="grid grid-cols-1 gap-4 border-t border-stone-100 p-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">{t('monthlyExamPassPercent')}</label>
            <input
              type="number"
              min="0"
              max="100"
              className={inputCls}
              value={form.passPercent ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, passPercent: e.target.value }))}
            />
          </div>
          <label className="flex items-end gap-2 pb-2 text-sm font-medium text-stone-700">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500"
              checked={Boolean(form.requireAttendance)}
              onChange={(e) => setForm((f) => ({ ...f, requireAttendance: e.target.checked }))}
            />
            {t('monthlyExamRequireAttendance')}
          </label>
        </div>
      </div>

      <div className="mt-6 flex justify-end">
        <button
          disabled={saving}
          onClick={async () => {
            const r = await saveGrading(form)
            if (r.success) toast.success(t('monthlyExamGradingSaved'))
            else toast.error(r.message)
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {t('monthlyExamSaveGrading')}
        </button>
      </div>
    </div>
  )
}