import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Users, GraduationCap, BookOpen, RefreshCw, Activity, Clock,
  UserPlus, BookMarked, X, Camera, ArrowUpRight,
  ClipboardList, AlertTriangle, CalendarDays, Wallet, CheckCircle2, UserX, Percent,
  ChevronRight, AlertCircle,
} from 'lucide-react';
import useAuthStore from '../store/authStore';
import axios from '../config/axios';
import useStudentsStore from '../store/studentsStore';
import useTeachersStore from '../store/teachersStore';
import useClassesStore from '../store/classesStore';
import useDashboardStore, { SHIFT_OPTIONS } from '../store/dashboardStore';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
import { useTeacherLanguage } from '../context/TeacherLanguageContext';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.15 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

/* Colour system — each box gets its own tone */
const TONES = {
  emerald: { grad: 'from-emerald-500 to-teal-600', glow: 'shadow-emerald-500/40', soft: 'bg-emerald-50 text-emerald-700', ring: 'ring-emerald-200' },
  gold:    { grad: 'from-amber-400 to-amber-600',  glow: 'shadow-amber-500/40',  soft: 'bg-amber-50 text-amber-800',       ring: 'ring-amber-200' },
  teal:    { grad: 'from-teal-500 to-cyan-700',    glow: 'shadow-teal-500/40',   soft: 'bg-teal-50 text-teal-700',         ring: 'ring-teal-200' },
  sky:     { grad: 'from-sky-500 to-blue-700',     glow: 'shadow-sky-500/40',    soft: 'bg-sky-50 text-sky-700',           ring: 'ring-sky-200' },
  rose:    { grad: 'from-rose-500 to-pink-600',    glow: 'shadow-rose-500/40',   soft: 'bg-rose-50 text-rose-700',         ring: 'ring-rose-200' },
  violet:  { grad: 'from-violet-500 to-purple-700', glow: 'shadow-violet-500/40', soft: 'bg-violet-50 text-violet-700',     ring: 'ring-violet-200' },
  indigo:  { grad: 'from-indigo-500 to-violet-700', glow: 'shadow-indigo-500/40', soft: 'bg-indigo-50 text-indigo-700',     ring: 'ring-indigo-200' },
  fuchsia: { grad: 'from-fuchsia-500 to-pink-700', glow: 'shadow-fuchsia-500/40', soft: 'bg-fuchsia-50 text-fuchsia-700',  ring: 'ring-fuchsia-200' },
};

const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='0.28' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const getRecordDate = (record) => {
  const value = record?.updatedAt || record?.createdAt;
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatRelativeTime = (date) => {
  if (!date) return 'Hadda';
  const diffMinutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (diffMinutes < 1) return 'Hadda';
  if (diffMinutes < 60) return `${diffMinutes}m kahor`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h kahor`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d kahor`;
  return date.toLocaleDateString('so-SO', { day: 'numeric', month: 'short', year: 'numeric' });
};

const getClassName = (studentClass) => {
  if (!studentClass) return 'Fasal lama xirin';
  if (typeof studentClass === 'string') return 'Fasal la xirey';
  return [studentClass.name, studentClass.level].filter(Boolean).join(' - ') || 'Fasal la xirey';
};

const buildRecentActivities = ({ students, teachers, classes }) => {
  const studentActivities = students.map((student) => {
    const date = getRecordDate(student);
    return {
      id: `student-${student._id || student.studentId || student.fullname}`,
      icon: Users,
      title: 'Arday Cusub oo Diiwaan Gashay',
      description: `${student.fullname || 'Arday cusub'} - ${getClassName(student.class)}`,
      time: formatRelativeTime(date),
      date,
      color: 'emerald',
    };
  });

  const teacherActivities = teachers.map((teacher) => {
    const date = getRecordDate(teacher);
    const wasUpdated = teacher.updatedAt && teacher.createdAt && teacher.updatedAt !== teacher.createdAt;
    return {
      id: `teacher-${teacher._id || teacher.email || teacher.name}`,
      icon: GraduationCap,
      title: wasUpdated ? 'Baraha Profile-ka la Cusboonaysiiyay' : 'Bare Cusub oo la Diiwaan Galiyay',
      description: `${teacher.name || 'Bare'}${teacher.subject ? ` - ${teacher.subject}` : ''}`,
      time: formatRelativeTime(date),
      date,
      color: 'gold',
    };
  });

  const classActivities = classes.map((cls) => {
    const date = getRecordDate(cls);
    const teacherName = cls.teacher?.name || cls.teacher?.fullname;
    return {
      id: `class-${cls._id || cls.name}`,
      icon: BookOpen,
      title: 'Fasalka Cusub la Abuuro',
      description: `${cls.name || 'Fasal'}${cls.level ? ` - ${cls.level}` : ''}${teacherName ? ` (${teacherName})` : ''}`,
      time: formatRelativeTime(date),
      date,
      color: 'teal',
    };
  });

  return [...studentActivities, ...teacherActivities, ...classActivities]
    .filter((a) => a.date)
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 4);
};

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */
const QuickActionCard = ({ title, description, icon: Icon, color, onClick }) => {
  const t = TONES[color] || TONES.emerald;
  return (
    <motion.button
      variants={itemVariants}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className="group relative w-full overflow-hidden rounded-2xl border border-[#E9E4F2] bg-white p-4 text-left transition hover:border-[#6D4AA8]/40 hover:shadow-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/20"
    >
      <div className="flex items-center gap-4">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110 ${t.grad} ${t.glow}`}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-[#1F1B2E]">{title}</h3>
          <p className="text-sm text-[#6E6782]">{description}</p>
        </div>
        <ArrowUpRight className="h-5 w-5 shrink-0 text-[#B8B1C7] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#6D4AA8]" />
      </div>
    </motion.button>
  );
};

const RecentActivityItem = ({ icon: Icon, title, description, time, color, isLast }) => {
  const t = TONES[color] || TONES.emerald;
  return (
    <motion.div variants={itemVariants} className="relative flex gap-4 pb-5">
      {!isLast && <span className="absolute left-5 top-11 h-[calc(100%-2.25rem)] w-px border-l-2 border-dashed border-[#E9E4F2]" />}
      <span className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md ${t.grad} ${t.glow}`}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1 rounded-2xl border border-[#E9E4F2] bg-white px-4 py-3 transition hover:border-[#6D4AA8]/30 hover:shadow-sm">
        <p className="text-sm font-bold text-[#1F1B2E]">{title}</p>
        <p className="break-words text-xs text-[#6E6782]">{description}</p>
        <p className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${t.soft}`}>
          <Clock className="h-3 w-3" />
          {time}
        </p>
      </div>
    </motion.div>
  );
};

/* ------------------------------------------------------------------ */
/* Modal building blocks                                               */
/* ------------------------------------------------------------------ */

const inputCls =
  'w-full rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition ' +
  'placeholder:font-normal placeholder:text-[#B8B1C7] focus:border-[#6D4AA8] focus:bg-white focus:ring-4 focus:ring-[#6D4AA8]/15';

const Field = ({ label, children }) => (
  <div>
    <label className="mb-1.5 block text-sm font-semibold text-[#1F1B2E]">{label}</label>
    {children}
  </div>
);

const ModalShell = ({ title, subtitle, icon: Icon, tone = 'emerald', onClose, children }) => {
  const t = TONES[tone] || TONES.emerald;
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F1B2E]/50 p-0 backdrop-blur-md sm:items-center sm:p-4"
    >
      <motion.div
        initial={{ scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 20 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
        className="max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className={`sticky top-0 z-10 flex items-center justify-between gap-3 overflow-hidden bg-gradient-to-br px-6 py-5 ${t.grad}`}>
          <div className="relative flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 text-white ring-1 ring-white/30">
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-lg font-bold text-white">{title}</h3>
              <p className="text-xs text-white/85">{subtitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="relative rounded-xl bg-white/15 p-2 text-white transition hover:bg-white/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
};

const FormActions = ({ onClose, isLoading, label, loadingLabel }) => (
  <div className="flex justify-end gap-3 pt-3">
    <button
      type="button"
      onClick={onClose}
      className="min-h-12 rounded-xl border border-[#E9E4F2] bg-white px-5 text-sm font-bold text-[#1F1B2E] transition hover:bg-[#F3EFFA]"
    >
      Jooji
    </button>
    <button
      type="submit"
      disabled={isLoading}
      className="min-h-12 rounded-xl bg-[#6D4AA8] px-6 text-sm font-bold text-white shadow-md transition hover:bg-[#5A3C8E] disabled:cursor-not-allowed disabled:opacity-50"
    >
      {isLoading ? loadingLabel : label}
    </button>
  </div>
);

const ImagePicker = ({ id, label, previewImage, onChange }) => (
  <Field label={label}>
    <div className="flex items-center gap-4 rounded-2xl border-2 border-dashed border-[#E9E4F2] bg-[#F7F5FA] p-3">
      <div className="relative shrink-0">
        {previewImage ? (
          <img src={previewImage} alt="Preview" className="h-16 w-16 rounded-full object-cover ring-4 ring-white" />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#EDE7F8] text-[#6D4AA8]">
            <UserPlus className="h-6 w-6" />
          </div>
        )}
        <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#6D4AA8] text-white ring-2 ring-white">
          <Camera className="h-3.5 w-3.5" />
        </span>
        <input type="file" id={id} accept="image/*" onChange={onChange} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </div>
      <label htmlFor={id} className="cursor-pointer text-sm font-bold text-[#6D4AA8] hover:text-[#5A3C8E]">
        {previewImage ? 'Beddel sawirka' : 'U soo rogo sawirka'}
      </label>
    </div>
  </Field>
);

/* ------------------------------------------------------------------ */
/* Modals (logic unchanged)                                            */
/* ------------------------------------------------------------------ */
const AddTeacherModal = ({ isOpen, onClose, onCreate }) => {
  const empty = { name: '', number: '', email: '', subject: '', profilePicture: null, certificate: null, previewImage: null };
  const [formData, setFormData] = useState(empty);
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleProfilePictureChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setFormData((prev) => ({ ...prev, profilePicture: file, previewImage: reader.result }));
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.number || !formData.email || !formData.subject) {
      toast.error('Fadlan buuxi dhammaan meelaha loo baahan yahay');
      return;
    }
    setIsLoading(true);
    try {
      const teacherData = new FormData();
      teacherData.append('name', formData.name);
      teacherData.append('number', formData.number);
      teacherData.append('email', formData.email);
      teacherData.append('subject', formData.subject);
      if (formData.profilePicture) teacherData.append('profilePicture', formData.profilePicture);
      if (formData.certificate) teacherData.append('certificate', formData.certificate);

      const result = await onCreate(teacherData);
      if (result.success) {
        toast.success('Macallinka si guul leh ayaa loo diiwaan geliyay');
        onClose();
        setFormData(empty);
      }
    } catch (error) {
      toast.error('Khalad ayaa dhacay markii la abuurinayay macallinka');
      console.error('Error creating teacher:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <ModalShell title="Ku Dar Macallin Cusub" subtitle="Diiwaan geli bare cusub" icon={GraduationCap} tone="gold" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 p-6">
        <Field label="Magaca Macallinka">
          <input type="text" name="name" value={formData.name} onChange={handleChange} className={inputCls} required />
        </Field>
        <Field label="Lambarka Macallinka">
          <input type="text" name="number" value={formData.number} onChange={handleChange} className={inputCls} required />
        </Field>
        <Field label="Email">
          <input type="email" name="email" value={formData.email} onChange={handleChange} className={inputCls} required />
        </Field>
        <Field label="Maadada">
          <input type="text" name="subject" value={formData.subject} onChange={handleChange} className={inputCls} required />
        </Field>
        <ImagePicker id="profilePicture" label="Sawirka Macallinka" previewImage={formData.previewImage} onChange={handleProfilePictureChange} />
        <Field label="Shaahadada (PDF/Word)">
          <input
            type="file"
            id="certificate"
            accept=".pdf,.doc,.docx"
            onChange={(e) => setFormData((prev) => ({ ...prev, certificate: e.target.files[0] }))}
            className="block w-full rounded-xl border border-[#E9E4F2] bg-white p-2 text-sm text-[#6E6782] file:mr-4 file:rounded-lg file:border-0 file:bg-[#EDE7F8] file:px-4 file:py-2 file:text-sm file:font-bold file:text-[#6D4AA8] hover:file:bg-[#E1D8F2]"
          />
        </Field>
        <FormActions onClose={onClose} isLoading={isLoading} label="Ku dar Macallinka" loadingLabel="Ku daraya..." />
      </form>
    </ModalShell>
  );
};

const AddStudentModal = ({ isOpen, onClose, onCreate, classes }) => {
  const empty = { fullname: '', age: '', gender: 'male', classId: '', motherNumber: '', fatherNumber: '', profilePicture: null, previewImage: null };
  const [formData, setFormData] = useState(empty);
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleProfilePictureChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setFormData((prev) => ({ ...prev, profilePicture: file, previewImage: reader.result }));
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.fullname || !formData.age || !formData.gender) {
      toast.error('Fadlan buuxi dhammaan meelaha loo baahan yahay');
      return;
    }
    setIsLoading(true);
    try {
      const studentData = new FormData();
      studentData.append('fullname', formData.fullname);
      studentData.append('age', formData.age);
      studentData.append('gender', formData.gender);
      studentData.append('classId', formData.classId || '');
      studentData.append('motherNumber', formData.motherNumber || '');
      studentData.append('fatherNumber', formData.fatherNumber || '');
      if (formData.profilePicture) studentData.append('profilePicture', formData.profilePicture);

      const result = await onCreate(studentData);
      if (result.success) {
        toast.success('Ardayga si guul leh ayaa loo diiwaan geliyay');
        onClose();
        setFormData(empty);
      }
    } catch (error) {
      toast.error('Khalad ayaa dhacay markii la abuurinayay ardayga');
      console.error('Error creating student:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <ModalShell title="Ku Dar Arday Cusub" subtitle="Diiwaan geli arday cusub" icon={Users} tone="emerald" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 p-6">
        <Field label="Magaca Oo Dhan*">
          <input type="text" name="fullname" value={formData.fullname} onChange={handleChange} className={inputCls} required />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Da'da">
            <input type="number" name="age" value={formData.age} onChange={handleChange} className={inputCls} required min="5" max="25" />
          </Field>
          <Field label="Jinsiga">
            <select name="gender" value={formData.gender} onChange={handleChange} className={inputCls} required>
              <option value="male">Lab</option>
              <option value="female">Dheddig</option>
            </select>
          </Field>
        </div>
        <Field label="Fasalka">
          <select name="classId" value={formData.classId} onChange={handleChange} className={inputCls}>
            <option value="">Xulo Fasalka...</option>
            {classes.map((cls) => (
              <option key={cls._id} value={cls._id}>
                {cls.name} - {cls.level}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Lambarka Hooyada">
            <input type="text" name="motherNumber" value={formData.motherNumber} onChange={handleChange} className={inputCls} />
          </Field>
          <Field label="Lambarka Aabaha">
            <input type="text" name="fatherNumber" value={formData.fatherNumber} onChange={handleChange} className={inputCls} />
          </Field>
        </div>
        <ImagePicker id="profilePictureStudent" label="Sawirka Ardayga" previewImage={formData.previewImage} onChange={handleProfilePictureChange} />
        <FormActions onClose={onClose} isLoading={isLoading} label="Ku dar Ardayga" loadingLabel="Ku daraya..." />
      </form>
    </ModalShell>
  );
};

const AddClassModal = ({ isOpen, onClose, onCreate, teachers }) => {
  const empty = { name: '', level: '', teacher: '', shift: '', isActive: true };
  const [formData, setFormData] = useState(empty);
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.level) {
      toast.error('Fadlan buuxi dhammaan meelaha loo baahan yahay');
      return;
    }
    setIsLoading(true);
    try {
      const result = await onCreate({
        name: formData.name,
        level: formData.level,
        teacher: formData.teacher || undefined,
        shift: formData.shift || null,
      });
      if (result.success) {
        toast.success('Fasalka si guul leh ayaa loo abuuray');
        onClose();
        setFormData(empty);
      }
    } catch (error) {
      toast.error('Khalad ayaa dhacay markii la abuurinayay fasalka');
      console.error('Error creating class:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <ModalShell title="Abuur Fasalka Cusub" subtitle="Deji fasalka cusub" icon={BookMarked} tone="teal" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 p-6">
        <Field label="Magaca Fasalka*">
          <input type="text" name="name" value={formData.name} onChange={handleChange} className={inputCls} required />
        </Field>
        <Field label="Heerka">
          <input type="text" name="level" value={formData.level} onChange={handleChange} className={inputCls} required />
        </Field>
        <Field label="Gelinka">
          <select name="shift" value={formData.shift} onChange={handleChange} className={inputCls}>
            <option value="">Aan la qoondeyn</option>
            {SHIFT_OPTIONS.filter((s) => s.value !== 'all').map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Macallinka (Ikhtiyaar)">
          <select name="teacher" value={formData.teacher} onChange={handleChange} className={inputCls}>
            <option value="">Xulo Macallin...</option>
            {teachers.map((teacher) => (
              <option key={teacher._id} value={teacher._id}>
                {teacher.name} - {teacher.subject}
              </option>
            ))}
          </select>
        </Field>
        <label htmlFor="isActive" className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-sm font-semibold text-[#1F1B2E]">
          <input
            type="checkbox"
            id="isActive"
            name="isActive"
            checked={formData.isActive}
            onChange={handleChange}
            className="h-5 w-5 rounded accent-[#6D4AA8]"
          />
          Fasalku waa firfircoon
        </label>
        <FormActions onClose={onClose} isLoading={isLoading} label="Abuur Fasalka" loadingLabel="Abuuritaanka..." />
      </form>
    </ModalShell>
  );
};

/* ------------------------------------------------------------------ */
/* Admin dashboard building blocks                                     */
/* ------------------------------------------------------------------ */

const pad2 = (n) => String(n).padStart(2, '0');
const dateKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

const money = (value) => `$${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const friendlyDate = (key, language = 'en', todayLabel = 'Today') => {
  if (!key) return '';
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const today = dateKey(new Date());
  const locale = language === 'so' ? 'so-SO' : language === 'ar' ? 'ar' : 'en-GB';
  if (key === today) return `${todayLabel} · ${new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(date)}`;
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(date);
};

const ATTENDANCE_BADGE = {
  absent: 'bg-rose-50 text-rose-700 ring-rose-200',
  late: 'bg-amber-50 text-amber-800 ring-amber-200',
  excused: 'bg-sky-50 text-sky-700 ring-sky-200',
  present: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
};

/* Summary card — keeps the multi-color look */
const SummaryCard = ({ title, value, caption, icon: Icon, color, onClick, loading, badge }) => {
  const t = TONES[color] || TONES.emerald;
  return (
    <motion.button
      type="button"
      variants={itemVariants}
      whileHover={{ y: -5 }}
      whileTap={{ scale: 0.985 }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      onClick={onClick}
      className="group relative overflow-hidden rounded-2xl border border-[#E9E4F2] bg-white p-5 text-left transition hover:border-[#6D4AA8]/40 hover:shadow-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/20"
    >
      <Icon className="pointer-events-none absolute -bottom-4 -right-3 h-24 w-24 text-[#F3EFFA] transition-transform duration-500 group-hover:rotate-6 group-hover:scale-110" />
      <div className={`pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-gradient-to-br ${t.grad} opacity-10 blur-2xl`} />
      <div className="relative flex items-start justify-between gap-2">
        <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg ${t.grad} ${t.glow}`}>
          <Icon className="h-6 w-6" />
        </span>
        <ArrowUpRight className="h-4 w-4 text-[#B8B1C7] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#6D4AA8]" />
      </div>
      <p className="relative mt-4 text-sm font-semibold text-[#6E6782]">{title}</p>
      <div className="relative mt-1 text-4xl font-extrabold tracking-tight text-[#1F1B2E]">
        {loading ? <div className="h-10 w-20 animate-pulse rounded-xl bg-[#EDE7F8]" /> : value}
      </div>
      {badge}
      {caption && !badge && (
        <span className={`relative mt-3 block w-full truncate rounded-full px-3 py-1 text-center text-xs font-bold ${t.soft}`} title={caption}>
          {caption}
        </span>
      )}
    </motion.button>
  );
};

const SectionHeader = ({ title, description, action, icon: Icon, accent = 'from-[#6D4AA8] to-[#B68FE0]' }) => (
  <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
    <div className="flex items-start gap-3">
      <span className={`mt-1 h-8 w-1.5 rounded-full bg-gradient-to-b ${accent}`} />
      <div>
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-[#1F1B2E]">
          {Icon && <Icon className="h-5 w-5 text-[#6D4AA8]" />}
          {title}
        </h2>
        {description && <p className="mt-0.5 text-xs text-[#6E6782]">{description}</p>}
      </div>
    </div>
    {action}
  </div>
);

const SkeletonBlock = ({ rows = 4 }) => (
  <div className="space-y-2">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-12 animate-pulse rounded-xl bg-[#F3EFFA]" />
    ))}
  </div>
);

const EmptyState = ({ icon: Icon = ClipboardList, title, hint }) => (
  <div className="flex flex-col items-center gap-2 rounded-2xl border border-[#E9E4F2] bg-[#F7F5FA] px-5 py-10 text-center">
    <Icon className="h-8 w-8 text-[#B8B1C7]" />
    <p className="text-sm font-bold text-[#1F1B2E]">{title}</p>
    {hint && <p className="text-xs text-[#6E6782]">{hint}</p>}
  </div>
);

/* ------------------------------------------------------------------ */
/* Class work details modal                                            */
/* ------------------------------------------------------------------ */
const MODULE_LABELS = { attendance: 'Xaadiriska', quran: 'Cashar maalinle', subcis: 'Subcis', higaad: 'Hingaad' };

const ClassWorkModal = ({ open, onClose, work }) => {
  const [onlyMissing, setOnlyMissing] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const rows = (work?.classes || []).filter((c) => !onlyMissing || !c.isComplete);

  return (
    <ModalShell
      title="Shaqada Fasallada — Faahfaahin"
      subtitle={work ? `La qiimeeyay ${work.date}` : ''}
      icon={BookOpen}
      tone="teal"
      onClose={onClose}
    >
      <div className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2 text-xs font-bold">
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700 ring-1 ring-emerald-200">
              {work?.summary?.completed ?? 0} dhamaystiran
            </span>
            <span className="rounded-full bg-rose-50 px-3 py-1 text-rose-700 ring-1 ring-rose-200">
              {work?.summary?.incomplete ?? 0} aan dhamaystirnayn
            </span>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#6E6782]">
            <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} className="h-4 w-4 rounded accent-[#6D4AA8]" />
            Kaliya kuwa dhiman
          </label>
        </div>

        {rows.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="Ma jiraan fasallo dhiman" hint="Dhammaan fasallada ku habboon shaqadooda maanta way dhammeeyeen." />
        ) : (
          <ul className="space-y-2">
            {rows.map((cls) => (
              <li key={cls.classId} className={`rounded-2xl border p-3 ${cls.isComplete ? 'border-emerald-200 bg-emerald-50/50' : 'border-rose-200 bg-rose-50/40'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-[#1F1B2E]">
                    {cls.name} <span className="font-medium text-[#6E6782]">· {cls.level}</span>
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#6E6782] ring-1 ring-[#E9E4F2]">{cls.shiftLabel}</span>
                    {cls.isComplete
                      ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white"><CheckCircle2 className="h-3 w-3" /> Dhamaystiran</span>
                      : <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white"><AlertTriangle className="h-3 w-3" /> Dhiman</span>}
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {cls.modules.map((m) => {
                    const done = cls.completedModuleKeys.includes(m.key);
                    return (
                      <span
                        key={m.key}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ring-1 ${
                          done ? 'bg-white text-emerald-700 ring-emerald-200' : 'bg-white text-rose-700 ring-rose-300'
                        }`}
                      >
                        {done ? <CheckCircle2 className="h-3 w-3" /> : <X className="h-3 w-3" />}
                        {MODULE_LABELS[m.key] || m.label}
                      </span>
                    );
                  })}
                </div>
                {cls.missingModules.length > 0 && (
                  <p className="mt-2 text-[11px] font-medium text-rose-700">
                    Maqan: {cls.missingModules.map((m) => MODULE_LABELS[m.key] || m.label).join(', ')}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </ModalShell>
  );
};

/* ------------------------------------------------------------------ */
/* Main Dashboard                                                      */
/* ------------------------------------------------------------------ */
function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { t, language } = useTeacherLanguage();
  const [schoolName, setSchoolName] = useState('');
  const [schoolLoading, setSchoolLoading] = useState(true);
  const [madrasaNameLoaded, setMadrasaNameLoaded] = useState(false);
  const { students, fetchStudents, loading: studentsLoading, createStudent } = useStudentsStore();
  const { teachers, fetchTeachers, loading: teachersLoading, createTeacher } = useTeachersStore();
  const { classes, fetchClasses, loading: classesLoading, createClass } = useClassesStore();
  const {
    date, shift, overview, monthlyFees, loading: dashLoading, error: dashError,
    setDate, setShift, fetchOverview,
  } = useDashboardStore();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isAddTeacherModalOpen, setIsAddTeacherModalOpen] = useState(false);
  const [isAddStudentModalOpen, setIsAddStudentModalOpen] = useState(false);
  const [isAddClassModalOpen, setIsAddClassModalOpen] = useState(false);
  const [isClassWorkOpen, setIsClassWorkOpen] = useState(false);
  const [attendanceStatus, setAttendanceStatus] = useState('all');
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstallInstructions, setShowInstallInstructions] = useState(false);
  const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.platform) || (navigator.userAgent.includes('Mac') && 'ontouchend' in document);

  useEffect(() => {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (isStandalone) setIsInstalled(true);
    const handler = (e) => { e.preventDefault(); setDeferredInstallPrompt(e); };
    window.addEventListener('beforeinstallprompt', handler);
    const installedHandler = () => setIsInstalled(true);
    window.addEventListener('appinstalled', installedHandler);
    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', installedHandler);
    };
  }, []);

  const recentActivities = useMemo(
    () => buildRecentActivities({ students, teachers, classes }),
    [students, teachers, classes]
  );
  const isActivityLoading = studentsLoading || teachersLoading || classesLoading || isRefreshing;

  const fetchAllData = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([fetchStudents(), fetchTeachers(), fetchClasses(), fetchOverview()]);
    } catch (error) {
      console.error('Khalad ka dhacay markii la soo dejinaayo xogta dashboard-ka:', error);
      toast.error('Khalad ayaa ka dhacay markii la soo dejinaayo xogta');
    } finally {
      setIsRefreshing(false);
    }
  };

  const makeCreateHandler = (create, refetch, label) => async (payload) => {
    try {
      const result = await create(payload);
      if (result.success) await refetch();
      return result;
    } catch (error) {
      console.error(`Error creating ${label}:`, error);
      return { success: false, message: 'Request failed. Please try again.' };
    }
  };

  const handleCreateTeacher = makeCreateHandler(createTeacher, fetchTeachers, 'teacher');
  const handleCreateStudent = makeCreateHandler(createStudent, fetchStudents, 'student');
  const handleCreateClass = makeCreateHandler(createClass, fetchClasses, 'class');

  useEffect(() => {
    fetchAllData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let mounted = true;
    const userSchoolName =
      user?.schoolName ||
      user?.madrasaName ||
      user?.organizationName ||
      user?.application?.schoolName ||
      user?.application?.name ||
      user?.school?.name;
    if (userSchoolName) {
      setSchoolName(String(userSchoolName));
      setMadrasaNameLoaded(true);
    }

    const loadSchoolName = async () => {
      setSchoolLoading(true);
      try {
        const res = await axios.get('/settings/school-profile');
        const data = res?.data;
        const apiName =
          data?.name ||
          data?.schoolName ||
          data?.profile?.name ||
          data?.profile?.schoolName ||
          data?.data?.name ||
          data?.data?.profile?.name ||
          data?.data?.schoolName;
        const name = apiName || userSchoolName;
        if (mounted && name) {
          setSchoolName(String(name));
          setMadrasaNameLoaded(true);
        }
      } catch {
        if (mounted && userSchoolName) {
          setSchoolName(String(userSchoolName));
          setMadrasaNameLoaded(true);
        }
      } finally {
        if (mounted) setSchoolLoading(false);
      }
    };
    loadSchoolName();
    return () => { mounted = false; };
  }, [user]);

  const cards = overview?.cards || {};
  const attendance = overview?.attendance || { summary: {}, students: [], classes: [] };
  const classWork = overview?.classWork || { summary: {}, classes: [] };
  const workSummary = classWork.summary || cards.classWork || {};
  const feeSummary = monthlyFees?.summary || {};
  const feeRows = monthlyFees?.fees || [];

  const filteredAttendance = useMemo(() => {
    const list = attendance.students || [];
    if (attendanceStatus === 'all') return list;
    return list.filter((s) => s.status === attendanceStatus);
  }, [attendance.students, attendanceStatus]);

  const localShiftLabel = (value) => ({
    all: t('dashboardAllShifts'),
    'gelin-hore': t('dashboardMorningShift'),
    'gelin-dambe': t('dashboardAfternoonShift'),
    habeen: t('dashboardNightShift'),
  }[value] || value || '');
  const workProgress = workSummary.totalClasses
    ? Math.round((workSummary.completed / workSummary.totalClasses) * 100)
    : 0;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-full w-full space-y-6 bg-[#F7F5FA] px-3 pb-12 pt-3 sm:px-5 sm:pt-4 lg:px-8">
      <AddTeacherModal isOpen={isAddTeacherModalOpen} onClose={() => setIsAddTeacherModalOpen(false)} onCreate={handleCreateTeacher} />
      <AddStudentModal isOpen={isAddStudentModalOpen} onClose={() => setIsAddStudentModalOpen(false)} onCreate={handleCreateStudent} classes={shift === 'all' ? classes : classes.filter((c) => (c.shift || '') === shift)} />
      <AddClassModal isOpen={isAddClassModalOpen} onClose={() => setIsAddClassModalOpen(false)} onCreate={handleCreateClass} teachers={teachers} />
      <ClassWorkModal open={isClassWorkOpen} onClose={() => setIsClassWorkOpen(false)} work={{ ...classWork, date: friendlyDate(date, language, t('today')) }} />

      {/* Header: school name + date & shift filters */}
           <header className="relative isolate overflow-hidden rounded-2xl border border-[#E9E4F2] bg-white px-4 py-6 sm:px-6 sm:py-7">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#F3EFFA] blur-2xl" aria-hidden="true" />

        <div className="relative space-y-5">
          {/* Row 1 — Madrasa name + context */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-4">
              <span className="mt-2 h-12 w-2 shrink-0 rounded-full bg-gradient-to-b from-[#6D4AA8] to-[#B68FE0]" />
              <div className="min-w-0">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#F3EFFA] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#6D4AA8]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#6D4AA8]" />
                  {t('currentMadrasa') || 'Current Madrasa'}
                </span>
                <h1 className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-3xl font-black leading-[1.1] tracking-tight text-[#1F1B2E] sm:text-4xl lg:text-5xl">
                  <span className="inline-flex items-center gap-2 text-[#6D4AA8]">
                    <BookOpen className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" aria-hidden="true" />
                    <span>{t(' Madarasada') || ' Madarasada'}</span>
                  </span>
                  <span className="text-[#B8B1C7]" aria-hidden="true">·</span>
                  <span className="min-w-0 break-words">
                    {schoolLoading ? (
                      <span className="inline-block animate-pulse text-[#B8B1C7]">{t('loading')}</span>
                    ) : (
                      schoolName || t('dashboardSchoolName') || t('appName') || 'Quranic Academy'
                    )}
                  </span>
                </h1>
                {!madrasaNameLoaded && !schoolLoading && (
                  <p className="mt-2 pl-11 text-base font-medium text-[#8C849B]">
                    {t('madrasaNameNotSet') || 'Madrasa name not set'}
                  </p>
                )}
                <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-11 text-base text-[#6E6782]">
                  <span className="font-semibold text-[#1F1B2E]">{t('dashboardManagement')}</span>
                  <span className="text-[#B8B1C7]">·</span>
                  <span>{user?.username || ''}</span>
                  <span className="text-[#B8B1C7]">·</span>
                  <span>{friendlyDate(date, language, t('today'))}</span>
                  <span className="text-[#B8B1C7]">·</span>
                  <span>{shift === 'all' ? t('dashboardAllShifts') : t('dashboardShift', { shift: localShiftLabel(shift) })}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Row 2 — Controls: date, shift, refresh */}
          <div className="flex flex-wrap items-end gap-3 border-t border-[#E9E4F2] pt-5">
            <label className="flex flex-col gap-1.5 text-xs font-bold uppercase tracking-wide text-[#6E6782]">
              {t('date')}
              <span className="relative">
                <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6D4AA8]" />
                <input
                  type="date"
                  value={date}
                  max={dateKey(new Date())}
                  onChange={(e) => setDate(e.target.value)}
                  className="min-h-12 rounded-xl border border-[#E9E4F2] bg-white pl-10 pr-4 text-base font-bold text-[#1F1B2E] outline-none focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15"
                />
              </span>
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-bold uppercase tracking-wide text-[#6E6782]">
              {t('shift')}
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                className="min-h-12 rounded-xl border border-[#E9E4F2] bg-white px-4 text-base font-bold text-[#1F1B2E] outline-none focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15"
              >
                {SHIFT_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>{localShiftLabel(s.value)}</option>
                ))}
              </select>
            </label>
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={fetchAllData}
              disabled={isRefreshing || dashLoading}
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-5 text-base font-bold text-white shadow-md transition hover:bg-[#5A3C8E] disabled:opacity-70"
            >
              <RefreshCw className={`h-5 w-5 ${isRefreshing || dashLoading ? 'animate-spin' : ''}`} />
              <span>{t('saveChanges')}</span>
            </motion.button>
          </div>
        </div>
      </header>

      {dashError && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">{t('dashboardLoadError')}</p>
            <p className="text-xs">{dashError}</p>
          </div>
          <button type="button" onClick={fetchOverview} className="ml-auto rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white">{t('retry')}</button>
        </div>
      )}

      {/* Five summary cards — each one opens its filtered view */}
      <motion.div variants={containerVariants} initial="hidden" animate="visible" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <SummaryCard
          title={t('dashboardTasksToday')}
          value={cards.actionableTasks ?? 0}
          caption={`${t('pending')} + ${t('inProgress')}`}
          icon={ClipboardList}
          color="emerald"
          loading={dashLoading && !overview}
          onClick={() => navigate('/tasks/pending')}
        />
        <SummaryCard
          title={t('dashboardOverdueTasks')}
          value={cards.overdueTasks ?? 0}
          icon={AlertTriangle}
          color="gold"
          loading={dashLoading && !overview}
          onClick={() => navigate('/tasks/dashboard')}
          badge={(
            <span className="relative mt-3 inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200">
              {t('dashboardOverdueDeadline')}
            </span>
          )}
        />
        <SummaryCard
          title={t('dashboardClasses')}
          value={cards.classes ?? 0}
          caption={shift === 'all' ? t('dashboardAllClasses') : t('dashboardShift', { shift: localShiftLabel(shift) })}
          icon={BookOpen}
          color="teal"
          loading={dashLoading && !overview}
          onClick={() => navigate('/admin/reports/classes')}
        />
        <SummaryCard
          title={t('dashboardAbsentStudents')}
          value={cards.absentStudents ?? 0}
          caption={`${t('dashboardAbsentLate')}: ${(attendance.summary?.absent || 0) + (attendance.summary?.late || 0)}`}
          icon={UserX}
          color="sky"
          loading={dashLoading && !overview}
          onClick={() => document.getElementById('absent-late')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        />
        <SummaryCard
          title={t('dashboardClassWork')}
          value={`${workProgress}%`}
          icon={Percent}
          color="violet"
          loading={dashLoading && !overview}
          onClick={() => setIsClassWorkOpen(true)}
          badge={(
            <span className="relative mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-700 ring-1 ring-emerald-200">{workSummary.completed ?? 0} {t('dashboardCompleted')}</span>
              <span className="rounded-full bg-rose-50 px-2 py-1 text-rose-700 ring-1 ring-rose-200">{workSummary.incomplete ?? 0} {t('dashboardIncomplete')}</span>
            </span>
          )}
        />
      </motion.div>

      {/* Absent & late students for the whole selected calendar day */}
      <section id="absent-late" className="scroll-mt-24 rounded-2xl border border-[#E9E4F2] bg-white p-5">
        <SectionHeader
          title={t('dashboardAbsentTitle')}
          description={`${t('dashboardAllDayAttendance')} · ${friendlyDate(date, language, t('today'))} · ${localShiftLabel(shift)}`}
          icon={UserX}
          accent="from-rose-500 to-amber-400"
          action={(
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'all', label: t('dashboardAll'), count: filteredAttendance.length },
                { key: 'absent', label: t('attendanceReportAbsent'), count: attendance.summary?.absent ?? 0, cls: 'text-rose-700 ring-rose-200' },
                { key: 'late', label: t('attendanceReportLate'), count: attendance.summary?.late ?? 0, cls: 'text-amber-800 ring-amber-200' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setAttendanceStatus(tab.key)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold ring-1 transition ${
                    attendanceStatus === tab.key ? 'bg-[#6D4AA8] text-white ring-[#6D4AA8]' : `bg-white ${tab.cls || 'text-[#6E6782] ring-[#E9E4F2]'} hover:bg-[#F3EFFA]`
                  }`}
                >
                  {tab.label} · {tab.key === 'all' ? (attendance.summary?.absent ?? 0) + (attendance.summary?.late ?? 0) : tab.count}
                </button>
              ))}
            </div>
          )}
        />

        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: t('attendanceReportAbsent'), value: attendance.summary?.absent ?? 0, cls: 'bg-rose-50 text-rose-700' },
            { label: t('attendanceReportLate'), value: attendance.summary?.late ?? 0, cls: 'bg-amber-50 text-amber-800' },
            { label: t('dashboardExcused'), value: attendance.summary?.excused ?? 0, cls: 'bg-sky-50 text-sky-700' },
            { label: t('attendanceReportPresent'), value: attendance.summary?.present ?? 0, cls: 'bg-emerald-50 text-emerald-700' },
          ].map((s) => (
            <div key={s.label} className={`rounded-2xl px-3 py-2 ${s.cls}`}>
              <p className="text-[11px] font-bold uppercase tracking-wide opacity-80">{s.label}</p>
              <p className="text-xl font-extrabold">{s.value}</p>
            </div>
          ))}
        </div>

        {dashLoading && !overview ? (
          <SkeletonBlock rows={5} />
        ) : filteredAttendance.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title={t('dashboardNoAbsent')}
            hint={attendance.summary?.recordedClasses ? t('dashboardNoAbsenceHint') : t('dashboardNoAttendanceHint')}
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#E9E4F2]">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-[#F3EFFA] text-[11px] uppercase tracking-wide text-[#6E6782]">
                  <tr>
                    <th className="px-3 py-2.5 font-bold">{t('no')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('student')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('code')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('class')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('guardian')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E4F2]">
                  {filteredAttendance.map((row, index) => (
                    <tr key={row.id} className="transition hover:bg-[#F3EFFA]/60">
                      <td className="px-3 py-2.5 text-[#6E6782]">{index + 1}</td>
                      <td className="px-3 py-2.5 font-semibold text-[#1F1B2E]">{row.name}</td>
                      <td className="px-3 py-2.5 font-mono text-xs text-[#6E6782]">{row.code || '—'}</td>
                      <td className="px-3 py-2.5 text-[#6E6782]">
                        {row.className}{row.classLevel ? ` · ${row.classLevel}` : ''}
                        <span className="ml-1 rounded bg-[#EDE7F8] px-1.5 py-0.5 text-[10px] font-semibold text-[#6D4AA8]">{localShiftLabel(row.shift) || row.shiftLabel}</span>
                      </td>
                      <td className="px-3 py-2.5 text-[#6E6782]">
                        <p className="font-medium text-[#1F1B2E]">{row.guardianName || '—'}</p>
                        <p className="text-xs text-[#6E6782]">
                          {[row.guardianType, row.guardianPhone].filter(Boolean).join(' · ') || t('dashboardContactNotRecorded')}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${ATTENDANCE_BADGE[row.status] || 'bg-[#F3EFFA] text-[#6E6782] ring-[#E9E4F2]'}`}>
                          {({ present: t('attendanceReportPresent'), absent: t('attendanceReportAbsent'), late: t('attendanceReportLate'), excused: t('dashboardExcused') })[row.status] || row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Monthly fee alerts */}
      <section className="rounded-2xl border border-[#E9E4F2] bg-white p-5">
        <SectionHeader
          title={t('dashboardMonthlyFees')}
          description={monthlyFees ? t('dashboardAccountingMonth', { month: monthlyFees.periodLabel }) : t('dashboardCurrentAccountingMonth')}
          icon={Wallet}
          accent="from-amber-400 to-orange-500"
          action={(
            <button type="button" onClick={() => navigate('/admin/reports/debt')} className="inline-flex items-center gap-1 rounded-xl bg-[#F3EFFA] px-3 py-1.5 text-xs font-bold text-[#6D4AA8] ring-1 ring-[#EDE7F8] hover:bg-[#EDE7F8]">
              {t('dashboardFullReport')} <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        />

        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: t('dashboardDebtors'), value: feeSummary.debtors ?? 0 },
            { label: t('dashboardTotalDebt'), value: money(feeSummary.totalOutstanding) },
            { label: t('dashboardPartialPayment'), value: feeSummary.partialPayments ?? 0 },
            { label: t('dashboardUnpaid'), value: feeSummary.fullyUnpaid ?? 0 },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border border-[#E9E4F2] bg-[#F7F5FA] px-3 py-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#6E6782]">{s.label}</p>
              <p className="text-xl font-extrabold text-[#1F1B2E]">{s.value}</p>
            </div>
          ))}
        </div>

        {!monthlyFees ? (
          <SkeletonBlock rows={4} />
        ) : feeRows.length === 0 ? (
          <EmptyState icon={Wallet} title={t('dashboardNoDebts')} hint={t('dashboardFeesPaidHint')} />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#E9E4F2]">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-[#F3EFFA] text-[11px] uppercase tracking-wide text-[#6E6782]">
                  <tr>
                    <th className="px-3 py-2.5 font-bold">{t('code')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('student')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('class')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('monthlyFee')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('paid')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('remainingDebt')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('guardian')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('status')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E4F2]">
                  {feeRows.slice(0, 15).map((row) => (
                    <tr key={`${row.source}-${row.id}`} className="transition hover:bg-[#F3EFFA]/60">
                      <td className="px-3 py-2.5 font-mono text-xs text-[#6E6782]">{row.code || '—'}</td>
                      <td className="px-3 py-2.5 font-semibold text-[#1F1B2E]">{row.studentName}</td>
                      <td className="px-3 py-2.5 text-[#6E6782]">{row.className}{row.classLevel ? ` · ${row.classLevel}` : ''}</td>
                      <td className="px-3 py-2.5 text-[#6E6782]">{money(row.amount)}</td>
                      <td className="px-3 py-2.5 text-emerald-700">{money(row.paidAmount)}</td>
                      <td className="px-3 py-2.5 font-bold text-rose-700">{money(row.remaining)}</td>
                      <td className="px-3 py-2.5 text-[#6E6782]">
                        <p className="font-medium text-[#1F1B2E]">{row.guardianName || '—'}</p>
                        <p className="text-xs text-[#6E6782]">{[row.guardianType, row.guardianPhone].filter(Boolean).join(' · ')}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${
                          row.status === 'partial' ? 'bg-amber-50 text-amber-800 ring-amber-200' : 'bg-rose-50 text-rose-700 ring-rose-200'
                        }`}>
                          {row.status === 'partial' ? t('partial') : t('unpaid')}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/reports/student-fees/${row.studentId}`)}
                          className="rounded-lg bg-[#F3EFFA] px-2.5 py-1.5 text-xs font-bold text-[#6D4AA8] ring-1 ring-[#EDE7F8] hover:bg-[#EDE7F8]"
                        >
                          {t('feeMoney')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {feeRows.length > 15 && (
              <div className="border-t border-[#E9E4F2] bg-[#F7F5FA] px-3 py-2 text-center text-xs font-semibold text-[#6E6782]">
                Waxaa la soo bandhigay 15 ka ugu deynta badan {feeRows.length} — warbixinta buuxda fiiri.
              </div>
            )}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Quick actions */}
        <div className="lg:col-span-2">
          <div className="h-full rounded-2xl border border-[#E9E4F2] bg-white p-6">
            <div className="mb-6 flex items-center gap-3">
              <span className="h-8 w-1.5 rounded-full bg-gradient-to-b from-[#6D4AA8] to-[#B68FE0]" />
              <h2 className="text-xl font-extrabold text-[#1F1B2E]">{t('recentActivities')}</h2>
            </div>
            <motion.div variants={containerVariants} initial="hidden" animate="visible" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <QuickActionCard title={t('quickAddStudent')} description={t('quickAddStudentDesc')} icon={UserPlus} color="emerald" onClick={() => setIsAddStudentModalOpen(true)} />
              <QuickActionCard title={t('quickAddTeacher')} description={t('quickAddTeacherDesc')} icon={UserPlus} color="gold" onClick={() => setIsAddTeacherModalOpen(true)} />
              <QuickActionCard title={t('quickAddClass')} description={t('quickAddClassDesc')} icon={BookMarked} color="teal" onClick={() => setIsAddClassModalOpen(true)} />
              <QuickActionCard title={t('quickPlansTasks')} description={t('quickPlansTasksDesc')} icon={ClipboardList} color="sky" onClick={() => navigate('/tasks/plans')} />
              <QuickActionCard title={t('quickHigaadManagement')} description={t('quickHigaadManagementDesc')} icon={BookOpen} color="indigo" onClick={() => navigate('/admin/higaad/learning-points')} />
            </motion.div>
          </div>
        </div>

        {/* Recent activity */}
        <div className="rounded-2xl border border-[#E9E4F2] bg-white p-6">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="h-8 w-1.5 rounded-full bg-gradient-to-b from-[#6D4AA8] to-[#B68FE0]" />
              <h2 className="text-xl font-extrabold text-[#1F1B2E]">{t('topActivities')}</h2>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8]">
              <Activity className="h-5 w-5" />
            </span>
          </div>
          <p className="mb-5 text-xs text-[#6E6782]">{t('activityDesc')}</p>

          <motion.div variants={containerVariants} initial="hidden" animate="visible">
            {isActivityLoading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="flex gap-4 pb-5">
                  <div className="h-10 w-10 shrink-0 animate-pulse rounded-2xl bg-[#EDE7F8]" />
                  <div className="flex-1 space-y-2 rounded-2xl border border-[#E9E4F2] bg-white px-4 py-3">
                    <div className="h-4 w-3/4 animate-pulse rounded bg-[#EDE7F8]" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-[#F3EFFA]" />
                  </div>
                </div>
              ))
            ) : recentActivities.length > 0 ? (
              recentActivities.map((activity, index) => (
                <RecentActivityItem
                  key={activity.id}
                  icon={activity.icon}
                  title={activity.title}
                  description={activity.description}
                  time={activity.time}
                  color={activity.color}
                  isLast={index === recentActivities.length - 1}
                />
              ))
            ) : (
              <div className="rounded-2xl border border-[#E9E4F2] bg-[#F7F5FA] p-5 text-center text-sm text-[#6E6782]">
                {t('activityEmptyState')}
              </div>
            )}
          </motion.div>
        </div>
      </div>
/* Install App (PWA) */
      <section className="rounded-2xl border border-[#E9E4F2] bg-white p-5">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8]">
            <img src="/quranic-academy-logo.png" alt="Quranic Academy logo" className="h-6 w-6 rounded-lg object-contain" />
          </span>
          <div>
            <h2 className="text-xl font-extrabold text-[#1F1B2E]">{t('installAppTitle')}</h2>
            <p className="text-sm text-[#6E6782]">{t('installAppSubtitle')}</p>
          </div>
        </div>

        {!isInstalled && (
          <>
            <button
              type="button"
              onClick={async () => {
                const isIOS = /iPad|iPhone|iPod/.test(navigator.platform) || (navigator.userAgent.includes('Mac') && 'ontouchend' in document);
                if (deferredInstallPrompt && !isIOS) {
                  deferredInstallPrompt.prompt();
                  const { outcome } = await deferredInstallPrompt.userChoice;
                  if (outcome === 'accepted') setIsInstalled(true);
                  setDeferredInstallPrompt(null);
                } else {
                  setShowInstallInstructions(true);
                }
              }}
              className="mb-4 inline-flex items-center gap-2 rounded-xl bg-[#6D4AA8] px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-[#5A3C8E]"
            >
              {t('installAppButton')}
            </button>

            {showInstallInstructions && (
              <div className="mb-4 rounded-2xl border border-[#E9E4F2] bg-[#F7F5FA] p-4">
                {isIOSDevice ? (
                  <>
                    <h3 className="mb-2 text-sm font-bold text-[#1F1B2E]">{t('installAppIOSTitle')}</h3>
                    <ol className="list-decimal space-y-1 pl-5 text-sm text-[#6E6782]">
                      <li>{t('installAppIOS1')}</li>
                      <li>{t('installAppIOS2')}</li>
                      <li>{t('installAppIOS3')}</li>
                    </ol>
                  </>
                ) : (
                  <>
                    <h3 className="mb-2 text-sm font-bold text-[#1F1B2E]">{t('installAppAndroidTitle')}</h3>
                    <ol className="list-decimal space-y-1 pl-5 text-sm text-[#6E6782]">
                      <li>{t('installAppAndroid1')}</li>
                      <li>{t('installAppAndroid2')}</li>
                      <li>{t('installAppAndroid3')}</li>
                    </ol>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setShowInstallInstructions(false)}
                  className="mt-3 inline-flex items-center gap-1 rounded-lg border border-[#E9E4F2] bg-white px-3 py-1.5 text-xs font-bold text-[#1F1B2E] transition hover:bg-[#F3EFFA]"
                >
                  <X className="h-3.5 w-3.5" /> {t('closeNotice')}
                </button>
              </div>
            )}
          </>
        )}

        {isInstalled && (
          <p className="mb-4 text-sm font-semibold text-emerald-700">{t('installAppInstalled')}</p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#E9E4F2] bg-[#F7F5FA] p-4">
            <h3 className="mb-2 text-sm font-bold text-[#1F1B2E]">{t('installAppAndroidTitle')}</h3>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-[#6E6782]">
              <li>{t('installAppAndroid1')}</li>
              <li>{t('installAppAndroid2')}</li>
              <li>{t('installAppAndroid3')}</li>
            </ol>
          </div>
          <div className="rounded-2xl border border-[#E9E4F2] bg-[#F7F5FA] p-4">
            <h3 className="mb-2 text-sm font-bold text-[#1F1B2E]">{t('installAppIOSTitle')}</h3>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-[#6E6782]">
              <li>{t('installAppIOS1')}</li>
              <li>{t('installAppIOS2')}</li>
              <li>{t('installAppIOS3')}</li>
            </ol>
          </div>
        </div>
      </section>

    </motion.div>
  );
}
export default Dashboard;
