import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { Clock3, CheckCircle2, XCircle, Ban, RefreshCw, Loader2, LogOut, Phone, MessageCircle } from 'lucide-react'
import platformApi from '../../services/platformApi'
import usePlatformAuthStore, { homePathFor } from '../../store/platformAuthStore'
import { useT } from '../../store/langStore'
import PublicLayout from '../../components/landing/PublicLayout'

// eslint-disable-next-line no-unused-vars -- Icon is rendered in JSX below (config does not mark JSX usage)
function StatusCard({ icon: Icon, tone, title, desc, reference, extra }) {
  const t = useT()
  return (
    <div className="mx-auto w-full max-w-lg rounded-[28px] bg-white p-8 text-center shadow-2xl shadow-emerald-950/10 ring-1 ring-slate-100">
      <span className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg ${tone}`}><Icon className="h-8 w-8" /></span>
      <h1 className="mt-5 text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-slate-500">{desc}</p>
      {reference && (
        <div className="mt-5 rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-100">
          <p className="text-xs font-medium text-slate-500">{t('reference')}</p>
          <p className="mt-0.5 font-mono text-lg font-bold tracking-wide text-emerald-700" dir="ltr">{reference}</p>
        </div>
      )}
      {extra}
    </div>
  )
}

const SUPPORT_WA = (import.meta.env.VITE_SUPPORT_WA_NUMBER || '').replace(/^\+|[\s-]/g, '')
const SUPPORT_TEL = (import.meta.env.VITE_SUPPORT_PHONE || '').replace(/^\+/, '')

function SupportContacts() {
  const t = useT()
  const hasWa = SUPPORT_WA.length > 0
  const hasTel = SUPPORT_TEL.length > 0
  if (!hasWa && !hasTel) return null
  const waUrl = hasWa ? `https://wa.me/${SUPPORT_WA}?text=${encodeURIComponent(t('support_wa_message') || '')}` : null
  const telUrl = hasTel ? `tel:${SUPPORT_TEL}` : null
  return (
    <div className="mt-6 rounded-2xl bg-amber-50 p-4 text-start ring-1 ring-amber-200">
      <p className="flex items-center gap-2 text-sm font-semibold text-amber-900"><Phone className="h-4 w-4" /> {t('support_title') || 'Support'}</p>
      <p className="mt-1 text-sm text-amber-800">{t('support_desc') || 'Need help? Contact Quranic Academy support.'}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {waUrl && <a href={waUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"><MessageCircle className="h-4 w-4" /> WhatsApp</a>}
        {telUrl && <a href={telUrl} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-900"><Phone className="h-4 w-4" /> {t('call_support') || 'Call Support'}</a>}
      </div>
    </div>
  )
}

export function ApplicationSubmittedPage() {
  const t = useT()
  const [params] = useSearchParams()
  const reference = params.get('reference') || ''
  const navigate = useNavigate()
  return (
    <PublicLayout>
      <section className="bg-gradient-to-br from-slate-50 via-emerald-50/50 to-teal-50 px-4 py-16 sm:px-6">
        <StatusCard
          icon={CheckCircle2} tone="bg-gradient-to-br from-emerald-400 to-teal-600"
          title={t('submitted_t')} desc={t('submitted_d')} reference={reference}
          extra={<button type="button" onClick={() => navigate('/login')} className="mt-6 w-full rounded-xl bg-gradient-to-r from-emerald-600 to-amber-600 px-5 py-3 font-semibold text-white shadow-lg shadow-emerald-500/30">{t('nav_login')}</button>}
        />
      </section>
    </PublicLayout>
  )
}

export default function ApplicationStatusPage() {
  const t = useT()
  const navigate = useNavigate()
  const { user, application, checkAuth, logout } = usePlatformAuthStore()
  const [params] = useSearchParams()
  const refParam = params.get('reference') || ''
  const [remote, setRemote] = useState(null)
  const [loading, setLoading] = useState(false)
  const [lookupRef, setLookupRef] = useState(refParam)
  const [notFound, setNotFound] = useState(false)

  const app = remote || application
  const status = app?.status || ''

  const lookup = async (ref) => {
    if (!ref) return
    setLoading(true); setNotFound(false)
    try {
      const res = await platformApi.get(`/public/application-status/${encodeURIComponent(ref)}`)
      const a = res.data?.data?.application || res.data?.application
      const clean = a ? { ...a, applicant: undefined, schoolName: a.schoolName } : null
      setRemote(clean)
    } catch { setNotFound(true) } finally { setLoading(false) }
  }

  useEffect(() => { checkAuth() }, [checkAuth])
  useEffect(() => { if (refParam) lookup(refParam) }, [refParam])

  const refresh = async () => {
    await checkAuth()
    if (lookupRef) lookup(lookupRef)
  }

  let body
  if (status === 'approved') {
    body = (
      <StatusCard icon={CheckCircle2} tone="bg-gradient-to-br from-emerald-400 to-teal-600" title={t('status_approved_t')} desc={t('status_approved_d')} reference={app?.reference}
        extra={<button type="button" onClick={() => navigate(homePathFor(user, app))} className="mt-6 w-full rounded-xl bg-gradient-to-r from-emerald-600 to-amber-600 px-5 py-3 font-semibold text-white shadow-lg shadow-emerald-500/30">{t('sign_in')}</button>} />
    )
  } else if (status === 'rejected') {
    body = (
      <StatusCard icon={XCircle} tone="bg-gradient-to-br from-rose-400 to-red-600" title={t('status_rejected_t')}
        desc={app?.rejectionReason ? `${app.rejectionReason}` : ''} reference={app?.reference} />
    )
  } else if (status === 'suspended') {
    body = (
      <StatusCard icon={Ban} tone="bg-gradient-to-br from-amber-400 to-orange-600" title={t('status_suspended_t')} desc="" reference={app?.reference} />
    )
  } else {
    const desc = app?.schoolName ? `${t('status_pending_d')} (${app.schoolName})` : t('status_pending_d')
    body = (
      <StatusCard icon={Clock3} tone="bg-gradient-to-br from-amber-300 to-orange-500" title={t('status_pending_t')} desc={desc} reference={app?.reference || lookupRef} extra={<SupportContacts />} />
    )
  }

  const inputCls = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100'
  return (
    <PublicLayout>
      <section className="space-y-5 bg-gradient-to-br from-slate-50 via-emerald-50/50 to-teal-50 px-4 py-16 sm:px-6">
        {body}
        <div className="mx-auto w-full max-w-lg rounded-3xl bg-white p-5 shadow ring-1 ring-slate-100">
          <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="ref-lookup">{t('reference')}</label>
          <div className="flex gap-2">
            <input id="ref-lookup" value={lookupRef} onChange={(e) => setLookupRef(e.target.value)} className={inputCls} dir="ltr" placeholder="QA-2026-XXXXXX" />
            <button type="button" onClick={() => lookup(lookupRef.trim())} disabled={loading} className="shrink-0 rounded-xl bg-slate-900 px-4 font-semibold text-white disabled:opacity-60">
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : t('check_again')}
            </button>
          </div>
          {notFound && <p className="mt-2 text-sm text-rose-600">—</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={refresh} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100">
              <RefreshCw className="h-4 w-4" /> {t('check_again')}
            </button>
            <Link to="/" className="rounded-xl bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100">{t('back_home')}</Link>
            {user && (
              <button type="button" onClick={() => { logout(); navigate('/login') }} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-100">
                <LogOut className="h-4 w-4" /> {t('logout')}
              </button>
            )}
          </div>
        </div>
      </section>
    </PublicLayout>
  )
}
