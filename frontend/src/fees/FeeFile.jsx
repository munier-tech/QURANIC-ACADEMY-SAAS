import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, User, Plus, CreditCard,
} from 'lucide-react';
import useStudentFinanceStore from '../store/studentFinanceStore';
import { useTeacherLanguage } from '../context/TeacherLanguageContext';
import { toast } from 'react-hot-toast';
import axios from '../config/axios';

const money = (v) => `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const dateLabel = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB');
};

export default function FeeFile() {
  const { t, language } = useTeacherLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    profile, loadingProfile, error, fetchProfile, recordPayment,
    clearProfile, fetchDebts,
  } = useStudentFinanceStore();

  const dir = language === 'ar' ? 'rtl' : 'ltr';

  // State from debt report redirect
  const [presetStudentId, setPresetStudentId] = useState(null);
  const [presetFeeId, setPresetFeeId] = useState(null);
  const [presetRemaining, setPresetRemaining] = useState(0);

  // Payment form state. The administrator always enters the USD amount applied
  // to the student's USD debt; the native amount deducted from the selected
  // account is derived from that account's currency and the saved rate.
  const [form, setForm] = useState({
    amountUsd: '',
    paymentDate: new Date().toISOString().split('T')[0],
    paymentReference: '',
    notes: '',
  });

  const [saving, setSaving] = useState(false);

  // Active money accounts (Currency page) + the administrator's saved rates.
  const [accounts, setAccounts] = useState([]);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [rates, setRates] = useState({}); // currency code -> ratePerUsd

  useEffect(() => {
    axios.get('/payment-accounts?activeOnly=true')
      .then((res) => setAccounts(res.data.accounts || []))
      .catch(() => {});
    axios.get('/exchange-rates')
      .then((res) => {
        const map = {};
        (res.data.rates || []).forEach((r) => {
          map[String(r.currency).toUpperCase()] = r.ratePerUsd;
        });
        setRates(map);
      })
      .catch(() => {});
  }, []);

  const selectedAccount = accounts.find((a) => String(a._id) === String(selectedAccountId));
  const accountCurrency = selectedAccount
    ? String(selectedAccount.currency || 'USD').toUpperCase()
    : 'USD';
  // USD is always 1; other currencies use the saved rate (never hardcoded).
  const savedRate = accountCurrency === 'USD' ? 1 : Number(rates[accountCurrency]);
  const hasValidRate = accountCurrency === 'USD' || (Number.isFinite(savedRate) && savedRate > 0);
  const usdAmount = Number(form.amountUsd) || 0;
  // Native amount actually deducted from the selected account.
  const nativeAmount = accountCurrency === 'USD'
    ? usdAmount
    : (hasValidRate ? usdAmount * savedRate : null);

  // Handle preset state from debt report
  useEffect(() => {
    const state = location.state || {};
    if (state.studentId) {
      setPresetStudentId(state.studentId);
      setPresetFeeId(state.feeId || null);
      setPresetRemaining(state.remaining || 0);
    }
  }, [location.state]);

  // Load student profile when preset student ID is available
  useEffect(() => {
    if (presetStudentId) {
      fetchProfile(presetStudentId);
    } else {
      clearProfile();
    }
  }, [presetStudentId, fetchProfile, clearProfile]);

  const handleFieldChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleLoadFullBalance = () => {
    const remaining = profile?.rows?.find((r) => r._id === presetFeeId)?.remaining || presetRemaining;
    setForm((prev) => ({ ...prev, amountUsd: String(remaining) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!presetStudentId || !presetFeeId) {
      toast.error(t('studentNotFound') || 'Student not found.');
      return;
    }

    if (!selectedAccountId || !selectedAccount) {
      toast.error(t('accountRequired') || 'Please select an account.');
      return;
    }
    if (selectedAccount.isActive === false) {
      toast.error(t('accountInactive') || 'The selected account is inactive.');
      return;
    }

    const usd = Number(form.amountUsd);
    if (!Number.isFinite(usd) || usd <= 0) {
      toast.error(t('invalidAmount') || 'Invalid amount.');
      return;
    }

    // A non-USD account requires a valid saved exchange rate; never default.
    if (!hasValidRate) {
      toast.error(t('rateMissing'));
      return;
    }

    // The payment (USD) cannot exceed the outstanding USD debt.
    const feeRow = profile?.rows?.find((r) => r._id === presetFeeId);
    const remaining = feeRow ? feeRow.remaining : presetRemaining;
    if (usd > remaining + 0.001) {
      toast.error(t('cannotExceedBalance') || 'Cannot pay more than outstanding balance.');
      return;
    }

    // Native amount to deduct from the account (SLSH for an SLSH account).
    const native = accountCurrency === 'USD' ? usd : Number((usd * savedRate).toFixed(2));

    setSaving(true);
    try {
      const idempotencyKey = `${presetFeeId}-${Date.now()}`;
      const res = await recordPayment(presetStudentId, presetFeeId, {
        amount: native,
        currency: accountCurrency,
        exchangeRate: accountCurrency === 'USD' ? 1 : savedRate,
        paymentDate: form.paymentDate,
        method: form.paymentReference || '',
        note: form.notes,
        receivingAccountId: selectedAccountId,
        idempotencyKey,
      });

      if (res.success) {
        toast.success(t('paymentSuccess') || 'Payment recorded successfully.');
        setForm({
          amountUsd: '',
          paymentDate: new Date().toISOString().split('T')[0],
          paymentReference: '',
          notes: '',
        });
        await fetchDebts();
      }
    } catch {
      toast.error(t('paymentError') || 'Failed to record payment.');
    } finally {
      setSaving(false);
    }
  };

  const handleBackToDebtReport = () => {
    navigate(-1);
  };

  if (loadingProfile && !profile) {
    return (
      <div dir={dir} className="mx-auto max-w-6xl p-6">
        <div className="h-40 animate-pulse rounded-3xl bg-stone-100" />
      </div>
    );
  }
  if (error && !profile) {
    return (
      <div dir={dir} className="mx-auto max-w-6xl p-6">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">{error}</div>
      </div>
    );
  }

  const s = profile?.student;
  const ttl = profile?.totals;
  const isExempt = profile?.arrangement?.kind === 'exempt';

  // Find the fee row for the preset fee
  const feeRow = presetFeeId ? profile?.rows?.find((r) => r._id === presetFeeId) : null;
  const remainingBalance = feeRow ? feeRow.remaining : (presetRemaining || (ttl?.outstanding || 0));
  const branch = s?.guardianPhone ? 'Main' : '—'; // Using a placeholder since Student model doesn't have branch directly

  return (
    <div dir={dir} className="mx-auto w-full max-w-6xl px-3 py-5 sm:px-5 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <button onClick={handleBackToDebtReport} className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-bold text-stone-700 shadow-sm ring-1 ring-stone-200 hover:bg-stone-50">
          <ArrowLeft className="h-4 w-4" /> {t('backToDebtReport')}
        </button>
        {presetStudentId && (
          <span className="text-xs text-stone-500">{t('debtCurrencyUsd')}</span>
        )}
      </div>

      {!presetStudentId && (
        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-8 text-center">
          <User className="mx-auto mb-3 h-12 w-12 text-stone-300" />
          <h2 className="text-lg font-bold text-stone-900">{t('studentInfoHeading')}</h2>
          <p className="mt-2 text-sm text-stone-600">
            {t('noStudentSelected')}
          </p>
        </div>
      )}

      {presetStudentId && s && (
        <>
          {/* Student Info Header */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 p-6 text-white shadow-lg mb-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold">{s.fullname}</h1>
                <p className="mt-1 text-sm text-emerald-100">
                  {s.studentId || t('codeNotAssigned')} · {s.className || t('classNotAssigned')}
                </p>
                <p className="mt-1 text-xs text-amber-200">{branch}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className={`rounded-xl px-3 py-2 text-sm font-bold ring-1 ${isExempt ? 'bg-amber-300 text-emerald-950 ring-amber-200' : 'bg-white/15 text-white ring-white/30'}`}>
                  {profile.arrangement?.label || '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Summary Stats */}
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
              <p className="text-xs font-semibold text-stone-500 uppercase">{t('outstandingFeeLabel')}</p>
              <p className="mt-1 text-2xl font-extrabold text-rose-700">{money(remainingBalance)}</p>
            </div>
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
              <p className="text-xs font-semibold text-stone-500 uppercase">{t('paidAmountLabel')}</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">{money(feeRow ? feeRow.paidAmount : 0)}</p>
            </div>
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
              <p className="text-xs font-semibold text-stone-500 uppercase">{t('remainingBalanceLabel')}</p>
              <p className="mt-1 text-2xl font-extrabold text-stone-900">{money(remainingBalance)}</p>
            </div>
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
              <p className="text-xs font-semibold text-stone-500 uppercase">{t('currencyUsd')}</p>
              <p className="mt-1 text-2xl font-extrabold text-stone-900">USD</p>
            </div>
          </div>

          {/* Payment Form */}
          <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-stone-200">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-stone-900">
              <Plus className="h-5 w-5 text-emerald-600" />
              {t('bixiFee')}
            </h2>
            <p className="mb-4 text-sm text-stone-500">{t('usdNotice')}</p>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {/* Money Account (currency is derived from the selected account) */}
                <div className="col-span-2 lg:col-span-1">
                  <label className="mb-2 block text-sm font-semibold text-stone-700">
                    {t('accountSelectionLabel')} <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={selectedAccountId}
                    onChange={(e) => setSelectedAccountId(e.target.value)}
                    className="w-full rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                  >
                    <option value="">{t('accountPlaceholder')}</option>
                    {accounts.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.currency} — {a.name}{a.provider ? ` (${a.provider})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Saved exchange rate (read-only) for non-USD accounts */}
                {accountCurrency !== 'USD' && (
                  <div className="col-span-2 lg:col-span-1">
                    <label className="mb-2 block text-sm font-semibold text-stone-700">
                      {t('exchangeRateLabel')}
                    </label>
                    <div className="rounded-xl border-2 border-stone-200 bg-stone-50 p-3">
                      {hasValidRate ? (
                        <p className="text-sm font-semibold text-stone-900">
                          1 USD = {savedRate.toLocaleString('en-US')} {accountCurrency}
                        </p>
                      ) : (
                        <p className="text-xs font-semibold text-rose-600">{t('rateMissing')}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {/* Payment amount in USD (applied to the USD debt) */}
                <div className="col-span-2 lg:col-span-1">
                  <label className="mb-2 block text-sm font-semibold text-stone-700">
                    {t('paymentUsdLabel')} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={remainingBalance}
                    value={form.amountUsd}
                    onChange={(e) => handleFieldChange('amountUsd', e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>

                {/* Native amount deducted from the selected account */}
                <div className="col-span-2 lg:col-span-1">
                  <label className="mb-2 block text-sm font-semibold text-stone-700">
                    {t('amountReceivedLabel')}
                  </label>
                  <div className="rounded-xl border-2 border-stone-200 bg-stone-50 p-3">
                    <p className="text-sm font-semibold text-stone-900">
                      {nativeAmount === null
                        ? '—'
                        : `${nativeAmount.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${accountCurrency}`}
                    </p>
                    <p className="text-xs text-stone-500">{t('paymentAmountUsd')}: {money(usdAmount)} USD</p>
                  </div>
                </div>

                {/* USD equivalent + remaining debt */}
                <div className="col-span-2 lg:col-span-1">
                  <label className="mb-2 block text-sm font-semibold text-stone-700">
                    {t('equivalentUsd')}
                  </label>
                  <div className="rounded-xl border-2 border-stone-200 bg-stone-50 p-3">
                    <p className="text-sm font-semibold text-emerald-700">{money(usdAmount)} USD</p>
                    <p className="text-xs text-stone-500">{t('remainingDebtUsd')}: {money(Math.max(0, remainingBalance - usdAmount))}</p>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {/* Payment Date */}
                <div className="col-span-2 lg:col-span-1">
                  <label className="mb-2 block text-sm font-semibold text-stone-700">
                    {t('paymentDateLabel')} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={form.paymentDate}
                    onChange={(e) => handleFieldChange('paymentDate', e.target.value)}
                    className="w-full rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>

                {/* Payment Reference */}
                <div className="col-span-2 lg:col-span-1">
                  <label className="mb-2 block text-sm font-semibold text-stone-700">
                    {t('paymentReferenceLabel')}
                  </label>
                  <input
                    type="text"
                    value={form.paymentReference}
                    onChange={(e) => handleFieldChange('paymentReference', e.target.value)}
                    placeholder={t('methodPlaceholder')}
                    className="w-full rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>

                {/* Notes */}
                <div className="col-span-2 lg:col-span-1">
                  <label className="mb-2 block text-sm font-semibold text-stone-700">
                    {t('paymentNotesLabel')}
                  </label>
                  <textarea
                    value={form.notes}
                    onChange={(e) => handleFieldChange('notes', e.target.value)}
                    rows={2}
                    className="w-full rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>
              </div>

              {/* Quick fill balance */}
              <button
                type="button"
                onClick={handleLoadFullBalance}
                disabled={!remainingBalance || remainingBalance <= 0}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" /> {remainingBalance > 0 ? t('fullPayment') : ''}
              </button>

              {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={handleBackToDebtReport}
                  className="rounded-xl border-2 border-stone-300 bg-white px-6 py-2.5 text-sm font-bold text-stone-700 hover:bg-stone-100"
                >
                  {t('cancelPayment')}
                </button>
                <button
                  type="submit"
                  disabled={saving || !presetStudentId || !presetFeeId}
                  className="rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving ? t('processing') : t('recordPayment')}
                </button>
              </div>
            </form>
          </div>

          {/* Payment History */}
          <div className="mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold text-stone-900">
              <CreditCard className="h-5 w-5 text-emerald-700" /> {t('paymentHistory')}
            </h2>
            {profile?.payments?.length === 0 ? (
              <p className="rounded-2xl bg-stone-50 px-4 py-8 text-center text-sm text-stone-500">{t('noPaymentHistory')}</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {profile.payments.map((p) => (
                  <li key={p._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <div>
                      <p className="font-semibold text-stone-800">
                        {p.currency && p.currency !== 'USD'
                          ? `${Number(p.amountAccountCurrency ?? p.amount).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${p.currency}`
                          : money(p.amountUsd ?? p.amount)}
                        {p.currency && p.currency !== 'USD' && p.amountUsd !== undefined
                          ? ` · ${money(p.amountUsd)} USD`
                          : ''}
                      </p>
                      <p className="text-xs text-stone-500">
                        {dateLabel(p.date)} · {p.recordedBy || t('admin')}
                        {p.receivingAccount ? ` · ${p.receivingAccount.name}` : ''}
                      </p>
                    </div>
                    <button
                      onClick={() => {}}
                      className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-rose-600 ring-1 ring-rose-200 hover:bg-rose-50"
                    >
                      {t('void')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
