import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Users, GraduationCap, BookOpen, CalendarCheck, BookMarked, FileText, Bell,
  TrendingUp, ShieldCheck, Settings, ChevronDown, ArrowRight, CheckCircle2,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import PublicLayout from '../../components/landing/PublicLayout'
import { useT } from '../../store/langStore'

// eslint-disable-next-line react-refresh/only-export-components
export const FEATURES = [
  { key: 'f_students', icon: Users, available: true },
  { key: 'f_teachers', icon: GraduationCap, available: true },
  { key: 'f_classes', icon: BookOpen, available: true },
  { key: 'f_attendance', icon: CalendarCheck, available: true },
  { key: 'f_quran', icon: BookMarked, available: true },
  { key: 'f_daily', icon: FileText, available: true },
  { key: 'f_parents', icon: Bell, available: false },
  { key: 'f_perf', icon: TrendingUp, available: true },
  { key: 'f_rbac', icon: ShieldCheck, available: true },
  { key: 'f_settings', icon: Settings, available: true },
]

const EASE = [0.22, 1, 0.36, 1]

/* ---------- Reveal-on-scroll wrapper (framer-motion) ---------- */
export function Reveal({ children, delay = 0, className = '' }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -40px 0px' }}
      transition={{ duration: 0.65, delay: delay / 1000, ease: EASE }}
    >
      {children}
    </motion.div>
  )
}

export function FeatureCards() {
  const t = useT()
  return (
    <div className="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {FEATURES.map((f, i) => {
        const Icon = f.icon
        return (
          <Reveal key={f.key} delay={i * 70}>
            <article className="group h-full rounded-3xl bg-white p-5 shadow-lg shadow-emerald-950/5 ring-1 ring-emerald-100 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-emerald-700/15 hover:ring-emerald-200 sm:p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white shadow-lg shadow-emerald-600/30 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3.5 text-base font-semibold text-emerald-950 sm:text-lg">{t(f.key)}</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-500 sm:text-sm">{t(`${f.key}_d`)}</p>
              <span className={`mt-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${f.available ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                {f.available ? <><CheckCircle2 className="h-3 w-3" aria-hidden="true" /> {t('available')}</> : t('f_upcoming')}
              </span>
            </article>
          </Reveal>
        )
      })}
    </div>
  )
}

/* ---------- iPhone-style mockup with genuine Quranic Academy screenshot ---------- */
export function DashboardPreview({ src, captionKey, label = 'Quranic Academy', className = '' }) {
  const t = useT()
  return (
    <figure className={`group mx-auto w-full max-w-[300px] transition-transform duration-500 hover:-translate-y-2 ${className}`}>
      <div className="relative rounded-[2.9rem] bg-slate-950 p-[10px] shadow-2xl shadow-emerald-950/40 ring-1 ring-slate-900/20">
        <div className="relative aspect-[9/19] w-full overflow-hidden rounded-[2.35rem] bg-slate-900">
          <img
            src={src}
            alt={captionKey ? t(captionKey) : label}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover object-top"
          />
          <div className="pointer-events-none absolute inset-0 rounded-[2.35rem] ring-1 ring-inset ring-white/10" />
        </div>
        <div className="absolute left-1/2 top-[18px] z-10 flex h-[22px] w-24 -translate-x-1/2 items-center justify-center rounded-full bg-slate-950">
          <span className="h-2 w-2 rounded-full bg-slate-800 ring-1 ring-white/10" />
        </div>
        <span className="absolute -left-[3px] top-24 h-8 w-[3px] rounded-l-md bg-slate-800" aria-hidden="true" />
        <span className="absolute -left-[3px] top-36 h-12 w-[3px] rounded-l-md bg-slate-800" aria-hidden="true" />
        <span className="absolute -right-[3px] top-28 h-16 w-[3px] rounded-r-md bg-slate-800" aria-hidden="true" />
      </div>
      {captionKey && (
        <figcaption className="mt-3 px-1 text-center text-xs font-medium text-slate-500 sm:text-sm">
          {t(captionKey)}
        </figcaption>
      )}
    </figure>
  )
}

function FloatingPhone({ src, captionKey, delay = 0, duration = 7, className = '' }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay, ease: EASE }}
      className={className}
    >
      <motion.div
        animate={reduce ? undefined : { y: [0, -9, 0] }}
        transition={{ duration, repeat: Infinity, ease: 'easeInOut', delay }}
      >
        <DashboardPreview src={src} captionKey={captionKey} />
      </motion.div>
    </motion.div>
  )
}

export function Faq() {
  const t = useT()
  const [open, setOpen] = useState(0)
  const items = [['faq_q1', 'faq_a1'], ['faq_q2', 'faq_a2'], ['faq_q3', 'faq_a3'], ['faq_q4', 'faq_a4']]
  return (
    <div className="mx-auto w-full max-w-3xl space-y-3">
      {items.map(([q, a], i) => (
        <Reveal key={q} delay={i * 80}>
          <div className="overflow-hidden rounded-2xl bg-white shadow ring-1 ring-emerald-100 transition hover:ring-emerald-300">
            <button type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i} className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3.5 text-start text-sm font-semibold text-emerald-950 sm:px-5 sm:py-4 sm:text-base">
              {t(q)} <ChevronDown className={`h-5 w-5 shrink-0 transition-transform duration-300 ${open === i ? 'rotate-180 text-emerald-600' : ''}`} aria-hidden="true" />
            </button>
            <div className={`grid transition-all duration-300 ease-out ${open === i ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
              <div className="overflow-hidden">
                <p className="px-4 pb-4 text-[13px] leading-relaxed text-slate-600 sm:px-5 sm:pb-5 sm:text-sm">{t(a)}</p>
              </div>
            </div>
          </div>
        </Reveal>
      ))}
    </div>
  )
}

export function HowSteps() {
  const t = useT()
  const steps = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ title: t(`how_s${n}`), desc: t(`how_s${n}d`) }))
  return (
    <ol className="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {steps.map((s, i) => (
        <Reveal key={s.title} delay={i * 60}>
          <li className="relative h-full rounded-3xl bg-white p-5 shadow-lg shadow-emerald-950/5 ring-1 ring-emerald-100 transition hover:-translate-y-1 hover:shadow-xl hover:shadow-emerald-700/10 sm:p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-emerald-600 to-teal-800 text-base font-bold text-amber-300 shadow-lg shadow-emerald-700/30">{i + 1}</span>
            <h3 className="mt-3.5 text-sm font-semibold text-emerald-950 sm:mt-4 sm:text-base">{s.title}</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500 sm:text-sm">{s.desc}</p>
          </li>
        </Reveal>
      ))}
    </ol>
  )
}

function Section({ title, sub, children, tone = 'bg-white' }) {
  return (
    <section className={`${tone} w-full px-4 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20`}>
      <Reveal>
        <div className="mx-auto mb-8 max-w-2xl text-center sm:mb-10">
          <h2 className="text-[clamp(1.55rem,4.5vw,2.4rem)] font-bold leading-tight tracking-tight text-emerald-950">{title}</h2>
          {sub && <p className="mt-2 text-sm leading-relaxed text-slate-500 sm:mt-3 sm:text-base">{sub}</p>}
        </div>
      </Reveal>
      {children}
    </section>
  )
}

export default function Home() {
  const t = useT()
  const reduce = useReducedMotion()
  const heroAnim = (delay) => ({
    initial: reduce ? false : { opacity: 0, y: 26 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.7, delay, ease: EASE },
  })

  return (
    <PublicLayout>
      <section className="relative w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-950">
        <div className="pointer-events-none absolute -top-28 end-[-6rem] h-96 w-96 rounded-full bg-amber-400/20 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-36 start-1/4 h-80 w-80 rounded-full bg-teal-400/20 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-amber-400/60 to-transparent" aria-hidden="true" />

        <div className="relative grid w-full items-center gap-10 px-4 pb-14 pt-10 sm:px-8 sm:pt-14 lg:grid-cols-2 lg:gap-8 lg:px-12 lg:pb-24 lg:pt-20">
          <div className="min-w-0">
              <motion.img
                src="/quranic-academy-logo.png" alt="Quranic Academy"
                className="mb-4 h-16 w-16 rounded-3xl object-contain shadow-2xl shadow-black/40 ring-1 ring-white/25 sm:mb-5 sm:h-20 sm:w-20"
                {...heroAnim(0)}
              />
            <motion.p
              className="inline-flex max-w-full items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-amber-200 ring-1 ring-white/15 sm:text-xs"
              {...heroAnim(0.1)}
            >
              <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-amber-300" aria-hidden="true" /> {t('why_title')}
            </motion.p>
            <motion.h1
              className="mt-4 text-[clamp(1.9rem,7.5vw,3.9rem)] font-extrabold leading-[1.12] tracking-tight text-white sm:mt-5"
              {...heroAnim(0.2)}
            >
              {t('hero_title')}
            </motion.h1>
            <motion.p
              className="mt-4 max-w-xl text-base leading-relaxed text-emerald-50/85 sm:mt-5 sm:text-lg"
              {...heroAnim(0.32)}
            >
              {t('hero_sub')}
            </motion.p>
            <motion.div className="mt-7 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:gap-3" {...heroAnim(0.44)}>
              <Link to="/register" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-amber-400 px-6 py-3.5 text-sm font-bold text-emerald-950 shadow-2xl shadow-amber-500/25 transition hover:bg-amber-300 active:scale-[0.99] sm:w-auto sm:px-7 sm:text-base">
                {t('hero_cta_primary')} <ArrowRight className="h-4 w-4 shrink-0 rtl:-scale-x-100 sm:h-5 sm:w-5" aria-hidden="true" />
              </Link>
              <Link to="/features" className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-white/10 px-6 py-3.5 text-sm font-semibold text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-white/20 active:scale-[0.99] sm:w-auto sm:px-7 sm:text-base">
                {t('hero_cta_secondary')}
              </Link>
            </motion.div>
            <motion.p className="mt-5 max-w-md text-xs leading-relaxed text-emerald-100/70 sm:mt-6 sm:text-sm" {...heroAnim(0.56)}>
              {t('hero_note')}
            </motion.p>
          </div>

          <div className="relative mx-auto flex w-full max-w-[620px] items-start justify-center px-1">
            <FloatingPhone src="/screenshots/final-fixes/mobile-admin-dashboard.png" captionKey="preview_caption_admin" delay={0.25} duration={7} className="relative z-10 w-[min(72vw,300px)] shrink-0 -rotate-2" />
            <FloatingPhone src="/screenshots/final-fixes/mobile-teacher-dashboard.png" captionKey="preview_caption_teacher" delay={0.45} duration={8} className="ms-[-3.5rem] mt-10 hidden w-[min(64vw,280px)] shrink-0 rotate-3 min-[480px]:block sm:ms-[-4.5rem]" />
          </div>
        </div>
      </section>

      <Section title={t('features_title')} sub={t('preview_caption_reports')} tone="bg-emerald-50/60">
        <div className="grid w-full items-start gap-8 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-10">
          {[
            ['/screenshots/final-fixes/mobile-admin-dashboard.png', 'preview_caption_admin'],
            ['/screenshots/final-fixes/mobile-teacher-dashboard.png', 'preview_caption_teacher'],
            ['/screenshots/final-fixes/mobile-quran.png', 'preview_caption_quran'],
            ['/screenshots/final-fixes/mobile-reports.png', 'preview_caption_reports'],
            ['/screenshots/final-fixes/mobile-students.png', 'f_students_d'],
            ['/screenshots/final-fixes/mobile-admin-dashboard.png', 'why_security_d'],
          ].map(([src, cap], i) => (
            <Reveal key={src + cap} delay={i * 80}>
              <DashboardPreview src={src} captionKey={cap} />
            </Reveal>
          ))}
        </div>
        <div className="mt-12 sm:mt-16"><FeatureCards /></div>
      </Section>

      <Section title={t('how_title')} sub={t('how_sub')}>
        <HowSteps />
      </Section>

      <Section title={t('why_title')} tone="bg-emerald-50/60">
        <div className="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { k: 'why_owners', icon: Settings },
            { k: 'why_teachers', icon: GraduationCap },
            { k: 'why_security', icon: ShieldCheck },
          ].map(({ k, icon: Icon }, i) => (
            <Reveal key={k} delay={i * 90}>
              <article className="h-full rounded-3xl bg-white p-5 shadow-lg shadow-emerald-950/5 ring-1 ring-emerald-100 transition hover:-translate-y-1 hover:shadow-xl hover:shadow-emerald-700/10 sm:p-7">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white shadow-lg shadow-emerald-600/30"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                <h3 className="mt-3.5 text-lg font-semibold text-emerald-950 sm:mt-4 sm:text-xl">{t(k)}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500 sm:mt-2 sm:text-sm">{t(`${k}_d`)}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </Section>

      <Section title={t('faq_title')}><Faq /></Section>

      <section className="relative w-full overflow-hidden bg-gradient-to-br from-emerald-900 via-emerald-950 to-teal-950 px-4 py-14 text-center sm:px-8 sm:py-20 lg:px-12">
        <div className="pointer-events-none absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 rounded-full bg-amber-400/20 blur-3xl" aria-hidden="true" />
        <Reveal>
          <div className="relative mx-auto max-w-3xl">
            <h2 className="text-[clamp(1.6rem,5vw,2.4rem)] font-bold leading-tight text-white">{t('cta_title')}</h2>
            <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-emerald-50/85 sm:mt-3 sm:text-base">{t('cta_sub')}</p>
            <Link to="/register" className="mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-amber-400 px-7 py-3.5 text-sm font-bold text-emerald-950 shadow-2xl shadow-amber-500/25 transition hover:bg-amber-300 active:scale-[0.99] sm:mt-8 sm:w-auto sm:text-base">
              {t('hero_cta_primary')} <ArrowRight className="h-4 w-4 shrink-0 rtl:-scale-x-100 sm:h-5 sm:w-5" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>
      </section>
    </PublicLayout>
  )
}
