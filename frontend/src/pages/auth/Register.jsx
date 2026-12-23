import { useEffect, useMemo, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  School,
  UserRound,
  ArrowRight,
} from 'lucide-react'

import platformApi, {
  apiErrorFields,
  apiErrorMessage,
} from '../../services/platformApi'

import {
  FALLBACK_LOCATION_DATA,
  OTHER_CITY,
  citiesFor,
} from '../../constants/locations'

import { useT } from '../../store/langStore'
import PublicLayout, {
  LanguageSelector,
} from '../../components/landing/PublicLayout'

const inputCls = (err) =>
  `w-full rounded-2xl border ${
    err
      ? 'border-rose-400 bg-rose-50/50'
      : 'border-slate-200 bg-slate-50'
  } px-5 py-4 text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100`

function Field({ label, error, children }) {
  return (
    <div className="min-w-0">
      <label className="mb-2 block text-sm font-semibold text-slate-700">
        {label}
      </label>

      {children}

      {error && (
        <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  )
}

const EMPTY = {
  fullName: '',
  username: '',
  phoneNumber: '',
  email: '',
  password: '',
  schoolName: '',
  schoolAddress: '',
  countryOrRegion: '',
  administrativeArea: '',
  city: '',
  schoolPhoneNumber: '',
  schoolEmail: '',
}

export default function RegisterPage() {
  const t = useT()
  const navigate = useNavigate()

  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const [consent, setConsent] = useState(false)
  const [consentErr, setConsentErr] = useState('')
  const [countries, setCountries] = useState(FALLBACK_LOCATION_DATA)
  const [cityQuery, setCityQuery] = useState('')
  const [cityOpen, setCityOpen] = useState(false)

  useEffect(() => {
    platformApi
      .get('/public/locations')
      .then((r) => {
        const d = r.data?.data || r.data

        if (d?.countries?.length) {
          setCountries(d.countries)
        }
      })
      .catch(() => {
        // Fallback location constants are already available.
      })
  }, [])

  const country = countries.find(
    (c) => c.name === form.countryOrRegion,
  )

  const areas = country?.areas || []

  const cityOptions = useMemo(
    () =>
      citiesFor(
        countries,
        form.countryOrRegion,
        form.administrativeArea,
      ),
    [
      countries,
      form.countryOrRegion,
      form.administrativeArea,
    ],
  )

  const filteredCities = cityOptions.filter((c) =>
    c.toLowerCase().includes(cityQuery.toLowerCase()),
  )

  const set = (key, value) => {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }))

    setErrors((previous) => ({
      ...previous,
      [key]: undefined,
    }))
  }

  const validateClient = () => {
    const e = {}

    const required = [
      'fullName',
      'username',
      'phoneNumber',
      'email',
      'password',
      'schoolName',
      'schoolAddress',
      'countryOrRegion',
      'city',
    ]

    required.forEach((key) => {
      if (!form[key]?.trim()) {
        e[key] = 'required'
      }
    })

    if (
      form.email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)
    ) {
      e.email = 'invalid email format'
    }

    if (form.password && form.password.length < 8) {
      e.password = 'password must be at least 8 characters'
    }

    if (
      form.schoolEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.schoolEmail)
    ) {
      e.schoolEmail = 'invalid email format'
    }

    return e
  }

  const submit = async (ev) => {
    ev.preventDefault()

    if (submitting) return

    const clientErrors = validateClient()

    if (!consent) {
      setConsentErr('required')
    } else {
      setConsentErr('')
    }

    if (Object.keys(clientErrors).length || !consent) {
      setErrors(clientErrors)
      return
    }

    setSubmitting(true)

    try {
      const res = await platformApi.post('/auth/register', form)

      const d = res.data?.data || res.data || {}
      const ref = d.application?.reference || ''

      navigate(
        `/application-submitted?reference=${encodeURIComponent(ref)}`,
        { replace: true },
      )
    } catch (error) {
      const fields = apiErrorFields(error)

      if (Object.keys(fields).length) {
        setErrors(fields)
      } else {
        setErrors({
          form: apiErrorMessage(error),
        })
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PublicLayout bare>
      <div className="min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-slate-100 via-emerald-50/60 to-teal-100">

        {/* Wrapper: top/bottom margin + rounded card */}
        <div className="mx-auto w-full max-w-[1500px] px-0 py-4 sm:px-4 lg:px-8 lg:py-6">
          {/* Grid: vertical on mobile, horizontal on desktop */}
          <div className="grid w-full grid-cols-1 gap-0 overflow-hidden rounded-[28px] shadow-2xl shadow-emerald-950/10 sm:rounded-[36px] lg:grid-cols-[0.85fr_1.15fr]">

            {/* LEFT — Brand panel */}
            <div className="relative flex min-w-0 items-center justify-center overflow-hidden bg-gradient-to-br from-indigo-950 via-green-900 to-fuchsia-800 px-6 py-10 text-white sm:px-8 sm:py-12 lg:p-8 xl:p-10">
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

            {/* RIGHT — Registration form panel */}
            <div className="min-h-0 min-w-0 bg-white/80 backdrop-blur-xl">
              <div className="flex h-full w-full flex-col px-5 py-6 sm:px-8 sm:py-8 lg:px-10 xl:px-12">

                {/* Header */}
                <div className="mb-6 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                      {t('register_title')}
                    </h1>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                      {t('register_sub')}
                    </p>
                  </div>

                  <div className="shrink-0">
                    <LanguageSelector />
                  </div>
                </div>

                <form onSubmit={submit} noValidate className="space-y-6">
                  {errors.form && (
                    <p className="rounded-2xl bg-rose-50 px-5 py-4 text-sm font-medium text-rose-700">
                      {errors.form}
                    </p>
                  )}

                  {/* Owner details */}
                  <fieldset>
                    <legend className="mb-4 flex items-center gap-3 text-base font-bold text-slate-900">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-amber-600 text-white shadow-md shadow-emerald-500/20">
                        <UserRound className="h-4 w-4" />
                      </span>
                      {t('owner_details')}
                    </legend>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label={t('f_fullName')} error={errors.fullName}>
                        <input
                          className={inputCls(errors.fullName)}
                          value={form.fullName}
                          onChange={(e) => set('fullName', e.target.value)}
                          autoComplete="name"
                        />
                      </Field>

                      <Field label={t('f_username')} error={errors.username}>
                        <input
                          className={inputCls(errors.username)}
                          value={form.username}
                          onChange={(e) => set('username', e.target.value)}
                          autoComplete="username"
                        />
                      </Field>

                      <Field label={t('f_phone')} error={errors.phoneNumber}>
                        <input
                          className={inputCls(errors.phoneNumber)}
                          value={form.phoneNumber}
                          onChange={(e) => set('phoneNumber', e.target.value)}
                          autoComplete="tel"
                          inputMode="tel"
                          placeholder="+252 61 234 5678"
                        />
                      </Field>

                      <Field label={t('f_email')} error={errors.email}>
                        <input
                          type="email"
                          className={inputCls(errors.email)}
                          value={form.email}
                          onChange={(e) => set('email', e.target.value)}
                          autoComplete="email"
                        />
                      </Field>

                      <div className="sm:col-span-2">
                        <Field label={t('f_password')} error={errors.password}>
                          <div className="relative">
                            <input
                              type={showPw ? 'text' : 'password'}
                              className={inputCls(errors.password)}
                              value={form.password}
                              onChange={(e) => set('password', e.target.value)}
                              autoComplete="new-password"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPw((v) => !v)}
                              className="absolute end-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                              aria-label={showPw ? t('hide_password') : t('show_password')}
                            >
                              {showPw ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                            </button>
                          </div>
                        </Field>
                      </div>
                    </div>
                  </fieldset>

                  <div className="h-px bg-slate-200/80" />

                  {/* School details */}
                  <fieldset>
                    <legend className="mb-4 flex items-center gap-3 text-base font-bold text-slate-900">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/20">
                        <School className="h-4 w-4" />
                      </span>
                      {t('school_details')}
                    </legend>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label={t('f_schoolName')} error={errors.schoolName}>
                        <input
                          className={inputCls(errors.schoolName)}
                          value={form.schoolName}
                          onChange={(e) => set('schoolName', e.target.value)}
                        />
                      </Field>

                      <Field label={t('f_schoolPhone')} error={errors.schoolPhoneNumber}>
                        <input
                          className={inputCls(errors.schoolPhoneNumber)}
                          value={form.schoolPhoneNumber}
                          onChange={(e) => set('schoolPhoneNumber', e.target.value)}
                          inputMode="tel"
                        />
                      </Field>

                      <div className="sm:col-span-2">
                        <Field label={t('f_schoolAddress')} error={errors.schoolAddress}>
                          <input
                            className={inputCls(errors.schoolAddress)}
                            value={form.schoolAddress}
                            onChange={(e) => set('schoolAddress', e.target.value)}
                          />
                        </Field>
                      </div>

                      <Field label={t('f_schoolEmail')} error={errors.schoolEmail}>
                        <input
                          type="email"
                          className={inputCls(errors.schoolEmail)}
                          value={form.schoolEmail}
                          onChange={(e) => set('schoolEmail', e.target.value)}
                        />
                      </Field>

                      <Field label={t('f_country')} error={errors.countryOrRegion}>
                        <select
                          className={inputCls(errors.countryOrRegion)}
                          value={form.countryOrRegion}
                          onChange={(e) => {
                            set('countryOrRegion', e.target.value)
                            set('administrativeArea', '')
                            set('city', '')
                            setCityQuery('')
                          }}
                        >
                          <option value="">{t('select_country')}</option>
                          {countries.map((c) => (
                            <option key={c.name} value={c.name}>{c.name}</option>
                          ))}
                        </select>
                      </Field>

                      <Field label={t('f_area')} error={errors.administrativeArea}>
                        <select
                          className={inputCls(errors.administrativeArea)}
                          value={form.administrativeArea}
                          disabled={!areas.length}
                          onChange={(e) => {
                            set('administrativeArea', e.target.value)
                            set('city', '')
                            setCityQuery('')
                          }}
                        >
                          <option value="">{t('select_area')}</option>
                          {areas.map((a) => (
                            <option key={a.name} value={a.name}>{a.name}</option>
                          ))}
                        </select>
                      </Field>

                      <div className="relative sm:col-span-2">
                        <Field label={t('f_city')} error={errors.city}>
                          <input
                            className={inputCls(errors.city)}
                            value={cityOpen ? cityQuery : form.city || cityQuery}
                            placeholder={t('city_search')}
                            disabled={!form.countryOrRegion}
                            onFocus={() => setCityOpen(true)}
                            onChange={(e) => {
                              setCityQuery(e.target.value)
                              setCityOpen(true)
                            }}
                            onBlur={() => setTimeout(() => setCityOpen(false), 150)}
                            autoComplete="off"
                          />
                        </Field>

                        {cityOpen && form.countryOrRegion && (
                          <ul className="absolute z-20 mt-2 max-h-56 w-full overflow-auto rounded-2xl border border-slate-100 bg-white shadow-2xl">
                            {filteredCities.map((c) => (
                              <li key={c}>
                                <button
                                  type="button"
                                  className="w-full px-5 py-3 text-start text-sm text-slate-700 transition hover:bg-emerald-50"
                                  onMouseDown={() => {
                                    set('city', c)
                                    setCityQuery('')
                                    setCityOpen(false)
                                  }}
                                >
                                  {c}
                                </button>
                              </li>
                            ))}
                            {!filteredCities.length && (
                              <li className="px-5 py-4 text-sm text-slate-400">
                                {OTHER_CITY}
                              </li>
                            )}
                          </ul>
                        )}
                      </div>
                    </div>
                  </fieldset>

                  {/* Consent */}
                  <div>
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl px-5 py-4 text-sm leading-relaxed transition ${
                        consentErr
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-slate-50 text-slate-600 hover:bg-emerald-50/50'
                      } ring-1 ring-slate-100`}
                    >
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => {
                          setConsent(e.target.checked)
                          setConsentErr('')
                        }}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      {t('consent')}
                    </label>
                  </div>

                  {/* Submit */}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-amber-600 px-6 py-4 font-semibold text-white shadow-lg shadow-emerald-500/30 transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        {t('submitting')}
                      </>
                    ) : (
                      <>
                        {t('submit_register')}
                        <ArrowRight className="h-5 w-5 rtl:-scale-x-100" />
                      </>
                    )}
                  </button>

                  {/* Login link */}
                  <p className="text-center text-sm text-slate-500">
                    {t('already_account') || 'Already have an account?'}{' '}
                    <Link to="/login" className="font-semibold text-emerald-700 hover:underline">
                      {t('nav_login')}
                    </Link>
                  </p>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}