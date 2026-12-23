import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Search, Wallet, AlertTriangle, RefreshCw, Users, Percent, ChevronRight,
  Plus, Calendar, Filter, X, Loader2,
} from 'lucide-react';
import useStudentFinanceStore from '../store/studentFinanceStore';
import { useTeacherLanguage } from '../context/TeacherLanguageContext';
import axios from '../config/axios';

const money = (v) => `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const monthLabels = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

const monthOptions = (year) => {
  const now = new Date();
  const opts = [];
  for (let m = 0; m < 12; m++) {
    const label = `${monthLabels[m]} ${year}`;
    opts.push({ value: String(m + 1), label });
  }
  return opts;
};

const Summary = ({ icon: Icon, label, value, tone }) => (
  <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
    <div className="flex items-center justify-between">
      <p className="text-xs font-semibold text-stone-500">{label}</p>
      <Icon className={`h-4 w-4 ${tone}`} />
    </div>
    <p className="mt-1 text-2xl font-extrabold text-stone-900">{value}</p>
  </div>
);

export default function DebtReportPage() {
  const { t, language } = useTeacherLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    debts, debtSummary, loading, fetchDebts, summary, fetchSummary, reconcile, reconciling,
  } = useStudentFinanceStore();

  const [filters, setFilters] = useState({
    shift: '',
    classId: '',
    academicYear: '',
    month: '',
    date: '',
    studentSearch: '',
  });
  const [statusFilter, setStatusFilter] = useState('all');
  const [classes, setClasses] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [yearsForMonths, setYearsForMonths] = useState(new Date().getFullYear());

  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const shiftOptions = [
    { value: '', label: t('shiftAll') },
    { value: 'gelin-hore', label: t('shiftMorning') },
    { value: 'gelin-dambe', label: t('shiftAfternoon') },
    { value: 'habeen', label: t('shiftEvening') },
  ];

  useEffect(() => {
    fetchDebts(filters);
    fetchSummary();
  }, [fetchDebts, fetchSummary, filters.shift, filters.classId, filters.academicYear, filters.month, filters.date, filters.studentSearch]);

  // Load classes for filter
  useEffect(() => {
    const loadClasses = async () => {
      try {
        const res = await axios.get('/classes/getAll');
        setClasses(res.data.classes || res.data.data || []);
      } catch (err) {
        console.error('Failed to load classes:', err);
      }
    };
    loadClasses();
  }, []);

  // Load academic years for filter
  useEffect(() => {
    const loadYears = async () => {
      try {
        const res = await axios.get('/academic-years');
        setAcademicYears(res.data.academicYears || []);
      } catch (err) {
        console.error('Failed to load academic years:', err);
      }
    };
    loadYears();
  }, []);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleClearFilters = () => {
    setFilters({
      shift: '', classId: '', academicYear: '', month: '', date: '', studentSearch: '',
    });
    setStatusFilter('all');
  };

  const monthList = monthOptions(yearsForMonths);

  const filtered = useMemo(() => {
    const q = filters.studentSearch.trim().toLowerCase();
    return debts.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return `${r.fullname} ${r.code} ${r.className} ${r.guardianName}`.toLowerCase().includes(q);
    });
  }, [debts, filters.studentSearch, statusFilter]);

  const handlePay = (studentId, feeId, remaining) => {
    navigate(`/studentFees`, {
      state: { studentId, feeId, remaining, source: 'debt-report' },
    });
  };

  return (
    <div dir={dir} className="mx-auto w-full max-w-7xl px-3 py-5 sm:px-5 lg:px-8">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 p-6 text-white shadow-lg">
        <h1 className="text-2xl font-extrabold">{t('debtReport')}</h1>
        <p className="mt-1 text-sm text-emerald-100">
          {t('debtSubtitle')}
        </p>
        <button onClick={() => reconcile()} disabled={reconciling}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-300 px-4 py-2 text-sm font-bold text-emerald-950 hover:bg-amber-200 disabled:opacity-60">
          <RefreshCw className={`h-4 w-4 ${reconciling ? 'animate-spin' : ''}`} />
          {t('reconcileBtn')}
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Summary icon={Users} label={t('debtors')} value={debtSummary?.debtors ?? 0} tone="text-rose-500" />
        <Summary icon={Wallet} label={t('totalRemaining')} value={money(debtSummary?.totalRemaining)} tone="text-amber-500" />
        <Summary icon={Percent} label={t('partial')} value={debtSummary?.partial ?? 0} tone="text-amber-500" />
        <Summary icon={AlertTriangle} label={t('unpaid')} value={debtSummary?.unpaid ?? 0} tone="text-rose-500" />
      </div>

      {summary && (
        <div className="mt-3 grid grid-cols-2 gap-3 rounded-2xl bg-white p-4 text-sm shadow-sm ring-1 ring-stone-200 lg:grid-cols-4">
          <div><p className="text-xs text-stone-500">{t('totalExpected')}:</p><p className="font-bold text-stone-900">{money(summary.totalExpected)}</p></div>
          <div><p className="text-xs text-stone-500">{t('totalPaid')}:</p><p className="font-bold text-emerald-700">{money(summary.totalPaid)}</p></div>
          <div><p className="text-xs text-stone-500">{t('exemptStudents')}:</p><p className="font-bold text-amber-700">{summary.exemptStudents}</p></div>
          <div><p className="text-xs text-stone-500">{t('activeStudents')}:</p><p className="font-bold text-stone-900">{summary.activeStudents}</p></div>
        </div>
      )}

      {/* Search & Filter Section */}
      <div className="mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-stone-900">
          <Filter className="h-5 w-5 text-emerald-600" />
          {t('searchHeading')}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {/* Shift */}
          <div className="col-span-2 lg:col-span-1">
            <label className="mb-2 block text-sm font-semibold text-stone-700">{t('shiftLabel')}</label>
            <select
              value={filters.shift}
              onChange={(e) => handleFilterChange('shift', e.target.value)}
              className="w-full rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
            >
              {shiftOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          {/* Class */}
          <div className="col-span-2 lg:col-span-1">
            <label className="mb-2 block text-sm font-semibold text-stone-700">{t('classLabel')}</label>
            <select
              value={filters.classId}
              onChange={(e) => handleFilterChange('classId', e.target.value)}
              className="w-full rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
            >
              <option value="">{t('classAll')}</option>
              {classes.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
          </div>
          {/* Academic Year */}
          <div className="col-span-2 lg:col-span-1">
            <label className="mb-2 block text-sm font-semibold text-stone-700">{t('academicYearLabel')}</label>
            <select
              value={filters.academicYear}
              onChange={(e) => handleFilterChange('academicYear', e.target.value)}
              className="w-full rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
            >
              <option value="">{t('academicYearAll')}</option>
              {academicYears.map((y) => (
                <option key={y._id} value={y.name}>{y.name}</option>
              ))}
            </select>
          </div>
          {/* Month */}
          <div className="col-span-2 lg:col-span-1">
            <label className="mb-2 block text-sm font-semibold text-stone-700">{t('monthLabel')}</label>
            <select
              value={filters.month}
              onChange={(e) => handleFilterChange('month', e.target.value)}
              className="w-full rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
            >
              <option value="">{t('monthAll')}</option>
              {monthList.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          {/* Specific Date */}
          <div className="col-span-2 lg:col-span-1">
            <label className="mb-2 block text-sm font-semibold text-stone-700">{t('specificDateLabel')}</label>
            <input
              type="date"
              value={filters.date}
              onChange={(e) => handleFilterChange('date', e.target.value)}
              className="w-full rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
            />
          </div>
          {/* Student Search */}
          <div className="col-span-2 lg:col-span-2">
            <label className="mb-2 block text-sm font-semibold text-stone-700">{t('studentSearchLabel')}</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                value={filters.studentSearch}
                onChange={(e) => handleFilterChange('studentSearch', e.target.value)}
                placeholder={t('studentSearchPlaceholder')}
                className="w-full rounded-xl border-2 border-stone-300 bg-white py-2.5 pl-9 pr-4 text-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
              />
            </div>
          </div>
          {/* Filter controls */}
          <div className="col-span-2 lg:col-span-1 flex items-end gap-2">
            <button
              onClick={() => { fetchDebts(filters); }}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm font-bold text-stone-700 hover:bg-stone-50 transition disabled:opacity-60"
            >
              <Loader2 className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              {t('searchBtn')}
            </button>
            <button
              onClick={handleClearFilters}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm font-bold text-stone-600 hover:bg-stone-50 transition"
            >
              <X className="h-4 w-4" /> {t('clearFiltersBtn')}
            </button>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold outline-none focus:border-emerald-600">
          <option value="all">{t('allRoles')}</option>
          <option value="partial">{t('partial')}</option>
          <option value="unpaid">{t('unpaid')}</option>
        </select>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
        {loading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-stone-100" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Wallet className="mx-auto mb-3 h-9 w-9 text-stone-300" />
            <p className="text-sm font-bold text-stone-700">{debts.length === 0 ? t('noDebts') : t('noDebtResults')}</p>
            <p className="mt-1 text-xs text-stone-500">
              {debts.length === 0 ? t('debtNote') : ''}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="qa-table min-w-full text-left text-sm">
              <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-3 py-3 font-bold">{t('no')}</th>
                  <th className="px-3 py-3 font-bold">{t('code')}</th>
                  <th className="px-3 py-3 font-bold">{t('studentName')}</th>
                  <th className="px-3 py-3 font-bold">{t('className')}</th>
                  <th className="px-3 py-3 font-bold text-right">{t('monthlyFee')}</th>
                  <th className="px-3 py-3 font-bold text-right">{t('totalFee')}</th>
                  <th className="px-3 py-3 font-bold text-right">{t('paid')}</th>
                  <th className="px-3 py-3 font-bold text-right">{t('remainingDebt')}</th>
                  <th className="px-3 py-3 font-bold">{t('status')}</th>
                  <th className="px-3 py-3 text-right font-bold">{t('actions2')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filtered.map((r) => (
                  <tr key={r.studentId} className="hover:bg-stone-50">
                    <td className="px-3 py-3 text-stone-500">{r.no}</td>
                    <td className="px-3 py-3 font-mono text-xs text-stone-600">{r.code || '—'}</td>
                    <td className="px-3 py-3 font-semibold text-stone-900">
                      {r.fullname}
                      {!r.isActive && <span className="ml-2 rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold text-stone-500">{t('notActive')}</span>}
                    </td>
                    <td className="px-3 py-3 text-stone-600">{r.className || '—'}</td>
                    <td className="px-3 py-3 text-right text-stone-700">{r.monthlyFeeLabel}</td>
                    <td className="px-3 py-3 text-right text-stone-700">{money(r.totalFee)}</td>
                    <td className="px-3 py-3 text-right text-emerald-700">{money(r.totalPaid)}</td>
                    <td className="px-3 py-3 text-right font-extrabold text-rose-700">{money(r.remaining)}</td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${r.status === 'partial' ? 'bg-amber-50 text-amber-800 ring-amber-200' : 'bg-rose-50 text-rose-700 ring-rose-200'}`}>
                        {r.statusLabel}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="flex items-center gap-1">
                        <button onClick={() => navigate(`/students/${r.studentId}/finance`)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100">
                          {t('viewDetails')}
                        </button>
                        {r.remaining > 0 ? (
                          <button
                            onClick={() => handlePay(r.studentId, r._id, r.remaining)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-800 ring-1 ring-rose-200 hover:bg-rose-100"
                          >
                            <Plus className="h-3 w-3" /> {t('pay')}
                          </button>
                        ) : (
                          <span className="text-xs text-stone-400">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
