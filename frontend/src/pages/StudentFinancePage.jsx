import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Wallet, TrendingUp, AlertTriangle, CheckCircle2, RefreshCw, Plus, Receipt, Ban,
} from 'lucide-react';
import useStudentFinanceStore from '../store/studentFinanceStore';
import { useTeacherLanguage } from '../context/TeacherLanguageContext';

const money = (v) => `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const dateLabel = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB');
};

const STATUS_CLS = {
  paid: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  partial: 'bg-amber-50 text-amber-800 ring-amber-200',
  unpaid: 'bg-rose-50 text-rose-700 ring-rose-200',
};

const Stat = ({ icon: Icon, label, value, tone = 'stone', hint }) => (
  <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
    <div className="flex items-center gap-2">
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ring-1 ${tone === 'rose' ? 'bg-rose-50 text-rose-600 ring-rose-200'
        : tone === 'emerald' ? 'bg-emerald-50 text-emerald-600 ring-emerald-200'
          : tone === 'amber' ? 'bg-amber-50 text-amber-700 ring-amber-200'
            : 'bg-stone-100 text-stone-600 ring-stone-200'}`}>
        <Icon className="h-4 w-4" />
      </span>
      <p className="text-xs font-semibold text-stone-500">{label}</p>
    </div>
    <p className="mt-2 text-2xl font-extrabold text-stone-900">{value}</p>
    {hint && <p className="mt-1 text-[11px] text-stone-500">{hint}</p>}
  </div>
);

const PaymentModal = ({ fee, onClose, onSubmit, loading, t }) => {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  if (!fee) return null;

  const submit = (e) => {
    e.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) { setError(t('amountMustBeGreaterThanZero')); return; }
    if (value > fee.remaining + 0.001) { setError(t('amountExceedsRemaining', { remaining: money(fee.remaining) })); return; }
    setError('');
    onSubmit({ amount: value, method, note });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-emerald-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 px-6 py-5 text-white">
          <div>
            <h3 className="text-lg font-bold">{t('feePayment')}</h3>
            <p className="text-xs text-emerald-100">{fee.periodLabel} · {t('balance', { balance: money(fee.remaining) })}</p>
          </div>
          <button onClick={onClose} className="rounded-xl bg-white/15 p-2" aria-label="Xir"><Ban className="h-4 w-4" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4 p-6">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-stone-700">{t('amount')}</span>
            <input
              type="number" step="0.01" min="0.01" max={fee.remaining} value={amount}
              onChange={(e) => setAmount(e.target.value)} autoFocus
              className="w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-sm font-medium text-stone-900 outline-none focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100"
            />
          </label>
          <div className="flex gap-2">
            <button type="button" onClick={() => setAmount(String(fee.remaining))} className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
              {t('payFullBalance', { balance: money(fee.remaining) })}
            </button>
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-stone-700">{t('method')}</span>
            <input value={method} onChange={(e) => setMethod(e.target.value)} placeholder={t('methodPlaceholder')} className="w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-sm outline-none focus:border-emerald-600 focus:bg-white" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-stone-700">{t('notes')}</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} className="w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-sm outline-none focus:border-emerald-600 focus:bg-white" />
          </label>
          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="rounded-xl border-2 border-stone-300 px-5 py-2.5 text-sm font-bold text-stone-700 hover:bg-stone-100">{t('cancel')}</button>
            <button type="submit" disabled={loading} className="rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg disabled:opacity-50">
              {loading ? t('processing') : t('recordPayment')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default function StudentFinancePage() {
  const { t, language } = useTeacherLanguage();
  const { studentId } = useParams();
  const navigate = useNavigate();
  const { profile, loadingProfile, error, fetchProfile, recordPayment, voidPayment, reconcile, reconciling } = useStudentFinanceStore();
  const [payFee, setPayFee] = useState(null);
  const [paying, setPaying] = useState(false);

  useEffect(() => { fetchProfile(studentId); }, [studentId, fetchProfile]);

  const handlePay = async (payload) => {
    setPaying(true);
    const res = await recordPayment(studentId, payFee._id, payload);
    setPaying(false);
    if (res.success) setPayFee(null);
  };

  if (loadingProfile && !profile) {
    return <div className="mx-auto max-w-6xl p-6"><div className="h-40 animate-pulse rounded-3xl bg-stone-100" /></div>;
  }
  if (error && !profile) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">{error}</div>
      </div>
    );
  }
  if (!profile) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-5 text-sm text-stone-800">
          {t('noStudentFound')}
        </div>
      </div>
    );
  }

  const s = profile.student;
  const ttl = profile.totals;
  const isExempt = profile.arrangement.kind === 'exempt';

  return (
    <div className="mx-auto w-full max-w-6xl px-3 py-5 sm:px-5 lg:px-8">
      <button onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-stone-700 shadow-sm ring-1 ring-stone-200 hover:bg-stone-50">
        <ArrowLeft className="h-4 w-4" /> {t('back')}
      </button>

      {/* Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold">{s.fullname}</h1>
            <p className="mt-1 text-sm text-emerald-100">
              {s.studentId || t('codeNotAssigned')} · {s.className || t('classNotAssigned')}
              {s.classLevel ? ` · ${s.classLevel}` : ''}
            </p>
            <p className="mt-1 text-xs text-amber-200">{t('registeredOn', { date: dateLabel(s.registrationDate) })}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className={`rounded-xl px-3 py-2 text-sm font-bold ring-1 ${isExempt ? 'bg-amber-300 text-emerald-950 ring-amber-200' : 'bg-white/15 text-white ring-white/30'}`}>
              {profile.arrangement.label}
            </span>
            <button onClick={() => reconcile(studentId)} disabled={reconciling}
              className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-sm font-bold text-white ring-1 ring-white/30 hover:bg-white/25 disabled:opacity-60">
              <RefreshCw className={`h-4 w-4 ${reconciling ? 'animate-spin' : ''}`} /> {t('reconcileFees')}
            </button>
          </div>
        </div>
      </div>

      {/* Totals */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Wallet} label={t('feeGenerated')} value={money(ttl.generated)} hint={t('totalMonths', { count: ttl.obligations })} />
        <Stat icon={Receipt} label={t('paid')} value={money(ttl.paid)} tone="emerald" />
        <Stat icon={AlertTriangle} label={t('outstanding')} value={money(ttl.outstanding)} tone="rose" />
        <Stat icon={CheckCircle2} label={t('paidMonths')} value={`${ttl.paidObligations}/${ttl.obligations}`} tone="amber"
          hint={t('paymentBreakdown', { partial: ttl.partialObligations, unpaid: ttl.unpaidObligations })} />
      </div>

      {/* History */}
      <div className="mt-5 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-stone-200">
        <div className="flex items-center gap-3 border-b border-stone-100 px-5 py-4">
          <span className="h-7 w-1.5 rounded-full bg-gradient-to-b from-emerald-500 to-amber-400" />
          <h2 className="text-lg font-extrabold text-stone-900">{t('monthlyHistory')}</h2>
        </div>

        {profile.rows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Wallet className="mx-auto mb-3 h-9 w-9 text-stone-300" />
            <p className="text-sm font-bold text-stone-700">
              {isExempt ? t('exemptNoDebt') : t('noMonthlyDebt')}
            </p>
            <p className="mt-1 text-xs text-stone-500">
              {t('reconcilePrompt')}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="qa-table min-w-full text-left text-sm">
              <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-4 py-3 font-bold">{t('no')}</th>
                  <th className="px-4 py-3 font-bold">{t('month')}</th>
                  <th className="px-4 py-3 font-bold text-right">{t('fee')}</th>
                  <th className="px-4 py-3 font-bold text-right">{t('paid')}</th>
                  <th className="px-4 py-3 font-bold text-right">{t('balance')}</th>
                  <th className="px-4 py-3 font-bold">{t('status')}</th>
                  <th className="px-4 py-3 text-right font-bold">{t('action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {profile.rows.map((row) => (
                  <tr key={row._id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 text-stone-500">{row.no}</td>
                    <td className="px-4 py-3 font-semibold text-stone-800">{row.periodLabel}</td>
                    <td className="px-4 py-3 text-right text-stone-700">{money(row.amount)}</td>
                    <td className="px-4 py-3 text-right text-emerald-700">{money(row.paidAmount)}</td>
                    <td className={`px-4 py-3 text-right font-bold ${row.remaining > 0 ? 'text-rose-700' : 'text-stone-400'}`}>{money(row.remaining)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${STATUS_CLS[row.status]}`}>{row.statusLabel}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {row.remaining > 0 ? (
                        <button onClick={() => setPayFee(row)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100">
                          <Plus className="h-3.5 w-3.5" /> {t('pay')}
                        </button>
                      ) : (
                        <span className="text-xs text-stone-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment ledger */}
      <div className="mt-5 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold text-stone-900">
          <Receipt className="h-5 w-5 text-emerald-700" /> {t('paymentLedger')}
        </h2>
        {profile.payments.length === 0 ? (
          <p className="rounded-2xl bg-stone-50 px-4 py-8 text-center text-sm text-stone-500">{t('noPaymentsRecorded')}</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {profile.payments.map((p) => (
              <li key={p._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div>
                  <p className="font-semibold text-stone-800">{money(p.amount)} <span className="font-normal text-stone-500">· {p.method || t('cash')}</span></p>
                  <p className="text-xs text-stone-500">{dateLabel(p.date)} · {p.recordedBy || t('admin')}</p>
                </div>
                <button onClick={() => voidPayment(studentId, p._id, 'La tirtiray')} className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-rose-600 ring-1 ring-rose-200 hover:bg-rose-50">
                  {t('void')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <PaymentModal fee={payFee} onClose={() => setPayFee(null)} onSubmit={handlePay} loading={paying} t={t} />
    </div>
  );
}
