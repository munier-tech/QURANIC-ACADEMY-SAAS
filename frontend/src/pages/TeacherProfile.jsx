import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Camera, Loader2 } from 'lucide-react';
import useAuthStore from '../store/authStore';
import { useTeacherLanguage } from '../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const inputCls =
  'mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-100';

const TeacherProfile = () => {
  const { user, changePassword, updateOwnProfile } = useAuthStore();
  const { language, setLanguage, t } = useTeacherLanguage();

  const [profile, setProfile] = useState({
    fullName: '', username: '', email: '', phone: '', gender: '', preferredLanguage: 'en', profilePicture: '',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  const [passwords, setPasswords] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  useEffect(() => {
    if (!user) return;
    setProfile({
      fullName: user.fullName || '',
      username: user.username || '',
      email: user.email || '',
      phone: user.phone || '',
      gender: user.gender || '',
      preferredLanguage: language || user.preferredLanguage || 'en',
      profilePicture: user.profilePicture || '',
    });
  }, [user]);

  const onProfileChange = (field) => (event) => {
    setProfileError('');
    setProfileSuccess('');
    setProfile((current) => ({ ...current, [field]: event.target.value }));
  };

  const onProfileImageChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setProfile((current) => ({ ...current, profilePicture: reader.result }));
    reader.readAsDataURL(file);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileError('');
    setProfileSuccess('');
    if (!profile.username.trim() || !profile.email.trim()) {
      setProfileError(t('username') + ' / ' + t('email') + ' *');
      return;
    }
    if (user?.role === 'teacher' && !profile.phone.trim()) {
      setProfileError(t('phone') + ' *');
      return;
    }

    setProfileSaving(true);
    try {
      const hasNewImage =
        typeof profile.profilePicture === 'string' && profile.profilePicture.startsWith('data:image/');
      const result = await updateOwnProfile({
        fullName: profile.fullName.trim(),
        username: profile.username.trim(),
        email: profile.email.trim(),
        phone: profile.phone.trim(),
        gender: profile.gender,
        preferredLanguage: profile.preferredLanguage || 'en',
        profilePicture: hasNewImage ? profile.profilePicture : undefined,
      });
      if (result.success) {
        setLanguage(profile.preferredLanguage || language);
        setProfileSuccess('profileSavedNotice');
      } else {
        setProfileError(result.message || t('errorOccurred'));
      }
    } catch (error) {
      setProfileError(apiErr(error, t('errorOccurred')));
    } finally {
      setProfileSaving(false);
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordError(t('passwordMismatch'));
      return;
    }
    if (passwords.oldPassword === passwords.newPassword) {
      setPasswordError(t('passwordMustDiffer'));
      return;
    }
    if (passwords.newPassword.length < 8) {
      setPasswordError(t('passwordTooShort'));
      return;
    }

    setPasswordSaving(true);
    try {
      const result = await changePassword({
        oldPassword: passwords.oldPassword,
        newPassword: passwords.newPassword,
      });
      if (result.success) {
        setPasswords({ oldPassword: '', newPassword: '', confirmPassword: '' });
        setPasswordSuccess(t('passwordSavedNotice'));
      } else {
        setPasswordError(result.message || t('passwordUpdateError'));
      }
    } catch (error) {
        setPasswordError(apiErr(error, t('passwordUpdateError')));
    } finally {
      setPasswordSaving(false);
    }
  };

  const avatar =
    profile.profilePicture && profile.profilePicture !== 'lama keenin sawir'
      ? profile.profilePicture
      : `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.fullName || profile.username || 'User')}&background=random`;

  return (
    <div className="w-full space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('profile')}</h1>
          <p className="mt-1 text-sm text-slate-600">{t('profileDescription')}</p>
        </div>
        <Link to="/teacher/dashboard" className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          {t('returnPanel')}
        </Link>
      </header>

      <form onSubmit={saveProfile} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-7">
        <div className="mb-6 flex items-center gap-4">
          <div className="relative">
            <img src={avatar} alt={t('profilePicture')} className="h-20 w-20 rounded-full object-cover shadow-md ring-4 ring-white" />
            <label className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-emerald-600 text-white shadow-md ring-2 ring-white transition hover:bg-emerald-700">
              <Camera className="h-4 w-4" />
              <input type="file" accept="image/*" className="hidden" onChange={onProfileImageChange} />
            </label>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">{profile.fullName || profile.username}</p>
            <p className="text-xs text-slate-500">{profile.email}</p>
          </div>
        </div>

        {profileError && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800" role="alert">{profileError}</p>}
        {profileSuccess && <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800" role="status">{t(profileSuccess)}</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-slate-700">
            {t('fullNameLabel')}
            <input type="text" value={profile.fullName} onChange={onProfileChange('fullName')} className={inputCls} />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t('username')}
            <input type="text" value={profile.username} onChange={onProfileChange('username')} className={inputCls} required />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t('email')}
            <input type="email" value={profile.email} onChange={onProfileChange('email')} className={inputCls} required />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t('phone')}
            <input type="tel" value={profile.phone} onChange={onProfileChange('phone')} className={inputCls} required={user?.role === 'teacher'} />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t('gender')}
            <select value={profile.gender} onChange={onProfileChange('gender')} className={inputCls}>
              <option value="">-</option>
              <option value="male">{t('male')}</option>
              <option value="female">{t('female')}</option>
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t('preferredLanguage')}
            <select value={profile.preferredLanguage} onChange={onProfileChange('preferredLanguage')} className={inputCls}>
              <option value="en">English</option>
              <option value="so">Soomaali</option>
              <option value="ar">العربية</option>
            </select>
          </label>
        </div>

        <button type="submit" disabled={profileSaving} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">
          {profileSaving && <Loader2 className="h-4 w-4 animate-spin" />}
          {profileSaving ? t('saving') : t('saveChanges')}
        </button>
      </form>

      <form id="password" onSubmit={savePassword} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-7">
        <h2 className="mb-5 flex items-center gap-2 text-lg font-bold text-slate-900">
          <KeyRound className="h-5 w-5 text-emerald-600" aria-hidden="true" />
          {t('changePassword')}
        </h2>
        {passwordError && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800" role="alert">{passwordError}</p>}
        {passwordSuccess && <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800" role="status">{passwordSuccess}</p>}
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ['oldPassword', t('currentPassword'), 'current-password'],
            ['newPassword', t('newPassword'), 'new-password'],
            ['confirmPassword', t('confirmPassword'), 'new-password'],
          ].map(([field, label, autocomplete]) => (
            <label key={field} className="text-sm font-semibold text-slate-700">
              {label}
              <input
                type="password"
                autoComplete={autocomplete}
                minLength={field === 'oldPassword' ? undefined : 8}
                required
                value={passwords[field]}
                onChange={(event) => {
                  setPasswordError('');
                  setPasswordSuccess('');
                  setPasswords((current) => ({ ...current, [field]: event.target.value }));
                }}
                className={inputCls}
              />
            </label>
          ))}
        </div>
        <button type="submit" disabled={passwordSaving} className="mt-5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">
          {passwordSaving ? t('saving') : t('savePassword')}
        </button>
      </form>
    </div>
  );
};

export default TeacherProfile;
