import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Send, CheckCircle2 } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import PublicLayout from '../../components/landing/PublicLayout'
import { FeatureCards, HowSteps, Faq } from './Home'
import { useT } from '../../store/langStore'

function PageShell({ title, sub, children }) {
  const reduce = useReducedMotion()
  return (
    <PublicLayout>
      <section className="relative w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-950 px-4 py-14 text-center sm:px-8 sm:py-20 lg:px-12">
        <div className="pointer-events-none absolute -top-24 start-1/3 h-72 w-72 rounded-full bg-amber-400/20 blur-3xl" aria-hidden="true" />
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="relative"
        >
          <h1 className="text-[clamp(1.8rem,6vw,2.6rem)] font-bold leading-tight text-white">{title}</h1>
          {sub && <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-emerald-50/85 sm:text-base">{sub}</p>}
        </motion.div>
      </section>
      <section className="w-full bg-emerald-50/60 px-4 py-12 sm:px-8 sm:py-16 lg:px-12">
        <div className="w-full">{children}</div>
      </section>
    </PublicLayout>
  )
}

export function FeaturesPage() {
  const t = useT()
  return (
    <PageShell title={t('features_title')} sub={t('features_sub')}>
      <FeatureCards />
      <div className="mt-10 text-center">
        <Link to="/register" className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-emerald-700 px-6 py-3 font-semibold text-white shadow-lg shadow-emerald-700/30 transition hover:bg-emerald-800 active:scale-[0.99] sm:w-auto">{t('hero_cta_primary')}</Link>
      </div>
    </PageShell>
  )
}

export function HowItWorksPage() {
  const t = useT()
  return (
    <PageShell title={t('how_title')} sub={t('how_sub')}>
      <HowSteps />
      <div className="mt-12"><Faq /></div>
    </PageShell>
  )
}

export function AboutPage() {
  const t = useT()
  return (
    <PageShell title={t('about_title')}>
      <p className="mx-auto max-w-3xl text-center text-base leading-relaxed text-slate-600 sm:text-lg">{t('about_d')}</p>
      <div className="mx-auto mt-10 max-w-3xl"><Faq /></div>
    </PageShell>
  )
}

export function ContactPage() {
  const t = useT()
  const [sent, setSent] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const submit = (e) => { e.preventDefault(); setSent(true) }
  const inputCls = 'w-full rounded-xl border border-emerald-200 bg-white px-4 py-3 text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/20'
  return (
    <PageShell title={t('contact_title')} sub={t('contact_sub')}>
      <form onSubmit={submit} className="mx-auto w-full max-w-xl space-y-4 rounded-3xl bg-white p-5 shadow-xl shadow-emerald-950/5 ring-1 ring-emerald-100 sm:p-8">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-emerald-950" htmlFor="c-name">{t('name')}</label>
          <input id="c-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-emerald-950" htmlFor="c-email">{t('f_email')}</label>
          <input id="c-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-emerald-950" htmlFor="c-msg">{t('message')}</label>
          <textarea id="c-msg" required rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={inputCls} />
        </div>
        {sent && (
          <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"><CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" /> {t('sent')}</p>
        )}
        <button type="submit" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white shadow-lg shadow-emerald-700/25 transition hover:bg-emerald-800 active:scale-[0.99]">
          <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> {t('send')}
        </button>
      </form>
    </PageShell>
  )
}
