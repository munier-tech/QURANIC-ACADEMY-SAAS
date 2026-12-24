import { useState, useEffect, useCallback } from 'react';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};
import { toast } from 'react-toastify';
import axios from '../../config/axios';
import {
  DollarSign, Users, Calendar, ChevronDown, Check, X,
  Download, Upload, Search, Filter, Plus, Minus, Eye,
  AlertCircle, CheckCircle, Loader2, CreditCard, ArrowDown,
  ArrowUp, RefreshCw, FileText, Save, Trash2, Edit, MoreVertical,
} from 'lucide-react';

const COLLECTION_TOAST_ID = 'lacag-qabasho-collection';

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const money = (n) => round2(n);

const monthOptions = (() => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const opts = [{ value: '', label: '-- Dooro Bil --' }];
  for (let i = 0; i < 12; i++) {
    const m = currentMonth - i;
    const y = currentYear + Math.floor((m - 1) / 12);
    const month = ((m - 1) % 12) + 1;
    const val = `${y}-${String(month).padStart(2, '0')}`;
    opts.push({
      value: val,
      label: val,
      year: y,
      month,
      isCurrent: y === currentYear && month === currentMonth,
    });
  }
  return opts;
})();

const formatCurrency = (amount, currency) => {
  if (!amount && amount !== 0) return '—';
  const formatted = Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${formatted} ${currency}`;
};

const formatNumber = (n) => {
  if (!n && n !== 0) return '—';
  return Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
};

const statusBadge = (status, t) => {
  const styles = {
    paid: 'bg-emerald-100 text-emerald-800',
    partial: 'bg-amber-100 text-amber-800',
    unpaid: 'bg-rose-100 text-rose-800',
    exempt: 'bg-emerald-100 text-emerald-800',
  };
  const labels = {
    paid: t('sfStatusPaid') || 'Bixiyay',
    partial: t('sfStatusPartial') || 'Qayb bixin',
    unpaid: t('sfStatusUnpaid') || 'Aan bixin',
    exempt: t('sfStatusWaived') || 'Ka dhaaf',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${styles[status] || styles.unpaid}`}>
      {labels[status] || status}
    </span>
  );
};

export default function LacagQabasho() {
  const { t, language } = useTeacherLanguage();
  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [classes, setClasses] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [exchangeRate, setExchangeRate] = useState(null);
  const [rateLoading, setRateLoading] = useState(false);

  const [collectionOpen, setCollectionOpen] = useState(false);
  const [collectionData, setCollectionData] = useState({
    students: [],
    account: { currency: 'USD', rate: 1 },
    className: '',
    monthLabel: '',
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [savingPayments, setSavingPayments] = useState(new Set());
  const [savingExemptions, setSavingExemptions] = useState(new Set());
  const [payModal, setPayModal] = useState({ open: false, student: null, amount: '', accountId: '', isExempt: false, mode: 'pay' });
  const [savingModal, setSavingModal] = useState(false);
  const [rowMenu, setRowMenu] = useState(null);
  const [details, setDetails] = useState({ open: false, student: null, history: null, loading: false });
  const [exempt, setExempt] = useState({ open: false, student: null, reason: '' });
  const [savingExemptConfirm, setSavingExemptConfirm] = useState(false);
  const [modalRate, setModalRate] = useState(1);

  useEffect(() => {
    axios.get('/student-fees/classes').then((res) => setClasses(res.data.classes || [])).catch(() => {});
    axios.get('/student-fees/payment-accounts').then((res) => setAccounts(res.data.accounts || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedAccountId && selectedMonth) {
      const account = accounts.find((a) => String(a._id) === String(selectedAccountId));
      if (account && String(account.currency).toUpperCase() !== 'USD') {
        setRateLoading(true);
        axios.get('/student-fees/exchange-rate', { params: { currency: account.currency, date: new Date().toISOString().split('T')[0] } })
          .then((res) => setExchangeRate(res.data.rate))
          .catch(() => setExchangeRate(null))
          .finally(() => setRateLoading(false));
      } else {
        setExchangeRate(1);
      }
    } else {
      setExchangeRate(null);
    }
  }, [selectedAccountId, selectedMonth, accounts]);

  // The pay modal must always convert using the rate for ITS OWN account.
  // The collection-form rate (exchangeRate) is cleared after a collection is
  // created, so relying on it makes native amounts (e.g. SLSH) be read as USD
  // (rate 1) and triggers a false "amount exceeds balance" error.
  useEffect(() => {
    if (!payModal.open || !payModal.accountId) return;
    const acc = accounts.find((a) => String(a._id) === String(payModal.accountId));
    const cur = acc ? String(acc.currency).toUpperCase() : 'USD';
    if (cur === 'USD') { setModalRate(1); return; }
    if (collectionData.account.currency === cur && collectionData.account.rate) {
      setModalRate(collectionData.account.rate);
      return;
    }
    axios.get('/student-fees/exchange-rate', { params: { currency: cur, date: new Date().toISOString().split('T')[0] } })
      .then((res) => setModalRate(res.data.rate))
      .catch(() => setModalRate(1));
  }, [payModal.open, payModal.accountId, accounts, collectionData.account]);

  const handleCreateCollection = async () => {
    if (!selectedClassId && !selectedMonth) {
      toast.error(t('sfSelectClass') || 'Fadlan dooro fasalka iyo bilka');
      return;
    }
    if (!selectedAccountId) {
      toast.error(t('sfSelectAccount') || 'Fadlan dooro xisaabka lacagta');
      return;
    }
    setCreating(true);
    try {
      const [year, month] = selectedMonth.split('-').map(Number);
      const res = await axios.post('/student-fees/collection', {
        classId: selectedClassId || undefined,
        month,
        year,
        receivingAccountId: selectedAccountId,
      });
      toast.success(res.data.message);
      setShowCreateModal(false);
      setSelectedClassId('');
      setSelectedMonth('');
      setSelectedAccountId('');
      await loadCollection(year, month, selectedClassId, selectedAccountId);
    } catch (error) {
      toast.error(apiErr(error, t('collectionError') || 'Diiwaanka lama abuurin karin'));
    } finally {
      setCreating(false);
    }
  };

  const loadCollection = async (year, month, classId, accountId) => {
    try {
      const params = new URLSearchParams({ month: String(month), year: String(year) });
      if (classId) params.append('classId', classId);
      if (accountId) params.append('receivingAccountId', accountId);
      const res = await axios.get(`/student-fees/collection/students?${params.toString()}`);
      const classDoc = classes.find((c) => String(c._id) === String(classId));
      setCollectionData({
        students: res.data.students || [],
        account: res.data.account || { currency: 'USD', rate: 1 },
        className: classDoc?.name || t('sfAllClasses') || 'Dhammaan fasallada',
        monthLabel: `${String(month).padStart(2, '0')}/${year}`,
      });
      setCollectionOpen(true);
    } catch (error) {
      toast.error(apiErr(error, t('loadError') || 'Diiwaanka lama soo saari karin'));
    }
  };

  const handleViewCollection = () => {
    if (!selectedMonth) {
      toast.error(t('sfSelectMonth') || 'Fadlan dooro bilka');
      return;
    }
    if (!selectedAccountId) {
      toast.error(t('sfSelectAccount') || 'Fadlan dooro xisaabka lacagta');
      return;
    }
    const [year, month] = selectedMonth.split('-').map(Number);
    if (!Number.isFinite(year) || !Number.isFinite(month)) {
      toast.error(t('sfSelectMonth') || 'Fadlan dooro bilka');
      return;
    }
    loadCollection(year, month, selectedClassId || undefined, selectedAccountId);
  };

  const handleRowPayment = async (student) => {
    if (savingPayments.has(student._id)) return;
    const newSaving = new Set(savingPayments);
    newSaving.add(student._id);
    setSavingPayments(newSaving);
    try {
      const amount = student.remaining;
      if (!amount || amount <= 0) {
        toast.error(t('noBalance') || 'Baaqiga ma jiro');
        return;
      }
      const res = await axios.post('/student-fees/collection/payment', {
        feeId: student.feeId,
        studentId: student._id,
        amount: amount,
        currency: collectionData.account.currency,
        exchangeRate: collectionData.account.rate,
        paymentDate: new Date().toISOString().split('T')[0],
        method: '',
        note: t('paidViaCollection') || 'Bixiyey diiwaanka bishii',
        receivingAccountId: selectedAccountId,
      });
      toast.success(res.data.message);
      student.paidAmount = money(student.paidAmount + student.remaining);
      student.remaining = 0;
      student.status = 'paid';
      student.hasExemption = false;
    } catch (error) {
      toast.error(apiErr(error, t('paymentError') || 'Bixinta lama diiwaangelin karin'));
    } finally {
      const newSaving2 = new Set(savingPayments);
      newSaving2.delete(student._id);
      setSavingPayments(newSaving2);
    }
  };

  const handleExemption = async (student) => {
    if (savingExemptions.has(student._id)) return;
    if (student.remaining <= 0) {
      toast.error(t('noBalance') || 'Baaqiga ma jiro');
      return;
    }
    const newSaving = new Set(savingExemptions);
    newSaving.add(student._id);
    setSavingExemptions(newSaving);
    try {
      const res = await axios.post('/student-fees/collection/exemption', {
        feeId: student.feeId,
        studentId: student._id,
        amountWaived: student.remaining,
        reason: t('exemptionReason') || 'Baaqiga bishan looga dhaafay',
      });
      toast.success(res.data.message);
      student.amountWaived = money(student.amountWaived + student.remaining);
      student.remaining = 0;
      student.status = 'paid';
      student.hasExemption = true;
    } catch (error) {
      toast.error(apiErr(error, t('exemptionError') || 'Dhaafinta lama diiwaangelin karin'));
    } finally {
      const newSaving2 = new Set(savingExemptions);
      newSaving2.delete(student._id);
      setSavingExemptions(newSaving2);
    }
  };

  const openPayModal = (student, mode = 'pay') => {
    if (student.remaining <= 0 && student.status === 'paid') return;
    setRowMenu(null);
    setPayModal({
      open: true,
      student,
      amount: student.remaining > 0 ? String(money(student.remaining)) : '',
      accountId: selectedAccountId || (accounts[0]?._id ? String(accounts[0]._id) : ''),
      isExempt: false,
      mode,
    });
  };

  const closePayModal = () => setPayModal({ open: false, student: null, amount: '', accountId: '', isExempt: false, mode: 'pay' });

  const openDetails = async (student) => {
    setRowMenu(null);
    setDetails({ open: true, student, history: null, loading: true });
    try {
      const res = await axios.get('/student-fees/collection/student-history', {
        params: { feeId: student.feeId, studentId: student._id },
      });
      setDetails({ open: true, student, history: res.data, loading: false });
    } catch (error) {
      setDetails({ open: true, student, history: null, loading: false });
      toast.error(apiErr(error, t('loadError') || 'Taariikhda lama soo saari karin'));
    }
  };

  const openExempt = (student) => {
    if (student.remaining <= 0) {
      toast.error(t('noBalance') || 'Baaqiga ma jiro');
      return;
    }
    setRowMenu(null);
    setExempt({ open: true, student, reason: '' });
  };

  const closeExempt = () => setExempt({ open: false, student: null, reason: '' });

  const confirmExempt = async () => {
    const student = exempt.student;
    if (!student) return;
    setSavingExemptConfirm(true);
    try {
      const res = await axios.post('/student-fees/collection/exemption', {
        feeId: student.feeId,
        studentId: student._id,
        amountWaived: student.remaining,
        reason: exempt.reason || t('exemptionReason') || 'Baaqiga bishan looga dhaafay',
        currency: collectionData.account.currency,
        exchangeRate: collectionData.account.rate,
        receivingAccountId: selectedAccountId,
      });
      toast.success(res.data.message);
      student.amountWaived = money((student.amountWaived || 0) + (student.remaining || 0));
      student.remaining = 0;
      student.status = 'paid';
      student.hasExemption = true;
      closeExempt();
    } catch (error) {
      toast.error(apiErr(error, t('exemptionError') || 'Dhaafinta lama diiwaangelin karin'));
    } finally {
      setSavingExemptConfirm(false);
    }
  };

  const modalAccount = accounts.find((a) => String(a._id) === String(payModal.accountId));
  const modalAmountNum = Number(payModal.amount) || 0;
  const modalUsdEquiv = modalAccount && String(modalAccount.currency).toUpperCase() !== 'USD'
    ? round2(modalAmountNum / (Number(modalRate) || 1))
    : round2(modalAmountNum);
  const modalRemainingAfter = money((payModal.student?.remaining || 0) - modalAmountNum);

  const handleSaveModalPayment = async () => {
    const student = payModal.student;
    if (!student) return;
    if (!payModal.accountId) {
      toast.error(t('sfSelectAccountModal') || 'Dooro account');
      return;
    }
    if (!payModal.isExempt && (!modalAmountNum || modalAmountNum <= 0)) {
      toast.error(t('amountRequired') || 'Geli lacagta');
      return;
    }
    setSavingModal(true);
    try {
      const res = await axios.post('/student-fees/collection/payment', {
        feeId: student.feeId,
        studentId: student._id,
        amount: payModal.isExempt ? 0 : modalAmountNum,
        currency: modalAccount?.currency || 'USD',
        exchangeRate: modalRate,
        paymentDate: new Date().toISOString().split('T')[0],
        method: '',
        note: t('paidViaCollection') || 'Bixiyey diiwaanka bishii',
        receivingAccountId: payModal.accountId,
        isExempt: payModal.isExempt,
        exemptionReason: payModal.isExempt ? (t('exemptionReason') || 'Baaqiga bishan looga dhaafay') : '',
      });
      toast.success(res.data.message);
      student.paidAmount = money(student.paidAmount + (payModal.isExempt ? 0 : modalAmountNum));
      student.remaining = payModal.isExempt ? 0 : Math.max(0, money(student.remaining - modalAmountNum));
      student.status = student.remaining <= 0 ? 'paid' : 'partial';
      student.hasExemption = payModal.isExempt;
      if (payModal.isExempt) student.amountWaived = money((student.amountWaived || 0) + (student.remaining || 0));
      closePayModal();
    } catch (error) {
      toast.error(apiErr(error, t('paymentError') || 'Bixinta lama diiwaangelin karin'));
    } finally {
      setSavingModal(false);
    }
  };

  const filteredStudents = collectionData.students.filter((s) =>
    s.fullname.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (s.studentId || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const paidCount = collectionData.students.filter((s) => s.status === 'paid').length;
  const partialCount = collectionData.students.filter((s) => s.status === 'partial').length;
  const unpaidCount = collectionData.students.filter((s) => s.status === 'unpaid').length;

  return (
    <div dir={dir} className="space-y-6">
      {!collectionOpen && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">{t('sfLacagQabashoTitle')}</h2>
              <p className="mt-1 text-sm text-slate-500">{t('lacagQabashoDesc') || 'Samee iyo maamul diiwaannada lacag-bixinta ee bishii.'}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleViewCollection}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-emerald-300 bg-white px-5 py-2.5 text-sm font-bold text-emerald-700 shadow-sm hover:bg-emerald-50"
              >
                <Eye className="h-4 w-4" /> {t('sfViewCollection') || 'Fiiri Diiwaanka'}
              </button>
              <button
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-amber-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:brightness-110"
              >
                <Plus className="h-4 w-4" /> {t('sfCreateCollection')}
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfSelectClass')}</label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
              >
                <option value="">{t('sfAllClasses')}</option>
                {classes.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfSelectMonth')}</label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
              >
                {monthOptions.map((m) => (
                  <option key={m.value} value={m.value}>{m.label} {m.isCurrent ? '✓' : ''}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfSelectAccount')}</label>
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
              >
                <option value="">{t('sfSelectAccountPlaceholder')}</option>
                {accounts.map((a) => (
                  <option key={a._id} value={a._id}>{a.currency} — {a.name}{a.provider ? ` (${a.provider})` : ''}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfFxRateAuto')}</label>
              <div className="rounded-xl border-2 border-slate-200 bg-slate-50 p-3">
                {rateLoading ? (
                  <div className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin text-emerald-600" /> {t('loading')}</div>
                ) : exchangeRate ? (
                  <p className="text-sm font-semibold text-slate-900">
                    1 USD = {Number(exchangeRate).toLocaleString()} {accounts.find((a) => String(a._id) === String(selectedAccountId))?.currency || ''}
                  </p>
                ) : selectedAccountId ? (
                  <p className="text-xs font-semibold text-rose-600">{t('rateMissing') || 'Xarfanka lama helin'}</p>
                ) : (
                  <p className="text-xs text-slate-500">{t('selectAccountFirst') || 'Dooro xisaabka hore'}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="mb-4 text-lg font-bold text-slate-900">{t('sfCreateCollectionTitle')}</h3>
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfSelectClass')}</label>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                >
                  <option value="">{t('sfAllClasses')}</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfSelectMonth')}</label>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                >
                  <option value="">{t('sfSelectMonthPlaceholder')}</option>
                  {monthOptions.map((m) => (
                    <option key={m.value} value={m.value}>{m.label} {m.isCurrent ? '✓' : ''}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfSelectAccount')}</label>
                <select
                  value={selectedAccountId}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                >
                  <option value="">{t('sfSelectAccountPlaceholder')}</option>
                  {accounts.map((a) => (
                    <option key={a._id} value={a._id}>{a.currency} — {a.name}{a.provider ? ` (${a.provider})` : ''}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfFxRateAuto')}</label>
                <div className="rounded-xl border-2 border-slate-200 bg-slate-50 p-3">
                  {rateLoading ? (
                    <div className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin text-emerald-600" /> {t('loading')}</div>
                  ) : exchangeRate ? (
                    <p className="text-sm font-semibold text-slate-900">
                      1 USD = {Number(exchangeRate).toLocaleString()} {accounts.find((a) => String(a._id) === String(selectedAccountId))?.currency || ''}
                    </p>
                  ) : selectedAccountId ? (
                    <p className="text-xs font-semibold text-rose-600">{t('rateMissing')}</p>
                  ) : (
                    <p className="text-xs text-slate-500">{t('selectAccountFirst')}</p>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowCreateModal(false)}
                className="rounded-xl border-2 border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                {t('cancelBtn') || 'Ka noqo'}
              </button>
              <button
                onClick={handleCreateCollection}
                disabled={creating}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-amber-600 px-5 py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-50"
              >
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {t('sfCreateCollectionBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {collectionOpen && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">{t('sfLacagQabashoTitle')}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {t('sfBranch')}: Main &nbsp;|&nbsp; {t('sfMonthLabel')}: {collectionData.monthLabel} &nbsp;|&nbsp; {t('sfClassLabel')}: {collectionData.className}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => { setCollectionOpen(false); setShowCreateModal(true); }}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-4 w-4" /> {t('refresh')}
              </button>
              <button
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-amber-600 px-4 py-2 text-sm font-bold text-white shadow-md"
              >
                <FileText className="h-4 w-4" /> {t('sfExportPdf') || 'Export PDF'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <p className="text-xs font-semibold text-slate-500 uppercase">{t('summaryTotalStudents') || 'Ardayda'}</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{collectionData.students.length}</p>
            </div>
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <p className="text-xs font-semibold text-slate-500 uppercase">{t('sfStatusPaid')}</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">{paidCount}</p>
            </div>
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <p className="text-xs font-semibold text-slate-500 uppercase">{t('sfStatusPartial')}</p>
              <p className="mt-1 text-2xl font-extrabold text-amber-700">{partialCount}</p>
            </div>
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <p className="text-xs font-semibold text-slate-500 uppercase">{t('sfStatusUnpaid')}</p>
              <p className="mt-1 text-2xl font-extrabold text-rose-700">{unpaidCount}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-4 py-3">
              <input
                type="text"
                placeholder={t('searchStudents') || 'Raadi arday...'}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="qa-table w-full text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="w-12 px-3 py-2 text-center font-semibold text-slate-600">{t('sfPaidColumn')}</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">{t('sfStudentColumn')}</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">{t('sfClassCurrencyColumn')}</th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-600">{t('sfAmountPaidColumn')}</th>
                    <th className="w-40 px-3 py-2 text-right font-semibold text-slate-600">{t('sfBalanceColumn')}</th>
                    <th className="w-36 px-3 py-2 text-center font-semibold text-slate-600">{t('actions') || 'Ficillada'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        {searchTerm ? t('noResults') || 'Natiijo ma jirto' : t('noStudentsInCollection') || 'Ardayda diiwaankan ma jirto'}
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((student) => (
                      <tr
                        key={student._id}
                        className={`group transition-colors hover:bg-emerald-50/60 focus-within:bg-emerald-50/60 ${rowMenu === student._id ? 'bg-emerald-50/60' : ''}`}
                      >
                        <td className="px-3 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={student.status === 'paid'}
                            onChange={() => student.status !== 'paid' && openPayModal(student)}
                            disabled={student.status === 'paid' || savingPayments.has(student._id) || student.remaining <= 0}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer disabled:opacity-50"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900">{student.fullname}</div>
                          <div className="text-xs text-slate-500">{student.studentId || ''}</div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="text-sm font-medium text-slate-700">{student.className}</div>
                          <div className="text-xs text-slate-500">{collectionData.account.currency}</div>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                          {formatCurrency(student.paidAmount, collectionData.account.currency)}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-rose-700">
                          {formatCurrency(student.remaining, collectionData.account.currency)}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <div className="flex items-center justify-center gap-1">
                            {student.status === 'paid' && (
                              <CheckCircle className="h-5 w-5 text-emerald-500" title={t('sfStatusPaid')} />
                            )}
                            {student.hasExemption && (
                              <AlertCircle className="h-5 w-5 text-emerald-500" title={t('sfStatusWaived')} />
                            )}

                            {/* Desktop: hover-revealed action icons */}
                            <div className="hidden sm:flex items-center gap-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
                              {student.remaining > 0 && student.status !== 'paid' && (
                                <>
                                  <button
                                    onClick={() => openPayModal(student, 'pay')}
                                    disabled={savingPayments.has(student._id)}
                                    className="inline-flex items-center justify-center rounded-lg bg-emerald-100 p-1.5 text-emerald-700 hover:bg-emerald-200 disabled:opacity-50"
                                    title={t('sfLacagBixi')}
                                    aria-label={t('sfLacagBixi')}
                                  >
                                    {savingPayments.has(student._id) ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                                  </button>
                                  <button
                                    onClick={() => openPayModal(student, 'edit')}
                                    className="inline-flex items-center justify-center rounded-lg bg-teal-100 p-1.5 text-teal-700 hover:bg-teal-200"
                                    title={t('sfWaxKaBeddel')}
                                    aria-label={t('sfWaxKaBeddel')}
                                  >
                                    <Edit className="h-4 w-4" />
                                  </button>
                                  <button
                                    onClick={() => openExempt(student)}
                                    disabled={savingExemptions.has(student._id)}
                                    className="inline-flex items-center justify-center rounded-lg bg-emerald-100 p-1.5 text-emerald-700 hover:bg-emerald-200 disabled:opacity-50"
                                    title={t('sfKaDhaafBaaqiga')}
                                    aria-label={t('sfKaDhaafBaaqiga')}
                                  >
                                    {savingExemptions.has(student._id) ? <Loader2 className="h-4 w-4 animate-spin" /> : <Minus className="h-4 w-4" />}
                                  </button>
                                </>
                              )}
                              <button
                                onClick={() => openDetails(student)}
                                className="inline-flex items-center justify-center rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200"
                                title={t('sfFaahfaahin')}
                                aria-label={t('sfFaahfaahin')}
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                            </div>

                            {/* Mobile: three-dot menu */}
                            <div className="sm:hidden relative">
                              <button
                                onClick={() => setRowMenu((cur) => (cur === student._id ? null : student._id))}
                                className="inline-flex items-center justify-center rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200"
                                title={t('sfActions')}
                                aria-label={t('sfActions')}
                              >
                                <MoreVertical className="h-4 w-4" />
                              </button>
                              {rowMenu === student._id && (
                                <div className="absolute end-0 mt-1 z-20 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg text-start">
                                  {student.remaining > 0 && student.status !== 'paid' && (
                                    <>
                                      <button onClick={() => openPayModal(student, 'pay')} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
                                        <Check className="h-4 w-4 text-emerald-600" /> {t('sfLacagBixi')}
                                      </button>
                                      <button onClick={() => openPayModal(student, 'edit')} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
                                        <Edit className="h-4 w-4 text-teal-600" /> {t('sfWaxKaBeddel')}
                                      </button>
                                      <button onClick={() => openExempt(student)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
                                        <Minus className="h-4 w-4 text-emerald-600" /> {t('sfKaDhaafBaaqiga')}
                                      </button>
                                    </>
                                  )}
                                  <button onClick={() => openDetails(student)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
                                    <Eye className="h-4 w-4 text-slate-600" /> {t('sfFaahfaahin')}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {payModal.open && payModal.student && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div dir={dir} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{payModal.mode === 'edit' ? t('sfEditPaymentTitle') : t('sfPaymentModalTitle')}</h3>
                <p className="text-sm text-slate-600 font-semibold">{payModal.student.fullname}</p>
                <p className="text-xs text-slate-500">{t('sfClassName')}: {payModal.student.className}</p>
              </div>
              <button onClick={closePayModal} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">{t('sfMonthlyFee')}</p>
                <p className="font-bold text-slate-900">{formatCurrency(payModal.student.amount, collectionData.account.currency)}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">{t('sfPreviouslyPaid')}</p>
                <p className="font-bold text-emerald-700">{formatCurrency(payModal.student.paidAmount, collectionData.account.currency)}</p>
              </div>
              <div className="rounded-xl bg-rose-50 p-3">
                <p className="text-xs text-slate-500">{t('sfBalance')}</p>
                <p className="font-bold text-rose-700">{formatCurrency(payModal.student.remaining, collectionData.account.currency)}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-xs text-slate-500">{t('sfAmountWaived')}</p>
                <p className="font-bold text-emerald-700">{formatCurrency(payModal.student.amountWaived || 0, collectionData.account.currency)}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfMoneyAccount')}</label>
                <select
                  value={payModal.accountId}
                  onChange={(e) => setPayModal((p) => ({ ...p, accountId: e.target.value }))}
                  className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                >
                  <option value="">{t('sfSelectAccountModal')}</option>
                  {accounts.map((a) => (
                    <option key={a._id} value={a._id}>{a.currency} — {a.name}{a.provider ? ` (${a.provider})` : ''}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfAmountPaid')}</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={payModal.amount}
                  onChange={(e) => setPayModal((p) => ({ ...p, amount: e.target.value }))}
                  disabled={payModal.isExempt}
                  placeholder="0.00"
                  className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 disabled:bg-slate-100"
                />
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => setPayModal((p) => ({ ...p, amount: String(money(payModal.student.remaining)) }))} className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200">{t('sfFullPayment')}</button>
                  <button type="button" onClick={() => setPayModal((p) => ({ ...p, amount: String(money((payModal.student.remaining || 0) / 2)) }))} className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200">{t('sfPartialPayment')}</button>
                </div>
              </div>

              <label className="flex items-start gap-2 rounded-xl bg-emerald-50 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={payModal.isExempt}
                  onChange={(e) => setPayModal((p) => ({ ...p, isExempt: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-xs text-slate-700">
                  <span className="font-semibold">{t('sfDebtExemption')}:</span> {t('sfExemptionExplanation')}
                  <br /><span className="text-slate-500">{t('sfExemptionNote')}</span>
                </span>
              </label>

              <div className="rounded-xl border border-slate-200 p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-slate-500">{t('sfNewAmount')}</span><span className="font-semibold">{payModal.isExempt ? '—' : `${formatCurrency(modalAmountNum, modalAccount?.currency || 'USD')}`}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">{t('sfPaymentCurrency')}</span><span className="font-semibold">{modalAccount?.currency || '—'}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">{t('sfUsdEquivalent')}</span><span className="font-semibold">{payModal.isExempt ? '—' : `$${formatCurrency(modalUsdEquiv)}`}</span></div>
                <div className="flex justify-between border-t border-slate-100 pt-1"><span className="text-slate-500">{t('sfRemainingBalance')}</span><span className="font-bold text-rose-700">{payModal.isExempt ? formatCurrency(0, modalAccount?.currency || 'USD') : formatCurrency(modalRemainingAfter, modalAccount?.currency || 'USD')}</span></div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button onClick={closePayModal} className="rounded-xl border-2 border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100">{t('sfCancelBtn') || 'Ka noqo'}</button>
              <button onClick={handleSaveModalPayment} disabled={savingModal} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-amber-600 px-5 py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-50">
                {savingModal ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {t('sfSavePayment')}
              </button>
            </div>
          </div>
        </div>
      )}
      {exempt.open && exempt.student && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div dir={dir} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{t('sfConfirmExemption')}</h3>
                <p className="text-sm text-slate-600 font-semibold">{exempt.student.fullname}</p>
                <p className="text-xs text-slate-500">{t('sfClassName')}: {exempt.student.className}</p>
              </div>
              <button onClick={closeExempt} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="rounded-xl bg-rose-50 p-3 mb-4">
              <p className="text-xs text-slate-500">{t('sfHstBalance')}</p>
              <p className="text-lg font-bold text-rose-700">{formatCurrency(exempt.student.remaining, collectionData.account.currency)}</p>
            </div>
            <p className="text-xs text-slate-600 mb-4">{t('sfExemptConfirmNote')}</p>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfExemptReason')}</label>
              <textarea
                value={exempt.reason}
                onChange={(e) => setExempt((p) => ({ ...p, reason: e.target.value }))}
                rows={3}
                placeholder={t('sfExemptReason')}
                className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={closeExempt} className="rounded-xl border-2 border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100">{t('sfCancelBtn') || 'Ka noqo'}</button>
              <button onClick={confirmExempt} disabled={savingExemptConfirm} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-amber-600 px-5 py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-50">
                {savingExemptConfirm ? <Loader2 className="h-4 w-4 animate-spin" /> : <Minus className="h-4 w-4" />} {t('sfConfirmExemption')}
              </button>
            </div>
          </div>
        </div>
      )}
      {details.open && details.student && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div dir={dir} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{t('sfFaahfaahin')}</h3>
                <p className="text-sm text-slate-600 font-semibold">{details.student.fullname}</p>
                <p className="text-xs text-slate-500">{t('sfClassName')}: {details.student.className}</p>
              </div>
              <button onClick={() => setDetails({ open: false, student: null, history: null, loading: false })} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">{t('sfMonthlyFee')}</p>
                <p className="font-bold text-slate-900">{formatCurrency(details.student.amount, collectionData.account.currency)}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-xs text-slate-500">{t('sfReportTablePaid')}</p>
                <p className="font-bold text-emerald-700">{formatCurrency(details.student.paidAmount, collectionData.account.currency)}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-xs text-slate-500">{t('sfAmountWaived')}</p>
                <p className="font-bold text-emerald-700">{formatCurrency(details.student.amountWaived || 0, collectionData.account.currency)}</p>
              </div>
              <div className="rounded-xl bg-rose-50 p-3">
                <p className="text-xs text-slate-500">{t('sfHstBalance')}</p>
                <p className="font-bold text-rose-700">{formatCurrency(details.student.remaining, collectionData.account.currency)}</p>
              </div>
            </div>

            {details.loading ? (
              <div className="flex items-center gap-2 text-slate-500 py-6"><Loader2 className="h-4 w-4 animate-spin" /> {t('loading')}</div>
            ) : details.history ? (
              <div className="space-y-4">
                <div>
                  <h4 className="text-sm font-bold text-slate-700 mb-2">{t('sfPaymentHistory')}</h4>
                  {details.history.payments?.length ? (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {details.history.payments.map((p) => (
                        <div key={p._id} className="flex items-center justify-between px-3 py-2 text-sm">
                          <div>
                            <p className="font-semibold text-slate-800">{formatCurrency(p.amount, p.currency)}</p>
                            <p className="text-xs text-slate-500">{p.date ? new Date(p.date).toLocaleDateString() : ''} {p.note ? `· ${p.note}` : ''}</p>
                          </div>
                          <span className="text-xs text-slate-500">${formatCurrency(p.amountUsd)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">{t('sfNoPayments')}</p>
                  )}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-700 mb-2">{t('sfExemptions')}</h4>
                  {details.history.exemptions?.length ? (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {details.history.exemptions.map((e) => (
                        <div key={e._id} className="flex items-center justify-between px-3 py-2 text-sm">
                          <div>
                            <p className="font-semibold text-emerald-700">{formatCurrency(e.amountWaived, 'USD')} USD</p>
                            <p className="text-xs text-slate-500">{e.approvedAt ? new Date(e.approvedAt).toLocaleDateString() : ''} {e.reason ? `· ${e.reason}` : ''}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">{t('sfNoExemptions')}</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">{t('loadError') || 'Taariikhda lama soo saari karin'}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}