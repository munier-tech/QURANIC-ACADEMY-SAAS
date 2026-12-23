import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Menu, X, LogOut, ChevronRight } from 'lucide-react'
import usePlatformAuthStore from '../store/platformAuthStore'
import useLangStore, { useT } from '../store/langStore'
import { LanguageSelector } from '../components/landing/PublicLayout'

export default function DashboardShell({ titleKey, subtitle, items, children }) {
  const t = useT()
  const dir = useLangStore((s) => s.dir)
  const rtl = dir === 'rtl'
  const navigate = useNavigate()
  const user = usePlatformAuthStore((s) => s.user)
  const logout = usePlatformAuthStore((s) => s.logout)
  const [open, setOpen] = useState(false)

  const schoolName = user?.school?.schoolName || subtitle || t('brand')
  const brand = t('brand')
  const doLogout = () => { logout(); navigate('/login', { replace: true }) }

  const sidebar = (
    <div className="relative flex h-full flex-col overflow-hidden bg-gradient-to-b from-emerald-950 via-emerald-900 to-teal-950 text-emerald-50">
      <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-amber-400/15 blur-3xl" />
      <div className="relative flex h-20 shrink-0 items-center justify-between px-5">
        <div className="flex min-w-0 items-center gap-3">
          <img src="/quranic-academy-logo.png" alt="Quranic Academy logo" className="h-11 w-11 shrink-0 rounded-2xl object-contain shadow-lg shadow-orange-500/30" />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-base font-bold text-white">{brand}</span>
            <span className="block truncate text-[11px] text-amber-200">{({ super_admin: 'Admin', school_owner: 'Admin', admin: 'Admin', teacher: 'Teacher', platform_super_admin: 'Platform Super Admin' }[user?.role] || user?.role?.replace(/_/g, ' '))}</span>
          </span>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="rounded-xl bg-white/5 p-2 text-slate-300 hover:bg-white/15 lg:hidden" aria-label="Close menu"><X className="h-5 w-5" /></button>
      </div>
      <div className="relative mx-5 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
      <nav className="relative flex-1 space-y-1.5 overflow-y-auto px-3 py-5">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to} to={item.to} end={item.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left text-[15px] transition-all ${isActive ? 'bg-white/10 font-medium text-white ring-1 ring-amber-300/25' : 'text-emerald-100/90 hover:bg-white/5 hover:text-white'}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute -left-2.5 top-1/2 h-6 w-1.5 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-amber-300 to-amber-500" />}
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${isActive ? 'bg-amber-400 text-emerald-950 shadow-md shadow-amber-500/30' : 'bg-white/10 text-amber-100 ring-1 ring-white/10 group-hover:bg-white/20'}`}><Icon className="h-[18px] w-[18px]" /></span>
                  <span className="flex-1 truncate">{t(item.key)}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-emerald-300/60 rtl:-scale-x-100" />
                </>
              )}
            </NavLink>
          )
        })}
      </nav>
      <div className="relative shrink-0 p-3">
        <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-white/10 to-white/5 p-3 ring-1 ring-amber-300/20">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-orange-400 text-sm font-bold text-slate-950">
            {(user?.fullName || user?.username || '?').slice(0, 2).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-semibold text-white">{user?.fullName || user?.username}</span>
            <span className="block truncate text-xs text-emerald-200/80">{user?.email}</span>
          </span>
        </div>
        <button type="button" onClick={doLogout} className="mt-2 flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-medium text-rose-200 transition hover:bg-rose-500/15 hover:text-rose-100">
          <LogOut className="h-4 w-4" /> {t('logout')}
        </button>
      </div>
    </div>
  )

  return (
    <div className="relative flex min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-stone-50 via-emerald-50/60 to-amber-50/50 antialiased">
      <div className={`fixed inset-y-0 z-50 w-72 shadow-2xl transition-transform lg:hidden ${rtl ? 'right-0' : 'left-0'} ${open ? 'translate-x-0' : rtl ? 'translate-x-full' : '-translate-x-full'}`}>{sidebar}</div>
      {open && <div onClick={() => setOpen(false)} className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm lg:hidden" />}
      <aside className={`fixed inset-y-0 z-30 hidden w-72 shadow-2xl shadow-emerald-950/30 lg:block ${rtl ? 'right-0' : 'left-0'}`}>{sidebar}</aside>

      <div className={`relative flex min-w-0 flex-1 flex-col ${rtl ? 'lg:mr-72' : 'lg:ml-72'}`}>
        <header className="sticky top-0 z-20 flex h-20 shrink-0 items-center justify-between gap-3 border-b border-white/60 bg-white/70 px-4 shadow-sm backdrop-blur-xl sm:px-6">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-600 via-teal-500 to-amber-400" />
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setOpen(true)} className="rounded-xl bg-slate-100 p-2.5 text-slate-600 hover:bg-emerald-100 hover:text-emerald-700 lg:hidden" aria-label="Open menu"><Menu className="h-5 w-5" /></button>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold text-slate-900">{t(titleKey)}</h1>
              {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
            </div>
          </div>
          <LanguageSelector />
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
          <footer className="mx-auto mt-12 w-full max-w-7xl pt-6 text-center">
            <div className="mx-auto mb-4 h-px w-full bg-gradient-to-r from-transparent via-emerald-300 to-transparent" />
            <p className="text-sm text-slate-500">{schoolName} · {t('brand')} © {new Date().getFullYear()}</p>
          </footer>
        </main>
      </div>
    </div>
  )
}

export function ShellLink({ to, children }) {
  return <Link to={to} className="font-semibold text-emerald-700 hover:underline">{children}</Link>
}
