import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTeacherLanguage, supportedTeacherLanguages } from '../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};
import useAuthStore from '../store/authStore';
import useExamModuleStore from '../store/examModuleStore';
import axios from '../config/axios';
import { toast } from 'react-toastify';
import {
  UserRound, KeyRound, Globe, Languages, School, Calendar, FileText, Monitor,
  LogOut, Home, ArrowLeft, Settings as SettingsIcon, Upload, Phone, Mail, Link,
  CreditCard, MapPin, Building, ShieldCheck, AlertCircle, GraduationCap, Plus,
  Edit, Trash2, ToggleRight, ToggleLeft, Search as SearchIcon,
} from 'lucide-react';

const isAdminAccessRole = (role) => role === 'admin' || role === 'super_admin' || role === 'school_owner';
const isManagerRole = (role) => isAdminAccessRole(role) || role === 'manager' || role === 'maamule';

const money = (v) => `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const SETTINGS_MODULES = [
  { key: 'profile', labelKey: 'profile', label: 'Profile', descKey: 'profileCardDesc', desc: 'Magac, telefoon, username...', icon: UserRound },
  { key: 'madarasaInfo', labelKey: 'madarasaInfo', label: 'Madarasa info', descKey: 'madarasaInfoCardDesc', desc: 'Cinwaan, taleefoon, e-mail & lacag', icon: School, managerOnly: true },
  { key: 'examSettings', labelKey: 'examSettings', label: 'Exam Settings', descKey: 'examSettingsCardDesc', desc: 'General, terms, grading scale', icon: FileText },
  { key: 'academicYear', labelKey: 'academicYear', label: 'Academic Year', descKey: 'academicYearCardDesc', desc: 'Samee/maamul sannad dugsiyeedka', icon: Calendar },
  { key: 'languages', labelKey: 'languages', label: 'Languages', descKey: 'languagesCardDesc', desc: 'Dooro luqadda interface-ka', icon: Languages },
  { key: 'changePassword', labelKey: 'changePassword', label: 'Change Password', descKey: 'changePasswordCardDesc', desc: 'Badal password-ka xisaabta', icon: KeyRound },
  { key: 'loginDevices', labelKey: 'loginDevices', label: 'Login Devices', descKey: 'loginDevicesCardDesc', desc: 'Arag devices-ka account-ka galay', icon: Monitor },
  { key: 'paymentAccounts', labelKey: 'paymentAccounts', label: 'Payment Accounts', descKey: 'paymentAccountsDesc', desc: 'Xisaabaadka lacagaha ee la qaban yahay', icon: CreditCard, managerOnly: true },
];

const COUNTRIES_CITIES = {
  Somalia: {
    gobols: {
      Banaadir: ['Muqdisho'],
      'Maroodi-Jeex': ['Hargeisa', 'Gabiley', 'Wajaale'],
      Togdheer: ['Burco'],
      Awdal: ['Borama'],
      Sanaag: ['Badhan'],
      Saaxil: ['Berbera'],
      Sool: ['Laascaanood'],
    },
  },
};

const URL_SLUGS = {
  profile: 'profile',
  'madarasa-info': 'madarasaInfo',
  'exam-settings': 'examSettings',
  'academic-year': 'academicYear',
  languages: 'languages',
  'change-password': 'changePassword',
  'login-devices': 'loginDevices',
  'payment-accounts': 'paymentAccounts',
};
const SLUG_BY_KEY = Object.fromEntries(Object.entries(URL_SLUGS).map(([slug, key]) => [key, slug]));

/* ---------- shared style tokens ---------- */
const cardCls = 'rounded-2xl border border-[#E9E4F2] bg-white';
const labelCls = 'mb-2 block text-base font-semibold text-[#1F1B2E]';
const inputCls =
  'w-full min-h-[52px] rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition placeholder:font-normal placeholder:text-[#6E6782] focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15 disabled:cursor-not-allowed disabled:bg-[#F7F5FA] disabled:opacity-60';
const thCls = 'whitespace-nowrap px-4 py-3 text-left text-sm font-bold uppercase tracking-wide text-[#6E6782]';
const tdCls = 'whitespace-nowrap px-4 py-3 text-base font-medium text-[#6E6782]';

const ModuleCard = ({ icon: Icon, title, description, action, onClick, tone = 'default', disabled = false }) => {
  const toneMap = {
    default: { icon: 'from-[#6D4AA8] to-[#5A3C8E]', chip: 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]', arrow: 'bg-[#F3EFFA] text-[#6D4AA8] group-hover:bg-[#EDE7F8]' },
    primary: { icon: 'from-[#6D4AA8] to-[#5A3C8E]', chip: 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]', arrow: 'bg-[#EDE7F8] text-[#6D4AA8] group-hover:bg-[#E1D8F2]' },
    danger:  { icon: 'from-rose-500 to-rose-700',    chip: 'bg-rose-100 text-rose-800 ring-rose-300',     arrow: 'bg-rose-50 text-rose-700 group-hover:bg-rose-100' },
  }[tone] || {};

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group relative flex min-h-[130px] w-full items-start gap-4 overflow-hidden rounded-2xl border border-[#E9E4F2] bg-white p-5 text-left shadow-sm transition hover:border-[#6D4AA8]/40 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AA8]/40 disabled:cursor-not-allowed disabled:opacity-50 rtl:text-right"
    >
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md ${toneMap.icon}`}>
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold text-[#1F1B2E]">{title}</span>
        <span className="mt-1 block text-base font-medium text-[#6E6782]">{description}</span>
      </span>
      <span className={`shrink-0 self-center rounded-lg px-3 py-1.5 text-sm font-bold transition ${toneMap.arrow}`}>
        {action}
      </span>
    </button>
  );
};

const tr = (t, key, fallback) => {
  const value = t(key);
  return value && value !== key ? value : fallback;
};

const PROFILE_PICTURE_PLACEHOLDERS = ['lama keenin sawir', 'no profile picture', 'lama dhigin sawir', ''];
const isProfilePictureUrl = (value) => {
  if (!value) return false;
  const v = String(value).trim();
  if (PROFILE_PICTURE_PLACEHOLDERS.includes(v.toLowerCase())) return false;
  return v.startsWith('http') || v.startsWith('/uploads/') || v.startsWith('data:image/');
};

const SettingsPage = () => {
  const { t, language, setLanguage } = useTeacherLanguage();
  const { user, logout, changePassword, updateOwnProfile } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const moduleFromPath = () => {
    const slug = location.pathname.replace(/^\/settings\/?/, '').replace(/\/$/, '');
    return URL_SLUGS[slug] || null;
  };

  const [selectedModule, setSelectedModule] = useState(moduleFromPath);
  const [profile, setProfile] = useState({
    username: '', email: '', phone: '', profilePicture: '', fullName: '', gender: '', preferredLanguage: '',
  });
  const [passwords, setPasswords] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
  const [schoolProfile, setSchoolProfile] = useState({
    name: '', address: '', phone: '', email: '', website: '', logoUrl: '',
    country: '', city: '', gobol: '', phone1: '', phone2: '', phone3: '', phone4: '',
    zaadNumber: '', eDahabNumber: '', defaultMonthlyFee: '',
  });
  const [academicYears, setAcademicYears] = useState([]);
  const [newYear, setNewYear] = useState({ name: '', startDate: '', endDate: '', isActive: true });
  const [editingYearId, setEditingYearId] = useState(null);
  const [examSettings, setExamSettings] = useState({
    defaultExamType: 'mid-term', defaultTotalMarks: 100, requireAttendance: true,
    termsAndConditions: '', passingMark: 50,
  });
  const { terms, fetchTerms, saveTerm, deleteTerm } = useExamModuleStore();
  const [termForm, setTermForm] = useState({ name: '', academicYearId: '' });
  const [editingTermId, setEditingTermId] = useState(null);
  const [loginDevices, setLoginDevices] = useState([]);
  const [saving, setSaving] = useState(false);
  const [schoolProfileLoading, setSchoolProfileLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [profileImageFile, setProfileImageFile] = useState(null);
  const [profilePreviewUrl, setProfilePreviewUrl] = useState(null);
  const [logoImageFile, setLogoImageFile] = useState(null);

  const [examTab, setExamTab] = useState('general');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [availableGobols, setAvailableGobols] = useState([]);
  const [availableCities, setAvailableCities] = useState([]);
  const [paymentAccounts, setPaymentAccounts] = useState([]);
  const [paymentAccountModal, setPaymentAccountModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [newAccount, setNewAccount] = useState({
    name: '', currency: 'USD', branch: '', accountNumber: '', openingBalance: '0', isActive: true,
  });

  useEffect(() => {
    if (selectedModule === 'madarasaInfo') loadSchoolProfile();
    if (selectedModule === 'academicYear') loadAcademicYears();
    if (selectedModule === 'loginDevices') loadLoginDevices();
    if (selectedModule === 'paymentAccounts') loadPaymentAccounts();
    if (selectedModule === 'examSettings') { fetchTerms(); loadAcademicYears(); }
  }, [selectedModule]);

  useEffect(() => {
    setProfile({
      username: user?.username || '',
      email: user?.email || '',
      phone: user?.phone || user?.phoneNumber || '',
      profilePicture: user?.profilePicture || '',
      fullName: user?.fullName || '',
      gender: user?.gender || '',
      preferredLanguage: user?.preferredLanguage || language,
    });
  }, [user, language]);

  useEffect(() => {
    return () => { if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadSchoolProfile = async () => {
    setSchoolProfileLoading(true);
    try {
      const res = await axios.get('/settings/school-profile');
      const body = res?.data;
      const p = body?.profile || body?.data?.profile || body?.data || body || {};
      setSchoolProfile({
        name: p.name ?? p.schoolName ?? '', address: p.address ?? '', phone: p.phone ?? '',
        email: p.email ?? '', website: p.website ?? '', logoUrl: p.logoUrl ?? '',
        country: p.country ?? '', city: p.city ?? '', gobol: p.gobol ?? '',
        phone1: p.phone1 ?? '', phone2: p.phone2 ?? '', phone3: p.phone3 ?? '', phone4: p.phone4 ?? '',
        zaadNumber: p.zaadNumber ?? '', eDahabNumber: p.eDahabNumber ?? '',
        defaultMonthlyFee: p.defaultMonthlyFee == null ? '' : String(p.defaultMonthlyFee),
      });
      if (p.country) {
        setSelectedCountry(p.country);
        const countryData = COUNTRIES_CITIES[p.country];
        if (countryData) {
          const gobols = Object.keys(countryData.gobols);
          setAvailableGobols(p.gobol && !gobols.includes(p.gobol) ? [...gobols, p.gobol] : gobols);
          const cities = countryData.gobols[p.gobol] || [];
          setAvailableCities(p.city && !cities.includes(p.city) ? [...cities, p.city] : cities);
        } else {
          setAvailableGobols(p.gobol ? [p.gobol] : []);
          setAvailableCities(p.city ? [p.city] : []);
        }
      } else {
        setSelectedCountry('');
        setAvailableGobols([]);
        setAvailableCities([]);
      }
    } catch (err) {
      console.error('Failed to load school profile:', err);
      toast.error(apiErr(err, t('profileUpdateError')));
    } finally {
      setSchoolProfileLoading(false);
    }
  };

  const loadAcademicYears = async () => {
    try {
      const res = await axios.get('/academic-years');
      setAcademicYears(res.data.academicYears || []);
    } catch (err) { console.error('Failed to load academic years:', err); }
  };

  const loadLoginDevices = async () => {
    try {
      const res = await axios.get('/auth/sessions');
      setLoginDevices(res.data.sessions || []);
    } catch (err) { console.error('Failed to load login devices:', err); }
  };

  const loadPaymentAccounts = async () => {
    try {
      const res = await axios.get('/payment-accounts');
      setPaymentAccounts(res.data.accounts || []);
    } catch (err) { console.error('Failed to load payment accounts:', err); }
  };

  const savePaymentAccount = async () => {
    try {
      if (editingAccount) await axios.put(`/payment-accounts/${editingAccount._id}`, newAccount);
      else await axios.post('/payment-accounts', newAccount);
      setPaymentAccountModal(false);
      setEditingAccount(null);
      setNewAccount({ name: '', currency: 'USD', branch: '', accountNumber: '', openingBalance: '0', isActive: true });
      await loadPaymentAccounts();
    } catch (err) { console.error('Failed to save payment account:', err); }
  };

  const editPaymentAccount = (acc) => {
    setEditingAccount(acc);
    setNewAccount({
      name: acc.name || '', currency: acc.currency || 'USD', branch: acc.branch || '',
      accountNumber: acc.accountNumber || '', openingBalance: String(acc.openingBalance || 0),
      isActive: acc.isActive !== false,
    });
    setPaymentAccountModal(true);
  };

  const deletePaymentAccount = async (id) => {
    if (!window.confirm('Delete this payment account?')) return;
    try { await axios.delete(`/payment-accounts/${id}`); await loadPaymentAccounts(); }
    catch (err) { console.error('Failed to delete payment account:', err); }
  };

  const togglePaymentAccount = async (id, isActive) => {
    try { await axios.patch(`/payment-accounts/${id}/toggle`, { isActive: !isActive }); await loadPaymentAccounts(); }
    catch (err) { console.error('Failed to toggle payment account:', err); }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setError(''); setSaving(true);
    try {
      const formData = new FormData();
      formData.append('username', profile.username);
      formData.append('email', profile.email);
      formData.append('phone', profile.phone);
      formData.append('fullName', profile.fullName);
      formData.append('gender', profile.gender);
      if (profileImageFile) formData.append('profilePicture', profileImageFile);
      const result = await updateOwnProfile(formData);
      if (result.success) {
        if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl);
        setProfileImageFile(null);
        setProfilePreviewUrl(null);
        setMessage(t('schoolProfileUpdated') || 'Profile updated successfully.'); setTimeout(() => setMessage(''), 3000);
      }
      else setError(result.message || t('profileUpdateError'));
    } catch (err) { setError(apiErr(err, t('profileUpdateError'))); }
    finally { setSaving(false); }
  };

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    setError(''); setSaving(true);
    if (passwords.newPassword !== passwords.confirmPassword) { setError(t('passwordMismatch')); setSaving(false); return; }
    if (passwords.newPassword.length < 8) { setError(t('passwordTooShort')); setSaving(false); return; }
    try {
      const result = await changePassword({ oldPassword: passwords.oldPassword, newPassword: passwords.newPassword });
      if (result.success) { setPasswords({ oldPassword: '', newPassword: '', confirmPassword: '' }); toast.success(t('languageUpdated') || 'Password updated successfully.'); }
      else toast.error(result.message || t('passwordUpdateError'));
    } catch (err) { toast.error(apiErr(err, t('passwordUpdateError'))); }
    finally { setSaving(false); }
  };

  const handleSchoolProfileSave = async (e) => {
    e.preventDefault();
    if (!isManagerRole(user?.role)) { setError(t('madarasaInfoManagerOnly')); return; }
    setError(''); setSaving(true);
    try {
      const formData = new FormData();
      formData.append('name', schoolProfile.name);
      formData.append('address', schoolProfile.address);
      formData.append('phone', schoolProfile.phone);
      formData.append('email', schoolProfile.email);
      formData.append('website', schoolProfile.website);
      formData.append('country', schoolProfile.country);
      formData.append('city', schoolProfile.city);
      formData.append('gobol', schoolProfile.gobol);
      formData.append('phone1', schoolProfile.phone1);
      formData.append('phone2', schoolProfile.phone2);
      formData.append('phone3', schoolProfile.phone3);
      formData.append('phone4', schoolProfile.phone4);
      formData.append('zaadNumber', schoolProfile.zaadNumber);
      formData.append('eDahabNumber', schoolProfile.eDahabNumber);
      formData.append('defaultMonthlyFee', schoolProfile.defaultMonthlyFee);
      if (logoImageFile) formData.append('logoUrl', logoImageFile);
      const res = await axios.put('/settings/school-profile', formData);
      toast.success(res.data.message || t('schoolProfileUpdated'));
      await loadSchoolProfile();
    } catch (err) { toast.error(apiErr(err, t('couldNotUpdateLanguage'))); }
    finally { setSaving(false); }
  };

  const handleCreateYear = async (e) => {
    e.preventDefault();
    if (!isAdminAccessRole(user?.role)) return;
    setError(''); setSaving(true);
    try {
      if (editingYearId) {
        const res = await axios.put(`/academic-years/${editingYearId}`, { name: newYear.name, startDate: newYear.startDate, endDate: newYear.endDate });
        toast.success(t('academicYearUpdated') || 'Academic year updated');
        setAcademicYears((prev) => prev.map((y) => (y._id === editingYearId ? res.data.academicYear : y)));
        setEditingYearId(null);
        setNewYear({ name: '', startDate: '', endDate: '', isActive: true });
      } else {
        const res = await axios.post('/academic-years', newYear);
        toast.success(t('academicYearCreated'));
        setAcademicYears([...academicYears, res.data.academicYear]);
        setNewYear({ name: '', startDate: '', endDate: '', isActive: true });
      }
    } catch (err) { toast.error(apiErr(err, 'Failed to save academic year')); }
    finally { setSaving(false); }
  };

  const handleEditYear = (year) => {
    setEditingYearId(year._id);
    setNewYear({
      name: year.name,
      startDate: year.startDate ? new Date(year.startDate).toISOString().split('T')[0] : '',
      endDate: year.endDate ? new Date(year.endDate).toISOString().split('T')[0] : '',
      isActive: year.isActive,
    });
  };

  const handleToggleYear = async (id, isActive) => {
    try {
      await axios.put(`/academic-years/${id}`, { isActive });
      toast.success(t('academicYearDeleted'));
      setAcademicYears(academicYears.map((y) => (y._id === id ? { ...y, isActive } : y)));
      loadAcademicYears();
    } catch { toast.error('Failed to toggle academic year'); }
  };

  const handleDeleteYear = async (id) => {
    if (!window.confirm(t('deleteConfirm') || 'Are you sure?')) return;
    try {
      await axios.delete(`/academic-years/${id}`);
      toast.success(t('academicYearDeleted'));
      setAcademicYears(academicYears.filter((y) => y._id !== id));
      setMessage(t('academicYearDeleted'));
      setTimeout(() => setMessage(''), 3000);
    } catch (err) { toast.error(apiErr(err, 'Failed to delete academic year')); }
  };

  const handleExamSettingsSave = async () => {
    setError(''); setSaving(true);
    try {
      await axios.put('/settings/exam-settings', examSettings);
      toast.success(t('saveSettings'));
      setTimeout(() => setMessage(''), 3000);
    } catch (err) { toast.error(apiErr(err, 'Failed to save exam settings')); }
    finally { setSaving(false); }
  };

  const handleLogout = async () => { await logout(); navigate('/login', { replace: true }); };

  const lastPathRef = useRef(location.pathname);
  useEffect(() => {
    if (lastPathRef.current === location.pathname) return;
    lastPathRef.current = location.pathname;
    setSelectedModule(moduleFromPath());
    setError(''); setMessage('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const openModule = (key) => {
    setSelectedModule(key); setError(''); setMessage('');
    const slug = SLUG_BY_KEY[key];
    if (slug) { lastPathRef.current = `/settings/${slug}`; navigate(`/settings/${slug}`); }
  };

  const closeModule = () => {
    setSelectedModule(null); setError(''); setMessage('');
    if (location.pathname !== '/settings') { lastPathRef.current = '/settings'; navigate('/settings'); }
  };

  const dir = language === 'ar' ? 'rtl' : 'ltr';
  const homePath = user?.role === 'teacher' ? '/teacher/dashboard' : '/dashboard';
  const visibleModules = SETTINGS_MODULES.filter((mod) => !mod.managerOnly || isManagerRole(user?.role));
  const roleLabel = { super_admin: 'Admin', school_owner: 'Admin', admin: 'Admin', teacher: 'Teacher', platform_super_admin: 'Platform Super Admin' }[user?.role] || String(user?.role || '').replace(/_/g, ' ');
  const userInitial = (user?.username || '?').charAt(0).toUpperCase();
  const activeModule = SETTINGS_MODULES.find((mod) => mod.key === selectedModule);

  return (
    <div dir={dir} className="min-h-screen w-full bg-[#F7F5FA]">
      {/* Header — flat white band, side padding, purple badge */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <SettingsIcon className="h-7 w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">{t('settings')}</h1>
                <p className="mt-1 max-w-2xl text-base text-[#6E6782] sm:text-lg">
                  {activeModule ? tr(t, activeModule.labelKey, activeModule.label) : t('settingsOverview')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#6D4AA8] text-lg font-bold text-white shadow-md">
                {userInitial}
              </span>
              <div className="leading-tight">
                <p className="text-base font-bold text-[#1F1B2E]">{user?.username}</p>
                <p className="text-sm font-medium uppercase tracking-wide text-[#6E6782]">{roleLabel}</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-10 pt-6 sm:px-6 lg:px-8">

        {error && <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-base font-medium text-rose-800" role="alert">{error}</p>}
        {message && <p className="rounded-2xl border border-[#E9E4F2] bg-[#F3EFFA] px-4 py-3 text-base font-medium text-[#6D4AA8]" role="status">{message}</p>}

        {/* Module grid */}
        {selectedModule === null && (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            <ModuleCard tone="primary" icon={Home} title={tr(t, 'backHome', 'Back Home')} description={tr(t, 'backHomeCardDesc', 'Ku noqo tab-kii hore ama Dashboard')} action={tr(t, 'back', 'Back')} onClick={() => navigate(homePath)} />
            {visibleModules.map((mod) => (
              <ModuleCard
                key={mod.key}
                icon={mod.icon}
                title={tr(t, mod.labelKey, mod.label)}
                description={tr(t, `settings${mod.key.charAt(0).toUpperCase()}${mod.key.slice(1)}Desc`, mod.desc)}
                action={tr(t, 'manage', 'Manage')}
                onClick={() => openModule(mod.key)}
              />
            ))}
            <ModuleCard tone="danger" icon={LogOut} title={tr(t, 'logout', 'Logout')} description={tr(t, 'logoutCardDesc', 'Ka bax koontada si ammaan ah')} action={tr(t, 'logout', 'Logout')} onClick={handleLogout} disabled={saving} />
          </div>
        )}

        {selectedModule !== null && (
          <button
            type="button"
            onClick={closeModule}
            className="inline-flex min-h-[52px] items-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#6D4AA8] transition hover:bg-[#EDE7F8]"
          >
            <ArrowLeft className="h-5 w-5 rtl:rotate-180" aria-hidden="true" />
            {tr(t, 'backToSettings', 'Back to settings')}
          </button>
        )}

        {/* ============ PROFILE ============ */}
        {selectedModule === 'profile' && (
          <section className={`${cardCls} p-4 sm:p-6`}>
            <div className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-start sm:gap-8">
              <div className="flex flex-col items-center gap-3">
                <div className="relative">
                  {user?.profilePicture || profilePreviewUrl ? (isProfilePictureUrl(profilePreviewUrl || user?.profilePicture) ? (
                    <img src={profilePreviewUrl || user.profilePicture} alt="Profile" className="h-24 w-24 rounded-full border-4 border-white object-cover shadow-lg ring-1 ring-[#E9E4F2]" />
                  ) : (
                    <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-[#F3EFFA] shadow-lg ring-1 ring-[#E9E4F2]">
                      <span className="text-2xl font-bold text-[#6D4AA8]">{userInitial}</span>
                    </div>
                  )) : (
                    <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-[#F3EFFA] shadow-lg ring-1 ring-[#E9E4F2]">
                      <span className="text-2xl font-bold text-[#6D4AA8]">{userInitial}</span>
                    </div>
                  )}
                  <label className="absolute bottom-0 right-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#6D4AA8] text-white shadow-md ring-2 ring-white transition hover:bg-[#5A3C8E]">
                    <Upload className="h-4 w-4" />
                    <input
                      type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (!file.type.startsWith('image/')) { setError(t('invalidImage')); return; }
                        if (file.size > 2 * 1024 * 1024) { setError(t('imageFormatHint')); return; }
                        setProfileImageFile(file);
                        setProfilePreviewUrl((prev) => {
                          if (prev) URL.revokeObjectURL(prev);
                          return URL.createObjectURL(file);
                        });
                      }}
                    />
                  </label>
                </div>
                {profileImageFile && <p className="text-sm font-medium text-[#6E6782]">{t('imageFormatHint')}</p>}
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-bold ring-1 ${
                  user?.isApproved ? 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]' : 'bg-rose-100 text-rose-800 ring-rose-300'
                }`}>
                  <ShieldCheck className="h-3 w-3" />
                  {t(user?.isApproved ? 'approved' : 'profileApproved')}
                </span>
              </div>

              <div className="flex-1 space-y-3">
                {[
                  [t('fullName'), profile.fullName || user?.fullName || '—', true],
                  [t('username'), profile.username || user?.username || '—'],
                  [t('userRole'), roleLabel || '—'],
                  [t('phone'), profile.phone || user?.phone || '—'],
                  [t('gender'), profile.gender || user?.gender || '—'],
                  [t('userMadarasa'), user?.madarasa || schoolProfile.name || '—'],
                ].map(([label, value, full], i) => (
                  <div key={i} className={full ? '' : 'inline-block pr-6 align-top'}>
                    <p className="text-sm font-bold uppercase tracking-wide text-[#6E6782]">{label}</p>
                    <p className="text-base font-semibold text-[#1F1B2E]">{value}</p>
                  </div>
                ))}
                <div>
                  <p className="text-sm font-bold uppercase tracking-wide text-[#6E6782]">{t('email')}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-semibold text-[#1F1B2E]">{profile.email || user?.email || '—'}</p>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ring-1 ${
                      user?.emailVerified ? 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]' : 'bg-rose-100 text-rose-800 ring-rose-300'
                    }`}>
                      {user?.emailVerified ? (<><ShieldCheck className="h-3 w-3" /> {t('emailVerified')}</>) : (<><AlertCircle className="h-3 w-3" /> {t('emailNotVerified')}</>)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-[#6E6782]">Changing email may require verification again.</p>
                </div>
              </div>
            </div>

            <form onSubmit={handleProfileSave} className="space-y-5">
              <div className="flex items-center gap-2 border-b border-[#E9E4F2] pb-3">
                <span className="h-2 w-2 rounded-full bg-[#6D4AA8]" />
                <h3 className="text-base font-bold uppercase tracking-wide text-[#1F1B2E]">{t('profile')}</h3>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>{t('fullName')} <span className="text-rose-600">*</span></label>
                  <input type="text" value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} className={inputCls} required />
                </div>
                <div>
                  <label className={labelCls}>{t('username')} <span className="text-rose-600">*</span></label>
                  <input type="text" value={profile.username} onChange={(e) => setProfile({ ...profile, username: e.target.value })} className={inputCls} required />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>{t('phone')}</label>
                  <input
                    type="tel" inputMode="tel" autoComplete="tel"
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    className={inputCls}
                    placeholder="+252 6XX XXX XXXX"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>{t('gender')}</label>
                  <select value={profile.gender} onChange={(e) => setProfile({ ...profile, gender: e.target.value })} className={inputCls}>
                    <option value="">{t('choose')}</option>
                    <option value="Lab">{t('male')}</option>
                    <option value="Dheddig">{t('female')}</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>{t('email')} <span className="text-rose-600">*</span></label>
                  <input type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} className={inputCls} required />
                </div>
              </div>
              <div className="flex justify-end border-t border-[#E9E4F2] pt-4">
                <button type="submit" disabled={saving}
                  className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-[#6D4AA8] px-6 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] disabled:opacity-50">
                  {saving ? t('saving') : t('saveProfile')}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ============ MADARASA INFO ============ */}
        {selectedModule === 'madarasaInfo' && (
          <section className={`${cardCls} p-4 sm:p-6`}>
            <div className="mb-6 flex items-center gap-3 border-b border-[#E9E4F2] pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <School className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#1F1B2E]">{t('madarasaInfo')}</h2>
                <p className="text-sm font-medium text-[#6E6782]">{t('madarasaInfoManagerOnly')}</p>
              </div>
            </div>

            <form onSubmit={handleSchoolProfileSave} className="space-y-6">
              {/* Identity */}
              <div className="rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] p-5">
                <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-[#6E6782]">{t('madarasaIdentity')}</h3>
                <div className="flex items-start gap-4">
                  <div className="relative shrink-0">
                    {schoolProfile.logoUrl ? (
                      <img src={schoolProfile.logoUrl} alt="Madarasa Logo" className="h-20 w-20 rounded-xl border-2 border-[#E9E4F2] object-cover" />
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-xl border-2 border-dashed border-[#E9E4F2] bg-[#F3EFFA]">
                        <Upload className="h-8 w-8 text-[#6D4AA8]" />
                      </div>
                    )}
                    <label className="absolute bottom-0 right-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#6D4AA8] text-white shadow-md ring-2 ring-white">
                      <Upload className="h-4 w-4" />
                      <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (!file.type.startsWith('image/')) { setError(t('invalidImage')); return; }
                          if (file.size > 2 * 1024 * 1024) { setError(t('imageFormatHint')); return; }
                          setLogoImageFile(file);
                        }}
                      />
                    </label>
                  </div>
                  <div className="flex-1 space-y-2">
                    <label className={labelCls}>{t('madarasaName')} <span className="text-rose-600">*</span></label>
                    <input type="text" value={schoolProfile.name} onChange={(e) => setSchoolProfile({ ...schoolProfile, name: e.target.value })} className={inputCls} required placeholder="Madarasadda Quranic Academy" />
                    {logoImageFile && <p className="text-sm font-medium text-[#6E6782]">{t('imageFormatHint')}</p>}
                  </div>
                </div>
              </div>

              {/* Location */}
              <div className="rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] p-5">
                <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-[#6E6782]">{t('madarasaLocation')}</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelCls}>{t('country')} <span className="text-rose-600">*</span></label>
                    <select value={selectedCountry} onChange={(e) => {
                      const val = e.target.value;
                      setSelectedCountry(val);
                      setSchoolProfile({ ...schoolProfile, country: val, gobol: '', city: '' });
                      if (val && COUNTRIES_CITIES[val]) { setAvailableGobols(Object.keys(COUNTRIES_CITIES[val].gobols)); setAvailableCities([]); }
                      else { setAvailableGobols([]); setAvailableCities([]); }
                    }} className={inputCls} required>
                      <option value="">{t('choose')}</option>
                      {selectedCountry && !COUNTRIES_CITIES[selectedCountry] && <option value={selectedCountry}>{selectedCountry}</option>}
                      {Object.keys(COUNTRIES_CITIES).map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>{t('gobol')} <span className="text-rose-600">*</span></label>
                    <select value={schoolProfile.gobol} onChange={(e) => {
                      const val = e.target.value;
                      setSchoolProfile({ ...schoolProfile, gobol: val, city: '' });
                      if (selectedCountry && COUNTRIES_CITIES[selectedCountry]?.gobols[val]) setAvailableCities(COUNTRIES_CITIES[selectedCountry].gobols[val]);
                      else setAvailableCities([]);
                    }} className={inputCls} required disabled={!selectedCountry || availableGobols.length === 0}>
                      <option value="">{t('choose')}</option>
                      {availableGobols.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>{t('city')} <span className="text-rose-600">*</span></label>
                    <select value={schoolProfile.city} onChange={(e) => setSchoolProfile({ ...schoolProfile, city: e.target.value })} className={inputCls} required disabled={!schoolProfile.gobol || availableCities.length === 0}>
                      <option value="">{t('choose')}</option>
                      {availableCities.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              {/* Contact */}
              <div className="rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] p-5">
                <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-[#6E6782]">{t('madarasaContact')}</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>{t('address')}</label>
                    <input type="text" value={schoolProfile.address} onChange={(e) => setSchoolProfile({ ...schoolProfile, address: e.target.value })} className={inputCls} placeholder="Gol-janno (Agagaarka Masjid Shaafici)" />
                  </div>
                  <div>
                    <label className={labelCls}>{t('phone')}</label>
                    <input type="tel" value={schoolProfile.phone} onChange={(e) => setSchoolProfile({ ...schoolProfile, phone: e.target.value })} className={inputCls} placeholder="06xxxxxxxx" />
                  </div>
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n}>
                      <label className={labelCls}>{`${t('phone')} ${n}`}</label>
                      <input type="tel" value={schoolProfile[`phone${n}`] || ''} onChange={(e) => setSchoolProfile({ ...schoolProfile, [`phone${n}`]: e.target.value })} className={inputCls} placeholder="06xxxxxxxx" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Payments */}
              <div className="rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] p-5">
                <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-[#6E6782]">{t('madarasaPayments')}</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelCls}>{t('zaadNumber')}</label>
                    <input type="text" value={schoolProfile.zaadNumber} onChange={(e) => setSchoolProfile({ ...schoolProfile, zaadNumber: e.target.value })} className={inputCls} placeholder="415477" />
                  </div>
                  <div>
                    <label className={labelCls}>{t('eDahabNumber')}</label>
                    <input type="text" value={schoolProfile.eDahabNumber} onChange={(e) => setSchoolProfile({ ...schoolProfile, eDahabNumber: e.target.value })} className={inputCls} placeholder="0654007113" />
                  </div>
                </div>
              </div>

              {/* Online */}
              <div className="rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] p-5">
                <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-[#6E6782]">{t('madarasaOnlinePresence')}</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelCls}>{t('email')}</label>
                    <input type="email" value={schoolProfile.email} onChange={(e) => setSchoolProfile({ ...schoolProfile, email: e.target.value })} className={inputCls} placeholder="cumaaro333@gmail.com" />
                  </div>
                  <div>
                    <label className={labelCls}>{t('schoolWebsite')}</label>
                    <input type="url" value={schoolProfile.website} onChange={(e) => setSchoolProfile({ ...schoolProfile, website: e.target.value })} className={inputCls} placeholder="https://example.com" />
                  </div>
                </div>
              </div>

              {/* Billing */}
              <div className="rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] p-5">
                <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-[#6E6782]">{t('madarasaBillingDefaults')}</h3>
                <div>
                  <label className={labelCls}>{t('defaultMonthlyFee')} <span className="text-rose-600">*</span></label>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-[#1F1B2E]">$</span>
                    <input type="number" value={schoolProfile.defaultMonthlyFee} onChange={(e) => setSchoolProfile({ ...schoolProfile, defaultMonthlyFee: e.target.value })} className={`${inputCls} flex-1`} required placeholder="10.00" />
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-[#E9E4F2] pt-4">
                <button type="submit" disabled={saving || schoolProfileLoading}
                  className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-[#6D4AA8] px-6 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] disabled:opacity-50">
                  {schoolProfileLoading ? t('loading') : saving ? t('saving') : t('updateSchoolProfile')}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ============ EXAM SETTINGS ============ */}
        {selectedModule === 'examSettings' && (
          <section className={`${cardCls} p-4 sm:p-6`}>
            <div className="mb-5 flex items-center gap-3 border-b border-[#E9E4F2] pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <FileText className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-bold text-[#1F1B2E]">{t('examSettings')}</h2>
            </div>

            <nav className="flex gap-1 rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] p-1">
              {['general', 'terms', 'grading'].map((key) => (
                <button key={key} type="button" onClick={() => setExamTab(key)}
                  className={`flex-1 rounded-lg py-2.5 text-base font-bold transition ${
                    examTab === key ? 'bg-white text-[#6D4AA8] shadow-sm ring-1 ring-[#E9E4F2]' : 'text-[#6E6782] hover:bg-[#F3EFFA]'
                  }`}>
                  {key === 'general' ? t('examSettingsGeneral') : key === 'terms' ? t('termsLabel') : t('examSettingsGradingScale')}
                </button>
              ))}
            </nav>

            {examTab === 'general' && (
              <form className="mt-6 space-y-4">
                <div>
                  <label className={labelCls}>{t('examType')} <span className="text-rose-600">*</span></label>
                  <select value={examSettings.defaultExamType} onChange={(e) => setExamSettings({ ...examSettings, defaultExamType: e.target.value })} className={inputCls}>
                    <option value="mid-term">Mid-term</option>
                    <option value="final">Final</option>
                    <option value="quiz">Quiz</option>
                    <option value="assignment">Assignment</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>{t('totalMarks')} <span className="text-rose-600">*</span></label>
                  <input type="number" value={examSettings.defaultTotalMarks} onChange={(e) => setExamSettings({ ...examSettings, defaultTotalMarks: Number(e.target.value) })} className={inputCls} required />
                </div>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] px-4 py-3 text-base font-semibold text-[#1F1B2E]">
                  <input type="checkbox" checked={examSettings.requireAttendance} onChange={(e) => setExamSettings({ ...examSettings, requireAttendance: e.target.checked })} className="rounded accent-[#6D4AA8]" />
                  {t('requireAttendance') || 'Require attendance for exams'}
                </label>
                <div className="flex justify-end border-t border-[#E9E4F2] pt-4">
                  <button type="button" disabled={saving} onClick={handleExamSettingsSave}
                    className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-[#6D4AA8] px-6 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] disabled:opacity-50">
                    {saving ? t('saving') : t('saveSettings')}
                  </button>
                </div>
              </form>
            )}

            {examTab === 'terms' && (
              <div className="mt-6 space-y-5">
                <form className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={async (e) => {
                  e.preventDefault();
                  if (!termForm.name.trim()) return;
                  const year = academicYears.find((y) => y._id === termForm.academicYearId);
                  const res = await saveTerm(
                    { name: termForm.name.trim(), academicYearId: termForm.academicYearId || undefined, academicYearName: year?.name, isActive: true },
                    editingTermId || undefined,
                  );
                  if (res.success) { setTermForm({ name: '', academicYearId: '' }); setEditingTermId(null); fetchTerms(); }
                }}>
                  <div>
                    <label className={labelCls}>{t('term')}</label>
                    <input value={termForm.name} onChange={(e) => setTermForm({ ...termForm, name: e.target.value })} placeholder="الفترة الأولى" className={inputCls} required />
                  </div>
                  <div>
                    <label className={labelCls}>{t('academicYear')}</label>
                    <select value={termForm.academicYearId} onChange={(e) => setTermForm({ ...termForm, academicYearId: e.target.value })} className={inputCls}>
                      <option value="">{t('allAcademicYears')}</option>
                      {academicYears.map((y) => <option key={y._id} value={y._id}>{y.name}{y.isActive ? ` (${t('active')})` : ''}</option>)}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" disabled={saving}
                      className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-[#6D4AA8] px-6 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] disabled:opacity-50">
                      {saving ? t('saving') : editingTermId ? t('edit') : t('add')}
                    </button>
                    {editingTermId && (
                      <button type="button" onClick={() => { setEditingTermId(null); setTermForm({ name: '', academicYearId: '' }); }}
                        className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8]">
                        {t('cancel')}
                      </button>
                    )}
                  </div>
                </form>

                <div className="overflow-hidden rounded-xl border border-[#E9E4F2]">
                  <table className="qa-table w-full">
                    <thead className="bg-[#F3EFFA]">
                      <tr>
                        <th className={thCls}>{t('term')}</th>
                        <th className={thCls}>{t('academicYear')}</th>
                        <th className={thCls}>{t('status')}</th>
                        <th className={`${thCls} text-right`}>{t('actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E9E4F2] bg-white">
                      {terms.length === 0 ? (
                        <tr><td colSpan="4" className="px-4 py-10 text-center text-base font-medium text-[#6E6782]">{t('noResults')}</td></tr>
                      ) : terms.map((term) => (
                        <tr key={term._id} className="transition hover:bg-[#F3EFFA]/60">
                          <td className="px-4 py-3 text-base font-semibold text-[#1F1B2E]">{term.name}</td>
                          <td className={tdCls}>{term.academicYearName || '—'}</td>
                          <td className={tdCls}>
                            <button type="button" onClick={() => saveTerm({ isActive: !term.isActive }, term._id)}
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-bold ring-1 ${
                                term.isActive ? 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]' : 'bg-[#F7F5FA] text-[#6E6782] ring-[#E9E4F2]'
                              }`}>
                              <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                              {term.isActive ? t('active') : t('unpublished')}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-1.5">
                              <button type="button" onClick={() => { setEditingTermId(term._id); setTermForm({ name: term.name, academicYearId: term.academicYear || '' }); }}
                                className="rounded-lg bg-[#F3EFFA] px-2.5 py-1 text-sm font-bold text-[#6D4AA8] transition hover:bg-[#EDE7F8]">
                                {t('edit')}
                              </button>
                              <button type="button" onClick={() => deleteTerm(term._id)}
                                className="rounded-lg bg-rose-100 px-2.5 py-1 text-sm font-bold text-rose-800 transition hover:bg-rose-200">
                                {t('delete')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {examTab === 'grading' && (
              <form className="mt-6 space-y-4">
                <div>
                  <label className={labelCls}>{t('passingMark')} <span className="text-rose-600">*</span></label>
                  <input type="number" value={examSettings.passingMark} onChange={(e) => setExamSettings({ ...examSettings, passingMark: Number(e.target.value) })} className={inputCls} required />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  {['A', 'B', 'C', 'D', 'F'].map((grade) => (
                    <div key={grade} className="rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] p-4">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-base font-bold text-[#1F1B2E]">{t(`grade${grade}`)}</span>
                        <span className="rounded-full bg-[#F3EFFA] px-2 py-0.5 text-xs font-bold uppercase text-[#6D4AA8]">{grade}</span>
                      </div>
                      <input type="number" value={examSettings[`grade${grade.toLowerCase()}Min`] || ''}
                        onChange={(e) => setExamSettings({ ...examSettings, [`grade${grade.toLowerCase()}Min`]: Number(e.target.value) || 0 })}
                        className={inputCls} placeholder="Min %" />
                    </div>
                  ))}
                </div>
                <div className="flex justify-end border-t border-[#E9E4F2] pt-4">
                  <button type="button" disabled={saving} onClick={handleExamSettingsSave}
                    className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-[#6D4AA8] px-6 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] disabled:opacity-50">
                    {saving ? t('saving') : t('saveSettings')}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {/* ============ ACADEMIC YEAR ============ */}
        {selectedModule === 'academicYear' && (
          <section className={`${cardCls} p-4 sm:p-6`}>
            <div className="mb-5 flex items-center gap-3 border-b border-[#E9E4F2] pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <Calendar className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-bold text-[#1F1B2E]">{t('academicYear')}</h2>
            </div>

            <div className="mb-6 grid gap-4 sm:grid-cols-3">
              {[
                [t('activeYear'), academicYears.find((y) => y.isActive)?.name || 'None'],
                ['Total', academicYears.length],
                ['Active', academicYears.filter((y) => y.isActive).length],
              ].map(([label, value], i) => (
                <div key={i} className="rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] p-4">
                  <p className="text-sm font-bold uppercase tracking-wide text-[#6E6782]">{label}</p>
                  <p className="mt-1 text-2xl font-bold text-[#1F1B2E]">{value}</p>
                </div>
              ))}
            </div>

            <div className="mb-6 rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] p-4">
              <h3 className="mb-3 text-lg font-bold text-[#1F1B2E]">{editingYearId ? (t('editAcademicYear') || 'Edit Academic Year') : t('createAcademicYear')}</h3>
              <form onSubmit={handleCreateYear} className="grid items-end gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className={labelCls}>{t('yearName')} <span className="text-rose-600">*</span></label>
                  <input type="text" placeholder="2026/2027" value={newYear.name} onChange={(e) => setNewYear({ ...newYear, name: e.target.value })} className={inputCls} required />
                </div>
                <div>
                  <label className={labelCls}>{t('startDate')} <span className="text-rose-600">*</span></label>
                  <input type="date" value={newYear.startDate} onChange={(e) => setNewYear({ ...newYear, startDate: e.target.value })} className={inputCls} required />
                </div>
                <div>
                  <label className={labelCls}>{t('endDate')} <span className="text-rose-600">*</span></label>
                  <input type="date" value={newYear.endDate} onChange={(e) => setNewYear({ ...newYear, endDate: e.target.value })} className={inputCls} required />
                </div>
                <button type="submit" disabled={saving}
                  className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-[#6D4AA8] px-4 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] disabled:opacity-50">
                  {t('saveSettings')}
                </button>
                {editingYearId && (
                  <button type="button" onClick={() => { setEditingYearId(null); setNewYear({ name: '', startDate: '', endDate: '', isActive: true }); }}
                    className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-[#F3EFFA] px-4 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8]">
                    {t('cancel') || 'Cancel'}
                  </button>
                )}
              </form>
            </div>

            {academicYears.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-[#E9E4F2]">
                <table className="qa-table w-full text-base">
                  <thead className="bg-[#F3EFFA]">
                    <tr>
                      <th className={thCls}>Year</th>
                      <th className={thCls}>Start Date</th>
                      <th className={thCls}>End Date</th>
                      <th className={thCls}>Status</th>
                      <th className={`${thCls} text-center`}>Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E4F2] bg-white">
                    {academicYears.map((year) => (
                      <tr key={year._id} className="transition hover:bg-[#F3EFFA]/60">
                        <td className="px-3 py-3 text-base font-semibold text-[#1F1B2E]">{year.name}</td>
                        <td className={tdCls}>{new Date(year.startDate).toLocaleDateString()}</td>
                        <td className={tdCls}>{new Date(year.endDate).toLocaleDateString()}</td>
                        <td className={tdCls}>
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-bold ring-1 ${
                            year.isActive ? 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]' : 'bg-rose-100 text-rose-800 ring-rose-300'
                          }`}>
                            <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                            {year.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button type="button" onClick={() => handleToggleYear(year._id, !year.isActive)}
                              className={`rounded-lg px-2.5 py-1 text-sm font-bold transition ${
                                year.isActive ? 'bg-rose-100 text-rose-800 hover:bg-rose-200' : 'bg-[#F3EFFA] text-[#6D4AA8] hover:bg-[#EDE7F8]'
                              }`}>
                              {year.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                            <button type="button" onClick={() => handleEditYear(year)}
                              className="rounded-lg bg-[#F3EFFA] px-2.5 py-1 text-sm font-bold text-[#6D4AA8] transition hover:bg-[#EDE7F8]">
                              {t('edit') || 'Edit'}
                            </button>
                            <button type="button" onClick={() => handleDeleteYear(year._id)}
                              className="rounded-lg bg-[#F7F5FA] px-2.5 py-1 text-sm font-bold text-[#6E6782] transition hover:bg-[#E9E4F2]">
                              {t('delete') || 'Delete'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* ============ LANGUAGES ============ */}
        {selectedModule === 'languages' && (
          <section className={`${cardCls} p-4 sm:p-6`}>
            <div className="mb-5 flex items-center gap-3 border-b border-[#E9E4F2] pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <Globe className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-bold text-[#1F1B2E]">{t('languages')}</h2>
            </div>
            <p className="mb-5 text-base font-medium text-[#6E6782]">{t('defaultLanguageDesc')}</p>
            <div className="space-y-3">
              {supportedTeacherLanguages.map((item) => (
                <label key={item.value}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-base font-semibold transition ${
                    language === item.value
                      ? 'border-[#6D4AA8] bg-[#F3EFFA] text-[#6D4AA8] ring-2 ring-[#6D4AA8]/30'
                      : 'border-[#E9E4F2] text-[#1F1B2E] hover:border-[#6D4AA8]/40 hover:bg-[#F3EFFA]'
                  }`}>
                  <input type="radio" name="default-language" value={item.value} checked={language === item.value}
                    onChange={() => {
                      setError(''); setLanguage(item.value);
                      axios.put('/settings/language', { defaultLanguage: item.value })
                        .then(() => toast.success(t('languageUpdated')))
                        .catch((err) => toast.error(apiErr(err, t('languageSwitchError'))));
                    }}
                    className="h-4 w-4 accent-[#6D4AA8]"
                  />
                  <span lang={item.value} dir={item.value === 'ar' ? 'rtl' : 'ltr'}>{item.label}</span>
                </label>
              ))}
            </div>
          </section>
        )}

        {/* ============ CHANGE PASSWORD ============ */}
        {selectedModule === 'changePassword' && (
          <section className={`${cardCls} p-4 sm:p-6`}>
            <div className="mb-5 flex items-center gap-3 border-b border-[#E9E4F2] pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-600 ring-1 ring-rose-200">
                <KeyRound className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-bold text-[#1F1B2E]">{t('changePassword')}</h2>
            </div>
            <form onSubmit={handlePasswordSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                {[['oldPassword', t('currentPassword')], ['newPassword', t('newPassword')], ['confirmPassword', t('confirmPassword')]].map(([field, label]) => (
                  <div key={field}>
                    <label className={labelCls}>{label}</label>
                    <input type="password" value={passwords[field]} onChange={(e) => setPasswords({ ...passwords, [field]: e.target.value })} required minLength={field === 'oldPassword' ? undefined : 8} className={inputCls} />
                  </div>
                ))}
              </div>
              <div className="flex justify-end border-t border-[#E9E4F2] pt-4">
                <button type="submit" disabled={saving}
                  className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-[#6D4AA8] px-6 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] disabled:opacity-50">
                  {saving ? t('saving') : t('savePassword')}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ============ LOGIN DEVICES ============ */}
        {selectedModule === 'loginDevices' && (
          <section className={`${cardCls} p-4 sm:p-6`}>
            <div className="mb-5 flex items-center gap-3 border-b border-[#E9E4F2] pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <Monitor className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#1F1B2E]">{t('loginDevices')}</h2>
                <p className="text-sm font-medium text-[#6E6782]">{t('activeSessionsDesc')}</p>
              </div>
            </div>
            <div className="overflow-hidden rounded-xl border border-[#E9E4F2]">
              <table className="qa-table w-full text-left">
                <thead className="bg-[#F3EFFA]">
                  <tr>
                    <th className={thCls}>{t('device')}</th>
                    <th className={thCls}>{t('ipAddress')}</th>
                    <th className={thCls}>{t('lastActive')}</th>
                    <th className={thCls}>{t('status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E4F2] bg-white">
                  {loginDevices.length > 0 ? loginDevices.map((device) => (
                    <tr key={device._id || device.deviceId} className="transition hover:bg-[#F3EFFA]/60">
                      <td className="px-4 py-3 text-base font-semibold text-[#1F1B2E]">{device.deviceName || 'Unknown Device'}</td>
                      <td className={tdCls}>{device.ipAddress || '-'}</td>
                      <td className={tdCls}>{device.lastActive ? new Date(device.lastActive).toLocaleString() : '-'}</td>
                      <td className={tdCls}>
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-bold ring-1 ${device.sessionRevoked ? 'bg-[#F7F5FA] text-[#6E6782] ring-[#E9E4F2]' : 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]'}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${device.sessionRevoked ? 'bg-[#6E6782]' : 'bg-[#6D4AA8]'}`} /> {device.sessionRevoked ? t('revoked') : t('active')}
                        </span>
                      </td>
                    </tr>
                  )) : (
                    <tr><td colSpan="4" className="px-4 py-10 text-center text-base font-medium text-[#6E6782]">{t('noActiveSessions')}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ============ PAYMENT ACCOUNTS ============ */}
        {selectedModule === 'paymentAccounts' && (
          <section className={`${cardCls} p-4 sm:p-6`}>
            <div className="mb-5 flex items-center justify-between gap-3 border-b border-[#E9E4F2] pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                  <CreditCard className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#1F1B2E]">{t('paymentAccounts')}</h2>
                  <p className="text-sm font-medium text-[#6E6782]">{t('paymentAccountsDesc')}</p>
                </div>
              </div>
              <button
                onClick={() => { setEditingAccount(null); setNewAccount({ name: '', currency: 'USD', branch: '', accountNumber: '', openingBalance: '0', isActive: true }); setPaymentAccountModal(true); }}
                className="inline-flex min-h-[52px] items-center gap-2 rounded-xl bg-[#6D4AA8] px-5 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E]"
              >
                <Plus className="h-4 w-4" /> {t('createAccount')}
              </button>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#E9E4F2]">
              <table className="qa-table w-full text-left">
                <thead className="bg-[#F3EFFA]">
                  <tr>
                    <th className={thCls}>{t('accountNameLabel')}</th>
                    <th className={thCls}>{t('accountCurrencyLabel')}</th>
                    <th className={thCls}>{t('accountBranchLabel')}</th>
                    <th className={thCls}>{t('accountNumberLabel')}</th>
                    <th className={`${thCls} text-right`}>{t('openingBalanceLabel')}</th>
                    <th className={thCls}>{t('activeLabel')}</th>
                    <th className={`${thCls} text-right`}>{t('accountTableActions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E4F2] bg-white">
                  {paymentAccounts.length > 0 ? paymentAccounts.map((acc) => (
                    <tr key={acc._id} className="group transition hover:bg-[#F3EFFA]/60">
                      <td className="px-4 py-3 text-base font-semibold text-[#1F1B2E]">{acc.name}</td>
                      <td className="px-4 py-3 font-mono text-sm font-medium text-[#6E6782]">{acc.currency}</td>
                      <td className={tdCls}>{acc.branch || '—'}</td>
                      <td className={tdCls}>{acc.accountNumber || '—'}</td>
                      <td className="px-4 py-3 text-right text-base font-bold text-[#1F1B2E]">{money(Number(acc.openingBalance))}</td>
                      <td className={tdCls}>
                        <button onClick={() => togglePaymentAccount(acc._id, acc.isActive)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-bold ring-1 ${
                            acc.isActive ? 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]' : 'bg-rose-100 text-rose-800 ring-rose-300'
                          }`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${acc.isActive ? 'bg-[#6D4AA8]' : 'bg-rose-600'}`} />
                          {acc.isActive ? t('activeLabel') : t('inactiveLabel')}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button onClick={() => editPaymentAccount(acc)} className="rounded-lg bg-[#F3EFFA] p-2 text-[#6D4AA8] transition hover:bg-[#EDE7F8]" title={t('editAccount')}>
                            <Edit className="h-4 w-4" />
                          </button>
                          <button onClick={() => deletePaymentAccount(acc._id)} className="rounded-lg bg-rose-100 p-2 text-rose-700 transition hover:bg-rose-200" title={t('delete')}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )) : (
                    <tr><td colSpan="7" className="px-4 py-10 text-center text-base font-medium text-[#6E6782]">{t('noPaymentAccounts')}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ============ PAYMENT ACCOUNT MODAL ============ */}
        {paymentAccountModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E9E4F2] bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E9E4F2] bg-[#6D4AA8] px-6 py-4 text-white">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/30">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold">{editingAccount ? t('editAccount') : t('createAccount')}</h3>
                </div>
                <button type="button" onClick={() => setPaymentAccountModal(false)} className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/15">
                  <Plus className="h-5 w-5 rotate-45" />
                </button>
              </div>
              <div className="space-y-4 p-6">
                <div>
                  <label className={labelCls}>{t('accountNameLabel')}</label>
                  <input value={newAccount.name} onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })} className={inputCls} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelCls}>{t('currency')}</label>
                    <select value={newAccount.currency} onChange={(e) => setNewAccount({ ...newAccount, currency: e.target.value })} className={inputCls}>
                      <option value="USD">USD</option>
                      <option value="SLSH">SLSH</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>{t('branch')}</label>
                    <input value={newAccount.branch} onChange={(e) => setNewAccount({ ...newAccount, branch: e.target.value })} placeholder="Main" className={inputCls} />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>{t('accountNumber')}</label>
                  <input value={newAccount.accountNumber} onChange={(e) => setNewAccount({ ...newAccount, accountNumber: e.target.value })} className={inputCls} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelCls}>{t('openingBalance')}</label>
                    <input type="number" step="0.01" value={newAccount.openingBalance} onChange={(e) => setNewAccount({ ...newAccount, openingBalance: e.target.value })} className={inputCls} />
                  </div>
                  <div className="flex items-end gap-2">
                    <label className="text-sm font-bold uppercase tracking-wide text-[#1F1B2E]">{t('isActive')}</label>
                    <button onClick={() => setNewAccount({ ...newAccount, isActive: !newAccount.isActive })}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 transition-colors ${newAccount.isActive ? 'border-[#6D4AA8] bg-[#6D4AA8]' : 'border-[#E9E4F2] bg-[#F3EFFA]'}`}>
                      <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow ring-0 ring-white transition-transform ${newAccount.isActive ? 'translate-x-7' : 'translate-x-1'}`} />
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2.5 border-t border-[#E9E4F2] bg-[#F7F5FA] px-6 py-4">
                <button onClick={() => setPaymentAccountModal(false)}
                  className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8]">
                  {t('cancelPayment')}
                </button>
                <button onClick={savePaymentAccount}
                  className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-[#6D4AA8] px-6 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E]">
                  {t('savePaymentAccount')}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );ho
};

export default SettingsPage;