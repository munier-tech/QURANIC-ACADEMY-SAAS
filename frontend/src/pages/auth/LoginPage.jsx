import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
} from 'lucide-react'

import usePlatformAuthStore, {
  homePathFor,
} from '../../store/platformAuthStore'

import { useT } from '../../store/langStore'
import { LanguageSelector } from '../../components/landing/PublicLayout'

export default function LoginPage() {
  const t = useT()
  const navigate = useNavigate()

  const login = usePlatformAuthStore((s) => s.login)

  const [id, setId] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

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

      navigate(homePathFor(result.user, result.application), {
        replace: true,
      })
    } catch (err) {
      setError(err?.message || t('login_error_generic') || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const inputCls =
    'w-full rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3.5 text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100'

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-slate-100 via-emerald-50/60 to-teal-100">

      {/* Wrapper: top/bottom margin + rounded card */}
      <div className="mx-auto w-full max-w-[1500px] px-0 py-4 sm:px-4 lg:px-8 lg:py-6">
        {/* Grid: vertical on mobile, horizontal on desktop */}
        <div className="grid w-full grid-cols-1 gap-0 overflow-hidden rounded-[28px] shadow-2xl shadow-emerald-950/10 sm:rounded-[36px] lg:grid-cols-2">

          {/* LEFT — Brand panel */}
          <div className="relative flex min-w-0 items-center justify-center overflow-hidden bg-gradient-to-br from-indigo-950 via-violet-900 to-green-800 px-6 py-10 text-white sm:px-8 sm:py-12 lg:p-8 xl:p-10">
            <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-fuchsia-400/25 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-sky-400/20 blur-3xl" />

            <div className="relative flex flex-col items-center text-center">
              <img
                src="/quranic-academy-logo.png"
                alt="Quranic Academy logo"
                className="h-20 w-20 rounded-3xl object-contain shadow-2xl ring-1 ring-white/25 sm:h-24 sm:w-24 lg:h-28 lg:w-28"
              />
              <p className="mt-5 text-2xl font-extrabold tracking-wide text-white sm:text-3xl lg:text-2xl">
                {t('brand')}
              </p>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-violet-200 sm:text-base lg:text-sm">
                {t('footer_tag')}
              </p>
            </div>
          </div>

          {/* RIGHT — Login panel */}
          <div className="min-h-0 min-w-0 bg-white/80 backdrop-blur-xl">
            <div className="flex h-full w-full flex-col px-5 py-6 sm:px-8 sm:py-8 lg:px-10 xl:px-12">

              <div className="mb-4 flex justify-end">
                <LanguageSelector />
              </div>

              <form onSubmit={submit} className="flex flex-col">

                <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                  {t('login_title')}
                </h1>

                <p className="mt-1.5 text-sm text-slate-500">
                  {t('login_sub')}
                </p>

                {error && (
                  <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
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
                        type={showPw ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={inputCls}
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                        aria-label={showPw ? t('hide_password') : t('show_password')}
                      >
                        {showPw ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-amber-600 px-6 py-3.5 font-semibold text-white shadow-lg shadow-emerald-500/30 transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      {t('signing_in')}
                    </>
                  ) : (
                    t('sign_in')
                  )}
                </button>

                <p className="mt-5 text-center text-sm text-slate-500">
                  {t('no_account') || 'New school owner?'}{' '}
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                  >
                    {t('create_application') || 'Submit a school application'}
                    <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                  </Link>
                </p>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}