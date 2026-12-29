import { useState } from 'react'
import {
  Users,
  GraduationCap,
  BookOpen,
  CalendarCheck,
  Award,
  Wallet,
  CheckCircle2,
  Clock,
  XCircle,
  TrendingUp,
  Sparkles,
  BookMarked,
  Receipt,
  ArrowUpRight,
} from 'lucide-react'

/* ---------- Sleek iPhone-style frame supporting screenshots or live UI ---------- */
export function PhoneFrame({ src, alt = 'Quranic Academy preview', children, className = '' }) {
  return (
    <div className={`relative mx-auto w-full max-w-[290px] ${className}`}>
      <div className="relative rounded-[2.6rem] bg-slate-950 p-[9px] shadow-[0_24px_50px_-20px_rgba(2,44,34,0.38)] ring-1 ring-white/10">
        {/* Screen */}
        <div className="relative aspect-[9/19] w-full overflow-hidden rounded-[2.1rem] bg-[#f4fbf7] text-slate-900">
          {/* Dynamic Island */}
          <div
            className="pointer-events-none absolute left-1/2 top-2 z-20 flex h-[18px] w-20 -translate-x-1/2 items-center justify-center rounded-full bg-slate-950 shadow-sm"
            aria-hidden="true"
          >
            <span className="ms-auto me-2 h-1.5 w-1.5 rounded-full bg-slate-700" />
          </div>

          {src ? (
            <img
              src={src}
              alt={alt}
              loading="lazy"
              className="h-full w-full object-cover object-top pt-0.5"
            />
          ) : (
            <div className="flex h-full w-full flex-col overflow-hidden">{children}</div>
          )}

          {/* Subtle glass edge sheen */}
          <div
            className="pointer-events-none absolute inset-0 rounded-[2.1rem] ring-1 ring-inset ring-black/5"
            aria-hidden="true"
          />
        </div>

        {/* Hardware buttons */}
        <span className="absolute -left-[2.5px] top-20 h-7 w-[2.5px] rounded-l bg-slate-700" aria-hidden="true" />
        <span className="absolute -left-[2.5px] top-32 h-11 w-[2.5px] rounded-l bg-slate-700" aria-hidden="true" />
        <span className="absolute -right-[2.5px] top-24 h-14 w-[2.5px] rounded-r bg-slate-700" aria-hidden="true" />
      </div>
    </div>
  )
}

/* ---------- 1. Admin Dashboard Mockup ---------- */
export function AdminDashboardScreen({ compact = false }) {
  const bars = [68, 82, 74, 91, 88, 96, 94]
  const days = ['S', 'I', 'T', 'A', 'Kh', 'J', 'Sb']
  return (
    <div className="flex h-full flex-col bg-[#f4fbf7] px-3 pb-3 pt-8 text-start">
      {/* Top bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img
            src="/quranic-academy-logo.png"
            alt=""
            className="h-7 w-7 rounded-lg bg-[#022c22] object-contain p-0.5"
          />
          <div>
            <p className="text-[10px] font-bold leading-tight text-[#022c22]">Quranic Academy</p>
            <p className="text-[8px] font-medium text-emerald-700">Maamulka · Live</p>
          </div>
        </div>
        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[8px] font-bold text-emerald-800">
          Soomaali
        </span>
      </div>

      {/* Emerald Banner */}
      <div className="relative mt-2.5 overflow-hidden rounded-2xl bg-[#022c22] p-3 text-white shadow-md shadow-emerald-950/20">
        <div className="flex items-center gap-1.5 text-[8px] font-semibold uppercase tracking-wide text-amber-300">
          <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
          Madarasada Al-Nuur
        </div>
        <p className="mt-1 text-xs font-extrabold leading-snug">Maanta · Xaadiris & Quraan</p>
        <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#eab308] px-2.5 py-1 text-[9px] font-bold text-[#022c22]">
          <TrendingUp className="h-2.5 w-2.5" aria-hidden="true" />
          96% Joogitaan
        </div>
      </div>

      {/* KPI Grid */}
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        {[
          { label: 'Ardayda', value: '305', icon: Users, tone: 'bg-emerald-600' },
          { label: 'Macallimiin', value: '18', icon: GraduationCap, tone: 'bg-teal-600' },
          { label: 'Fasallada', value: '14', icon: BookOpen, tone: 'bg-amber-500' },
          { label: 'Sabaq Maanta', value: '284', icon: BookMarked, tone: 'bg-[#043e2e]' },
        ].map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="rounded-xl bg-white p-2 shadow-sm ring-1 ring-emerald-100">
            <div className="flex items-center justify-between">
              <span className={`flex h-5 w-5 items-center justify-center rounded-lg text-white ${tone}`}>
                <Icon className="h-3 w-3" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-2.5 w-2.5 text-emerald-500" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-sm font-extrabold leading-none text-[#022c22]">{value}</p>
            <p className="mt-0.5 text-[8px] font-medium text-slate-500">{label}</p>
          </div>
        ))}
      </div>

      {/* Mini Attendance Chart */}
      <div className="mt-2.5 rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-emerald-100">
        <div className="flex items-center justify-between">
          <p className="text-[9px] font-bold text-[#022c22]">Xaadiriska Toddobaadka</p>
          <span className="text-[8px] font-semibold text-emerald-700">+4.2%</span>
        </div>
        <div className="mt-2 flex h-14 items-end justify-between gap-1.5">
          {bars.map((h, i) => (
            <div key={days[i]} className="flex flex-1 flex-col items-center gap-1">
              <div
                className={`w-full rounded-t-md ${
                  i === bars.length - 1
                    ? 'bg-gradient-to-t from-[#eab308] to-[#facc15]'
                    : 'bg-gradient-to-t from-[#064e3b] to-emerald-500'
                }`}
                style={{ height: `${Math.round(h * 0.45)}px` }}
              />
              <span className="text-[7px] font-semibold text-slate-400">{days[i]}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Sabaq row */}
      {!compact && (
        <div className="mt-2.5 flex-1 space-y-1.5 overflow-hidden">
          {[
            { name: 'Axmed Maxamed', surah: 'Suuratul Yaa-Siin · 1–20', badge: 'Fiican' },
            { name: 'Xaawo Cali', surah: 'Suuratul Mulk · 1–15', badge: 'Sare' },
          ].map((item) => (
            <div
              key={item.name}
              className="flex items-center justify-between rounded-xl bg-white px-2.5 py-2 shadow-sm ring-1 ring-emerald-100/80"
            >
              <div className="min-w-0">
                <p className="truncate text-[9px] font-bold text-[#022c22]">{item.name}</p>
                <p className="truncate text-[7.5px] text-slate-500">{item.surah}</p>
              </div>
              <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[7.5px] font-bold text-emerald-700">
                {item.badge}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------- 2. Teacher Dashboard Mockup (Hero Back Phone) ---------- */
export function TeacherDashboardScreen() {
  const modules = [
    { title: 'Xaadiris', sub: 'Diiwaangeli maalinlaha', icon: CalendarCheck, color: 'bg-emerald-600' },
    { title: 'Quraan', sub: 'Sabaq, Sabqi & Manzil', icon: BookMarked, color: 'bg-[#043e2e]' },
    { title: 'Subcis', sub: 'La soco xifdiga', icon: BookOpen, color: 'bg-teal-600' },
    { title: 'Imtixaanno', sub: 'Darajooyinka bileed', icon: Award, color: 'bg-amber-500' },
  ]
  return (
    <div className="flex h-full flex-col bg-[#f4fbf7] px-3 pb-3 pt-8 text-start">
      <div className="qa-geo-pattern rounded-2xl bg-gradient-to-br from-[#064e3b] to-[#022c22] p-3 text-white shadow-md">
        <p className="text-[8px] font-bold uppercase tracking-wider text-amber-300">Bogga Macallinka</p>
        <p className="mt-1 text-xs font-extrabold">Subax Wanaagsan, Ust. Cabdi</p>
        <p className="mt-0.5 text-[8px] text-emerald-100/80">3 Xalaqo · 42 Arday maanta</p>
      </div>

      <div className="mt-2.5 space-y-2">
        {modules.map(({ title, sub, icon: Icon, color }) => (
          <div
            key={title}
            className="flex items-center justify-between rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-emerald-100"
          >
            <div className="flex items-center gap-2.5">
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white ${color}`}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[10px] font-bold text-[#022c22]">{title}</p>
                <p className="text-[8px] text-slate-500">{sub}</p>
              </div>
            </div>
            <span className="rounded-lg bg-emerald-50 px-2 py-1 text-[8px] font-bold text-emerald-700">
              Fur →
            </span>
          </div>
        ))}
      </div>

      <div className="mt-auto rounded-xl border border-amber-200 bg-amber-50 p-2.5">
        <div className="flex items-center justify-between">
          <p className="text-[8.5px] font-bold text-amber-900">Xusuusin Maanta</p>
          <span className="rounded-full bg-amber-200/70 px-1.5 py-0.5 text-[7px] font-bold text-amber-900">
            Live
          </span>
        </div>
        <p className="mt-0.5 text-[8px] leading-snug text-amber-800">
          28 arday oo xalaqada Subaxda ah ayaa la diiwaangeliyay.
        </p>
      </div>
    </div>
  )
}

/* ---------- 3. Interactive Attendance Screen ---------- */
export function AttendanceScreen() {
  const [statuses, setStatuses] = useState({
    a: 'present',
    b: 'present',
    c: 'late',
    d: 'absent',
  })

  const students = [
    { id: 'a', name: 'Amina Xasan', halaqa: 'Xalaqada 1' },
    { id: 'b', name: 'Yusuf Maxamed', halaqa: 'Xalaqada 1' },
    { id: 'c', name: 'Hodan Cabdi', halaqa: 'Xalaqada 1' },
    { id: 'd', name: 'Cumar Warsame', halaqa: 'Xalaqada 1' },
  ]

  const counts = Object.values(statuses).reduce(
    (acc, s) => ({ ...acc, [s]: (acc[s] || 0) + 1 }),
    { present: 0, late: 0, absent: 0 }
  )

  return (
    <div className="flex h-full flex-col bg-[#f4fbf7] px-3 pb-3 pt-8 text-start">
      <div className="rounded-2xl bg-gradient-to-r from-[#022c22] to-[#064e3b] p-3 text-white">
        <p className="text-[8px] font-semibold uppercase tracking-wide text-amber-300">Xaadiris · Interactive</p>
        <p className="mt-0.5 text-xs font-extrabold">Xalaqada Subaxda</p>
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-lg bg-white/10 py-1">
            <p className="text-[11px] font-extrabold text-emerald-300">{counts.present}</p>
            <p className="text-[7px] text-emerald-100">Jooga</p>
          </div>
          <div className="rounded-lg bg-white/10 py-1">
            <p className="text-[11px] font-extrabold text-amber-300">{counts.late}</p>
            <p className="text-[7px] text-emerald-100">Daahay</p>
          </div>
          <div className="rounded-lg bg-white/10 py-1">
            <p className="text-[11px] font-extrabold text-rose-300">{counts.absent}</p>
            <p className="text-[7px] text-emerald-100">Maqan</p>
          </div>
        </div>
      </div>

      <p className="mt-2.5 text-[8px] font-semibold text-emerald-800">
        Guji badhanka si aad u tijaabiso:
      </p>

      <div className="mt-1.5 flex-1 space-y-1.5">
        {students.map((st) => {
          const val = statuses[st.id]
          return (
            <div key={st.id} className="rounded-xl bg-white p-2 shadow-sm ring-1 ring-emerald-100">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[9.5px] font-bold text-[#022c22]">{st.name}</p>
                  <p className="text-[7.5px] text-slate-400">{st.halaqa}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {[
                    { k: 'present', icon: CheckCircle2, active: 'bg-emerald-600 text-white', label: 'Jooga' },
                    { k: 'late', icon: Clock, active: 'bg-amber-500 text-white', label: 'Daahay' },
                    { k: 'absent', icon: XCircle, active: 'bg-rose-500 text-white', label: 'Maqan' },
                  ].map(({ k, icon: Icon, active, label }) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setStatuses((prev) => ({ ...prev, [st.id]: k }))}
                      aria-label={`${st.name}: ${label}`}
                      className={`flex h-6 w-6 items-center justify-center rounded-lg transition ${
                        val === k ? active : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-2 rounded-xl bg-[#eab308] py-2 text-center text-[9.5px] font-extrabold text-[#022c22] shadow-sm">
        Kaydi Xaadiriska
      </div>
    </div>
  )
}

/* ---------- 4. Exam Management Screen ---------- */
export function ExamsScreen() {
  const results = [
    { name: 'Fartuun Ismaaciil', rank: '1', score: 98, grade: 'A+' },
    { name: 'Cabdiraxmaan Nuur', rank: '2', score: 95, grade: 'A' },
    { name: 'Sahra Faarax', rank: '3', score: 92, grade: 'A' },
    { name: 'Maxamuud Cali', rank: '4', score: 87, grade: 'B+' },
  ]
  return (
    <div className="flex h-full flex-col bg-[#f4fbf7] px-3 pb-3 pt-8 text-start">
      <div className="rounded-2xl bg-gradient-to-br from-[#043e2e] to-[#022c22] p-3 text-white">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[7.5px] font-bold text-amber-300">
            <Award className="h-2.5 w-2.5" aria-hidden="true" />
            Imtixaanka Billeed
          </span>
          <span className="text-[8px] text-emerald-200">Juz 30</span>
        </div>
        <p className="mt-1.5 text-xs font-extrabold">Natiijooyinka Fasalka A</p>
        <div className="mt-2 flex items-center justify-between rounded-xl bg-white/10 px-2.5 py-1.5">
          <span className="text-[8px] text-emerald-100">Celceliska Guud</span>
          <span className="text-xs font-extrabold text-amber-300">93.0%</span>
        </div>
      </div>

      <div className="mt-2.5 flex-1 space-y-2">
        {results.map((r) => (
          <div key={r.name} className="rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-emerald-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[9px] font-extrabold text-[#022c22]">
                  {r.rank}
                </span>
                <p className="truncate text-[9.5px] font-bold text-[#022c22]">{r.name}</p>
              </div>
              <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[8px] font-extrabold text-amber-700 ring-1 ring-amber-200">
                {r.grade}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-emerald-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#064e3b] to-emerald-500"
                  style={{ width: `${r.score}%` }}
                />
              </div>
              <span className="text-[8.5px] font-bold text-emerald-800">{r.score}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------- 5. Fees & Finance Screen ---------- */
export function FeesScreen() {
  const receipts = [
    { family: 'Qoyska Maxamed', amount: '$45.00', status: 'Bixiyay', paid: true },
    { family: 'Qoyska Xasan', amount: '$30.00', status: 'Bixiyay', paid: true },
    { family: 'Qoyska Cali', amount: '$25.00', status: 'Haraaga', paid: false },
  ]
  return (
    <div className="flex h-full flex-col bg-[#f4fbf7] px-3 pb-3 pt-8 text-start">
      <div className="qa-geo-pattern rounded-2xl bg-gradient-to-br from-[#022c22] via-[#043e2e] to-[#064e3b] p-3 text-white shadow-md">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[8px] font-bold text-amber-300">
            <Wallet className="h-3 w-3" aria-hidden="true" />
            Maaliyadda & Fee-ga
          </span>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[7px] text-emerald-100">Bishan</span>
        </div>
        <p className="mt-2 text-[9px] text-emerald-100/80">Wadarta La Ururiyay</p>
        <p className="text-xl font-extrabold tracking-tight text-white">$4,820</p>
        <div className="mt-2 grid grid-cols-2 gap-1.5 text-[8px]">
          <div className="rounded-lg bg-emerald-500/20 px-2 py-1 ring-1 ring-emerald-400/25">
            <span className="block text-emerald-200">La Bixiyay</span>
            <span className="font-bold text-white">86%</span>
          </div>
          <div className="rounded-lg bg-amber-400/20 px-2 py-1 ring-1 ring-amber-300/30">
            <span className="block text-amber-200">Haraaga</span>
            <span className="font-bold text-amber-300">$780</span>
          </div>
        </div>
      </div>

      <p className="mt-2.5 text-[9px] font-bold text-[#022c22]">Rasiidyadii Ugu Dambeeyay</p>
      <div className="mt-1.5 flex-1 space-y-2">
        {receipts.map((r) => (
          <div
            key={r.family}
            className="flex items-center justify-between rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-emerald-100"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${r.paid ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[9px] font-bold text-[#022c22]">{r.family}</p>
                <p className={`text-[7.5px] font-semibold ${r.paid ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {r.status}
                </p>
              </div>
            </div>
            <span className="text-[9.5px] font-extrabold text-[#022c22]">{r.amount}</span>
          </div>
        ))}
      </div>

      <div className="mt-2 rounded-xl bg-[#043e2e] py-2 text-center text-[9px] font-bold text-amber-300">
        + Diiwaangeli Lacag
      </div>
    </div>
  )
}
