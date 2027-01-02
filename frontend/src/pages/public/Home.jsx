import { useEffect, useRef, useState } from 'react'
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
  Monitor,
  Download,
  Star,
  Moon,
} from 'lucide-react'
import {
  motion,
  AnimatePresence,
  useReducedMotion,
  useScroll,
  useSpring,
  useMotionValue,
  useTransform,
} from 'framer-motion'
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
const TAB_IDS = ['students', 'attendance', 'quran', 'fees']
const AUTOPLAY_MS = 6500

/* ---------- design language: emerald + amber with an 8-point Islamic star pattern ---------- */
const STAR_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'>" +
  "<path d='M76 40 53.86 45.74 65.46 65.46 45.74 53.86 40 76 34.26 53.86 14.54 65.46 26.14 45.74 4 40 26.14 34.26 14.54 14.54 34.26 26.14 40 4 45.74 26.14 65.46 14.54 53.86 34.26Z' fill='none' stroke='#facc15' stroke-opacity='.28' stroke-width='1'/>" +
  "<circle cx='40' cy='40' r='5' fill='none' stroke='#facc15' stroke-opacity='.28'/></svg>"
const PATTERN = `url("data:image/svg+xml,${encodeURIComponent(STAR_SVG)}")`

const LANDING_CSS = `
@keyframes qh-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes qh-gradient{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
@keyframes qh-shine{from{transform:translateX(-130%) skewX(-20deg)}to{transform:translateX(320%) skewX(-20deg)}}
@keyframes qh-spin{to{transform:rotate(360deg)}}
.qh-marquee{animation:qh-marquee 45s linear infinite}
.qh-marquee:hover{animation-play-state:paused}
.qh-gradient{background-size:220% 220%;animation:qh-gradient 18s ease infinite}
.qh-shine{position:relative;overflow:hidden}
.qh-shine::after{content:'';position:absolute;inset:0;width:35%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);animation:qh-shine 3.6s ease-in-out infinite;pointer-events:none}
.qh-spin{animation:qh-spin 60s linear infinite}
@media (prefers-reduced-motion:reduce){.qh-marquee,.qh-gradient,.qh-shine::after,.qh-spin{animation:none!important}}
`

function useLandingStyles() {
  useEffect(() => {
    if (document.getElementById('qh-landing-css')) return
    const el = document.createElement('style')
    el.id = 'qh-landing-css'
    el.textContent = LANDING_CSS
    document.head.appendChild(el)
  }, [])
}

export function Reveal({ children, delay = 0, className = '' }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -40px 0px' }}
      transition={{ duration: 0.55, delay: Math.min(delay, 400) / 1000, ease: EASE }}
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
        <figcaption className="mt-3 text-center text-sm font-medium text-slate-600">
          {t(captionKey)}
        </figcaption>
      )}
    </figure>
  )
}

/* ---------- small building blocks ---------- */
function SectionHead({ title, sub, dark = false }) {
  return (
    <Reveal>
      <div className="mx-auto mb-10 max-w-2xl px-3 text-center sm:mb-12 sm:px-5 lg:px-8">
        <span className={`mb-4 inline-flex items-center gap-3 ${dark ? 'text-amber-300' : 'text-amber-600'}`} aria-hidden="true">
          <span className="h-px w-10 bg-current opacity-60" />
          <Star className="h-3.5 w-3.5 fill-current" />
          <span className="h-px w-10 bg-current opacity-60" />
        </span>
        <h2 className={`text-[clamp(1.9rem,4vw,2.6rem)] font-bold tracking-[-0.02em] ${dark ? 'text-white' : 'text-[#022c22]'}`}>
          {title}
        </h2>
        {sub && (
          <p className={`mt-3 text-base leading-relaxed sm:text-lg ${dark ? 'text-emerald-100/80' : 'text-slate-600'}`}>
            {sub}
          </p>
        )}
      </div>
    </Reveal>
  )
}

/* Headline whose words rise into place one after another. */
function WordsIn({ text, className = '', delay = 0 }) {
  const reduce = useReducedMotion()
  const words = String(text || '').split(' ').filter(Boolean)
  return (
    <h1 className={className} aria-label={text}>
      {words.map((w, i) => (
        <span key={`${w}-${i}`} aria-hidden="true" className="me-[0.25em] inline-block overflow-hidden pb-[0.12em] align-bottom">
          <motion.span
            className="inline-block"
            initial={reduce ? false : { y: '110%' }}
            animate={{ y: 0 }}
            transition={{ duration: 0.6, delay: delay + i * 0.07, ease: EASE }}
          >
            {w}
          </motion.span>
        </span>
      ))}
    </h1>
  )
}

/* Phone that leans toward the pointer. */
function PhoneTilt({ children, className = '' }) {
  const reduce = useReducedMotion()
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [7, -7]), { stiffness: 120, damping: 16 })
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-9, 9]), { stiffness: 120, damping: 16 })
  const onMove = (e) => {
    if (reduce) return
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width - 0.5)
    my.set((e.clientY - r.top) / r.height - 0.5)
  }
  const reset = () => { mx.set(0); my.set(0) }
  return (
    <motion.div
      onPointerMove={onMove}
      onPointerLeave={reset}
      style={reduce ? undefined : { rotateX: rx, rotateY: ry, transformPerspective: 1000 }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// eslint-disable-next-line no-unused-vars
function FloatChip({ icon: Icon, label, className = '', delay = 0 }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={`absolute hidden items-center gap-2 rounded-2xl bg-white/95 px-3.5 py-2.5 text-sm font-semibold text-[#022c22] shadow-xl shadow-black/25 ring-1 ring-emerald-900/10 sm:flex ${className}`}
      initial={reduce ? false : { opacity: 0, scale: 0.8 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: [0, -10, 0] }}
      transition={{
        opacity: { delay: 0.8 + delay, duration: 0.5 },
        scale: { delay: 0.8 + delay, duration: 0.5 },
        y: { delay: 1.2 + delay, duration: 5, repeat: Infinity, ease: 'easeInOut' },
      }}
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#022c22] text-amber-300">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      {label}
    </motion.div>
  )
}

/* Card with a soft amber spotlight that follows the pointer. */
function SpotlightCard({ children, className = '' }) {
  const ref = useRef(null)
  const onMove = (e) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${e.clientX - r.left}px`)
    el.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
  return (
    <div ref={ref} onMouseMove={onMove} className={`group relative overflow-hidden ${className}`}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: 'radial-gradient(340px circle at var(--mx,50%) var(--my,50%), rgba(234,179,8,.2), transparent 60%)' }}
      />
      <div className="relative h-full">{children}</div>
    </div>
  )
}

function ScrollBar() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.2 })
  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-1 origin-left bg-gradient-to-r from-amber-300 via-[#eab308] to-emerald-400 rtl:origin-right"
    />
  )
}

/* Phones only: a floating call-to-action that appears after the hero. */
function StickyCta() {
  const t = useT()
  const [show, setShow] = useState(false)
  useEffect(() => {
    const on = () => setShow(window.scrollY > 640)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: 90, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 90, opacity: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 sm:hidden"
        >
          <Link
            to="/register"
            className="qh-shine flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[#eab308] text-base font-bold text-[#022c22] shadow-2xl shadow-black/40"
          >
            {t('hero_cta_primary')}
            <ArrowRight className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" />
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* Amber strip that scrolls every module name. Decorative: the same list is shown below. */
function ModuleMarquee() {
  const t = useT()
  const row = [...FEATURES, ...FEATURES]
  return (
    <div aria-hidden="true" dir="ltr" className="relative overflow-hidden bg-[#eab308] py-3.5 text-[#022c22]">
      <div className="qh-marquee flex w-max items-center whitespace-nowrap">
        {row.map((f, i) => {
          const Icon = f.icon
          return (
            <span key={`${f.key}-${i}`} className="flex items-center gap-3 px-6 text-lg font-bold">
              <Icon className="h-5 w-5" />
              {t(f.key)}
              <Star className="h-3 w-3 fill-current opacity-60" />
            </span>
          )
        })}
      </div>
    </div>
  )
}

/* ---------- 4 Practical Product Tabs (auto-rotating, tap to take over) ---------- */
function TabbedShowcase() {
  const t = useT()
  const reduce = useReducedMotion()
  const [active, setActive] = useState('students')
  const [auto, setAuto] = useState(true)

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
  const autoplay = auto && !reduce

  useEffect(() => {
    if (!autoplay) return undefined
    const id = window.setTimeout(() => {
      setActive((cur) => TAB_IDS[(TAB_IDS.indexOf(cur) + 1) % TAB_IDS.length])
    }, AUTOPLAY_MS)
    return () => window.clearTimeout(id)
  }, [active, autoplay])

  return (
    <div className="relative mx-3 overflow-hidden rounded-[2rem] border border-emerald-950/10 bg-white p-5 shadow-[0_30px_80px_-40px_rgba(2,44,34,0.45)] sm:mx-5 sm:p-8 lg:mx-8 lg:p-12">
      <div aria-hidden="true" className="pointer-events-none absolute -end-24 -top-24 h-72 w-72 rounded-full bg-amber-300/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -start-24 h-72 w-72 rounded-full bg-emerald-300/25 blur-3xl" />

      <div className="relative mx-auto mb-8 flex max-w-full justify-center sm:mb-12">
        <div
          role="tablist"
          aria-label={t('features_title')}
          className="inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-emerald-950/15 bg-slate-50 p-1"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === active
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => { setActive(tab.id); setAuto(false) }}
                className={`relative isolate shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold transition-colors sm:px-6 sm:text-base ${
                  isActive ? 'text-amber-300' : 'text-slate-600 hover:text-[#022c22]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="qh-tab-pill"
                    className="absolute inset-0 -z-10 rounded-full bg-[#022c22] shadow-lg shadow-emerald-950/30"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                {tab.label}
                {isActive && autoplay && (
                  <motion.span
                    key={`bar-${tab.id}`}
                    aria-hidden="true"
                    className="absolute inset-x-5 bottom-1 h-0.5 origin-left rounded-full bg-amber-300 rtl:origin-right"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: AUTOPLAY_MS / 1000, ease: 'linear' }}
                  />
                )}
              </button>
            )
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          role="tabpanel"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.28, ease: EASE }}
          className="relative grid items-center gap-10 md:grid-cols-12 md:gap-12"
        >
          <div className="order-2 md:order-1 md:col-span-6 lg:col-span-7">
            <h3 className="text-2xl font-bold tracking-tight text-[#022c22] sm:text-3xl lg:text-4xl">
              {current.title}
            </h3>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              {current.desc}
            </p>

            <ul className="mt-6 space-y-3">
              {current.bullets.map((b, i) => (
                <motion.li
                  key={b}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.4, delay: 0.1 + i * 0.09, ease: EASE }}
                  className="flex items-start gap-3 text-base leading-relaxed text-slate-800 sm:text-lg"
                >
                  <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span>{b}</span>
                </motion.li>
              ))}
            </ul>

            <div className="mt-7">
              <Link
                to="/register"
                className="group inline-flex items-center gap-2 rounded-full bg-[#022c22] px-6 py-3 text-base font-semibold text-amber-300 shadow-lg shadow-emerald-950/20 transition hover:bg-emerald-900"
              >
                {t('nav_register')}
                <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="order-1 flex justify-center md:order-2 md:col-span-6 lg:col-span-5">
            <div className="relative w-full max-w-[245px]">
              <div aria-hidden="true" className="absolute -inset-8 -z-10 rounded-full bg-gradient-to-br from-amber-300/40 via-emerald-200/40 to-transparent blur-2xl" />
              <motion.div
                initial={{ opacity: 0, y: 24, rotate: -2 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={{ duration: 0.5, ease: EASE }}
              >
                <PhoneFrame src={current.src} alt={current.title}>
                  {current.node}
                </PhoneFrame>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/* ---------- Features grid (light by default, dark variant for the emerald band) ---------- */
export function FeatureCards({ dark = false }) {
  const t = useT()
  const activeFeatures = FEATURES.filter((f) => f.available).slice(0, 9)

  return (
    <div className="grid w-full grid-cols-1 gap-5 px-3 sm:grid-cols-2 sm:px-5 lg:grid-cols-3 lg:px-8">
      {activeFeatures.map((f, i) => {
        const Icon = f.icon
        return (
          <Reveal key={f.key} delay={(i % 3) * 70} className="h-full">
            <SpotlightCard className="h-full rounded-2xl">
              <article
                className={`relative flex h-full flex-col rounded-2xl border p-6 transition duration-300 hover:-translate-y-1 ${
                  dark
                    ? 'border-white/10 bg-white/[0.05] hover:border-amber-300/50'
                    : 'border-emerald-900/15 bg-white hover:border-emerald-700/40 hover:shadow-xl hover:shadow-emerald-950/10'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute end-5 top-4 text-5xl font-black leading-none ${dark ? 'text-white/[0.06]' : 'text-emerald-900/[0.06]'}`}
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition duration-300 group-hover:rotate-3 group-hover:scale-110 ${
                    dark
                      ? 'bg-amber-400/15 text-amber-300 ring-1 ring-amber-300/30'
                      : 'bg-gradient-to-br from-emerald-700 to-[#022c22] text-amber-300 shadow-lg shadow-emerald-900/25'
                  }`}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>

                <h3 className={`mt-5 text-lg font-semibold tracking-tight ${dark ? 'text-white' : 'text-[#022c22]'}`}>
                  {t(f.key)}
                </h3>
                <p className={`mt-2 text-base leading-relaxed ${dark ? 'text-emerald-100/75' : 'text-slate-600'}`}>
                  {t(`${f.key}_d`)}
                </p>
              </article>
            </SpotlightCard>
          </Reveal>
        )
      })}
    </div>
  )
}

/* ---------- 4-Step Operational Workflow (timeline) ---------- */
export function HowSteps() {
  const t = useT()
  const reduce = useReducedMotion()
  const steps = [1, 2, 3, 4].map((n) => ({
    num: n,
    title: t(`how4_${n}_t`),
    desc: t(`how4_${n}_d`),
  }))

  return (
    <div className="relative w-full px-3 sm:px-5 lg:px-8">
      <div aria-hidden="true" className="absolute inset-x-[12.5%] top-[2.25rem] hidden h-px bg-emerald-900/15 lg:block">
        <motion.div
          className="h-full origin-left bg-gradient-to-r from-amber-400 to-emerald-600 rtl:origin-right"
          initial={reduce ? false : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, margin: '0px 0px -80px 0px' }}
          transition={{ duration: 1.4, ease: EASE }}
        />
      </div>
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <Reveal key={s.num} delay={i * 90} className="h-full">
            <li className="relative flex h-full flex-col rounded-2xl border border-emerald-950/15 bg-white p-6 pt-8 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-emerald-950/10">
              <span className="absolute -top-5 start-6 flex h-11 w-11 items-center justify-center rounded-full bg-[#022c22] text-lg font-bold text-amber-300 shadow-lg shadow-emerald-950/30 ring-4 ring-white">
                {s.num}
              </span>
              <h3 className="mt-2 text-lg font-semibold tracking-tight text-[#022c22]">{s.title}</h3>
              <p className="mt-2 text-base leading-relaxed text-slate-600">{s.desc}</p>
            </li>
          </Reveal>
        ))}
      </ol>
    </div>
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
    <div className="mx-3 w-auto divide-y divide-slate-200 overflow-hidden rounded-2xl border border-emerald-950/15 bg-white shadow-sm sm:mx-5 lg:mx-8">
      {items.map(([q, a], i) => (
        <details key={q} className="qa-faq-item group transition-colors open:bg-emerald-50/50" open={i === 0}>
          <summary className="flex min-h-16 cursor-pointer items-center justify-between gap-4 px-5 py-4 text-start text-lg font-semibold text-[#022c22] transition-colors hover:bg-slate-50 sm:px-6">
            <span>{t(q)}</span>
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition group-open:rotate-180 group-open:border-[#022c22] group-open:bg-[#022c22] group-open:text-amber-300"
              aria-hidden="true"
            >
              <Plus className="h-4 w-4 group-open:hidden" />
              <Minus className="hidden h-4 w-4 group-open:block" />
            </span>
          </summary>
          <div className="px-5 pb-5 text-base leading-relaxed text-slate-600 sm:px-6 sm:text-lg">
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
      <SectionHead title={t('pricing_title')} sub={t('pricing_sub')} />

      <div className="grid grid-cols-1 items-stretch gap-6 px-3 sm:px-5 lg:grid-cols-3 lg:px-8 xl:gap-8">
        {plans.map((plan, i) => (
          <Reveal key={plan.id} delay={i * 90} className="h-full">
            <article
              className={`relative flex h-full flex-col overflow-hidden rounded-3xl p-6 transition duration-300 sm:p-7 ${
                plan.featured
                  ? 'border-2 border-amber-400 bg-gradient-to-b from-[#065f46] to-[#022c22] text-white shadow-[0_28px_70px_-24px_rgba(234,179,8,0.55)] lg:-translate-y-3'
                  : 'border-2 border-emerald-900/15 bg-white text-slate-800 shadow-sm hover:-translate-y-1 hover:border-emerald-700/50 hover:shadow-xl hover:shadow-emerald-950/10'
              }`}
            >
              {plan.featured && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-50" style={{ backgroundImage: PATTERN }} />
              )}
              {plan.featured && (
                <span className="absolute -top-px start-6 inline-flex items-center gap-1 rounded-b-xl bg-[#eab308] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#022c22]">
                  <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                  {t('pricing_badge_popular')}
                </span>
              )}

              <div className="relative flex h-full flex-col">
                <h3
                  className={`mt-3 text-base font-bold uppercase tracking-wider ${
                    plan.featured ? 'text-amber-300' : 'text-emerald-800'
                  }`}
                >
                  {plan.name}
                </h3>

                <div className="mt-4 flex items-baseline gap-1">
                  <span
                    className={`text-5xl font-bold tracking-tight ${
                      plan.featured ? 'text-white' : 'text-[#022c22]'
                    }`}
                  >
                    {plan.price}
                  </span>
                  {plan.period && (
                    <span
                      className={`text-base font-medium ${
                        plan.featured ? 'text-emerald-200/80' : 'text-slate-500'
                      }`}
                    >
                      {plan.period}
                    </span>
                  )}
                </div>

                <p
                  className={`mt-3 text-base leading-relaxed ${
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
                    <li key={item} className="flex items-start gap-3 text-base">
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
                    <p className="mb-3 text-sm leading-relaxed text-amber-200/90">
                      {plan.note}
                    </p>
                  )}

                  {plan.id === 'enterprise' && (
                    <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm font-medium text-emerald-900">
                      <a href="tel:+252636965531" className="inline-flex items-center gap-1.5 transition hover:text-emerald-700">
                        <Phone className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                        +252 63 6965531
                      </a>
                      <a href="tel:+252633306376" className="inline-flex items-center gap-1.5 transition hover:text-emerald-700">
                        <Phone className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                        +252 63 3306376
                      </a>
                    </div>
                  )}

                  <Link
                    to={plan.to}
                    className={`inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-base font-semibold transition ${
                      plan.featured
                        ? 'qh-shine bg-[#eab308] text-[#022c22] hover:bg-[#facc15]'
                        : 'border border-emerald-900/20 bg-emerald-50 text-[#022c22] hover:border-emerald-400 hover:bg-emerald-100'
                    }`}
                  >
                    {plan.cta}
                    <ArrowRight className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

/* ---------- Main Landing Page ---------- */
export default function Home() {
  const t = useT()
  const reduce = useReducedMotion()
  const location = useLocation()
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null)
  const [isInstalled, setIsInstalled] = useState(false)
  useLandingStyles()

  useEffect(() => {
    const checkInstalled = () =>
      setIsInstalled(window.matchMedia('(display-mode: standalone)').matches)
    checkInstalled()
    const mql = window.matchMedia('(display-mode: standalone)')
    mql.addEventListener('change', checkInstalled)
    return () => mql.removeEventListener('change', checkInstalled)
  }, [])

useEffect(() => {
    const checkInstalled = () =>
      setIsInstalled(
        window.matchMedia('(display-mode: standalone)').matches ||
          window.navigator.standalone === true
      )
    const syncPrompt = () => setDeferredInstallPrompt(window.__quranicInstallPrompt || null)
    const onBeforeInstallPrompt = (event) => {
      event.preventDefault()
      window.__quranicInstallPrompt = event
      setDeferredInstallPrompt(event)
    }
    const onAppInstalled = () => {
      setIsInstalled(true)
      setDeferredInstallPrompt(null)
      window.__quranicInstallPrompt = null
    }

    checkInstalled()
    syncPrompt()
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
    window.addEventListener('appinstalled', onAppInstalled)
    window.addEventListener('quranic:beforeinstallprompt', syncPrompt)

    const mql = window.matchMedia('(display-mode: standalone)')
    mql.addEventListener('change', checkInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
      window.removeEventListener('appinstalled', onAppInstalled)
      window.removeEventListener('quranic:beforeinstallprompt', syncPrompt)
      mql.removeEventListener('change', checkInstalled)
    }
  }, [])

  const heroAnim = (delay) => ({
    initial: reduce ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.55, delay, ease: EASE },
  })

  const handleDesktopInstall = async () => {
    const prompt = deferredInstallPrompt || window.__quranicInstallPrompt
    if (!prompt || typeof prompt.prompt !== 'function') return
    try {
      const result = prompt.prompt()
      if (result && typeof result.then === 'function') await result.catch(() => {})
      const { outcome } = await prompt.userChoice
      if (outcome === 'accepted') {
        setIsInstalled(true)
        setDeferredInstallPrompt(null)
        window.__quranicInstallPrompt = null
      }
      // On dismissal the prompt is kept so a second click can retry. If the
      // browser has consumed it, the next click falls through to the catch.
    } catch {
      setDeferredInstallPrompt(null)
      window.__quranicInstallPrompt = null
    }
  }

  const chipFeature = (key) => FEATURES.find((f) => f.key === key)
  const chips = [
    { f: chipFeature('f_quran'), className: '-start-6 top-20 lg:-start-12', delay: 0 },
    { f: chipFeature('f_attendance'), className: '-end-4 top-1/2 lg:-end-10', delay: 0.25 },
    { f: chipFeature('f_fees'), className: 'start-0 bottom-16 lg:-start-8', delay: 0.5 },
  ]

  return (
    <PublicLayout>
      <ScrollBar />
      <StickyCta />

      {/* 1. HERO */}
      <section className="relative isolate w-full overflow-hidden bg-[#022c22]">
        <div aria-hidden="true" className="qh-gradient absolute inset-0 -z-10 bg-gradient-to-br from-[#022c22] via-[#065f46] to-[#022c22]" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-70" style={{ backgroundImage: PATTERN }} />
        <motion.div
          aria-hidden="true"
          className="absolute -end-24 -top-24 -z-10 h-[28rem] w-[28rem] rounded-full bg-amber-400/25 blur-3xl"
          animate={reduce ? undefined : { x: [0, -30, 0], y: [0, 24, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          aria-hidden="true"
          className="absolute -bottom-32 -start-24 -z-10 h-[26rem] w-[26rem] rounded-full bg-emerald-300/20 blur-3xl"
          animate={reduce ? undefined : { x: [0, 34, 0], y: [0, -20, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        />

        <div className="grid w-full grid-cols-1 items-center gap-12 px-3 pb-28 pt-14 sm:px-5 sm:pt-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pb-36 lg:pt-24">
          <div className="lg:col-span-7">
            <motion.span
              className="mb-6 inline-flex items-center gap-2.5 rounded-full bg-white/10 py-1.5 pe-4 ps-1.5 text-sm font-semibold text-amber-200 ring-1 ring-white/20"
              {...heroAnim(0)}
            >
              <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-white">
                <img src="/quranic-academy-logo.png" alt="" className="h-6 w-6 object-contain" />
              </span>
              {t('brand')}
            </motion.span>

            <WordsIn
              text={t('hero_title')}
              delay={0.1}
              className="text-[clamp(2.3rem,5vw,3.9rem)] font-extrabold leading-[1.08] tracking-[-0.025em] text-white"
            />

            <motion.p
              className="mt-5 max-w-2xl text-lg leading-relaxed text-emerald-100/90 sm:text-xl"
              {...heroAnim(0.55)}
            >
              {t('hero_sub')}
            </motion.p>

            <motion.div
              className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
              {...heroAnim(0.7)}
            >
              <Link
                to="/register"
                className="qh-shine group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#eab308] px-7 text-base font-bold text-[#022c22] shadow-lg shadow-black/25 transition hover:scale-[1.03] hover:bg-[#facc15] focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/50"
              >
                {t('hero_cta_primary')}
                <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1" aria-hidden="true" />
              </Link>
              <Link
                to="/login"
                className="inline-flex h-12 items-center justify-center rounded-full border border-white/30 px-7 text-base font-semibold text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/30"
              >
                {t('nav_login')}
              </Link>
            </motion.div>

            <motion.p
              className="mt-6 max-w-xl text-sm leading-relaxed text-emerald-200/75 sm:text-base"
              {...heroAnim(0.85)}
            >
              {t('hero_note')}
            </motion.p>
          </div>

          <motion.div
            className="flex justify-center lg:col-span-5"
            initial={reduce ? false : { opacity: 0, y: 40, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.35, ease: EASE }}
          >
            <div className="relative w-full max-w-[300px] lg:max-w-[320px]">
              <div aria-hidden="true" className="qh-spin absolute -inset-10 rounded-full border border-dashed border-amber-300/40" />
              <div aria-hidden="true" className="absolute -inset-4 rounded-full border border-white/10" />
              <PhoneTilt>
                <PhoneFrame alt={t('preview_caption_admin')}>
                  <AdminDashboardScreen />
                </PhoneFrame>
              </PhoneTilt>
              {chips.map(({ f, className, delay }) => f && (
                <FloatChip key={f.key} icon={f.icon} label={t(f.key)} className={className} delay={delay} />
              ))}
            </div>
          </motion.div>
        </div>

        <svg aria-hidden="true" viewBox="0 0 1440 48" preserveAspectRatio="none" className="absolute inset-x-0 -bottom-px h-8 w-full sm:h-10">
          <path d="M0 48V26C240 2 480 2 720 22s480 26 720 4v22z" fill="#eab308" />
        </svg>
      </section>

      <ModuleMarquee />

      {/* 2. TABBED PRODUCT PROOF */}
      <section id="showcase" className="relative w-full scroll-mt-24 bg-[#fbf9f1] py-16 sm:py-24">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.35]" style={{ backgroundImage: PATTERN, filter: 'hue-rotate(-30deg) saturate(.6)' }} />
        <div className="relative">
          <SectionHead title={t('features_title')} sub={t('features_sub')} />
          <TabbedShowcase />
        </div>
      </section>

      {/* 3. CORE FEATURES (dark emerald band) */}
      <section id="features" className="relative isolate w-full scroll-mt-24 overflow-hidden bg-[#022c22] py-16 sm:py-24">
        <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-60" style={{ backgroundImage: PATTERN }} />
        <div aria-hidden="true" className="absolute -top-24 start-1/2 -z-10 h-72 w-72 -translate-x-1/2 rounded-full bg-amber-400/15 blur-3xl" />
        <SectionHead dark title={t('modules_title')} sub={t('modules_sub')} />
        <FeatureCards dark />
      </section>

      {/* 4. HOW IT WORKS (4 STEPS) */}
      <section id="how-it-works" className="w-full scroll-mt-24 bg-white py-16 sm:py-24">
        <SectionHead title={t('how_title')} sub={t('how_sub')} />
        <div className="pt-4">
          <HowSteps />
        </div>
      </section>

      {/* 5. PRICING (3 TIERS) */}
      <PricingSection />

      {/* 6. FAQ */}
      <section id="faq" className="w-full scroll-mt-24 border-t border-slate-200/80 bg-slate-50/70 py-16 sm:py-24">
        <SectionHead title={t('faq_title')} sub={t('faq_sub')} />
        <Faq />
      </section>

      {/* 7. DIRECT CTA */}
      <section className="w-full bg-slate-50/70 pb-16 pt-2 sm:pb-24">
        <Reveal>
          <div className="relative isolate mx-3 overflow-hidden rounded-3xl bg-[#022c22] px-6 py-14 text-center sm:mx-5 sm:px-12 sm:py-20 lg:mx-8">
            <div aria-hidden="true" className="qh-gradient absolute inset-0 -z-10 bg-gradient-to-br from-[#022c22] via-[#065f46] to-[#022c22]" />
            <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-70" style={{ backgroundImage: PATTERN }} />
            <motion.div
              aria-hidden="true"
              className="absolute -top-24 start-1/2 -z-10 h-72 w-72 -translate-x-1/2 rounded-full bg-amber-400/30 blur-3xl"
              animate={reduce ? undefined : { scale: [1, 1.18, 1], opacity: [0.7, 1, 0.7] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            />
            <div className="mx-auto max-w-2xl">
              <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-amber-400/15 text-amber-300 ring-1 ring-amber-300/30">
                <Moon className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="text-[clamp(1.9rem,4vw,2.6rem)] font-bold tracking-[-0.02em] text-white">
                {t('cta_title')}
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-emerald-100/85 sm:text-lg">
                {t('cta_sub')}
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link
                  to="/register"
                  className="qh-shine group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#eab308] px-7 text-base font-bold text-[#022c22] shadow-lg shadow-black/25 transition hover:scale-[1.03] hover:bg-[#facc15] focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/50"
                >
                  {t('hero_cta_primary')}
                  <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1" aria-hidden="true" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-white/35 px-6 text-base font-semibold text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/30"
                >
                  {t('nav_login')}
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Quranic Academy App — Install section */}
      <section id="install-app" className="relative w-full scroll-mt-24 overflow-hidden border-t border-slate-200/80 bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-2xl px-3 text-center sm:mb-12 sm:px-5 lg:px-8">
          <Reveal>
            <div className="mb-4 inline-flex items-center gap-3 rounded-xl bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-100">
              <img src="/quranic-academy-logo.png" alt="Quranic Academy logo" className="h-5 w-5 object-contain" />
              <span>📱 QuranicAcademy App</span>
            </div>
            <h2 className="text-[clamp(1.9rem,4vw,2.6rem)] font-bold tracking-[-0.02em] text-[#022c22]">
              Install App
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg">
              {t('installDesktopSubtitle')}
            </p>
          </Reveal>
        </div>

        <div className="mx-auto mt-10 grid gap-6 px-3 sm:grid-cols-2 sm:px-5 lg:max-w-4xl lg:px-8">
          {!isInstalled && (
            <div className="flex sm:col-span-2">
              <button
                type="button"
                onClick={handleDesktopInstall}
                className="qh-shine group relative mx-auto inline-flex w-full max-w-md items-center justify-center gap-3 rounded-2xl bg-gradient-to-br from-[#eab308] via-[#facc15] to-[#eab308] px-8 py-4 text-base font-bold text-[#022c22] shadow-[0_10px_30px_-8px_rgba(234,179,8,0.65)] ring-1 ring-black/5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_40px_-8px_rgba(234,179,8,0.85)] focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 active:translate-y-0 sm:w-auto sm:text-lg"
              >
                <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#022c22] text-[#eab308] shadow-inner">
                  <Download className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="relative flex flex-col items-start text-left leading-tight">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#022c22]/70">Desktop</span>
                  <span>{t('installDesktopButton')}</span>
                </span>
                <Monitor className="relative h-5 w-5 opacity-70" aria-hidden="true" />
              </button>
            </div>
          )}
          {isInstalled && (
            <p className="mx-auto mt-4 max-w-md text-center text-base font-semibold text-emerald-700 sm:col-span-2">
              {t('installDesktopInstalled')}
            </p>
          )}
          <Reveal className="h-full">
            <div className="h-full rounded-3xl border border-emerald-900/15 bg-gradient-to-b from-white to-emerald-50/50 p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-emerald-950/10 sm:p-8">
              <h3 className="mb-4 flex items-center gap-3 text-lg font-semibold text-[#022c22]">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-[22px]">🤖</span>
                Android (Chrome)
              </h3>
              <ol className="list-inside list-decimal space-y-2.5 text-base leading-relaxed text-slate-600">
                <li>Fur link-ka Chrome</li>
                <li>Riix 3 dhibcood (⋮)</li>
                <li>Dooro "Install App"</li>
              </ol>
            </div>
          </Reveal>
          <Reveal delay={90} className="h-full">
            <div className="h-full rounded-3xl border border-emerald-900/15 bg-gradient-to-b from-white to-emerald-50/50 p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-emerald-950/10 sm:p-8">
              <h3 className="mb-4 flex items-center gap-3 text-lg font-semibold text-[#022c22]">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-[22px]">📱</span>
                iPhone (Safari)
              </h3>
              <ol className="list-inside list-decimal space-y-2.5 text-base leading-relaxed text-slate-600">
                <li>Fur link-ka Safari</li>
                <li>Riix Share (⬆️)</li>
                <li>Dooro "Add to Home Screen"</li>
              </ol>
            </div>
          </Reveal>
        </div>
      </section>
    </PublicLayout>
  )
}