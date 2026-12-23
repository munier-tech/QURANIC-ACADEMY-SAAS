import { useState, useEffect, useRef } from 'react'
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { Menu, X, ChevronDown, Globe, ArrowRight, LogIn, GraduationCap } from 'lucide-react'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import useLangStore, { useT } from '../../store/langStore'
import { LANGUAGES } from '../../locales/translations'

export function LanguageSelector({ dark = false }) {
  const { lang, setLanguage } = useLangStore()
  const [open, setOpen] = useState(false)
  const current = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0]
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex h-11 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium sm:px-3 ${dark ? 'text-white/90 hover:bg-white/10' : 'text-emerald-950 hover:bg-emerald-50'}`}
        aria-haspopup="listbox" aria-expanded={open}
        aria-label={current.label}
      >
        <Globe className="h-4 w-4 shrink-0" />
        <span className="hidden sm:inline">{current.label}</span>
        <ChevronDown className="hidden h-3.5 w-3.5 sm:block" />
      </button>
      {open && (
        <div className="absolute end-0 z-50 mt-2 w-44 overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-emerald-950/10" role="listbox">
          {LANGUAGES.map((l) => (
            <button
              key={l.code} type="button" role="option" aria-selected={l.code === lang}
              onClick={() => { setLanguage(l.code); setOpen(false) }}
              className={`flex min-h-11 w-full items-center justify-between px-4 py-2.5 text-start text-sm ${l.code === lang ? 'bg-emerald-50 font-semibold text-emerald-800' : 'text-slate-700 hover:bg-emerald-50/60'}`}
            >
              {l.label} {l.code === lang && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function BrandMark({ light = false }) {
  const t = useT()
  return (
    <Link to="/" className="flex min-w-0 items-center gap-2.5 sm:gap-3" aria-label={t('brand')}>
      <img src="/quranic-academy-logo.png" alt="Quranic Academy logo" className="h-10 w-10 shrink-0 rounded-2xl object-contain shadow-lg shadow-emerald-900/20 sm:h-11 sm:w-11" />
      <span className="min-w-0 leading-tight">
        <span className={`block truncate text-base font-bold sm:text-lg ${light ? 'text-white' : 'text-emerald-950'}`}>{t('brand')}</span>
      </span>
    </Link>
  )
}

export default function PublicLayout({ children, bare = false }) {
  const t = useT()
  const { lang } = useLangStore()
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const closeBtnRef = useRef(null)
  const isRtl = lang === 'ar'

  const links = [
    { to: '/', key: 'nav_home' },
    { to: '/features', key: 'nav_features' },
    { to: '/how-it-works', key: 'nav_how' },
    { to: '/about', key: 'nav_about' },
    { to: '/contact', key: 'nav_contact' },
  ]

  useEffect(() => { setMenuOpen(false) }, [location.pathname])

  useEffect(() => {
    if (!menuOpen) return undefined
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    const focusTimer = window.setTimeout(() => closeBtnRef.current?.focus(), 60)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
      window.clearTimeout(focusTimer)
    }
  }, [menuOpen])

  const go = (to) => { setMenuOpen(false); navigate(to) }

  return (
    <MotionConfig reducedMotion="user">
      <div className={`min-h-screen w-full font-sans text-slate-800 antialiased ${bare ? 'bg-transparent' : 'bg-white'}`}>
        {!bare && (
          <header className="sticky top-0 z-40 w-full border-b border-emerald-100 bg-white/85 backdrop-blur-xl">
            <div className="flex h-16 w-full items-center justify-between gap-2 px-4 sm:h-[72px] sm:px-8">
              <BrandMark />
              <div className="flex items-center gap-1 sm:gap-2">
                <LanguageSelector />
                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-950 text-amber-300 shadow-lg shadow-emerald-950/25 transition hover:bg-emerald-900 active:scale-95"
                  aria-label={t('menu')}
                  aria-haspopup="dialog"
                  aria-expanded={menuOpen}
                  aria-controls="qa-main-menu"
                >
                  <Menu className="h-5 w-5" />
                </button>
              </div>
            </div>
          </header>
        )}

        {!bare && (
          <AnimatePresence>
            {menuOpen && (
              <>
                <motion.div
                  key="qa-menu-overlay"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  onClick={() => setMenuOpen(false)}
                  className="fixed inset-0 z-[70] bg-emerald-950/60 backdrop-blur-sm"
                  aria-hidden="true"
                />
                <motion.aside
                  key="qa-main-menu"
                  id="qa-main-menu"
                  role="dialog"
                  aria-modal="true"
                  aria-label={t('menu')}
                  initial={{ x: isRtl ? '-100%' : '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: isRtl ? '-100%' : '100%' }}
                  transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed inset-y-0 end-0 z-[80] flex w-[88%] max-w-sm flex-col bg-white shadow-2xl"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-emerald-100 px-5 py-4">
                    <BrandMark />
                    <button
                      ref={closeBtnRef}
                      type="button"
                      onClick={() => setMenuOpen(false)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-950 transition hover:bg-emerald-100 active:scale-95"
                      aria-label={t('menu')}
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label={t('menu')}>
                    <div className="flex flex-col gap-1">
                      {links.map((l) => (
                        <NavLink
                          key={l.to}
                          to={l.to}
                          end={l.to === '/'}
                          onClick={() => setMenuOpen(false)}
                          className={({ isActive }) =>
                            `flex min-h-12 items-center justify-between rounded-2xl px-4 py-3 text-base font-semibold transition ${
                              isActive
                                ? 'bg-emerald-700 text-white shadow-lg shadow-emerald-700/25'
                                : 'text-emerald-950 hover:bg-emerald-50'
                            }`
                          }
                        >
                          {t(l.key)}
                          <ArrowRight className="h-4 w-4 shrink-0 opacity-60 rtl:-scale-x-100" aria-hidden="true" />
                        </NavLink>
                      ))}
                    </div>

                    <div className="mt-4 border-t border-emerald-100 px-2 pt-4">
                      <LanguageSelector />
                    </div>
                  </nav>

                  <div className="space-y-2.5 border-t border-emerald-100 px-4 py-4">
                    <button
                      type="button"
                      onClick={() => go('/login')}
                      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-base font-semibold text-emerald-900 ring-1 ring-emerald-300 transition hover:bg-emerald-50 active:scale-[0.99]"
                    >
                      <LogIn className="h-5 w-5" aria-hidden="true" /> {t('nav_login')}
                    </button>
                    <button
                      type="button"
                      onClick={() => go('/register')}
                      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-800 px-5 py-3 text-base font-semibold text-white shadow-lg shadow-emerald-700/30 transition hover:brightness-110 active:scale-[0.99]"
                    >
                      <GraduationCap className="h-5 w-5" aria-hidden="true" /> {t('nav_register')}
                    </button>
                  </div>
                </motion.aside>
              </>
            )}
          </AnimatePresence>
        )}

        <main className="w-full">{children}</main>

        {!bare && (
          <footer className="w-full bg-emerald-950 text-emerald-100/80">
            <div className="grid w-full gap-10 px-4 py-12 sm:px-8 sm:py-14 lg:grid-cols-4">
              <div className="lg:col-span-2">
                <BrandMark light />
                <p className="mt-4 max-w-sm text-sm leading-relaxed text-emerald-100/70">{t('footer_tag')}</p>
              </div>
              <div>
                <h4 className="mb-3 text-sm font-semibold text-amber-300">{t('nav_features')}</h4>
                <ul className="space-y-2.5 text-sm">
                  <li><Link className="hover:text-amber-200" to="/features">{t('f_students')}</Link></li>
                  <li><Link className="hover:text-amber-200" to="/features">{t('f_quran')}</Link></li>
                  <li><Link className="hover:text-amber-200" to="/features">{t('f_attendance')}</Link></li>
                  <li><Link className="hover:text-amber-200" to="/features">{t('f_perf')}</Link></li>
                </ul>
              </div>
              <div>
                <h4 className="mb-3 text-sm font-semibold text-amber-300">{t('nav_how')}</h4>
                <ul className="space-y-2.5 text-sm">
                  <li><Link className="hover:text-amber-200" to="/how-it-works">{t('how_title')}</Link></li>
                  <li><Link className="hover:text-amber-200" to="/register">{t('nav_register')}</Link></li>
                  <li><Link className="hover:text-amber-200" to="/application-status">{t('status_pending_t')}</Link></li>
                  <li><Link className="hover:text-amber-200" to="/contact">{t('nav_contact')}</Link></li>
                </ul>
              </div>
            </div>
            <div className="border-t border-white/10 px-4 py-5 text-center text-xs text-emerald-100/50">
              © {new Date().getFullYear()} {t('brand')} — {t('footer_tag')}
            </div>
          </footer>
        )}
      </div>
    </MotionConfig>
  )
}