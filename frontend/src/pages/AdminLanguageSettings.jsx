import { useEffect, useState } from 'react';
import axios from '../config/axios';
import { supportedTeacherLanguages, useTeacherLanguage } from '../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const AdminLanguageSettings = () => {
  const { t, language, setLanguage } = useTeacherLanguage();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    axios.get('/settings/language')
      .then(({ data }) => {
        if (active) setLanguage(data.defaultLanguage || 'so');
      })
      .catch((requestError) => {
        if (active) setError(apiErr(requestError, t('loadError')));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const { data } = await axios.put('/settings/language', { defaultLanguage: language });
      setLanguage(data.defaultLanguage);
      setMessage(t('languageUpdated'));
    } catch (requestError) {
      setError(apiErr(requestError, t('languageSwitchError')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mx-auto max-w-3xl rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
      <h1 className="text-2xl font-bold text-slate-900">{t('teacherLanguageSettings')}</h1>
      <p className="mt-2 text-sm text-slate-600">
        {t('defaultLanguageDesc')}
      </p>
      {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}
      {message && <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700" role="status">{message}</p>}
      <form onSubmit={save} className="mt-5">
        <label className="block text-sm font-semibold text-slate-700">
          {t('defaultLanguageLabel')}
          <select
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            disabled={loading || saving}
            className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"
          >
            {supportedTeacherLanguages.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <button type="submit" disabled={loading || saving} className="mt-5 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
          {saving ? t('saving') : t('saveSettings')}
        </button>
      </form>
    </section>
  );
};

export default AdminLanguageSettings;
