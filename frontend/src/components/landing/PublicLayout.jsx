import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  Menu,
  X,
  ChevronDown,
  Globe,
  ArrowRight,
  LogIn,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import useLangStore, { useT } from '../../store/langStore'
import { LANGUAGES } from '../../locales/translations'

export function LanguageSelector({ dark = false }) {
  const { lang, setLanguage } = useLangStore()
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const current = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0]

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-medium transition ${
          dark
            ? 'border border-white/20 bg-white/5 text-emerald-50 hover:border-white/35 hover:bg-white/10'
            : 'border border-slate-200 bg-white text-emerald-950 hover:bg-slate-50'
        }`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={current.label}
      >
        <Globe className={`h-3.5 w-3.5 shrink-0 ${dark ? 'text-amber-300' : 'text-emerald-700'}`} aria-hidden="true" />
        <span className="hidden sm:inline">{current.label}</span>
        <ChevronDown
          className={`hidden h-3 w-3 opacity-70 transition-transform duration-200 sm:block ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="absolute end-0 z-50 mt-2 w-40 overflow-hidden rounded-xl border border-slate-200/80 bg-white p-1 shadow-xl shadow-emerald-950/15"
            role="listbox"
          >
            {LANGUAGES.map((l) => {
              const selected = l.code === lang
              return (
                <button
                  key={l.code}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    setLanguage(l.code)
                    setOpen(false)
                  }}
                  className={`flex min-h-9 w-full items-center justify-between rounded-lg px-3 py-1.5 text-start text-[13px] transition ${
                    selected
                      ? 'bg-emerald-50 font-semibold text-emerald-900'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{l.label}</span>
                  {selected && (
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                  )}
                </button>
              )
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function BrandMark({ light = false }) {
  const t = useT()
  return (
    <Link to="/" className="group flex min-w-0 shrink-0 items-center gap-2.5" aria-label={t('brand')}>
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl transition-transform duration-200 group-hover:scale-105 ${
          light
            ? 'bg-emerald-900/90 ring-1 ring-white/15'
            : 'bg-emerald-950 ring-1 ring-emerald-900/10'
        }`}
      >
        <img
          src="/quranic-academy-logo.png"
          alt="Quranic Academy logo"
          className="h-full w-full object-contain p-0.5"
        />
      </span>
      <span className={`truncate text-[15px] font-bold tracking-tight sm:text-base ${light ? 'text-white' : 'text-emerald-950'}`}>
        {t('brand')}
      </span>
    </Link>
  )
}

export default function PublicLayout({ children, bare = false }) {
  const t = useT()
  const { lang } = useLangStore()
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [activeHash, setActiveHash] = useState('')
  const navigate = useNavigate()
  const location = useLocation()
  const closeBtnRef = useRef(null)
  const isRtl = lang === 'ar'
  const isHome = location.pathname === '/'

  const navItems = [
    { id: 'features', to: '/features', hash: '#features', key: 'nav_features' },
    { id: 'how-it-works', to: '/how-it-works', hash: '#how-it-works', key: 'nav_how' },
    { id: 'pricing', to: '/#pricing', hash: '#pricing', key: 'nav_pricing' },
    { id: 'faq', to: '/contact', hash: '#faq', key: 'nav_faq' },
    { id: 'install-app', to: '/#install-app', hash: '#install-app', key: 'nav_install' },
  ]

  useEffect(() => {
    setMenuOpen(false)
    setActiveHash(location.hash || '')
  }, [location.pathname, location.hash])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!isHome) return undefined
    const ids = ['features', 'how-it-works', 'pricing', 'faq', 'install-app']
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        if (visible[0]?.target?.id) {
          setActiveHash(`#${visible[0].target.id}`)
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.3] }
    )
    ids.forEach((id) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [isHome])

  useEffect(() => {
    if (!menuOpen) return undefined
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    const timer = window.setTimeout(() => closeBtnRef.current?.focus(), 60)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
      window.clearTimeout(timer)
    }
  }, [menuOpen])

  const handleNavClick = (item, e) => {
    setMenuOpen(false)
    if (isHome) {
      e.preventDefault()
      const target = document.getElementById(item.id)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        setActiveHash(item.hash)
      }
      return
    }
    navigate(`/${item.hash}`)
    e.preventDefault()
  }

  const go = (to) => {
    setMenuOpen(false)
    navigate(to)
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className={`min-h-screen w-full overflow-x-hidden font-sans text-slate-800 antialiased ${bare ? 'bg-transparent' : 'bg-white'}`}>
        {!bare && (
          <header
            className={`fixed inset-x-0 top-0 z-50 w-full backdrop-blur-md transition-all duration-200 ${
              scrolled
                ? 'border-b border-emerald-800/60 bg-[#022c22]/95 shadow-md shadow-emerald-950/25'
                : 'border-b border-emerald-900/40 bg-[#022c22]/80'
            }`}
          >
            <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 xl:px-10">
              <BrandMark light />

              {/* Center: Balanced Single-Line Anchor Links */}
              <nav className="hidden items-center gap-6 lg:flex xl:gap-8" aria-label="Primary">
                {navItems.map((item) => {
                  const isActive =
                    (isHome && activeHash === item.hash) ||
                    (!isHome && location.pathname === item.to)
                  return (
                    <a
                      key={item.id}
                      href={isHome ? item.hash : `/${item.hash}`}
                      onClick={(e) => handleNavClick(item, e)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`relative shrink-0 whitespace-nowrap py-1.5 text-[13px] font-medium transition-colors ${
                        isActive
                          ? 'text-white'
                          : 'text-emerald-100/80 hover:text-white'
                      }`}
                    >
                      {t(item.key)}
                      {isActive && (
                        <span
                          className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-amber-400"
                          aria-hidden="true"
                        />
                      )}
                    </a>
                  )
                })}
              </nav>

              {/* Right: Visually Distinct Language + Login + Register */}
              <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
                <LanguageSelector dark />
                <Link
                  to="/login"
                  className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-emerald-400/35 bg-emerald-900/40 px-4 text-[13px] font-semibold text-white transition hover:border-white/50 hover:bg-white/10"
                >
                  {t('nav_login')}
                </Link>
                <Link
                  to="/register"
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#eab308] px-5 text-[13px] font-bold text-[#022c22] shadow-sm transition hover:bg-[#facc15]"
                >
                  {t('nav_register_short')}
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
                </Link>
              </div>

              {/* Mobile controls */}
              <div className="flex items-center gap-2 lg:hidden">
                <LanguageSelector dark />
                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-amber-300 transition hover:bg-white/10"
                  aria-label={t('menu')}
                  aria-haspopup="dialog"
                  aria-expanded={menuOpen}
                  aria-controls="qa-main-menu"
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </header>
        )}

        {/* Mobile Drawer */}
        {!bare && (
          <AnimatePresence>
            {menuOpen && (
              <>
                <motion.div
                  key="qa-menu-overlay"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => setMenuOpen(false)}
                  className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm"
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
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed inset-y-0 end-0 z-[80] flex w-[84%] max-w-xs flex-col border-s border-white/10 bg-[#022c22] text-white"
                >
                  <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                    <BrandMark light />
                    <button
                      ref={closeBtnRef}
                      type="button"
                      onClick={() => setMenuOpen(false)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-emerald-100 hover:bg-white/10"
                      aria-label={t('close')}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label={t('menu')}>
                    <div className="flex flex-col gap-1">
                      {navItems.map((item) => {
                        const isActive = isHome && activeHash === item.hash
                        return (
                          <a
                            key={item.id}
                            href={`/${item.hash}`}
                            onClick={(e) => handleNavClick(item, e)}
                            className={`flex min-h-11 items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                              isActive
                                ? 'bg-white/10 text-amber-300'
                                : 'text-emerald-50/90 hover:bg-white/5 hover:text-white'
                            }`}
                          >
                            {t(item.key)}
                            <ArrowRight className="h-4 w-4 opacity-50 rtl:-scale-x-100" aria-hidden="true" />
                          </a>
                        )
                      })}
                    </div>
                  </nav>

                  <div className="space-y-2 border-t border-white/10 p-4">
                    <button
                      type="button"
                      onClick={() => go('/login')}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-white/20 text-sm font-medium text-white transition hover:bg-white/10"
                    >
                      <LogIn className="h-4 w-4" aria-hidden="true" />
                      {t('nav_login')}
                    </button>
                    <button
                      type="button"
                      onClick={() => go('/register')}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#eab308] text-sm font-semibold text-[#022c22] transition hover:bg-[#facc15]"
                    >
                      <GraduationCap className="h-4 w-4" aria-hidden="true" />
                      {t('nav_register_short')}
                    </button>
                  </div>
                </motion.aside>
              </>
            )}
          </AnimatePresence>
        )}

        <main className={`w-full ${bare ? '' : 'pt-16'}`}>{children}</main>

        {/* Responsive 5-Column Footer */}
        {!bare && (
          <footer className="w-full border-t border-white/10 bg-[#022c22] text-emerald-100/75">
            <div className="mx-auto w-full max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8 lg:py-14 xl:px-10">
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-5">
                {/* Column 1-2: Brand */}
                <div className="lg:col-span-2">
                  <BrandMark light />
                  <p className="mt-3 max-w-sm text-[13px] leading-relaxed text-emerald-100/65">
                    {t('footer_tag')}
                  </p>
                </div>

                {/* Column 3: Services Links */}
                <div>
                  <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">
                    {t('footer_col_services')}
                  </h4>
                  <ul className="space-y-2 text-[13px]">
                    <li><Link className="transition hover:text-amber-300" to="/features">{t('nav_features')}</Link></li>
                    <li><Link className="transition hover:text-amber-300" to="/how-it-works">{t('nav_how')}</Link></li>
                    <li><Link className="transition hover:text-amber-300" to="/about">{t('nav_about')}</Link></li>
                  </ul>
                </div>

                {/* Column 4: Resources Links */}
                <div>
                  <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">
                    {t('footer_col_resources')}
                  </h4>
                  <ul className="space-y-2 text-[13px]">
                    <li><Link className="transition hover:text-amber-300" to="/login">{t('nav_login')}</Link></li>
                    <li><Link className="transition hover:text-amber-300" to="/register">{t('nav_register_short')}</Link></li>
                    <li><Link className="transition hover:text-amber-300" to="/application-status">{t('status_pending_t')}</Link></li>
                  </ul>
                </div>

                {/* Column 5: Contact */}
                <div>
                  <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">
                    {t('footer_col_contact')}
                  </h4>
                  <ul className="space-y-2.5 text-[13px] text-emerald-50/90">
                    <li className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                      <a href="tel:+252636965531" className="transition hover:text-amber-300">
                        +252 63 6965531
                      </a>
                    </li>
                    <li className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                      <a href="tel:+252633306376" className="transition hover:text-amber-300">
                        +252 63 3306376
                      </a>
                    </li>
                    <li className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                      <a href={`mailto:${t('footer_email')}`} className="transition hover:text-amber-300">
                        {t('footer_email')}
                      </a>
                    </li>
                    <li className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                      <span>{t('footer_location')}</span>
                    </li>
                    <li className="pt-0.5">
                      <Link to="/contact" className="text-amber-300 transition hover:text-amber-200">
                        {t('nav_contact')} →
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-emerald-100/50 sm:flex-row">
                <p>© {new Date().getFullYear()} {t('brand')}. All rights reserved.</p>
                <div className="flex items-center gap-4">
                  <Link to="/about" className="transition hover:text-emerald-100">{t('footer_privacy')}</Link>
                  <Link to="/about" className="transition hover:text-emerald-100">{t('footer_terms')}</Link>
                </div>
              </div>
            </div>
          </footer>
        )}
      </div>
    </MotionConfig>
  )
}
