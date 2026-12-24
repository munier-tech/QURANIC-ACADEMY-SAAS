import { useEffect, useMemo, useState } from 'react';
import { FiPlus, FiX, FiEdit2, FiDollarSign, FiBriefcase } from 'react-icons/fi';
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
    title: 'Currency', add: 'Abuur Xisaab', createTitle: 'Create Account',
    currency: 'Currency', currencyPh: 'Dooro currency', provider: 'Provider (ikhtiyaari)',
    providerPh: 'Dooro currency marka hore', name: 'Name', namePh: 'Main', branch: 'Branch',
    branchPh: 'Main', active: 'Active', activeHelp: 'OFF haddii aad rabto inaad damiso',
    save: 'Kaydi', cancel: 'Jooji', edit: 'Wax ka beddel',
    colAccount: 'Currency / Account', colCode: 'Currency Code', colProvider: 'Provider',
    colName: 'Account Name', colBranch: 'Branch', colBalance: 'Balance', colBalanceNative: 'Balance (Native)',
    colBalanceBase: 'Balance (Base)', colStatus: 'Status', colActions: 'Actions', rateUnavailable: 'Rate unavailable',
    on: 'Firfircoon', off: 'La damiyay', required: 'Waa loo baahan yahay', saved: 'Xisaabta waa la kaydiyay',
    loadError: 'Xogta lama soo gelin karin',
  },
  en: {
    title: 'Currency', add: 'Create Account', createTitle: 'Create Account',
    currency: 'Currency', currencyPh: 'Dooro currency', provider: 'Provider (optional)',
    providerPh: 'Dooro currency marka hore', name: 'Name', namePh: 'Main', branch: 'Branch',
    branchPh: 'Main', active: 'Active', activeHelp: 'OFF haddii aad rabto inaad damiso',
    save: 'Save', cancel: 'Cancel', edit: 'Edit',
    colAccount: 'Currency / Account', colCode: 'Currency Code', colProvider: 'Provider',
    colName: 'Account Name', colBranch: 'Branch', colBalance: 'Balance', colBalanceNative: 'Balance (Native)',
    colBalanceBase: 'Balance (Base)', colStatus: 'Status', colActions: 'Actions', rateUnavailable: 'Rate unavailable',
    on: 'Active', off: 'Disabled', required: 'This field is required', saved: 'Account saved',
    loadError: 'Could not load data',
  },
  ar: {
    title: 'العملة', add: 'إنشاء حساب', createTitle: 'إنشاء حساب',
    currency: 'العملة', currencyPh: 'اختر العملة', provider: 'المزود (اختياري)',
    providerPh: 'اختر العملة أولاً', name: 'الاسم', namePh: 'Main', branch: 'الفرع',
    branchPh: 'Main', active: 'نشط', activeHelp: 'أوقفه إذا أردت تعطيله',
    save: 'حفظ', cancel: 'إلغاء', edit: 'تعديل',
    colAccount: 'العملة / الحساب', colCode: 'رمز العملة', colProvider: 'المزود',
    colName: 'اسم الحساب', colBranch: 'الفرع', colBalance: 'الرصيد', colBalanceNative: 'الرصيد (المحلي)',
    colBalanceBase: 'الرصيد (الأساسي)', colStatus: 'الحالة', colActions: 'إجراءات', rateUnavailable: 'السعر غير متاح',
    on: 'نشط', off: 'معطّل', required: 'هذا الحقل مطلوب', saved: 'تم حفظ الحساب',
    loadError: 'تعذر تحميل البيانات',
  },
};

const emptyForm = { currency: '', provider: '', name: '', branch: '', isActive: true };

const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900';
const inputCls =
  'w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-4 py-2.5 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25 disabled:cursor-not-allowed disabled:bg-emerald-50 disabled:text-emerald-700';
const thCls = 'whitespace-nowrap px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-emerald-950';
const tdCls = 'whitespace-nowrap px-4 py-3 text-sm font-medium text-emerald-900';

const CurrencyPage = () => {
  const { language } = useTeacherLanguage();
  const t = DICT[language] || DICT.so;
  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const [accounts, setAccounts] = useState([]);
  const [currencies, setCurrencies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [acc, cur] = await Promise.all([
        axios.get('/payment-accounts'),
        axios.get('/currencies'),
      ]);
      setAccounts(acc.data.accounts || []);
      setCurrencies(cur.data.currencies || []);
    } catch {
      toast.error(t.loadError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const selectedCurrency = useMemo(
    () => currencies.find((c) => c.code === form.currency),
    [currencies, form.currency]
  );

  const openCreate = () => { setEditing(null); setForm(emptyForm); setModalOpen(true); };
  const openEdit = (acc) => {
    setEditing(acc);
    setForm({ currency: acc.currency, provider: acc.provider || '', name: acc.name, branch: acc.branch || '', isActive: acc.isActive });
    setModalOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.currency) { toast.error(t.required); return; }
    if (!form.name.trim()) { toast.error(t.required); return; }
    setSaving(true);
    try {
      if (editing) {
        await axios.put(`/payment-accounts/${editing._id}`, form);
      } else {
        await axios.post('/payment-accounts', form);
      }
      toast.success(t.saved);
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(apiErr(err, t.loadError));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (acc) => {
    try {
      await axios.patch(`/payment-accounts/${acc._id}/toggle`, { isActive: !acc.isActive });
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
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-lg shadow-emerald-700/30">
              <FiDollarSign className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-emerald-950">{t.title}</h1>
              <p className="text-sm font-medium text-emerald-800">{t.colAccount}</p>
            </div>
          </div>
          <button
            onClick={openCreate}
            className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900 active:scale-[0.98]"
          >
            <FiPlus className="h-4 w-4 transition group-hover:rotate-90" />
            {t.add}
          </button>
        </div>

        {/* Table card */}
        <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm shadow-emerald-900/10">
          <div className="overflow-x-auto">
            <table className="qa-table min-w-full divide-y divide-emerald-100 text-sm">
              <thead className="bg-emerald-100/70">
                <tr>
                  <th className={thCls}>{t.colAccount}</th>
                  <th className={thCls}>{t.colCode}</th>
                  <th className={thCls}>{t.colProvider}</th>
                  <th className={thCls}>{t.colName}</th>
                  <th className={thCls}>{t.colBranch}</th>
                  <th className={`${thCls} text-right`}>{t.colBalanceNative}</th>
                  <th className={`${thCls} text-right`}>{t.colBalanceBase}</th>
                  <th className={thCls}>{t.colStatus}</th>
                  <th className={`${thCls} text-right`}>{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100 bg-white">
                {loading && accounts.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-4 py-14 text-center">
                      <div className="mx-auto flex max-w-xs flex-col items-center gap-3">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-300 border-t-emerald-700" />
                        <span className="text-sm font-medium text-emerald-900">{t.loadError}</span>
                      </div>
                    </td>
                  </tr>
                ) : accounts.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-4 py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                          <FiBriefcase className="h-7 w-7" />
                        </div>
                        <p className="text-sm font-medium text-emerald-900">—</p>
                      </div>
                    </td>
                  </tr>
                ) : accounts.map((acc) => (
                  <tr key={acc._id} className="group transition hover:bg-emerald-50/70">
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-emerald-950">
                      {currencies.find((c) => c.code === acc.currency)?.name || acc.currency}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-sm font-medium text-emerald-800">{acc.currency}</td>
                    <td className={tdCls}>{acc.provider || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-emerald-950">{acc.name}</td>
                    <td className={tdCls}>{acc.branch || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-bold text-emerald-950">
                      {acc.currency === 'USD'
                        ? `$${Number(acc.nativeBalance ?? acc.balance ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`
                        : `${Number(acc.nativeBalance ?? acc.balance ?? 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${acc.currency}`}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-bold text-emerald-800">
                      {acc.baseBalance === null || acc.baseBalance === undefined
                        ? <span className="text-xs font-bold text-amber-700">{t.rateUnavailable}</span>
                        : `$${Number(acc.baseBalance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    </td>
                    <td className={tdCls}>
                      <button
                        onClick={() => toggle(acc)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                          acc.isActive
                            ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                            : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${acc.isActive ? 'bg-emerald-600' : 'bg-rose-600'}`} />
                        {acc.isActive ? t.on : t.off}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => openEdit(acc)}
                        className="rounded-lg p-2 text-emerald-700 opacity-0 transition hover:bg-emerald-100 hover:text-emerald-900 group-hover:opacity-100"
                        aria-label={t.edit}
                      >
                        <FiEdit2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/50 p-4 backdrop-blur-sm" dir={dir}>
          <form
            onSubmit={save}
            className="w-full max-w-md space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-2xl shadow-emerald-950/30"
          >
            {/* Modal header */}
            <div className="flex items-start justify-between gap-3 border-b border-emerald-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-md shadow-emerald-700/25">
                  <FiDollarSign className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-emerald-950">{t.createTitle}</h3>
                  <p className="text-xs font-medium text-emerald-800">{t.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-emerald-700 transition hover:bg-emerald-100 hover:text-emerald-900"
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>

            {/* Currency */}
            <div>
              <label className={labelCls}>{t.currency} <span className="text-rose-600">*</span></label>
              <select
                value={form.currency}
                disabled={!!editing}
                onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value, provider: '' }))}
                className={inputCls}
              >
                <option value="">{t.currencyPh}</option>
                {currencies.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}
              </select>
            </div>

            {/* Provider */}
            <div>
              <label className={labelCls}>{t.provider}</label>
              <select
                value={form.provider}
                disabled={!form.currency}
                onChange={(e) => setForm((p) => ({ ...p, provider: e.target.value }))}
                className={inputCls}
              >
                <option value="">{t.providerPh}</option>
                {(selectedCurrency?.providers || []).map((pr) => <option key={pr} value={pr}>{pr}</option>)}
              </select>
            </div>

            {/* Name */}
            <div>
              <label className={labelCls}>{t.name} <span className="text-rose-600">*</span></label>
              <input
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder={t.namePh}
                className={inputCls}
              />
            </div>

            {/* Branch */}
            <div>
              <label className={labelCls}>{t.branch}</label>
              <input
                value={form.branch}
                onChange={(e) => setForm((p) => ({ ...p, branch: e.target.value }))}
                placeholder={t.branchPh}
                className={inputCls}
              />
            </div>

            {/* Active toggle */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
              <label className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-emerald-900">{t.active}</span>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, isActive: !p.isActive }))}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white transition ${
                    form.isActive ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-white/80" />
                  {form.isActive ? t.on : t.off}
                </button>
              </label>
              <p className="mt-1.5 text-xs font-medium text-emerald-800">{t.activeHelp}</p>
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-2.5 border-t border-emerald-200 pt-4">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900 disabled:from-emerald-300 disabled:to-emerald-300"
              >
                {saving ? '...' : t.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </motion.div>
  );
};

export default CurrencyPage;