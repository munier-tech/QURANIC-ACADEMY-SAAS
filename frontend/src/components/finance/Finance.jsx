import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiDollarSign, FiTrendingUp, FiGift, FiAlertCircle, FiPercent,
  FiXCircle, FiDivideCircle, FiRefreshCw, FiCalendar, FiUsers, FiCreditCard, FiPieChart,
} from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import { motion } from 'framer-motion';
import axios from '../../config/axios';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const DICT = {
  so: {
    title: 'Finance - Dashboard', all: 'Dhammaan', refresh: 'Cusboonaysii',
    expected: 'Lacagta la rabay (Bishan)', received: 'Lacagaha soo xarooday',
    expenses: 'Kharashka (Bishan)', records: 'diiwaan',
    waived: 'Lacagta bishan laga dhaafay', outstanding: 'Deyri / Dhanaanshiyo',
    discounts: 'Discounts (Ardayda laga dhimay)', unpaid: 'Lacagaha maqan (0 bixiyey)',
    partial: 'Lacagaha qayb maqan', students: 'arday', viewDebt: 'Fiiri deymaha',
    rateBtn: 'Hubi. Rate Sarifka', rateTitle: 'Exchange Rate / Sarifka Lacagta',
    currency: 'Currency', rate: 'Exchange Rate', effective: 'Effective Date', save: 'Kaydi',
    cancel: 'Jooji', loadError: 'Xogta lama soo gelin karin', saved: 'Sarifka waa la kaydiyay',
    perUsd: 'SLSH halkii 1 USD', baseUnavailable: 'Sarif lama heli karo',
  },
  en: {
    title: 'Finance - Dashboard', all: 'All', refresh: 'Refresh',
    expected: 'Expected Fees (This Month)', received: 'Payments Received',
    expenses: 'Expenses (This Month)', records: 'records',
    waived: 'Fees Waived This Month', outstanding: 'Outstanding Debt',
    discounts: 'Discounts', unpaid: 'Unpaid (0 paid)',
    partial: 'Partially Paid', students: 'students', viewDebt: 'View debt',
    rateBtn: 'Exchange Rate', rateTitle: 'Exchange Rate / Sarifka Lacagta',
    currency: 'Currency', rate: 'Exchange Rate', effective: 'Effective Date', save: 'Save',
    cancel: 'Cancel', loadError: 'Could not load data', saved: 'Exchange rate saved',
    perUsd: 'SLSH per 1 USD', baseUnavailable: 'Rate unavailable',
  },
  ar: {
    title: 'المالية - لوحة التحكم', all: 'الكل', refresh: 'تحديث',
    expected: 'الرسوم المتوقعة (هذا الشهر)', received: 'المدفوعات المستلمة',
    expenses: 'المصروفات (هذا الشهر)', records: 'سجل',
    waived: 'الرسوم المعفاة هذا الشهر', outstanding: 'الديون المستحقة',
    discounts: 'الخصومات', unpaid: 'غير مدفوع (0 مدفوع)',
    partial: 'مدفوع جزئيًا', students: 'طالب', viewDebt: 'عرض الديون',
    rateBtn: 'سعر الصرف', rateTitle: 'سعر الصرف',
    currency: 'العملة', rate: 'سعر الصرف', effective: 'تاريخ السريان', save: 'حفظ',
    cancel: 'إلغاء', loadError: 'تعذر تحميل البيانات', saved: 'تم حفظ سعر الصرف',
    perUsd: 'شلن لكل 1 دولار', baseUnavailable: 'السعر غير متاح',
  },
};

const MONTHS_SO = ['Jannaayo', 'Febraayo', 'Maarso', 'Abriil', 'Maajo', 'Juun', 'Luulyo', 'Agoosto', 'Sebtembar', 'Oktoobar', 'Nofembar', 'Diseembar'];

const money = (n) => `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const thisMonth = () => new Date().toISOString().slice(0, 7);

const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900';
const inputCls =
  'w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-4 py-2.5 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25 disabled:cursor-not-allowed disabled:bg-emerald-50 disabled:text-emerald-700';

const Finance = () => {
  const { language } = useTeacherLanguage();
  const t = DICT[language] || DICT.so;
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  const navigate = useNavigate();

  const [month, setMonth] = useState(thisMonth());
  const [classId, setClassId] = useState('');
  const [classes, setClasses] = useState([]);
  const [cards, setCards] = useState(null);
  const [loading, setLoading] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  const [rates, setRates] = useState([]);
  const [rateForm, setRateForm] = useState({ currency: 'SLSH', ratePerUsd: '', effectiveDate: new Date().toISOString().slice(0, 10) });
  const [savingRate, setSavingRate] = useState(false);

  useEffect(() => {
    axios.get('/classes/getAll').then((r) => setClasses(r.data.classes || [])).catch(() => {});
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const [y, m] = month.split('-').map(Number);
      const res = await axios.get('/finance/dashboard', { params: { month: m, year: y, classId: classId || undefined } });
      setCards(res.data.cards || null);
    } catch {
      toast.error(t.loadError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [month, classId]);

  const openRate = async () => {
    setRateOpen(true);
    try {
      const res = await axios.get('/exchange-rates');
      setRates(res.data.rates || []);
    } catch { setRates([]); }
  };

  const saveRate = async (e) => {
    e.preventDefault();
    const rate = Number(rateForm.ratePerUsd);
    if (!Number.isFinite(rate) || rate <= 0) { toast.error(t.rate); return; }
    setSavingRate(true);
    try {
      await axios.post('/exchange-rates', { currency: rateForm.currency, ratePerUsd: rate, effectiveDate: rateForm.effectiveDate });
      toast.success(t.saved);
      setRateOpen(false);
      await load();
    } catch (err) {
      toast.error(apiErr(err, t.loadError));
    } finally {
      setSavingRate(false);
    }
  };

  const monthLabel = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    return language === 'so' ? `${MONTHS_SO[m - 1]} ${y}` : `${m}/${y}`;
  }, [month, language]);

  const cardDefs = [
    { key: 'expected', label: t.expected, icon: FiDollarSign, gradient: 'from-emerald-500 to-emerald-700', to: '/finance/debts' },
    { key: 'received', label: t.received, icon: FiTrendingUp, gradient: 'from-emerald-600 to-emerald-800', to: '/finance/debts' },
    { key: 'expenses', label: t.expenses, icon: FiCreditCard, gradient: 'from-rose-500 to-rose-700', to: '/finance/expenses' },
    { key: 'waived', label: t.waived, icon: FiGift, gradient: 'from-teal-500 to-teal-700', to: '/finance/debts' },
    { key: 'outstanding', label: t.outstanding, icon: FiAlertCircle, gradient: 'from-rose-600 to-rose-800', to: '/finance/debts' },
    { key: 'discounts', label: t.discounts, icon: FiPercent, gradient: 'from-emerald-500 to-teal-600', to: '/finance/debts' },
    { key: 'unpaid', label: t.unpaid, icon: FiXCircle, gradient: 'from-amber-500 to-orange-600', to: '/finance/debts' },
    { key: 'partial', label: t.partial, icon: FiDivideCircle, gradient: 'from-amber-400 to-amber-600', to: '/finance/debts' },
  ];

  return (
    <motion.div
      dir={dir}
      className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="container mx-auto max-w-6xl px-4 py-8">

        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-lg shadow-emerald-700/30">
              <FiPieChart className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-emerald-950">{t.title}</h1>
              <p className="text-sm font-medium text-emerald-800">{monthLabel}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50/40 px-3 py-2 transition focus-within:border-emerald-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-600/25">
              <FiCalendar className="h-4 w-4 text-emerald-700" />
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="bg-transparent text-sm font-medium text-emerald-950 outline-none"
              />
            </div>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="rounded-xl border border-emerald-300 bg-emerald-50/40 px-3 py-2 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25"
            >
              <option value="">{t.all}</option>
              {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            <button
              onClick={load}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-4 py-2 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900"
            >
              <FiRefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> {t.refresh}
            </button>
          </div>
        </div>

        {/* Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cardDefs.map((c) => {
            const data = cards?.[c.key] || { amount: 0, students: 0 };
            const Icon = c.icon;
            return (
              <button
                key={c.key}
                onClick={() => navigate(c.to)}
                className="group relative overflow-hidden rounded-2xl border border-emerald-200 bg-white p-5 text-left shadow-sm shadow-emerald-900/10 transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-lg hover:shadow-emerald-900/15"
              >
                <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${c.gradient}`} />
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-emerald-800">{c.label}</span>
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${c.gradient} text-white shadow-md`}>
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="text-2xl font-extrabold tracking-tight text-emerald-950">{money(data.amount)}</p>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                  <FiUsers className="h-3 w-3 text-emerald-700" />
                  {data.students} {c.key === 'expenses' ? t.records : t.students}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fixed exchange-rate button */}
      <button
        onClick={openRate}
        className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-3 text-sm font-bold text-white shadow-xl shadow-emerald-900/30 ring-4 ring-emerald-100 transition hover:from-emerald-800 hover:to-emerald-900 hover:ring-emerald-200"
      >
        <FiDollarSign className="h-4 w-4" /> {t.rateBtn}
      </button>

      {/* Rate modal */}
      {rateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/50 p-4 backdrop-blur-sm" dir={dir}>
          <form
            onSubmit={saveRate}
            className="w-full max-w-md space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-2xl shadow-emerald-950/30"
          >
            {/* Modal header */}
            <div className="flex items-start justify-between gap-3 border-b border-emerald-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-md shadow-emerald-700/25">
                  <FiDollarSign className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-emerald-950">{t.rateTitle}</h3>
                  <p className="text-xs font-medium text-emerald-800">{t.rateBtn}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRateOpen(false)}
                className="rounded-lg p-1.5 text-emerald-700 transition hover:bg-emerald-100 hover:text-emerald-900"
              >
                ✕
              </button>
            </div>

            {/* Currency */}
            <div>
              <label className={labelCls}>{t.currency}</label>
              <select
                value={rateForm.currency}
                onChange={(e) => setRateForm((p) => ({ ...p, currency: e.target.value }))}
                className={inputCls}
              >
                <option value="SLSH">SLSH</option>
                <option value="USD">USD</option>
              </select>
            </div>

            {/* Rate */}
            <div>
              <label className={labelCls}>
                {t.rate}
                {rateForm.currency === 'SLSH' && <span className="ml-1 normal-case text-emerald-700">({t.perUsd})</span>}
              </label>
              <input
                type="number"
                step="0.0001"
                min="0.0001"
                value={rateForm.ratePerUsd}
                disabled={rateForm.currency === 'USD'}
                onChange={(e) => setRateForm((p) => ({ ...p, ratePerUsd: e.target.value }))}
                className={inputCls}
              />
            </div>

            {/* Effective date */}
            <div>
              <label className={labelCls}>{t.effective}</label>
              <input
                type="date"
                value={rateForm.effectiveDate}
                onChange={(e) => setRateForm((p) => ({ ...p, effectiveDate: e.target.value }))}
                className={inputCls}
              />
            </div>

            {rates.filter((r) => r.currency === 'SLSH').length > 0 && (
              <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                SLSH: <span className="font-bold text-emerald-950">{rates.find((r) => r.currency === 'SLSH')?.ratePerUsd ?? '—'}</span>
              </p>
            )}

            {/* Footer */}
            <div className="flex justify-end gap-2.5 border-t border-emerald-200 pt-4">
              <button
                type="button"
                onClick={() => setRateOpen(false)}
                className="rounded-xl border border-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={savingRate}
                className="rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900 disabled:from-emerald-300 disabled:to-emerald-300"
              >
                {savingRate ? '...' : t.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </motion.div>
  );
};

export default Finance;