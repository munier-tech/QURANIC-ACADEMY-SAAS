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

/* NOTE: Fredoka is applied by DashboardLayout (font-fredoka on its root),
   so everything rendered here â€” including the modals â€” inherits it. */

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.15 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

/* Colour system (Quran theme: emerald and gold). One entry per tone, reused by every component. */
const TONES = {
  emerald: { grad: 'from-emerald-500 to-teal-600', glow: 'shadow-emerald-500/40', soft: 'bg-emerald-50 text-emerald-700' },
  gold: { grad: 'from-amber-400 to-amber-600', glow: 'shadow-amber-500/40', soft: 'bg-amber-50 text-amber-800' },
  teal: { grad: 'from-teal-500 to-cyan-700', glow: 'shadow-teal-500/40', soft: 'bg-teal-50 text-teal-700' },
  sky: { grad: 'from-sky-500 to-blue-700', glow: 'shadow-sky-500/40', soft: 'bg-sky-50 text-sky-700' },
  rose: { grad: 'from-rose-500 to-pink-600', glow: 'shadow-rose-500/40', soft: 'bg-rose-50 text-rose-700' },
};

// Eight-point star pattern, same as the reports pages.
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
  const t = TONES[color];
  return (
    <motion.button
      variants={itemVariants}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className="group relative w-full overflow-hidden rounded-2xl bg-stone-50 p-4 text-left ring-1 ring-stone-200 transition hover:bg-white hover:shadow-xl hover:shadow-emerald-900/10 hover:ring-amber-300 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300"
    >
      <div className="flex items-center gap-4">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110 ${t.grad} ${t.glow}`}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-stone-900">{title}</h3>
          <p className="text-sm text-stone-500">{description}</p>
        </div>
        <ArrowUpRight className="h-5 w-5 shrink-0 text-stone-300 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-amber-600" />
      </div>
    </motion.button>
  );
};

const RecentActivityItem = ({ icon: Icon, title, description, time, color, isLast }) => {
  const t = TONES[color];
  return (
    <motion.div variants={itemVariants} className="relative flex gap-4 pb-5">
      {!isLast && <span className="absolute left-5 top-11 h-[calc(100%-2.25rem)] w-px border-l-2 border-dashed border-stone-200" />}
      <span className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md ${t.grad} ${t.glow}`}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1 rounded-2xl bg-stone-50 px-4 py-3 ring-1 ring-stone-200 transition hover:bg-white hover:shadow-md">
        <p className="text-sm font-bold text-stone-900">{title}</p>
        <p className="break-words text-xs text-stone-500">{description}</p>
        <p className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${t.soft}`}>
          <Clock className="h-3 w-3" />
          {time}
        </p>
      </div>
    </motion.div>
  );
};

/* ------------------------------------------------------------------ */
/* Modal building blocks (shared by the three forms)                   */
/* ------------------------------------------------------------------ */

// Inputs are deliberately easy to see: filled background, 2px border, dark text.
const inputCls =
  'w-full rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-3 text-base font-medium text-stone-900 outline-none transition ' +
  'placeholder:font-normal placeholder:text-stone-500 hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100';

const Field = ({ label, children }) => (
  <div>
    <label className="mb-1.5 block text-sm font-semibold text-stone-700">{label}</label>
    {children}
  </div>
);

const ModalShell = ({ title, subtitle, icon: Icon, tone = 'emerald', onClose, children }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 z-50 flex items-end justify-center bg-emerald-950/60 p-0 backdrop-blur-md sm:items-center sm:p-4"
  >
    <motion.div
      initial={{ scale: 0.95, y: 20 }}
      animate={{ scale: 1, y: 0 }}
      exit={{ scale: 0.95, y: 20 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      className="max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-2xl ring-1 ring-white/20 sm:rounded-3xl"
    >
      <div className={`sticky top-0 z-10 flex items-center justify-between gap-3 overflow-hidden bg-gradient-to-br px-6 py-5 ${TONES[tone].grad}`}>
        <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: STAR_PATTERN }} />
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

const FormActions = ({ onClose, isLoading, label, loadingLabel }) => (
  <div className="flex justify-end gap-3 pt-3">
    <button
      type="button"
      onClick={onClose}
      className="min-h-12 rounded-xl border-2 border-stone-300 px-5 text-sm font-bold text-stone-700 transition hover:bg-stone-100"
    >
      Jooji
    </button>
    <button
      type="submit"
      disabled={isLoading}
      className="min-h-12 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-900/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {isLoading ? loadingLabel : label}
    </button>
  </div>
);

const ImagePicker = ({ id, label, previewImage, onChange }) => (
  <Field label={label}>
    <div className="flex items-center gap-4 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/60 p-3">
      <div className="relative shrink-0">
        {previewImage ? (
          <img src={previewImage} alt="Preview" className="h-16 w-16 rounded-full object-cover ring-4 ring-white" />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-500">
            <UserPlus className="h-6 w-6" />
          </div>
        )}
        <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white ring-2 ring-white">
          <Camera className="h-3.5 w-3.5" />
        </span>
        <input type="file" id={id} accept="image/*" onChange={onChange} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </div>
      <label htmlFor={id} className="cursor-pointer text-sm font-bold text-emerald-800 hover:text-emerald-950">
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
            className="block w-full rounded-xl border-2 border-stone-300 bg-stone-50 p-2 text-sm text-stone-600 file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-100 file:px-4 file:py-2 file:text-sm file:font-bold file:text-emerald-800 hover:file:bg-emerald-200"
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
        // null = still unassigned; a specific shift filters the dashboard by it.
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
        <label htmlFor="isActive" className="flex cursor-pointer items-center gap-3 rounded-xl bg-stone-50 px-4 py-3 text-sm font-semibold text-stone-700 ring-1 ring-stone-200">
          <input
            type="checkbox"
            id="isActive"
            name="isActive"
            checked={formData.isActive}
            onChange={handleChange}
            className="h-5 w-5 rounded accent-emerald-700"
          />
          Fasalku waa firfircoon
        </label>
        <FormActions onClose={onClose} isLoading={isLoading} label="Abuur Fasalka" loadingLabel="Abuuritaanka..." />
      </form>
    </ModalShell>
  );
};

/* ------------------------------------------------------------------ */
/* Main Dashboard                                                      */
/* ------------------------------------------------------------------ */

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


/* A clickable summary card. Every card navigates to its own filtered view.
   `scroll-mt-24` keeps the target section clear of the sticky header after the jump. */
const SummaryCard = ({ title, value, caption, icon: Icon, color, onClick, loading, badge }) => {
  const t = TONES[color];
  return (
    <motion.button
      type="button"
      variants={itemVariants}
      whileHover={{ y: -5 }}
      whileTap={{ scale: 0.985 }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      onClick={onClick}
      className="group relative overflow-hidden rounded-3xl bg-white p-5 text-left shadow-sm ring-1 ring-emerald-900/10 transition hover:shadow-xl hover:ring-amber-300 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300"
    >
      <Icon className="pointer-events-none absolute -bottom-4 -right-3 h-24 w-24 text-stone-100 transition-transform duration-500 group-hover:rotate-6 group-hover:scale-110" />
      <div className={`pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-gradient-to-br ${t.grad} opacity-10 blur-2xl`} />
      <div className="relative flex items-start justify-between gap-2">
        <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg ${t.grad} ${t.glow}`}>
          <Icon className="h-6 w-6" />
        </span>
        <ArrowUpRight className="h-4 w-4 text-stone-300 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-emerald-600" />
      </div>
      <p className="relative mt-4 text-sm font-semibold text-stone-600">{title}</p>
      <div className="relative mt-1 text-4xl font-extrabold tracking-tight text-stone-900">
        {loading ? <div className="h-10 w-20 animate-pulse rounded-xl bg-stone-200" /> : value}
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

const SectionHeader = ({ title, description, action, icon: Icon, accent = 'from-emerald-500 to-amber-400' }) => (
  <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
    <div className="flex items-start gap-3">
      <span className={`mt-1 h-8 w-1.5 rounded-full bg-gradient-to-b ${accent}`} />
      <div>
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-stone-900">
          {Icon && <Icon className="h-5 w-5 text-emerald-700" />}
          {title}
        </h2>
        {description && <p className="mt-0.5 text-xs text-stone-500">{description}</p>}
      </div>
    </div>
    {action}
  </div>
);

const SkeletonBlock = ({ rows = 4 }) => (
  <div className="space-y-2">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-12 animate-pulse rounded-xl bg-stone-100" />
    ))}
  </div>
);

const EmptyState = ({ icon: Icon = ClipboardList, title, hint }) => (
  <div className="flex flex-col items-center gap-2 rounded-2xl bg-stone-50 px-5 py-10 text-center ring-1 ring-stone-200">
    <Icon className="h-8 w-8 text-stone-300" />
    <p className="text-sm font-bold text-stone-700">{title}</p>
    {hint && <p className="text-xs text-stone-500">{hint}</p>}
  </div>
);

/* ------------------------------------------------------------------ */
/* Class work details modal                                            */
/* ------------------------------------------------------------------ */
const MODULE_LABELS = { attendance: 'Xaadiriska', quran: 'Cashar maalinle', subcis: 'Subcis', higaad: 'Hingaad' };

const ClassWorkModal = ({ open, onClose, work }) => {
  const [onlyMissing, setOnlyMissing] = useState(false);

  // Escape closes the modal (the shared ModalShell has no keyboard handling).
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
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-stone-600">
            <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} className="h-4 w-4 rounded accent-emerald-700" />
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
                  <p className="font-bold text-stone-900">
                    {cls.name} <span className="font-medium text-stone-500">· {cls.level}</span>
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-stone-600 ring-1 ring-stone-200">{cls.shiftLabel}</span>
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

  // Load the authenticated user's actual school name for the poster banner.
  useEffect(() => {
    let mounted = true;
    const loadSchoolName = async () => {
      try {
        const res = await axios.get('/settings/school-profile');
        const name = res.data?.name || res.data?.profile?.name;
        if (mounted && name) setSchoolName(String(name));
      } catch {
        // Fall back to the translation placeholder if the profile is unavailable.
      } finally {
        if (mounted) setSchoolLoading(false);
      }
    };
    loadSchoolName();
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-full w-full space-y-6 bg-[#fbf8f1] px-3 pb-12 pt-3 sm:px-5 sm:pt-4 lg:px-8">
      <AddTeacherModal isOpen={isAddTeacherModalOpen} onClose={() => setIsAddTeacherModalOpen(false)} onCreate={handleCreateTeacher} />
      <AddStudentModal isOpen={isAddStudentModalOpen} onClose={() => setIsAddStudentModalOpen(false)} onCreate={handleCreateStudent} classes={shift === 'all' ? classes : classes.filter((c) => (c.shift || '') === shift)} />
      <AddClassModal isOpen={isAddClassModalOpen} onClose={() => setIsAddClassModalOpen(false)} onCreate={handleCreateClass} teachers={teachers} />
      <ClassWorkModal open={isClassWorkOpen} onClose={() => setIsClassWorkOpen(false)} work={{ ...classWork, date: friendlyDate(date, language, t('today')) }} />

      {/* Header: school name + date & shift filters */}
      <header className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 px-4 py-5 text-white shadow-lg shadow-emerald-900/15 sm:px-6">
        <div className="absolute inset-0 -z-10 opacity-70" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />
        <div className="pointer-events-none absolute -left-16 -top-16 h-44 w-44 rounded-full bg-amber-300/20 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-20 right-0 h-48 w-48 rounded-full bg-teal-300/20 blur-3xl" aria-hidden="true" />

        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-200 ring-1 ring-amber-200/40">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
              {t('dashboardManagement')} · {user?.username || ''}
            </p>
            <h1 className="mt-2 text-2xl font-extrabold leading-tight sm:text-3xl">
              {schoolLoading ? (
                <span className="inline-block animate-pulse text-emerald-200/60">{t('loading')}</span>
              ) : (
                schoolName || t('dashboardSchoolName')
              )}
            </h1>
            <p className="mt-1 max-w-xl text-sm text-emerald-50">
              {friendlyDate(date, language, t('today'))} · {shift === 'all' ? t('dashboardAllShifts') : t('dashboardShift', { shift: localShiftLabel(shift) })}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-amber-200">
                  {t('date')}
                <span className="relative">
                  <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-800" />
                  <input
                    type="date"
                    value={date}
                    max={dateKey(new Date())}
                    onChange={(e) => setDate(e.target.value)}
                    className="min-h-11 rounded-xl border-0 bg-white pl-9 pr-3 text-sm font-bold text-emerald-950 outline-none ring-2 ring-transparent focus:ring-4 focus:ring-amber-300"
                  />
                </span>
              </label>
                <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-amber-200">
                  {t('shift')}
                <select
                  value={shift}
                  onChange={(e) => setShift(e.target.value)}
                  className="min-h-11 rounded-xl border-0 bg-white px-3 text-sm font-bold text-emerald-950 outline-none ring-2 ring-transparent focus:ring-4 focus:ring-amber-300"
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
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-amber-300 px-4 text-emerald-950 shadow-lg shadow-emerald-950/30 transition hover:bg-amber-200 disabled:opacity-70"
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing || dashLoading ? 'animate-spin' : ''}`} />
                <span className="text-sm font-bold">{t('saveChanges')}</span>
              </motion.button>
            </div>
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
          color="emerald"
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
      <section id="absent-late" className="scroll-mt-24 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-emerald-900/10">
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
                    attendanceStatus === tab.key ? 'bg-emerald-950 text-white ring-emerald-950' : `bg-white ${tab.cls || 'text-stone-600 ring-stone-200'} hover:bg-stone-50`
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
          <div className="overflow-hidden rounded-2xl ring-1 ring-stone-200">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="px-3 py-2.5 font-bold">{t('no')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('student')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('code')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('class')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('guardian')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredAttendance.map((row, index) => (
                    <tr key={row.id} className="transition hover:bg-stone-50">
                      <td className="px-3 py-2.5 text-stone-500">{index + 1}</td>
                      <td className="px-3 py-2.5 font-semibold text-stone-900">{row.name}</td>
                      <td className="px-3 py-2.5 font-mono text-xs text-stone-600">{row.code || '—'}</td>
                      <td className="px-3 py-2.5 text-stone-600">
                        {row.className}{row.classLevel ? ` · ${row.classLevel}` : ''}
                        <span className="ml-1 rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-500">{localShiftLabel(row.shift) || row.shiftLabel}</span>
                      </td>
                      <td className="px-3 py-2.5 text-stone-600">
                        <p className="font-medium text-stone-800">{row.guardianName || '—'}</p>
                        <p className="text-xs text-stone-500">
                          {[row.guardianType, row.guardianPhone].filter(Boolean).join(' · ') || t('dashboardContactNotRecorded')}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${ATTENDANCE_BADGE[row.status] || 'bg-stone-100 text-stone-600 ring-stone-200'}`}>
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

      {/* Monthly fee alerts (current billing month) */}
      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-emerald-900/10">
        <SectionHeader
          title={t('dashboardMonthlyFees')}
          description={monthlyFees ? t('dashboardAccountingMonth', { month: monthlyFees.periodLabel }) : t('dashboardCurrentAccountingMonth')}
          icon={Wallet}
          accent="from-amber-400 to-orange-500"
          action={(
            <button type="button" onClick={() => navigate('/admin/reports/debt')} className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100">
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
            <div key={s.label} className="rounded-2xl bg-stone-50 px-3 py-2 ring-1 ring-stone-200">
              <p className="text-[11px] font-bold uppercase tracking-wide text-stone-500">{s.label}</p>
              <p className="text-xl font-extrabold text-stone-900">{s.value}</p>
            </div>
          ))}
        </div>

        {!monthlyFees ? (
          <SkeletonBlock rows={4} />
        ) : feeRows.length === 0 ? (
          <EmptyState icon={Wallet} title={t('dashboardNoDebts')} hint={t('dashboardFeesPaidHint')} />
        ) : (
          <div className="overflow-hidden rounded-2xl ring-1 ring-stone-200">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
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
                <tbody className="divide-y divide-stone-100">
                  {feeRows.slice(0, 15).map((row) => (
                    <tr key={`${row.source}-${row.id}`} className="transition hover:bg-stone-50">
                      <td className="px-3 py-2.5 font-mono text-xs text-stone-600">{row.code || '—'}</td>
                      <td className="px-3 py-2.5 font-semibold text-stone-900">{row.studentName}</td>
                      <td className="px-3 py-2.5 text-stone-600">{row.className}{row.classLevel ? ` · ${row.classLevel}` : ''}</td>
                      <td className="px-3 py-2.5 text-stone-600">{money(row.amount)}</td>
                      <td className="px-3 py-2.5 text-emerald-700">{money(row.paidAmount)}</td>
                      <td className="px-3 py-2.5 font-bold text-rose-700">{money(row.remaining)}</td>
                      <td className="px-3 py-2.5 text-stone-600">
                        <p className="font-medium text-stone-800">{row.guardianName || '—'}</p>
                        <p className="text-xs text-stone-500">{[row.guardianType, row.guardianPhone].filter(Boolean).join(' · ')}</p>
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
                          className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100"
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
              <div className="border-t border-stone-100 bg-stone-50 px-3 py-2 text-center text-xs font-semibold text-stone-500">
                Waxaa la soo bandhigay 15 ka ugu deynta badan {feeRows.length} — warbixinta buuxda fiiri.
              </div>
            )}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Quick actions */}
        <div className="lg:col-span-2">
          <div className="h-full rounded-3xl bg-white p-6 shadow-sm ring-1 ring-emerald-900/10">
            <div className="mb-6 flex items-center gap-3">
              <span className="h-8 w-1.5 rounded-full bg-gradient-to-b from-emerald-500 to-amber-400" />
              <h2 className="text-xl font-extrabold text-stone-900">{t('recentActivities')}</h2>
            </div>
            <motion.div variants={containerVariants} initial="hidden" animate="visible" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <QuickActionCard title={t('quickAddStudent')} description={t('quickAddStudentDesc')} icon={UserPlus} color="emerald" onClick={() => setIsAddStudentModalOpen(true)} />
              <QuickActionCard title={t('quickAddTeacher')} description={t('quickAddTeacherDesc')} icon={UserPlus} color="gold" onClick={() => setIsAddTeacherModalOpen(true)} />
              <QuickActionCard title={t('quickAddClass')} description={t('quickAddClassDesc')} icon={BookMarked} color="teal" onClick={() => setIsAddClassModalOpen(true)} />
              <QuickActionCard title={t('quickPlansTasks')} description={t('quickPlansTasksDesc')} icon={ClipboardList} color="sky" onClick={() => navigate('/tasks/plans')} />
              <QuickActionCard title={t('quickHigaadManagement')} description={t('quickHigaadManagementDesc')} icon={BookOpen} color="emerald" onClick={() => navigate('/admin/higaad/learning-points')} />
            </motion.div>
          </div>
        </div>

        {/* Recent activity */}
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-emerald-900/10">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="h-8 w-1.5 rounded-full bg-gradient-to-b from-amber-400 to-orange-500" />
              <h2 className="text-xl font-extrabold text-stone-900">{t('topActivities')}</h2>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Activity className="h-5 w-5" />
            </span>
          </div>
          <p className="mb-5 text-xs text-stone-500">{t('activityDesc')}</p>

          <motion.div variants={containerVariants} initial="hidden" animate="visible">
            {isActivityLoading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="flex gap-4 pb-5">
                  <div className="h-10 w-10 shrink-0 animate-pulse rounded-2xl bg-stone-200" />
                  <div className="flex-1 space-y-2 rounded-2xl bg-stone-50 px-4 py-3">
                    <div className="h-4 w-3/4 animate-pulse rounded bg-stone-200" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-stone-100" />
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
              <div className="rounded-2xl bg-stone-50 p-5 text-center text-sm text-stone-500 ring-1 ring-stone-200">
                {t('activityEmptyState')}
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

export default Dashboard;
