import React, { useState, useRef, useEffect } from 'react';
import { GraduationCap, Upload, X, User, FileText, Save, Loader2, CheckCircle2, Building } from 'lucide-react';
import { toast } from 'react-hot-toast';
import useTeachersStore from '../../store/teachersStore';
import useClassesStore from '../../store/classesStore';
import axios from '../../config/axios';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const CREATE_TOAST_ID = 'teacher-create-form';

const cardCls = 'rounded-2xl border border-emerald-200 bg-white shadow-sm shadow-emerald-900/10';
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900';
const inputCls =
  'w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-4 py-2.5 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25';

const CreateTeachers = ({ onClose }) => {
  const { t, language } = useTeacherLanguage();
  const { createTeacher } = useTeachersStore();
  const { classes, fetchClasses } = useClassesStore();
  const [formData, setFormData] = useState({ name: '', number: '', email: '', subject: '', branch_id: '' });
  const [assignedClasses, setAssignedClasses] = useState([]);
  const [profilePicture, setProfilePicture] = useState(null);
  const [certificate, setCertificate] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [branches, setBranches] = useState([]);

  const profileInputRef = useRef(null);
  const certInputRef = useRef(null);

  useEffect(() => { fetchClasses(); }, [fetchClasses]);

  useEffect(() => {
    axios.get('/v1/school/branches')
      .then(res => setBranches(res.data.branches || []))
      .catch(() => setBranches([]));
  }, []);

  const handleClassToggle = (classId) => {
    setAssignedClasses((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e, type) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (type === 'profile') {
        setProfilePicture(reader.result);
        setPreviewImage(reader.result);
      } else {
        setCertificate(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.number || !formData.email || !formData.subject) {
      toast.error(t('teacherRequiredFields'));
      return;
    }
    setIsSubmitting(true);
    try {
      toast.loading(t('teacherCreating'), { id: CREATE_TOAST_ID });
      const teacherPayload = {
        ...formData,
        assignedClasses,
        profilePicture,
        certificate,
        branch_id: formData.branch_id || null,
      };
      await createTeacher(teacherPayload);
      toast.dismiss(CREATE_TOAST_ID);
      toast.success(t('teacherCreatedSuccess'));
      onClose?.();
    } catch (error) {
      console.error('Error while creating teacher:', error);
      toast.dismiss(CREATE_TOAST_ID);
      toast.error(apiErr(error, t('teacherCreateError')));
    } finally {
      setIsSubmitting(false);
    }
  };

  const removeFile = (type) => {
    if (type === 'profile') {
      setProfilePicture(null);
      setPreviewImage(null);
      if (profileInputRef.current) profileInputRef.current.value = '';
    } else {
      setCertificate(null);
      if (certInputRef.current) certInputRef.current.value = '';
    }
  };

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white">
      <div className="mx-auto w-full max-w-4xl px-3 py-6 sm:px-6">
        <div className={`${cardCls} overflow-hidden`}>

          {/* ============ HEADER ============ */}
          <div className="relative flex items-center justify-between gap-3 border-b border-emerald-200 bg-gradient-to-r from-emerald-600 via-emerald-700 to-emerald-800 px-6 py-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/30">
                <GraduationCap className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold tracking-tight text-white">{t('addNewTeacher')}</h2>
                <p className="text-xs font-medium text-emerald-100">{t('teacherFormSubtitle')}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="rounded-xl bg-white/10 p-2 text-white transition hover:bg-white/20"
              title={t('closeLabel')}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6 p-6">

            {/* ============ BASIC INFO ============ */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-5">
              <div className="mb-4 flex items-center gap-2 border-b border-emerald-200 pb-3">
                <span className="h-2 w-2 rounded-full bg-emerald-600" />
                <h3 className="text-xs font-bold uppercase tracking-wide text-emerald-950">{t('teacherBasicInfo')}</h3>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className={labelCls}>{t('fullName')} <span className="text-rose-600">*</span></label>
                  <input type="text" name="name" value={formData.name} onChange={handleChange} className={inputCls} required />
                </div>
                <div>
                  <label className={labelCls}>{t('teacherNumber')} <span className="text-rose-600">*</span></label>
                  <input type="text" name="number" value={formData.number} onChange={handleChange} className={inputCls} required />
                </div>
                <div>
                  <label className={labelCls}>{t('emailLabel')} <span className="text-rose-600">*</span></label>
                  <input type="email" name="email" value={formData.email} onChange={handleChange} className={inputCls} required />
                </div>
                <div>
                  <label className={labelCls}>{t('subjectLabel')} <span className="text-rose-600">*</span></label>
                  <input type="text" name="subject" value={formData.subject} onChange={handleChange} className={inputCls} required />
                </div>
              </div>

              <div className="mb-2">
                <label className={labelCls}>{t('classBranch')}</label>
                <select
                  name="branch_id"
                  value={formData.branch_id}
                  onChange={handleChange}
                  className={inputCls}
                >
                  <option value="">{t('classBranchUnassigned')}</option>
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs font-medium text-emerald-700">{t('classBranchHelp')}</p>
              </div>
            </div>

            {/* ============ CLASSES ============ */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-5">
              <div className="mb-3 flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wide text-emerald-950">{t('selectedClasses')}</label>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900 ring-1 ring-emerald-300">
                  {t('teacherSelectedCount', { count: assignedClasses.length })}
                </span>
              </div>
              <div className="grid max-h-56 grid-cols-1 gap-2 overflow-y-auto rounded-xl border border-emerald-300 bg-white p-3 sm:grid-cols-2">
                {classes.length > 0 ? classes.map((cls) => {
                  const isSelected = assignedClasses.includes(cls._id);
                  return (
                    <button
                      key={cls._id}
                      type="button"
                      onClick={() => handleClassToggle(cls._id)}
                      className={`flex items-start gap-3 rounded-lg border p-3 text-left transition ${
                        isSelected
                          ? 'border-emerald-500 bg-emerald-100 text-emerald-950 ring-1 ring-emerald-500/30'
                          : 'border-emerald-200 bg-emerald-50/30 text-emerald-900 hover:border-emerald-300 hover:bg-emerald-50'
                      }`}
                    >
                      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${
                        isSelected ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-emerald-300 bg-white'
                      }`}>
                        {isSelected && <CheckCircle2 className="h-3.5 w-3.5" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-bold">{cls.name}</span>
                        {cls.level && <span className="block text-xs font-medium text-emerald-700">{cls.level}</span>}
                      </span>
                    </button>
                  );
                }) : (
                  <div className="col-span-full rounded-lg border border-dashed border-emerald-300 px-4 py-6 text-center text-sm font-medium text-emerald-800">
                    {t('noClassesAvailable')}
                  </div>
                )}
              </div>
            </div>

            {/* ============ UPLOADS ============ */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

              {/* Profile picture */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-5">
                <label className={labelCls}>{t('teacherPicture')}</label>
                <div className="flex items-center gap-4">
                  <div className="relative">
                    {previewImage ? (
                      <div className="relative">
                        <img
                          src={previewImage}
                          alt={t('teacherPicture')}
                          className="h-20 w-20 rounded-full border-4 border-white object-cover shadow-md ring-1 ring-emerald-200"
                        />
                        <button
                          type="button"
                          onClick={() => removeFile('profile')}
                          className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-white shadow-md transition hover:bg-rose-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-dashed border-emerald-300 bg-emerald-100">
                        <User className="h-9 w-9 text-emerald-600" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <input
                      type="file" ref={profileInputRef} accept="image/*"
                      onChange={(e) => handleFileChange(e, 'profile')}
                      className="hidden" id="profilePicture"
                    />
                    <label
                      htmlFor="profilePicture"
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"
                    >
                      <Upload className="h-4 w-4" /> {profilePicture ? t('changePicture') : t('uploadPicture')}
                    </label>
                    <p className="mt-2 text-xs font-medium text-emerald-700">{t('teacherUploadHint')}</p>
                  </div>
                </div>
              </div>

              {/* Certificate */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-5">
                <label className={labelCls}>{t('certificateLabel')}</label>
                <div className="flex items-center gap-4">
                  <div className="relative">
                    {certificate ? (
                      <div className="relative">
                        <div className="flex h-20 w-20 items-center justify-center rounded-xl border-2 border-emerald-300 bg-emerald-100">
                          <FileText className="h-9 w-9 text-emerald-700" />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFile('certificate')}
                          className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-white shadow-md transition hover:bg-rose-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-100">
                        <FileText className="h-9 w-9 text-emerald-600" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <input
                      type="file" ref={certInputRef} accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(e) => handleFileChange(e, 'certificate')}
                      className="hidden" id="certificate"
                    />
                    <label
                      htmlFor="certificate"
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"
                    >
                      <Upload className="h-4 w-4" /> {certificate ? t('changeCertificate') : t('uploadCertificate')}
                    </label>
                    <p className="mt-2 text-xs font-medium text-emerald-700">PDF, JPG (Ugu badnaan 10MB)</p>
                  </div>
                </div>
              </div>
            </div>

            {/* ============ FOOTER ============ */}
            <div className="flex justify-end gap-2.5 border-t border-emerald-200 pt-5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-emerald-300 px-5 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900 disabled:from-emerald-300 disabled:to-emerald-300"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('registering')}
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    {t('saveTeacher')}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default CreateTeachers;
