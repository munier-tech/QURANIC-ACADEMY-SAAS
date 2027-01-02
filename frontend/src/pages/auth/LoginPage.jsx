import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Globe,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react'

import usePlatformAuthStore, {
  homePathFor,
} from '../../store/platformAuthStore'

import useLangStore, { useT } from '../../store/langStore'
import {
  clearRememberedLoginIdentifier,
  getRememberedLoginIdentifier,
  saveRememberedLoginIdentifier,
} from '../../utils/rememberedLogin'
import { LanguageSelector } from '../../components/landing/PublicLayout'

const TRUST_LINES = {
  so: [
    'Xogta ardaydaada waxay ahaanaysa mid gaar u ah madarasadaada',
    'Maamul ku salaysan doorka (Maamule, Macallin, Xisaabiye)',
    'Loogu talagalay madaariista Soomaaliya iyo Somaliland',
  ],
  en: [
    'Private, isolated workspace for your madrasa',
    'Role-based access for owners, admins & teachers',
    'Built for Somalia & Somaliland Quranic schools',
  ],
  ar: [
    'مساحة عمل خاصة ومعزولة لمدرستك القرآنية',
    'صلاحيات محددة حسب الدور للمالك والإدارة والمعلمين',
    'مصمم للمدارس القرآنية في الصومال وصوماليلاند',
  ],
}

export default function LoginPage() {
  const t = useT()
  const lang = useLangStore((s) => s.lang)

  const login = usePlatformAuthStore((s) => s.login)

  const [id, setId] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [rememberMe, setRememberMe] = useState(false)

  useEffect(() => {
    const remembered = getRememberedLoginIdentifier()
    if (remembered) {
      setId(remembered)
      setRememberMe(true)
    }
  }, [])

  const handleRememberMeChange = (event) => {
    const next = event.target.checked
    setRememberMe(next)
    if (!next) clearRememberedLoginIdentifier()
  }

  const submit = async (e) => {
    e.preventDefault()

    if (loading) return

    setLoading(true)
    setError('')

    try {
      const result = await login(id.trim(), password)

      if (!result.success) {
        setError(result.message || t('login_error') || 'Invalid login or password')
        return
      }

      if (rememberMe) saveRememberedLoginIdentifier(id)
      else clearRememberedLoginIdentifier()

      // Give the browser a brief moment to capture the submitted credentials
      // from the form before the page unloads.
      setTimeout(() => {
        window.location.assign(homePathFor(result.user, result.application))
      }, 150)
    } catch (err) {
      setError(err?.message || t('login_error_generic') || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const inputCls =
    'w-full min-h-[46px] rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-[15px] text-slate-900 outline-none transition focus:border-[#064e3b] focus:ring-2 focus:ring-[#064e3b]/15'

  const trustLines = TRUST_LINES[lang] || TRUST_LINES.so
  const trustIcons = [Lock, ShieldCheck, Globe]

  return (
    <div className="flex min-h-screen w-full items-center justify-center overflow-x-hidden bg-neutral-50 px-0 py-4 sm:px-6 lg:px-8 lg:py-8">

      {/* Wrapper: rounded split card */}
      <div className="mx-auto w-full max-w-[1440px]">
        {/* Grid: vertical on mobile, horizontal on desktop */}
        <div className="grid w-full grid-cols-1 gap-0 overflow-hidden border border-neutral-200 bg-white shadow-xl shadow-emerald-950/5 sm:rounded-3xl lg:min-h-[560px] lg:grid-cols-2">

          {/* LEFT — Brand panel */}
          <div className="relative flex min-w-0 flex-col items-center justify-center overflow-hidden bg-[#022c22] bg-gradient-to-br from-[#022c22] via-[#064e3b] to-[#022c22] px-6 py-10 text-white sm:px-10 sm:py-12 lg:p-10 xl:p-12">
            <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-emerald-400/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-16 h-52 w-52 rounded-full bg-amber-400/10 blur-3xl" />

            <div className="relative flex max-w-sm flex-col items-center text-center">
              <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-emerald-900/70 p-2 ring-1 ring-white/15 sm:h-24 sm:w-24">
                <img
                  src="/quranic-academy-logo.png"
                  alt="Quranic Academy logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <p className="mt-5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {t('brand')}
              </p>
              <p className="mt-2.5 text-sm leading-relaxed text-emerald-100/80">
                {t('footer_tag')}
              </p>

              <ul className="mt-8 w-full space-y-3 border-t border-white/10 pt-6 text-start">
                {trustLines.map((line, idx) => {
                  const TrustIcon = trustIcons[idx]
                  return (
                    <li key={line} className="flex items-start gap-2.5 text-[13px] leading-snug text-emerald-50/90">
                      <TrustIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>

          {/* RIGHT — Login panel */}
          <div className="flex min-h-0 min-w-0 flex-col justify-center bg-white">
            <div className="flex h-full w-full flex-col justify-between px-5 py-6 sm:px-8 sm:py-8 lg:px-10 xl:px-12">

              <div className="mb-4 flex items-center justify-between gap-3">
                <Link
                  to="/"
                  className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#064e3b] transition hover:bg-[#064e3b]/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/30"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
                  {t('back_home') || 'Back to home'}
                </Link>
                <LanguageSelector />
              </div>

              <form onSubmit={submit} method="post" className="my-auto flex flex-col">

                <h1 className="text-xl font-bold text-[#022c22] sm:text-2xl">
                  {t('login_title')}
                </h1>

                <p className="mt-1.5 text-sm text-neutral-600">
                  {t('login_sub')}
                </p>

                {error && (
                  <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                    {error}
                  </p>
                )}

                <div className="mt-6 space-y-4">
                  <div>
                    <label
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                      htmlFor="login-id"
                    >
                      {t('login_id')}
                    </label>
                    <input
                      id="login-id"
                      name="username"
                      required
                      value={id}
                      onChange={(e) => setId(e.target.value)}
                      className={inputCls}
                      autoComplete="username"
                    />
                  </div>

                  <div>
                    <label
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                      htmlFor="login-pw"
                    >
                      {t('password')}
                    </label>
                    <div className="relative">
                      <input
                        id="login-pw"
                        name="password"
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={inputCls}
                        autoComplete="current-password"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-start gap-2.5">
                  <input
                    id="remember-me"
                    name="rememberMe"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={handleRememberMeChange}
                    aria-describedby="remember-me-hint"
                    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-[#064e3b] focus:ring-2 focus:ring-[#064e3b]/30"
                  />
                  <div>
                    <label
                      htmlFor="remember-me"
                      className="cursor-pointer text-sm font-medium text-slate-700"
                    >
                      {t('remember_me')}
                    </label>
                    <p id="remember-me-hint" className="mt-1 text-xs leading-relaxed text-slate-500">
                      {t('remember_me_hint')}
                    </p>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#064e3b] px-6 py-3 font-semibold text-white transition-colors hover:bg-[#022c22] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t('signing_in')}
                    </>
                  ) : (
                    t('sign_in')
                  )}
                </button>

                <p className="mt-5 text-center text-sm text-neutral-600">
                  {t('no_account') || 'New school owner?'}{' '}
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-1 font-semibold text-[#064e3b] hover:underline"
                  >
                    {t('create_application') || 'Submit a school application'}
                    <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                  </Link>
                </p>
              </form>

              <div className="hidden lg:block" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}