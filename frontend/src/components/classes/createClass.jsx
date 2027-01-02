import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiSave } from 'react-icons/fi';
import axios from '../../config/axios';
import useClassesStore from '../../store/classesStore';
import { toast } from 'react-hot-toast';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const CREATE_TOAST_ID = 'store-class-create'; // same id the store uses, so one toast

const CreateClass = () => {
  const { createClass } = useClassesStore();
  const { t, language } = useTeacherLanguage();
  const navigate = useNavigate();
  
  const [formData, setFormData] = useState({
    name: '',
    level: '',
    shift: '',
    branch_id: ''
  });
  
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [branches, setBranches] = useState([]);

  useEffect(() => {
    axios.get('/v1/school/branches', { params: { page: 1, page_size: 100 } })
      .then((res) => {
        const body = res.data;
        setBranches(Array.isArray(body?.data) ? body.data : (body?.branches || []));
      })
      .catch(() => setBranches([]));
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear error when user types
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = t('classNameRequired');
    if (!formData.level.trim()) newErrors.level = t('classLevelRequired');
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;
    
    setIsSubmitting(true);
    
    try {
      toast.loading(t('classRegistering'), { id: CREATE_TOAST_ID });
      const result = await createClass({ ...formData, shift: formData.shift || null, branch_id: formData.branch_id || null });
      toast.dismiss(CREATE_TOAST_ID);
      if (result.success) {
        navigate('/getAll');
      }
    } catch (error) {
      toast.dismiss(CREATE_TOAST_ID);
      toast.error(apiErr(error, t('classCreateError')));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="container mx-auto px-4 py-8 max-w-2xl">
      <div className="flex items-center mb-6">
        <button
          onClick={() => navigate('/classes')}
          className="flex items-center text-emerald-600 hover:text-emerald-800 mr-4"
        >
          <FiArrowLeft className="mr-1" />
          {t('classBack')}
        </button>
        <h1 className="text-2xl font-bold text-gray-800">{t('classCreateTitle')}</h1>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
        <form onSubmit={handleSubmit}>
          <div className="mb-6">
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
              {t('className')} <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              className={`w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                errors.name ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder={t('classNamePlaceholder')}
            />
            {errors.name && <p className="mt-1 text-sm text-red-500">{errors.name}</p>}
          </div>

          <div className="mb-6">
            <label htmlFor="level" className="block text-sm font-medium text-gray-700 mb-2">
              {t('classLevel')} <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="level"
              name="level"
              value={formData.level}
              onChange={handleChange}
              className={`w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                errors.level ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder={t('classLevelPlaceholder')}
            />
            {errors.level && <p className="mt-1 text-sm text-red-500">{errors.level}</p>}
          </div>

          <div className="mb-6">
            <label htmlFor="shift" className="block text-sm font-medium text-gray-700 mb-2">
              {t('classShift')}
            </label>
            <select
              id="shift"
              name="shift"
              value={formData.shift}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">{t('classShiftUnassigned')}</option>
              <option value="gelin-hore">{t('classShiftMorning')}</option>
              <option value="gelin-dambe">{t('classShiftAfternoon')}</option>
              <option value="habeen">{t('classShiftEvening')}</option>
            </select>
            <p className="mt-1 text-xs text-gray-500">{t('classShiftHelp')}</p>
          </div>

          <div className="mb-6">
            <label htmlFor="branch_id" className="block text-sm font-medium text-gray-700 mb-2">
              {t('classBranch')}
            </label>
            <select
              id="branch_id"
              name="branch_id"
              value={formData.branch_id}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">{t('classBranchUnassigned')}</option>
              {branches.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">{t('classBranchHelp')}</p>
          </div>

          <div className="flex justify-end space-x-4 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={() => navigate('/getAll')}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              {t('classCancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center px-4 py-2 bg-emerald-600 text-white rounded-md text-sm font-medium hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
            >
              <FiSave className="mr-2" />
              {isSubmitting ? t('classCreating') : t('classCreate')}
            </button>
          </div>
        </form>
      </div>

      <div className="mt-6 bg-emerald-50 border-l-4 border-emerald-500 p-4 rounded-lg">
        <div className="flex">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-emerald-500" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-emerald-700">{t('classCreateTips')}</h3>
            <div className="mt-2 text-sm text-emerald-700">
              <ul className="list-disc pl-5 space-y-1">
                <li>{t('classNameUnique')}</li>
                <li>{t('classLevelExample')}</li>
                <li>{t('classShiftOptional')}</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateClass;
