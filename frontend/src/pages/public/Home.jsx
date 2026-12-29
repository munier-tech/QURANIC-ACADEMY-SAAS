import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Users,
  GraduationCap,
  BookOpen,
  CalendarCheck,
  BookMarked,
  Award,
  Wallet,
  Bell,
  TrendingUp,
  ShieldCheck,
  ArrowRight,
  Check,
  Plus,
  Minus,
  Phone,
} from 'lucide-react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import PublicLayout from '../../components/landing/PublicLayout'
import {
  PhoneFrame,
  AdminDashboardScreen,
  AttendanceScreen,
  FeesScreen,
} from '../../components/landing/PhoneMockups'
import { useT } from '../../store/langStore'

// eslint-disable-next-line react-refresh/only-export-components
export const FEATURES = [
  { key: 'f_students', icon: Users, available: true },
  { key: 'f_teachers', icon: GraduationCap, available: true },
  { key: 'f_classes', icon: BookOpen, available: true },
  { key: 'f_attendance', icon: CalendarCheck, available: true },
  { key: 'f_quran', icon: BookMarked, available: true },
  { key: 'f_exams', icon: Award, available: true },
  { key: 'f_fees', icon: Wallet, available: true },
  { key: 'f_perf', icon: TrendingUp, available: true },
  { key: 'f_rbac', icon: ShieldCheck, available: true },
  { key: 'f_parents', icon: Bell, available: false },
]

const EASE = [0.22, 1, 0.36, 1]

export function Reveal({ children, delay = 0, className = '' }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -30px 0px' }}
      transition={{ duration: 0.38, delay: Math.min(delay, 180) / 1000, ease: EASE }}
    >
      {children}
    </motion.div>
  )
}

/* ---------- Kept for external compatibility (PublicPages) ---------- */
export function DashboardPreview({ src, captionKey, label = 'Quranic Academy', className = '' }) {
  const t = useT()
  return (
    <figure className={`mx-auto w-full max-w-[270px] ${className}`}>
      <PhoneFrame src={src} alt={captionKey ? t(captionKey) : label} />
      {captionKey && (
        <figcaption className="mt-3 text-center text-xs font-medium text-slate-600">
          {t(captionKey)}
        </figcaption>
      )}
    </figure>
  )
}

/* ---------- 4 Practical Product Tabs (Single Active Screenshot) ---------- */
function TabbedShowcase() {
  const t = useT()
  const [active, setActive] = useState('students')

  const tabs = [
    {
      id: 'students',
      label: t('tab_students'),
      title: t('f_students'),
      desc: t('f_students_d'),
      bullets: [t('show_students_b1'), t('show_students_b2'), t('show_students_b3')],
      src: '/screenshots/final-fixes/mobile-students.png',
    },
    {
      id: 'attendance',
      label: t('tab_attendance'),
      title: t('f_attendance'),
      desc: t('show_card_attendance_d'),
      bullets: [t('show_att_b1'), t('show_att_b2'), t('show_att_b3')],
      node: <AttendanceScreen />,
    },
    {
      id: 'quran',
      label: t('tab_quran'),
      title: t('f_quran'),
      desc: t('f_quran_d'),
      bullets: [t('show_quran_b1'), t('show_quran_b2'), t('show_quran_b3')],
      src: '/screenshots/final-fixes/mobile-quran.png',
    },
    {
      id: 'fees',
      label: t('tab_fees'),
      title: t('f_fees'),
      desc: t('show_card_fees_d'),
      bullets: [t('show_fees_b1'), t('show_fees_b2'), t('show_fees_b3')],
      node: <FeesScreen />,
    },
  ]

  const current = tabs.find((item) => item.id === active) || tabs[0]

  return (
    <div className="rounded-3xl border border-emerald-950/15 bg-slate-50/70 p-5 sm:p-8 lg:p-10">
      <div className="mx-auto mb-8 flex max-w-full justify-center sm:mb-10">
        <div
          role="tablist"
          aria-label={t('features_title')}
          className="inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-emerald-950/15 bg-white p-1 sm:flex-wrap"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === active
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActive(tab.id)}
                className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-semibold transition-colors sm:px-5 ${
                  isActive
                    ? 'bg-[#022c22] text-amber-300'
                    : 'text-slate-600 hover:text-[#022c22]'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: EASE }}
          className="grid items-center gap-8 md:grid-cols-12 md:gap-12"
        >
          <div className="order-2 md:order-1 md:col-span-6 lg:col-span-7">
            <h3 className="text-2xl font-bold tracking-tight text-[#022c22] sm:text-3xl">
              {current.title}
            </h3>
            <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-slate-600">
              {current.desc}
            </p>

            <ul className="mt-6 space-y-3">
              {current.bullets.map((b) => (
                <li key={b} className="flex items-start gap-2.5 text-sm text-slate-800">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>

            <div className="mt-7">
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#022c22] underline decoration-amber-400 decoration-2 underline-offset-4 hover:text-emerald-800"
              >
                {t('nav_register')}
                <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="order-1 flex justify-center md:order-2 md:col-span-6 lg:col-span-5">
            <div className="w-full max-w-[245px]">
              <PhoneFrame src={current.src} alt={current.title}>
                {current.node}
              </PhoneFrame>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/* ---------- Clean 3x3 Features Grid ---------- */
export function FeatureCards() {
  const t = useT()
  const activeFeatures = FEATURES.filter((f) => f.available).slice(0, 9)

  return (
    <div className="grid w-full grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {activeFeatures.map((f, i) => {
        const Icon = f.icon
        return (
          <Reveal key={f.key} delay={(i % 3) * 40} className="h-full">
            <article className="flex h-full flex-col rounded-2xl border border-emerald-900/15 bg-white p-6 transition-colors hover:border-emerald-700/40">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#064e3b] ring-1 ring-emerald-950/10">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>

              <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-[#022c22]">
                {t(f.key)}
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
                {t(`${f.key}_d`)}
              </p>
            </article>
          </Reveal>
        )
      })}
    </div>
  )
}

/* ---------- 4-Step Operational Workflow ---------- */
export function HowSteps() {
  const t = useT()
  const steps = [1, 2, 3, 4].map((n) => ({
    num: n,
    title: t(`how4_${n}_t`),
    desc: t(`how4_${n}_d`),
  }))

  return (
    <ol className="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {steps.map((s, i) => (
        <Reveal key={s.num} delay={i * 45} className="h-full">
          <li className="flex h-full flex-col rounded-2xl border border-emerald-950/15 bg-white p-6">
            <h3 className="text-[15px] font-semibold tracking-tight text-[#022c22]">
              {s.title}
            </h3>
            <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
              {s.desc}
            </p>
          </li>
        </Reveal>
      ))}
    </ol>
  )
}

/* ---------- Clean Native <details> FAQ Accordion ---------- */
export function Faq() {
  const t = useT()
  const items = [
    ['faq_q1', 'faq_a1'],
    ['faq_q2', 'faq_a2'],
    ['faq_q3', 'faq_a3'],
    ['faq_q4', 'faq_a4'],
  ]

  return (
    <div className="w-full divide-y divide-slate-200 overflow-hidden rounded-2xl border border-emerald-950/15 bg-white">
      {items.map(([q, a], i) => (
        <details key={q} className="qa-faq-item group" open={i === 0}>
          <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 px-5 py-4 text-start text-[15px] font-semibold text-[#022c22] transition-colors hover:bg-slate-50 sm:px-6">
            <span>{t(q)}</span>
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-600 group-open:border-[#022c22] group-open:bg-[#022c22] group-open:text-amber-300"
              aria-hidden="true"
            >
              <Plus className="h-3.5 w-3.5 group-open:hidden" />
              <Minus className="hidden h-3.5 w-3.5 group-open:block" />
            </span>
          </summary>
          <div className="px-5 pb-5 text-sm leading-relaxed text-slate-600 sm:px-6">
            {t(a)}
          </div>
        </details>
      ))}
    </div>
  )
}

/* ---------- Pricing Section (3-Tier Grid) ---------- */
function PricingSection() {
  const t = useT()

  const plans = [
    {
      id: 'free',
      name: t('p_free_name'),
      price: t('p_free_price'),
      period: t('p_free_period'),
      sub: t('p_free_sub'),
      items: [t('p_free_i1'), t('p_free_i2'), t('p_free_i3'), t('p_free_i4')],
      cta: t('p_free_cta'),
      to: '/register',
      featured: false,
    },
    {
      id: 'pro',
      name: t('p_pro_name'),
      price: t('p_pro_price'),
      period: t('p_pro_period'),
      sub: t('p_pro_sub'),
      items: [t('p_pro_i1'), t('p_pro_i2'), t('p_pro_i3'), t('p_pro_i4')],
      note: t('p_pro_note'),
      cta: t('p_pro_cta'),
      to: '/register',
      featured: true,
    },
    {
      id: 'enterprise',
      name: t('p_ent_name'),
      price: t('p_ent_price'),
      period: t('p_ent_period'),
      sub: t('p_ent_sub'),
      items: [t('p_ent_i1'), t('p_ent_i2'), t('p_ent_i3'), t('p_ent_i4')],
      cta: t('p_ent_cta'),
      to: '/contact',
      featured: false,
    },
  ]

  return (
    <section
      id="pricing"
      className="w-full scroll-mt-24 border-t border-slate-200/80 bg-white py-16 sm:py-24"
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 xl:px-10">
        <Reveal>
          <div className="mx-auto mb-10 max-w-xl text-center sm:mb-12">
            <h2 className="text-[clamp(1.65rem,3.4vw,2.25rem)] font-bold tracking-[-0.02em] text-[#022c22]">
              {t('pricing_title')}
            </h2>
            <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600">
              {t('pricing_sub')}
            </p>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3 xl:gap-8">
          {plans.map((plan, i) => (
            <Reveal key={plan.id} delay={i * 50} className="h-full">
              <article
                className={`relative flex h-full flex-col rounded-3xl p-6 transition-colors sm:p-7 ${
                  plan.featured
                    ? 'border-2 border-amber-400 bg-[#022c22] text-white shadow-xl'
                    : 'border-2 border-emerald-900/20 bg-white text-slate-800 shadow-sm hover:border-emerald-700/50'
                }`}
              >
                {plan.featured && (
                  <span className="absolute -top-3 start-6 inline-flex items-center rounded-full bg-[#eab308] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#022c22]">
                    {t('pricing_badge_popular')}
                  </span>
                )}

                <h3
                  className={`text-sm font-bold uppercase tracking-wider ${
                    plan.featured ? 'text-amber-300' : 'text-emerald-800'
                  }`}
                >
                  {plan.name}
                </h3>

                <div className="mt-4 flex items-baseline gap-1">
                  <span
                    className={`text-3xl font-bold tracking-tight ${
                      plan.featured ? 'text-white' : 'text-[#022c22]'
                    }`}
                  >
                    {plan.price}
                  </span>
                  {plan.period && (
                    <span
                      className={`text-sm font-medium ${
                        plan.featured ? 'text-emerald-200/80' : 'text-slate-500'
                      }`}
                    >
                      {plan.period}
                    </span>
                  )}
                </div>

                <p
                  className={`mt-2.5 text-sm leading-relaxed ${
                    plan.featured ? 'text-emerald-100/85' : 'text-slate-600'
                  }`}
                >
                  {plan.sub}
                </p>

                <ul
                  className={`mt-6 space-y-3 border-t pt-6 ${
                    plan.featured ? 'border-white/15' : 'border-emerald-900/10'
                  }`}
                >
                  {plan.items.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm">
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                          plan.featured
                            ? 'bg-amber-400/20 text-amber-300'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                      <span className={plan.featured ? 'text-emerald-50/95' : 'text-slate-800'}>
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-6">
                  {plan.note && (
                    <p className="mb-3 text-xs leading-relaxed text-amber-200/90">
                      {plan.note}
                    </p>
                  )}

                  {plan.id === 'enterprise' && (
                    <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-emerald-900">
                      <a href="tel:+252636965531" className="inline-flex items-center gap-1.5 transition hover:text-emerald-700">
                        <Phone className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        +252 63 6965531
                      </a>
                      <a href="tel:+252633306376" className="inline-flex items-center gap-1.5 transition hover:text-emerald-700">
                        <Phone className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        +252 63 3306376
                      </a>
                    </div>
                  )}

                  <Link
                    to={plan.to}
                    className={`inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full px-5 text-sm font-semibold transition ${
                      plan.featured
                        ? 'bg-[#eab308] text-[#022c22] hover:bg-[#facc15]'
                        : 'border border-emerald-900/20 bg-emerald-50 text-[#022c22] hover:border-emerald-400 hover:bg-emerald-100'
                    }`}
                  >
                    {plan.cta}
                    <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- Main Landing Page (Grounded, Editorial, High-Clarity) ---------- */
export default function Home() {
  const t = useT()
  const reduce = useReducedMotion()
  const location = useLocation()

  useEffect(() => {
    if (!location.hash) return
    const id = location.hash.slice(1)
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
    return () => window.clearTimeout(timer)
  }, [location.hash])

  const heroAnim = (delay) => ({
    initial: reduce ? false : { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.4, delay, ease: EASE },
  })

  return (
    <PublicLayout>
      {/* 1. HERO — Direct value, 2 actions, 1 clean product screenshot */}
      <section className="w-full bg-[#022c22]">
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 items-center gap-8 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-24 xl:px-10">
          <div className="lg:col-span-7">
            <motion.h1
              className="text-[clamp(2rem,4.4vw,3.35rem)] font-bold leading-[1.1] tracking-[-0.025em] text-white"
              {...heroAnim(0)}
            >
              {t('hero_title')}
            </motion.h1>

            <motion.p
              className="mt-5 max-w-xl text-base leading-relaxed text-emerald-100/85 sm:text-[17px]"
              {...heroAnim(0.08)}
            >
              {t('hero_sub')}
            </motion.p>

            <motion.div
              className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
              {...heroAnim(0.16)}
            >
              <Link
                to="/register"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#eab308] px-6 text-sm font-semibold text-[#022c22] transition hover:bg-[#facc15]"
              >
                {t('hero_cta_primary')}
                <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              </Link>
              <Link
                to="/login"
                className="inline-flex h-12 items-center justify-center rounded-full border border-white/25 px-6 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                {t('nav_login')}
              </Link>
            </motion.div>

            <motion.p
              className="mt-6 text-xs leading-relaxed text-emerald-200/75 sm:text-sm"
              {...heroAnim(0.22)}
            >
              {t('hero_note')}
            </motion.p>
          </div>

          <div className="flex justify-center lg:col-span-5 lg:justify-center">
            <div className="w-full max-w-[300px] lg:max-w-[320px]">
              <PhoneFrame alt={t('preview_caption_admin')}>
                <AdminDashboardScreen />
              </PhoneFrame>
            </div>
          </div>
        </div>
      </section>

      {/* 2. TABBED PRODUCT PROOF */}
      <section id="showcase" className="w-full scroll-mt-24 bg-white py-16 sm:py-24">
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 xl:px-10">
          <Reveal>
            <div className="mx-auto mb-10 max-w-2xl text-center sm:mb-12">
              <h2 className="text-[clamp(1.7rem,3.6vw,2.35rem)] font-bold tracking-[-0.02em] text-[#022c22]">
                {t('features_title')}
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
                {t('features_sub')}
              </p>
            </div>
          </Reveal>
          <TabbedShowcase />
        </div>
      </section>

      {/* 3. CORE FEATURES (3x3 GRID) */}
      <section id="features" className="w-full scroll-mt-24 border-t border-slate-200/80 bg-slate-50/70 py-16 sm:py-24">
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 xl:px-10">
          <Reveal>
            <div className="mb-10 max-w-xl sm:mb-12">
              <h2 className="text-[clamp(1.65rem,3.4vw,2.25rem)] font-bold tracking-[-0.02em] text-[#022c22]">
                {t('modules_title')}
              </h2>
              <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600">
                {t('modules_sub')}
              </p>
            </div>
          </Reveal>
          <FeatureCards />
        </div>
      </section>

      {/* 4. HOW IT WORKS (4 STEPS) */}
      <section id="how-it-works" className="w-full scroll-mt-24 border-t border-slate-200/80 bg-white py-16 sm:py-24">
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 xl:px-10">
          <Reveal>
            <div className="mx-auto mb-10 max-w-xl text-center sm:mb-12">
              <h2 className="text-[clamp(1.65rem,3.4vw,2.25rem)] font-bold tracking-[-0.02em] text-[#022c22]">
                {t('how_title')}
              </h2>
              <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600">
                {t('how_sub')}
              </p>
            </div>
          </Reveal>
          <HowSteps />
        </div>
      </section>

      {/* 5. PRICING (3 TIERS) */}
      <PricingSection />

      {/* 6. FAQ */}
      <section id="faq" className="w-full scroll-mt-24 border-t border-slate-200/80 bg-slate-50/70 py-16 sm:py-24">
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 xl:px-10">
          <Reveal>
            <div className="mx-auto mb-10 max-w-xl text-center sm:mb-12">
              <h2 className="text-[clamp(1.65rem,3.4vw,2.25rem)] font-bold tracking-[-0.02em] text-[#022c22]">
                {t('faq_title')}
              </h2>
              <p className="mt-2.5 text-[15px] text-slate-600">{t('faq_sub')}</p>
            </div>
          </Reveal>
          <Faq />
        </div>
      </section>

      {/* 7. DIRECT CTA */}
      <section className="w-full bg-slate-50/70 pb-16 pt-2 sm:pb-24">
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 xl:px-10">
          <Reveal>
            <div className="rounded-3xl bg-[#022c22] px-6 py-12 text-center sm:px-12 sm:py-16">
              <div className="mx-auto max-w-2xl">
                <h2 className="text-[clamp(1.65rem,3.6vw,2.25rem)] font-bold tracking-[-0.02em] text-white">
                  {t('cta_title')}
                </h2>
                <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-emerald-100/80">
                  {t('cta_sub')}
                </p>
                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Link
                    to="/register"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#eab308] px-7 text-sm font-semibold text-[#022c22] transition hover:bg-[#facc15]"
                  >
                    {t('hero_cta_primary')}
                    <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex h-12 items-center justify-center rounded-lg border border-white/35 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
                  >
                    {t('nav_login')}
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </PublicLayout>
  )
}
