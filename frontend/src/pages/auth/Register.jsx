import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  School,
  UserRound,
  ArrowRight,
  ArrowLeft,
  Check,
  ShieldCheck,
  Lock,
  Globe,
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

import useLangStore, { useT } from '../../store/langStore'
import PublicLayout, {
  LanguageSelector,
} from '../../components/landing/PublicLayout'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_RE = /^[A-Za-z0-9_]{3,32}$/
const PHONE_RE = /^[+0-9][0-9\s\-()]{6,19}$/

const STEP_1_FIELDS = [
  'fullName',
  'username',
  'phoneNumber',
  'email',
  'password',
]

const STEP_2_FIELDS = [
  'schoolName',
  'schoolPhoneNumber',
  'schoolAddress',
  'schoolEmail',
  'countryOrRegion',
  'administrativeArea',
  'city',
]

const WIZARD_COPY = {
  so: {
    progressAria: 'Horumarka diiwaangelinta',
    stepLabel: 'Tallaabada',
    of: 'ka mid ah',
    completed: 'la dhammeeyay',
    step1Title: 'Faahfaahinta Akoonka Maamulaha',
    step2Title: 'Macluumaadka Madarasada',
    next: 'Xiga',
    back: 'Ka noqo',
    submit: 'Diiwaangeli',
    fixStep1: 'Fadlan hubi khaladaadka ku jira faahfaahinta akoonka maamulaha.',
    fixStep2: 'Fadlan hubi khaladaadka ku jira macluumaadka madarasada.',
    stepChanged: (n, title) => `Tallaabada ${n} ka mid ah 2: ${title}`,
  },
  en: {
    progressAria: 'Registration progress',
    stepLabel: 'Step',
    of: 'of',
    completed: 'completed',
    step1Title: 'Owner Account Details',
    step2Title: 'Madrasa Details',
    next: 'Next',
    back: 'Back',
    submit: 'Submit',
    fixStep1: 'Please review the errors in the admin account details.',
    fixStep2: 'Please review the errors in the madrasa details.',
    stepChanged: (n, title) => `Step ${n} of 2: ${title}`,
  },
  ar: {
    progressAria: 'تقدم التسجيل',
    stepLabel: 'الخطوة',
    of: 'من',
    completed: 'مكتملة',
    step1Title: 'بيانات حساب المالك',
    step2Title: 'معلومات المدرسة',
    next: 'التالي',
    back: 'رجوع',
    submit: 'تسجيل',
    fixStep1: 'يرجى مراجعة الأخطاء في بيانات حساب المدير.',
    fixStep2: 'يرجى مراجعة الأخطاء في معلومات المدرسة.',
    stepChanged: (n, title) => `الخطوة ${n} من 2: ${title}`,
  },
}

const TRUST_LINES = {
  so: [
    'Xogta ardaydaada waxay ahaanaysaa mid gaar u ah madarasadaada',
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

const inputCls = (err) =>
  `w-full rounded-xl border ${
    err
      ? 'border-rose-400 bg-rose-50/40'
      : 'border-neutral-300 bg-white'
  } min-h-[46px] px-4 py-2.5 text-[15px] text-slate-900 outline-none transition focus:border-[#064e3b] focus:ring-2 focus:ring-[#064e3b]/15`

function Field({ id, label, required = false, error, errorId, children }) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-semibold text-slate-700"
      >
        {label}
        {required && (
          <span aria-hidden="true" className="ms-1 text-rose-500">
            *
          </span>
        )}
      </label>

      {children}

      {error && (
        <p
          id={errorId}
          className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-600"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}

function RegistrationStepper({ step, steps, copy, onSelectStep }) {
  const progressValue = step === 1 ? 50 : 100

  return (
    <div className="mb-6">
      <style>{`
        .qa-wizard-progress {
          appearance: none;
          border: 0 solid;
          display: block;
          width: 100%;
          height: 0.25rem;
          border-radius: 9999px;
          background: #e5e5e5;
          overflow: clip;
        }
        .qa-wizard-progress::-webkit-progress-bar {
          background: transparent;
        }
        .qa-wizard-progress::-webkit-progress-value {
          background: #064e3b;
          border-radius: 9999px;
          transition: inline-size 0.25s ease;
        }
        .qa-wizard-progress::-moz-progress-bar {
          background: #064e3b;
          border-radius: 9999px;
          transition: inline-size 0.25s ease;
        }
      `}</style>

      <nav aria-label={copy.progressAria}>
        <ol className="grid grid-cols-2 gap-3">
          {steps.map((item) => {
            const isCompleted = step > item.number
            const isActive = step === item.number
            const Icon = item.icon

            return (
              <li key={item.number} aria-current={isActive ? 'step' : undefined}>
                <button
                  type="button"
                  onClick={() => onSelectStep(item.number)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-start transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#064e3b] ${
                    isActive
                      ? 'border-[#064e3b] bg-emerald-50/60'
                      : isCompleted
                        ? 'border-emerald-200 bg-white hover:bg-emerald-50/40'
                        : 'border-neutral-200 bg-neutral-50/70 hover:bg-neutral-100/70'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold transition ${
                      isCompleted
                        ? 'bg-[#064e3b] text-white'
                        : isActive
                          ? 'bg-[#064e3b] text-white'
                          : 'bg-neutral-200 text-neutral-600'
                    }`}
                    aria-hidden="true"
                  >
                    {isCompleted ? (
                      <Check className="h-4 w-4 stroke-[2.5]" />
                    ) : (
                      item.number
                    )}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
                      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>
                        {copy.stepLabel} {item.number}
                      </span>
                      {isCompleted && (
                        <span className="sr-only">({copy.completed})</span>
                      )}
                    </span>
                    <span
                      className={`mt-0.5 block truncate text-xs font-semibold sm:text-sm ${
                        isActive
                          ? 'text-[#022c22]'
                          : isCompleted
                            ? 'text-slate-800'
                            : 'text-neutral-500'
                      }`}
                    >
                      {item.title}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      <div className="mt-3 flex items-center gap-3">
        <progress
          className="qa-wizard-progress flex-1"
          value={progressValue}
          max={100}
          aria-label={copy.progressAria}
        />
        <span className="shrink-0 text-xs font-semibold tabular-nums text-neutral-500">
          {step} / {steps.length}
        </span>
      </div>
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
  const lang = useLangStore((s) => s.lang)
  const copy = WIZARD_COPY[lang] || WIZARD_COPY.so
  const navigate = useNavigate()
  const idPrefix = useId()

  const [step, setStep] = useState(1)
  const [formData, setFormData] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const [consent, setConsent] = useState(false)
  const [consentErr, setConsentErr] = useState('')
  const [countries, setCountries] = useState(FALLBACK_LOCATION_DATA)
  const [cityQuery, setCityQuery] = useState('')
  const [cityOpen, setCityOpen] = useState(false)
  const [announcement, setAnnouncement] = useState('')

  const stepHeadingRef = useRef(null)
  const fieldRefs = useRef({})
  const hasMountedRef = useRef(false)
  const pendingFocusFieldRef = useRef(null)

  const fieldId = (name) => `${idPrefix}-${name}`
  const errorId = (name) => `${idPrefix}-${name}-error`
  const registerRef = (name) => (el) => {
    if (el) fieldRefs.current[name] = el
  }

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

  // Move focus cleanly when switching wizard steps (or focus an error field if jumping back).
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      return
    }

    const pendingField = pendingFocusFieldRef.current
    if (pendingField && fieldRefs.current[pendingField]) {
      fieldRefs.current[pendingField].focus()
      pendingFocusFieldRef.current = null
      return
    }

    stepHeadingRef.current?.focus()
  }, [step])

  const country = countries.find(
    (c) => c.name === formData.countryOrRegion,
  )

  const areas = country?.areas || []

  const cityOptions = useMemo(
    () =>
      citiesFor(
        countries,
        formData.countryOrRegion,
        formData.administrativeArea,
      ),
    [
      countries,
      formData.countryOrRegion,
      formData.administrativeArea,
    ],
  )

  const filteredCities = cityOptions.filter((c) =>
    c.toLowerCase().includes(cityQuery.toLowerCase()),
  )

  const setField = (key, value) => {
    setFormData((previous) => ({
      ...previous,
      [key]: value,
    }))

    setErrors((previous) => {
      if (!previous[key] && !previous.form) return previous
      return {
        ...previous,
        [key]: undefined,
        form: undefined,
      }
    })
  }

  const validateStep1 = () => {
    const e = {}
    const required = ['fullName', 'username', 'phoneNumber', 'email', 'password']

    required.forEach((key) => {
      if (!formData[key]?.trim()) {
        e[key] = 'required'
      }
    })

    if (!e.username && !USERNAME_RE.test(formData.username)) {
      e.username = 'username must be 3-32 chars: letters, numbers, underscore'
    }

    if (!e.phoneNumber && !PHONE_RE.test(formData.phoneNumber.trim())) {
      e.phoneNumber = 'invalid phone number'
    }

    if (!e.email && !EMAIL_RE.test(formData.email.trim())) {
      e.email = 'invalid email format'
    }

    if (!e.password) {
      if (formData.password.length < 8) {
        e.password = 'password must be at least 8 characters'
      } else if (!/[A-Za-z]/.test(formData.password) || !/[0-9]/.test(formData.password)) {
        e.password = 'password must contain letters and numbers'
      }
    }

    return e
  }

  const validateStep2 = () => {
    const e = {}
    const required = ['schoolName', 'schoolAddress', 'countryOrRegion', 'city']

    required.forEach((key) => {
      if (!formData[key]?.trim()) {
        e[key] = 'required'
      }
    })

    if (
      formData.schoolPhoneNumber?.trim() &&
      !PHONE_RE.test(formData.schoolPhoneNumber.trim())
    ) {
      e.schoolPhoneNumber = 'invalid phone number'
    }

    if (
      formData.schoolEmail?.trim() &&
      !EMAIL_RE.test(formData.schoolEmail.trim())
    ) {
      e.schoolEmail = 'invalid email format'
    }

    return e
  }

  const focusFirstError = (errorMap, orderedFields, targetStep) => {
    const first = orderedFields.find((key) => Boolean(errorMap[key]))
    if (!first) return

    if (targetStep && targetStep !== step) {
      pendingFocusFieldRef.current = first
      setStep(targetStep)
      return
    }

    fieldRefs.current[first]?.focus()
  }

  const clearStepErrors = (fieldList) => {
    setErrors((previous) => {
      const next = { ...previous }
      fieldList.forEach((key) => {
        delete next[key]
      })
      delete next.form
      return next
    })
  }

  const handleNext = () => {
    const step1Errors = validateStep1()

    if (Object.keys(step1Errors).length) {
      setErrors((previous) => ({
        ...previous,
        ...step1Errors,
        form: undefined,
      }))
      setAnnouncement(copy.fixStep1)
      focusFirstError(step1Errors, STEP_1_FIELDS, 1)
      return
    }

    clearStepErrors(STEP_1_FIELDS)
    setStep(2)
    setAnnouncement(copy.stepChanged(2, copy.step2Title))
  }

  const handleBack = () => {
    setErrors((previous) => ({ ...previous, form: undefined }))
    setStep(1)
    setAnnouncement(copy.stepChanged(1, copy.step1Title))
  }

  const handleSelectStep = (targetStep) => {
    if (submitting || targetStep === step) return

    if (targetStep < step) {
      handleBack()
      return
    }

    if (targetStep === 2) {
      handleNext()
    }
  }

  const handleSubmit = async (ev) => {
    ev.preventDefault()

    if (submitting) return

    // Pressing Enter on Step 1 advances to Step 2 instead of prematurely posting.
    if (step === 1) {
      handleNext()
      return
    }

    const step1Errors = validateStep1()
    if (Object.keys(step1Errors).length) {
      setErrors((previous) => ({
        ...previous,
        ...step1Errors,
        form: undefined,
      }))
      setAnnouncement(copy.fixStep1)
      focusFirstError(step1Errors, STEP_1_FIELDS, 1)
      return
    }

    const step2Errors = validateStep2()
    if (!consent) {
      setConsentErr('required')
    } else {
      setConsentErr('')
    }

    if (Object.keys(step2Errors).length || !consent) {
      setErrors((previous) => ({
        ...previous,
        ...step2Errors,
        form: undefined,
      }))
      setAnnouncement(copy.fixStep2)
      if (Object.keys(step2Errors).length) {
        focusFirstError(step2Errors, STEP_2_FIELDS, 2)
      } else {
        fieldRefs.current.consent?.focus()
      }
      return
    }

    setSubmitting(true)
    setErrors({})

    try {
      const res = await platformApi.post('/auth/register', formData)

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

        const hasStep1Error = STEP_1_FIELDS.some((key) => Boolean(fields[key]))
        if (hasStep1Error) {
          setAnnouncement(copy.fixStep1)
          focusFirstError(fields, STEP_1_FIELDS, 1)
        } else {
          setAnnouncement(copy.fixStep2)
          focusFirstError(fields, STEP_2_FIELDS, 2)
        }
      } else {
        const message = apiErrorMessage(error)
        setErrors({ form: message })
        setAnnouncement(message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const steps = [
    { number: 1, title: copy.step1Title, icon: UserRound },
    { number: 2, title: copy.step2Title, icon: School },
  ]

  const trustLines = TRUST_LINES[lang] || TRUST_LINES.so
  const trustIcons = [Lock, ShieldCheck, Globe]

  return (
    <PublicLayout bare>
      <div className="flex min-h-screen w-full items-center justify-center overflow-x-hidden bg-neutral-50 px-0 py-4 sm:px-6 lg:px-8 lg:py-8">

        {/* Wrapper: rounded split card */}
        <div className="mx-auto w-full max-w-[1440px]">
          {/* Grid: vertical on mobile, horizontal on desktop */}
          <div className="grid w-full grid-cols-1 gap-0 overflow-hidden border border-neutral-200 bg-white shadow-xl shadow-emerald-950/5 sm:rounded-3xl lg:grid-cols-[0.82fr_1.18fr]">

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

            {/* RIGHT — Registration wizard panel */}
            <div className="min-h-0 min-w-0 bg-white">
              <div className="flex h-full w-full flex-col px-5 py-6 sm:px-8 sm:py-8 lg:px-10 xl:px-12">

                {/* Top bar: back to home + language */}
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

                {/* Header */}
                <div className="mb-6 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h1
                      id={`${idPrefix}-title`}
                      className="text-xl font-bold text-slate-900 sm:text-2xl"
                    >
                      {t('register_title')}
                    </h1>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                      {t('register_sub')}
                    </p>
                  </div>
                </div>

                {/* 2-Step Indicator + Progress Bar */}
                <RegistrationStepper
                  step={step}
                  steps={steps}
                  copy={copy}
                  onSelectStep={handleSelectStep}
                />

                {/* Screen-reader live region for step changes & validation summaries */}
                <div className="sr-only" role="status" aria-live="polite">
                  {announcement}
                </div>

                <form
                  onSubmit={handleSubmit}
                  method="POST"
                  noValidate
                  aria-labelledby={`${idPrefix}-title`}
                  className="flex flex-1 flex-col justify-between space-y-6"
                >
                  <div className="space-y-5">
                    {errors.form && (
                      <p
                        role="alert"
                        className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-medium text-rose-700"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{errors.form}</span>
                      </p>
                    )}

                    {/* STEP 1 — Admin Account Details */}
                    {step === 1 && (
                      <fieldset className="space-y-5">
                        <legend
                          ref={stepHeadingRef}
                          tabIndex={-1}
                          className="mb-3 flex items-center gap-2.5 text-base font-bold text-[#022c22] outline-none"
                        >
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-[#064e3b] ring-1 ring-emerald-900/10">
                            <UserRound className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span>{copy.step1Title}</span>
                        </legend>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field
                            id={fieldId('fullName')}
                            label={t('f_fullName')}
                            required
                            error={errors.fullName}
                            errorId={errorId('fullName')}
                          >
                            <input
                              ref={registerRef('fullName')}
                              id={fieldId('fullName')}
                              name="fullName"
                              required
                              className={inputCls(errors.fullName)}
                              value={formData.fullName}
                              onChange={(e) => setField('fullName', e.target.value)}
                              autoComplete="name"
                              enterKeyHint="next"
                              aria-invalid={errors.fullName ? 'true' : 'false'}
                              aria-describedby={errors.fullName ? errorId('fullName') : undefined}
                            />
                          </Field>

                          <Field
                            id={fieldId('username')}
                            label={t('f_username')}
                            required
                            error={errors.username}
                            errorId={errorId('username')}
                          >
                            <input
                              ref={registerRef('username')}
                              id={fieldId('username')}
                              name="username"
                              required
                              className={inputCls(errors.username)}
                              value={formData.username}
                              onChange={(e) => setField('username', e.target.value)}
                              autoComplete="username"
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              enterKeyHint="next"
                              aria-invalid={errors.username ? 'true' : 'false'}
                              aria-describedby={errors.username ? errorId('username') : undefined}
                            />
                          </Field>

                          <Field
                            id={fieldId('phoneNumber')}
                            label={t('f_phone')}
                            required
                            error={errors.phoneNumber}
                            errorId={errorId('phoneNumber')}
                          >
                            <input
                              ref={registerRef('phoneNumber')}
                              id={fieldId('phoneNumber')}
                              name="phoneNumber"
                              type="tel"
                              required
                              className={inputCls(errors.phoneNumber)}
                              value={formData.phoneNumber}
                              onChange={(e) => setField('phoneNumber', e.target.value)}
                              autoComplete="tel"
                              inputMode="tel"
                              placeholder="+252 61 234 5678"
                              enterKeyHint="next"
                              aria-invalid={errors.phoneNumber ? 'true' : 'false'}
                              aria-describedby={errors.phoneNumber ? errorId('phoneNumber') : undefined}
                            />
                          </Field>

                          <Field
                            id={fieldId('email')}
                            label={t('f_email')}
                            required
                            error={errors.email}
                            errorId={errorId('email')}
                          >
                            <input
                              ref={registerRef('email')}
                              id={fieldId('email')}
                              name="email"
                              type="email"
                              required
                              className={inputCls(errors.email)}
                              value={formData.email}
                              onChange={(e) => setField('email', e.target.value)}
                              autoComplete="email"
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              enterKeyHint="next"
                              aria-invalid={errors.email ? 'true' : 'false'}
                              aria-describedby={errors.email ? errorId('email') : undefined}
                            />
                          </Field>

                          <div className="sm:col-span-2">
                            <Field
                              id={fieldId('password')}
                              label={t('f_password')}
                              required
                              error={errors.password}
                              errorId={errorId('password')}
                            >
                              <div className="relative">
                                <input
                                  ref={registerRef('password')}
                                  id={fieldId('password')}
                                  name="password"
                                  type={showPw ? 'text' : 'password'}
                                  required
                                  minLength={8}
                                  className={`${inputCls(errors.password)} pe-12`}
                                  value={formData.password}
                                  onChange={(e) => setField('password', e.target.value)}
                                  autoComplete="new-password"
                                  enterKeyHint="next"
                                  aria-invalid={errors.password ? 'true' : 'false'}
                                  aria-describedby={errors.password ? errorId('password') : undefined}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowPw((v) => !v)}
                                  className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                                  aria-pressed={showPw}
                                  aria-label={showPw ? t('hide_password') : t('show_password')}
                                >
                                  {showPw ? (
                                    <EyeOff className="h-5 w-5" aria-hidden="true" />
                                  ) : (
                                    <Eye className="h-5 w-5" aria-hidden="true" />
                                  )}
                                </button>
                              </div>
                            </Field>
                          </div>
                        </div>
                      </fieldset>
                    )}

                    {/* STEP 2 — Madarasa Details */}
                    {step === 2 && (
                      <fieldset className="space-y-5">
                        <legend
                          ref={stepHeadingRef}
                          tabIndex={-1}
                          className="mb-3 flex items-center gap-2.5 text-base font-bold text-[#022c22] outline-none"
                        >
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-[#064e3b] ring-1 ring-emerald-900/10">
                            <School className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span>{copy.step2Title}</span>
                        </legend>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field
                            id={fieldId('schoolName')}
                            label={t('f_schoolName')}
                            required
                            error={errors.schoolName}
                            errorId={errorId('schoolName')}
                          >
                            <input
                              ref={registerRef('schoolName')}
                              id={fieldId('schoolName')}
                              name="schoolName"
                              required
                              className={inputCls(errors.schoolName)}
                              value={formData.schoolName}
                              onChange={(e) => setField('schoolName', e.target.value)}
                              autoComplete="organization"
                              enterKeyHint="next"
                              aria-invalid={errors.schoolName ? 'true' : 'false'}
                              aria-describedby={errors.schoolName ? errorId('schoolName') : undefined}
                            />
                          </Field>

                          <Field
                            id={fieldId('schoolPhoneNumber')}
                            label={t('f_schoolPhone')}
                            error={errors.schoolPhoneNumber}
                            errorId={errorId('schoolPhoneNumber')}
                          >
                            <input
                              ref={registerRef('schoolPhoneNumber')}
                              id={fieldId('schoolPhoneNumber')}
                              name="schoolPhoneNumber"
                              type="tel"
                              className={inputCls(errors.schoolPhoneNumber)}
                              value={formData.schoolPhoneNumber}
                              onChange={(e) => setField('schoolPhoneNumber', e.target.value)}
                              inputMode="tel"
                              enterKeyHint="next"
                              aria-invalid={errors.schoolPhoneNumber ? 'true' : 'false'}
                              aria-describedby={errors.schoolPhoneNumber ? errorId('schoolPhoneNumber') : undefined}
                            />
                          </Field>

                          <div className="sm:col-span-2">
                            <Field
                              id={fieldId('schoolAddress')}
                              label={t('f_schoolAddress')}
                              required
                              error={errors.schoolAddress}
                              errorId={errorId('schoolAddress')}
                            >
                              <input
                                ref={registerRef('schoolAddress')}
                                id={fieldId('schoolAddress')}
                                name="schoolAddress"
                                required
                                className={inputCls(errors.schoolAddress)}
                                value={formData.schoolAddress}
                                onChange={(e) => setField('schoolAddress', e.target.value)}
                                autoComplete="street-address"
                                enterKeyHint="next"
                                aria-invalid={errors.schoolAddress ? 'true' : 'false'}
                                aria-describedby={errors.schoolAddress ? errorId('schoolAddress') : undefined}
                              />
                            </Field>
                          </div>

                          <Field
                            id={fieldId('schoolEmail')}
                            label={t('f_schoolEmail')}
                            error={errors.schoolEmail}
                            errorId={errorId('schoolEmail')}
                          >
                            <input
                              ref={registerRef('schoolEmail')}
                              id={fieldId('schoolEmail')}
                              name="schoolEmail"
                              type="email"
                              className={inputCls(errors.schoolEmail)}
                              value={formData.schoolEmail}
                              onChange={(e) => setField('schoolEmail', e.target.value)}
                              autoComplete="email"
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              enterKeyHint="next"
                              aria-invalid={errors.schoolEmail ? 'true' : 'false'}
                              aria-describedby={errors.schoolEmail ? errorId('schoolEmail') : undefined}
                            />
                          </Field>

                          <Field
                            id={fieldId('countryOrRegion')}
                            label={t('f_country')}
                            required
                            error={errors.countryOrRegion}
                            errorId={errorId('countryOrRegion')}
                          >
                            <select
                              ref={registerRef('countryOrRegion')}
                              id={fieldId('countryOrRegion')}
                              name="countryOrRegion"
                              required
                              className={inputCls(errors.countryOrRegion)}
                              value={formData.countryOrRegion}
                              onChange={(e) => {
                                setField('countryOrRegion', e.target.value)
                                setField('administrativeArea', '')
                                setField('city', '')
                                setCityQuery('')
                              }}
                              aria-invalid={errors.countryOrRegion ? 'true' : 'false'}
                              aria-describedby={errors.countryOrRegion ? errorId('countryOrRegion') : undefined}
                            >
                              <option value="">{t('select_country')}</option>
                              {countries.map((c) => (
                                <option key={c.name} value={c.name}>{c.name}</option>
                              ))}
                            </select>
                          </Field>

                          <Field
                            id={fieldId('administrativeArea')}
                            label={t('f_area')}
                            error={errors.administrativeArea}
                            errorId={errorId('administrativeArea')}
                          >
                            <select
                              ref={registerRef('administrativeArea')}
                              id={fieldId('administrativeArea')}
                              name="administrativeArea"
                              className={inputCls(errors.administrativeArea)}
                              value={formData.administrativeArea}
                              disabled={!areas.length}
                              onChange={(e) => {
                                setField('administrativeArea', e.target.value)
                                setField('city', '')
                                setCityQuery('')
                              }}
                              aria-invalid={errors.administrativeArea ? 'true' : 'false'}
                              aria-describedby={errors.administrativeArea ? errorId('administrativeArea') : undefined}
                            >
                              <option value="">{t('select_area')}</option>
                              {areas.map((a) => (
                                <option key={a.name} value={a.name}>{a.name}</option>
                              ))}
                            </select>
                          </Field>

                          <div className="relative">
                            <Field
                              id={fieldId('city')}
                              label={t('f_city')}
                              required
                              error={errors.city}
                              errorId={errorId('city')}
                            >
                              <input
                                ref={registerRef('city')}
                                id={fieldId('city')}
                                name="city"
                                required
                                className={inputCls(errors.city)}
                                value={cityOpen ? cityQuery : formData.city || cityQuery}
                                placeholder={t('city_search')}
                                disabled={!formData.countryOrRegion}
                                onFocus={() => setCityOpen(true)}
                                onChange={(e) => {
                                  setCityQuery(e.target.value)
                                  setCityOpen(true)
                                }}
                                onBlur={() => setTimeout(() => setCityOpen(false), 150)}
                                autoComplete="off"
                                enterKeyHint="done"
                                aria-invalid={errors.city ? 'true' : 'false'}
                                aria-describedby={errors.city ? errorId('city') : undefined}
                              />
                            </Field>

                            {cityOpen && formData.countryOrRegion && (
                              <ul className="absolute z-20 mt-2 max-h-56 w-full overflow-auto rounded-2xl border border-slate-100 bg-white shadow-2xl">
                                {filteredCities.map((c) => (
                                  <li key={c}>
                                    <button
                                      type="button"
                                      className="w-full px-5 py-3 text-start text-sm text-slate-700 transition hover:bg-emerald-50"
                                      onMouseDown={() => {
                                        setField('city', c)
                                        setCityQuery('')
                                        setCityOpen(false)
                                      }}
                                    >
                                      {c}
                                    </button>
                                  </li>
                                ))}
                                {!filteredCities.length && (
                                  <li className="px-5 py-3 text-sm text-slate-400">
                                    <button
                                      type="button"
                                      className="w-full text-start transition hover:text-emerald-700"
                                      onMouseDown={() => {
                                        setField('city', OTHER_CITY)
                                        setCityQuery('')
                                        setCityOpen(false)
                                      }}
                                    >
                                      {OTHER_CITY}
                                    </button>
                                  </li>
                                )}
                              </ul>
                            )}
                          </div>
                        </div>

                        {/* Consent */}
                        <div className="pt-1">
                          <label
                            htmlFor={fieldId('consent')}
                            className={`flex cursor-pointer items-start gap-3 rounded-2xl px-5 py-4 text-sm leading-relaxed transition ring-1 ${
                              consentErr
                                ? 'bg-rose-50 text-rose-700 ring-rose-200'
                                : 'bg-slate-50 text-slate-600 ring-slate-100 hover:bg-emerald-50/50'
                            }`}
                          >
                            <input
                              ref={registerRef('consent')}
                              id={fieldId('consent')}
                              name="consent"
                              type="checkbox"
                              required
                              checked={consent}
                              onChange={(e) => {
                                setConsent(e.target.checked)
                                setConsentErr('')
                              }}
                              aria-invalid={consentErr ? 'true' : 'false'}
                              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-600 accent-emerald-600 focus:ring-emerald-500"
                            />
                            <span>{t('consent')}</span>
                          </label>
                          {consentErr && (
                            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-600">
                              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{consentErr}</span>
                            </p>
                          )}
                        </div>
                      </fieldset>
                    )}
                  </div>

                  {/* Actions & Login Link */}
                  <div className="space-y-4 pt-2">
                    {step === 1 ? (
                      <button
                        type="submit"
                        enterKeyHint="next"
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#064e3b] px-6 py-3 font-semibold text-white transition-colors hover:bg-[#022c22]"
                      >
                        <span>{copy.next}</span>
                        <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                      </button>
                    ) : (
                      <div className="flex flex-col-reverse gap-3 sm:flex-row">
                        <button
                          type="button"
                          onClick={handleBack}
                          disabled={submitting}
                          enterKeyHint="previous"
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-6 py-3 font-semibold text-slate-700 transition-colors hover:bg-neutral-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:min-w-[140px]"
                        >
                          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                          <span>{copy.back}</span>
                        </button>

                        <button
                          type="submit"
                          disabled={submitting}
                          enterKeyHint="done"
                          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#064e3b] px-6 py-3 font-semibold text-white transition-colors hover:bg-[#022c22] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {submitting ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                              <span>{t('submitting')}</span>
                            </>
                          ) : (
                            <>
                              <span>{copy.submit}</span>
                              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {/* Login link */}
                    <p className="text-center text-sm text-neutral-600">
                      {t('already_account') || 'Already have an account?'}{' '}
                      <Link to="/login" className="font-semibold text-[#064e3b] hover:underline">
                        {t('nav_login')}
                      </Link>
                    </p>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}