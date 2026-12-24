import { useEffect, useMemo, useState } from 'react';
import { FiPlus, FiSearch, FiTrash2, FiTrendingDown, FiFilter } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import { motion } from 'framer-motion';
import axios from '../../config/axios';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const CATEGORIES = ['Kiro', 'Koronto', 'Mushahar', 'Biyo', 'Alaab', 'Kharash Kale'];

const DICT = {
  so: {
    title: 'Kharash', add: 'Kharash Cusub', formTitle: 'Kharash Cusub',
    account: 'Xisaabka lacagta', accountPh: 'Dooro xisaabka lacagta', amount: 'Lacagta', type: 'Nooca',
    typePh: 'Dooro nooca', date: 'Taariikhda', description: 'Sharaxaad (Optional)',
    save: 'Kaydi kharashka', cancel: 'Jooji',
    colDate: 'Date', colType: 'Expense Type', colAccount: 'Money Account', colAmount: 'Amount',
    colCurrency: 'Currency', colDesc: 'Description', colActions: 'Actions',
    search: 'Raadi...', allTypes: 'Dhammaan noocyada', allAccounts: 'Dhammaan xisaabada',
    empty: 'Kharash ma jiro', void: 'Tirtir', required: 'Waa loo baahan yahay',
    saved: 'Kharashka waa la kaydiyay', loadError: 'Xogta lama soo gelin karin',
  },
  en: {
    title: 'Expenses', add: 'New Expense', formTitle: 'New Expense',
    account: 'Xisaabka lacagta', accountPh: 'Dooro xisaabka lacagta', amount: 'Amount', type: 'Type',
    typePh: 'Dooro nooca', date: 'Date', description: 'Description (Optional)',
    save: 'Save expense', cancel: 'Cancel',
    colDate: 'Date', colType: 'Expense Type', colAccount: 'Money Account', colAmount: 'Amount',
    colCurrency: 'Currency', colDesc: 'Description', colActions: 'Actions',
    search: 'Search...', allTypes: 'All types', allAccounts: 'All accounts',
    empty: 'No expenses', void: 'Void', required: 'This field is required',
    saved: 'Expense saved', loadError: 'Could not load data',
  },
  ar: {
    title: 'المصروفات', add: 'مصروف جديد', formTitle: 'مصروف جديد',
    account: 'حساب المال', accountPh: 'اختر حساب المال', amount: 'المبلغ', type: 'النوع',
    typePh: 'اختر النوع', date: 'التاريخ', description: 'الوصف (اختياري)',
    save: 'حفظ المصروف', cancel: 'إلغاء',
    colDate: 'التاريخ', colType: 'نوع المصروف', colAccount: 'حساب المال', colAmount: 'المبلغ',
    colCurrency: 'العملة', colDesc: 'الوصف', colActions: 'إجراءات',
    search: 'بحث...', allTypes: 'كل الأنواع', allAccounts: 'كل الحسابات',
    empty: 'لا توجد مصروفات', void: 'إلغاء', required: 'هذا الحقل مطلوب',
    saved: 'تم حفظ المصروف', loadError: 'تعذر تحميل البيانات',
  },
};

const today = () => new Date().toISOString().split('T')[0];

const cardCls = 'rounded-2xl border border-emerald-200 bg-white shadow-sm shadow-emerald-900/10';
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900';
const inputCls =
  'w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-4 py-2.5 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25';
const thCls = 'whitespace-nowrap px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-emerald-950';
const tdCls = 'whitespace-nowrap px-4 py-3 text-sm font-medium text-emerald-900';

const ExpensesPage = () => {
  const { language } = useTeacherLanguage();
  const t = DICT[language] || DICT.so;
  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const [expenses, setExpenses] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ account: '', amount: '', category: '', date: today(), description: '' });
  const [filters, setFilters] = useState({ search: '', category: '', account: '' });

  const load = async () => {
    setLoading(true);
    try {
      const [exp, acc] = await Promise.all([axios.get('/expenses'), axios.get('/payment-accounts?activeOnly=true')]);
      setExpenses(exp.data.expenses || []);
      setAccounts(acc.data.accounts || []);
    } catch {
      toast.error(t.loadError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const selectedAccount = useMemo(() => accounts.find((a) => String(a._id) === String(form.account)), [accounts, form.account]);
  const currencySymbol = selectedAccount?.currency || '';

  const visible = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (filters.category && e.category !== filters.category) return false;
      if (filters.account && String(e.account?._id) !== String(filters.account)) return false;
      if (q) {
        const hay = `${e.description || ''} ${e.category || ''} ${e.account?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [expenses, filters]);

  const save = async (e) => {
    e.preventDefault();
    if (!form.account) { toast.error(t.required); return; }
    if (!form.category) { toast.error(t.required); return; }
    if (!form.amount || Number(form.amount) <= 0) { toast.error(t.required); return; }
    if (!form.date) { toast.error(t.required); return; }
    setSaving(true);
    try {
      await axios.post('/expenses', { account: form.account, amount: Number(form.amount), category: form.category, date: form.date, description: form.description });
      toast.success(t.saved);
      setForm({ account: '', amount: '', category: '', date: today(), description: '' });
      await load();
    } catch (err) {
      toast.error(apiErr(err, t.loadError));
    } finally {
      setSaving(false);
    }
  };

  const voidExpense = async (id) => {
    try {
      await axios.patch(`/expenses/${id}/void`, { note: 'La tirtiray' });
      await load();
    } catch (err) {
      toast.error(apiErr(err, t.loadError));
    }
  };

  return (
    <motion.div
      dir={dir}
      className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="container mx-auto max-w-6xl px-4 py-8">

        {/* Header */}
        <div className="mb-6 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-lg shadow-emerald-700/30">
            <FiTrendingDown className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-emerald-950">{t.title}</h1>
            <p className="text-sm font-medium text-emerald-800">{t.formTitle}</p>
          </div>
        </div>

        {/* Create form */}
        <form onSubmit={save} className={`${cardCls} mb-6 p-6`}>
          <div className="mb-4 flex items-center gap-2 border-b border-emerald-200 pb-3">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-950">{t.formTitle}</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelCls}>{t.account} <span className="text-rose-600">*</span></label>
              <select
                value={form.account}
                onChange={(e) => setForm((p) => ({ ...p, account: e.target.value }))}
                className={inputCls}
              >
                <option value="">{t.accountPh}</option>
                {accounts.map((a) => <option key={a._id} value={a._id}>{a.currency} — {a.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>
                {t.amount} {currencySymbol && <span className="text-emerald-700">({currencySymbol})</span>} <span className="text-rose-600">*</span>
              </label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>{t.type} <span className="text-rose-600">*</span></label>
              <select
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className={inputCls}
              >
                <option value="">{t.typePh}</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t.date} <span className="text-rose-600">*</span></label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          <div className="mt-4">
            <label className={labelCls}>{t.description}</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className={`${inputCls} resize-none`}
            />
          </div>

          <div className="mt-5 flex justify-end gap-2.5 border-t border-emerald-200 pt-4">
            <button
              type="button"
              onClick={() => setForm({ account: '', amount: '', category: '', date: today(), description: '' })}
              className="rounded-xl border border-emerald-300 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900 disabled:from-emerald-300 disabled:to-emerald-300"
            >
              {saving ? '...' : t.save}
            </button>
          </div>
        </form>

        {/* Filters */}
        <div className={`${cardCls} mb-4 flex flex-col gap-3 p-4 md:flex-row`}>
          <div className="relative flex-1">
            <FiSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700" />
            <input
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              placeholder={t.search}
              className={`${inputCls} pl-9`}
            />
          </div>
          <select
            value={filters.category}
            onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
            className={`${inputCls} md:w-56`}
          >
            <option value="">{t.allTypes}</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select
            value={filters.account}
            onChange={(e) => setFilters((p) => ({ ...p, account: e.target.value }))}
            className={`${inputCls} md:w-56`}
          >
            <option value="">{t.allAccounts}</option>
            {accounts.map((a) => <option key={a._id} value={a._id}>{a.currency} — {a.name}</option>)}
          </select>
        </div>

        {/* List */}
        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="qa-table min-w-full divide-y divide-emerald-100 text-sm">
              <thead className="bg-emerald-100/70">
                <tr>
                  <th className={thCls}>{t.colDate}</th>
                  <th className={thCls}>{t.colType}</th>
                  <th className={thCls}>{t.colAccount}</th>
                  <th className={`${thCls} text-right`}>{t.colAmount}</th>
                  <th className={thCls}>{t.colCurrency}</th>
                  <th className={thCls}>{t.colDesc}</th>
                  <th className={`${thCls} text-right`}>{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100 bg-white">
                {loading && expenses.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-4 py-14 text-center">
                      <div className="mx-auto flex max-w-xs flex-col items-center gap-3">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-300 border-t-emerald-700" />
                        <span className="text-sm font-medium text-emerald-900">{t.loadError}</span>
                      </div>
                    </td>
                  </tr>
                ) : visible.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-4 py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                          <FiTrendingDown className="h-7 w-7" />
                        </div>
                        <p className="text-sm font-medium text-emerald-900">{t.empty}</p>
                      </div>
                    </td>
                  </tr>
                ) : visible.map((e) => (
                  <tr key={e._id} className="group transition hover:bg-emerald-50/70">
                    <td className={tdCls}>{e.date ? new Date(e.date).toLocaleDateString() : '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900">{e.category}</span>
                    </td>
                    <td className={tdCls}>{e.account?.name || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-bold text-emerald-950">{Number(e.amount || 0).toLocaleString()}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-emerald-800">{e.currency}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-sm font-medium text-emerald-900">{e.description || '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => voidExpense(e._id)}
                        className="rounded-lg p-2 text-rose-600 opacity-0 transition hover:bg-rose-50 hover:text-rose-700 group-hover:opacity-100"
                        title={t.void}
                      >
                        <FiTrash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default ExpensesPage;