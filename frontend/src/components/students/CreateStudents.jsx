import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiSave, FiArrowLeft, FiArrowRight, FiChevronRight, FiCheck, FiUser, FiUsers, FiImage,
  FiDollarSign, FiPhone, FiCalendar, FiBookOpen, FiAward, FiPlus, FiTrash2, FiCamera, FiX,
  FiAlertCircle,
} from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import useStudentsStore from '../../store/studentsStore';
import useClassesStore from '../../store/classesStore';
import { QURAN_SURAHS } from '../../data/quranSurahs';

const CREATE_TOAST_ID = 'student-create';

const ASSESSMENT_SUBJECTS = ['Higaad', 'Quraan', 'إملاء', 'التجويد', 'الخط', 'العقيدة', 'القراءة'];

const WIZARD_STEPS = [
  { number: 1, label: 'Macluumaadka Ardayga', shortLabel: 'Ardayga', icon: FiUser },
  { number: 2, label: 'Waalidka & Cinwaanka', shortLabel: 'Waalidka', icon: FiPhone },
  { number: 3, label: 'Fee-ga Ardayga', shortLabel: 'Khidmadda', icon: FiDollarSign },
  { number: 4, label: 'Waxbarashada & Qiimeynta', shortLabel: 'Qiimeynta', icon: FiBookOpen },
];

const STEP_FIELDS = {
  1: ['fullname', 'gender', 'age', 'classId'],
  2: ['guardianName', 'guardianType', 'guardianPhone', 'registrationDate'],
  3: ['monthlyFeeAmount'],
  4: [],
};

const TOTAL_STEPS = WIZARD_STEPS.length;

/* ----------------------------- shared styles ----------------------------- */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6';
const labelCls = 'mb-1.5 block text-sm font-semibold text-slate-700';
const inputCls =
  'w-full min-w-0 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm min-h-[46px]';
const errorInputCls = 'border-2 border-rose-500 bg-rose-50/40 focus:border-rose-600 focus:ring-rose-100';

const SectionCard = ({ icon: iconComp, title, children, className = '' }) => (
  <section className={`${cardCls} ${className}`}>
    <h2 className="mb-5 flex items-center gap-3 text-base font-bold text-slate-900">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
        {iconComp && (() => {
          const IconComponent = iconComp;
          return <IconComponent className="h-4 w-4" aria-hidden="true" />;
        })()}
      </span>
      {title}
    </h2>
    {children}
  </section>
);

const Field = ({ id, label, required, hint, children, className = '', error, errorId }) => (
  <div className={`min-w-0 ${className}`}>
    <label htmlFor={id} className={labelCls}>
      {label}
      {required && (
        <span aria-hidden="true" className="ml-1 text-rose-500">*</span>
      )}
    </label>
    {children}
    {error && (
      <p id={errorId} className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-600">
        <FiAlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{error}</span>
      </p>
    )}
    {hint && !error && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
  </div>
);

const SegmentButton = ({ selected, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={selected}
    className={`min-h-[46px] rounded-2xl border px-5 py-2.5 text-sm font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 ${
      selected
        ? 'border-emerald-700 bg-emerald-700 text-white shadow-md shadow-emerald-500/30'
        : 'border-slate-200 bg-white text-slate-700 hover:bg-emerald-50'
    }`}
  >
    {children}
  </button>
);

const StudentWizardStepper = ({ step, highestReached, onSelectStep }) => {
  const progressPercent = (step / TOTAL_STEPS) * 100;

  return (
    <div className="relative z-10 -mt-12 rounded-3xl bg-white p-4 shadow-xl ring-1 ring-slate-200 sm:-mt-14 sm:p-5">
      <style>{`
        .qa-student-progress {
          appearance: none;
          border: 0 solid;
          display: block;
          width: 100%;
          height: 0.375rem;
          border-radius: 9999px;
          background: #e2e8f0;
          overflow: clip;
        }
        .qa-student-progress::-webkit-progress-bar {
          background: transparent;
        }
        .qa-student-progress::-webkit-progress-value {
          background: linear-gradient(90deg, #047857 0%, #d97706 100%);
          border-radius: 9999px;
          transition: inline-size 0.3s ease;
        }
        .qa-student-progress::-moz-progress-bar {
          background: linear-gradient(90deg, #047857 0%, #d97706 100%);
          border-radius: 9999px;
          transition: inline-size 0.3s ease;
        }
      `}</style>

      <nav aria-label="Tallaabooyinka diiwaangelinta ardayga">
        <ol className="grid grid-cols-4 gap-2 sm:gap-3">
          {WIZARD_STEPS.map((item) => {
            const isActive = step === item.number;
            const isCompleted = step > item.number;
            const canClick = item.number < step || item.number === step + 1 || item.number <= highestReached;
            const Icon = item.icon;

            return (
              <li key={item.number} aria-current={isActive ? 'step' : undefined}>
                <button
                  type="button"
                  onClick={() => onSelectStep(item.number)}
                  disabled={!canClick}
                  className={`flex h-full w-full flex-col items-center gap-2 rounded-2xl border px-2 py-2.5 text-center transition focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 sm:flex-row sm:px-3.5 sm:py-3 sm:text-left ${
                    isActive
                      ? 'border-emerald-300 bg-emerald-50/80 shadow-sm ring-2 ring-emerald-500/15'
                      : isCompleted
                        ? 'border-emerald-200 bg-white hover:bg-emerald-50/50'
                        : canClick
                          ? 'border-slate-200 bg-slate-50/80 hover:bg-slate-100/80'
                          : 'cursor-not-allowed border-slate-100 bg-slate-50/50 opacity-70'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold transition ${
                      isCompleted
                        ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-500/25'
                        : isActive
                          ? 'bg-gradient-to-br from-emerald-700 to-amber-600 text-white shadow-md shadow-emerald-500/25'
                          : 'bg-slate-200 text-slate-500'
                    }`}
                    aria-hidden="true"
                  >
                    {isCompleted ? <FiCheck className="h-4 w-4 stroke-[2.5]" /> : item.number}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="hidden items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 md:flex">
                      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>Tallaabada {item.number}</span>
                      {isCompleted && <span className="sr-only">(la dhammeeyay)</span>}
                    </span>
                    <span
                      className={`block truncate text-[11px] font-bold sm:text-xs md:mt-0.5 md:text-sm ${
                        isActive
                          ? 'text-emerald-900'
                          : isCompleted
                            ? 'text-slate-800'
                            : 'text-slate-500'
                      }`}
                    >
                      <span className="sm:hidden">{item.shortLabel}</span>
                      <span className="hidden sm:inline">{item.label}</span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="mt-3.5 flex items-center gap-3">
        <progress
          className="qa-student-progress flex-1"
          value={progressPercent}
          max={100}
          aria-label="Horumarka diiwaangelinta ardayga"
        />
        <span className="shrink-0 text-xs font-bold tabular-nums text-slate-500">
          {step} / {TOTAL_STEPS}
        </span>
      </div>
    </div>
  );
};

function mapBackendErrorToStep(message = '') {
  const m = String(message).toLowerCase();
  if (!m) return null;
  if (
    m.includes('magaca ardayga') ||
    m.includes('ardayga magacaas') ||
    m.includes('jinsi') ||
    m.includes('fasal') ||
    m.includes("da'da")
  ) {
    let field = null;
    if (m.includes('magaca') || m.includes('ardayga magacaas')) field = 'fullname';
    else if (m.includes('jinsi')) field = 'gender';
    else if (m.includes('fasal')) field = 'classId';
    else if (m.includes("da'da")) field = 'age';
    return { step: 1, field };
  }
  if (
    m.includes('waalid') ||
    m.includes('masuul') ||
    m.includes('xiriir') ||
    m.includes('telefoon') ||
    m.includes('phone') ||
    m.includes('taariikh')
  ) {
    let field = null;
    if (m.includes('magaca waalid') || m.includes('magaca masuul')) field = 'guardianName';
    else if (m.includes('xiriir')) field = 'guardianType';
    else if (m.includes('telefoon') || m.includes('phone')) field = 'guardianPhone';
    else if (m.includes('taariikh')) field = 'registrationDate';
    return { step: 2, field };
  }
  if (m.includes('lacag') || m.includes('khidmad') || m.includes('fee')) {
    return { step: 3, field: 'monthlyFeeAmount' };
  }
  return null;
}

const CreateStudent = () => {
  const navigate = useNavigate();
  const idPrefix = useId();
  const { createStudent, loading } = useStudentsStore();
  const { classes } = useClassesStore();

  const [step, setStep] = useState(1);
  const [highestReached, setHighestReached] = useState(1);
  const [formData, setFormData] = useState({
    fullname: '',
    gender: '',
    educationCategory: 'QURAN',
    classId: '',
    monthlyFee: { amount: '', exempt: false },
    guardianName: '',
    guardianType: '',
    guardianPhone: '',
    registrationDate: new Date().toISOString().slice(0, 10),
    address: '',
    previousMadrasah: '',
    notes: '',
    profileImage: '',
    age: '',
    motherNumber: '',
    fatherNumber: '',
    quranSurah: '',
    quranAyah: '',
    higaadStart: '',
    assessmentActive: false,
    assessments: [{ subject: '', grade: '' }],
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const stepLegendRef = useRef(null);
  const fieldRefs = useRef({});
  const hasMountedRef = useRef(false);
  const pendingFocusFieldRef = useRef(null);

  const fid = (name) => `${idPrefix}-${name}`;
  const eid = (name) => `${idPrefix}-${name}-error`;
  const registerRef = (name) => (el) => {
    if (el) fieldRefs.current[name] = el;
  };

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const pendingField = pendingFocusFieldRef.current;
    if (pendingField && fieldRefs.current[pendingField]) {
      fieldRefs.current[pendingField].focus();
      pendingFocusFieldRef.current = null;
      return;
    }
    stepLegendRef.current?.focus();
  }, [step]);

  const clearError = (name) => {
    setFormError('');
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name.startsWith('monthlyFee.')) {
      const field = name.split('.')[1];
      setFormData((prev) => ({
        ...prev,
        monthlyFee: { ...prev.monthlyFee, [field]: field === 'exempt' ? checked : value },
      }));
      if (field === 'amount') clearError('monthlyFeeAmount');
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    clearError(name);
  };

  const handleProfileImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Fadlan dooro sawir sax ah.');
      e.target.value = '';
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error('Sawirku waa inuu ka yaraadaa 3 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setFormData((prev) => ({ ...prev, profileImage: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  const validateStep = (targetStep) => {
    const errors = {};
    if (targetStep === 1) {
      if (!formData.fullname.trim()) errors.fullname = 'Fadlan geli magaca ardayga.';
      if (!formData.gender) errors.gender = 'Fadlan dooro jinsiga ardayga.';
      if (!formData.classId) errors.classId = 'Fadlan dooro fasalka ardayga.';
    } else if (targetStep === 2) {
      if (!formData.guardianName.trim()) errors.guardianName = 'Fadlan geli magaca waalidka ama masuulka.';
      if (!formData.guardianType) errors.guardianType = 'Fadlan dooro xiriirka waalidka/masuulka.';
      if (!formData.guardianPhone.trim()) errors.guardianPhone = 'Fadlan geli telefoonka waalidka/masuulka.';
      if (!formData.registrationDate) errors.registrationDate = 'Fadlan geli taariikhda diiwaan gelinta.';
    } else if (targetStep === 3) {
      if (!formData.monthlyFee.exempt) {
        if (!formData.monthlyFee.amount || Number(formData.monthlyFee.amount) <= 0) {
          errors.monthlyFeeAmount = 'Fadlan geli qadarka khidmadda bishii.';
        }
      }
    }
    return errors;
  };

  const focusFirstError = (errors, targetStep) => {
    const ordered = STEP_FIELDS[targetStep] || Object.keys(errors);
    const firstKey = ordered.find((k) => Boolean(errors[k])) || Object.keys(errors)[0];
    if (!firstKey) return;

    if (targetStep !== step) {
      pendingFocusFieldRef.current = firstKey;
      setStep(targetStep);
      return;
    }
    fieldRefs.current[firstKey]?.focus();
  };

  const goToStep = (nextStep) => {
    setFormError('');
    setStep(nextStep);
    setHighestReached((prev) => Math.max(prev, nextStep));
    const meta = WIZARD_STEPS.find((s) => s.number === nextStep);
    if (meta) setAnnouncement(`Tallaabada ${nextStep} ka mid ah ${TOTAL_STEPS}: ${meta.label}`);
  };

  const handleNext = () => {
    const errors = validateStep(step);
    if (Object.keys(errors).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...errors }));
      const firstMsg = errors[Object.keys(errors)[0]];
      setAnnouncement(firstMsg);
      toast.error(firstMsg);
      focusFirstError(errors, step);
      return;
    }
    // Clear current step errors before advancing
    setFieldErrors((prev) => {
      const next = { ...prev };
      (STEP_FIELDS[step] || []).forEach((k) => delete next[k]);
      return next;
    });
    goToStep(Math.min(step + 1, TOTAL_STEPS));
  };

  const handleBack = () => {
    if (step <= 1) return;
    goToStep(step - 1);
  };

  const handleSelectStep = (targetStep) => {
    if (loading || targetStep === step) return;
    if (targetStep < step) {
      goToStep(targetStep);
      return;
    }
    // Validate every step between current and target before jumping forward
    for (let s = step; s < targetStep; s += 1) {
      const errors = validateStep(s);
      if (Object.keys(errors).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...errors }));
        const firstMsg = errors[Object.keys(errors)[0]];
        setAnnouncement(firstMsg);
        toast.error(firstMsg);
        focusFirstError(errors, s);
        return;
      }
    }
    goToStep(targetStep);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    // Pressing Enter on Steps 1–3 advances after validating the current step.
    if (step < TOTAL_STEPS) {
      handleNext();
      return;
    }

    // Validate all required steps before posting
    for (let s = 1; s <= 3; s += 1) {
      const errors = validateStep(s);
      if (Object.keys(errors).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...errors }));
        const firstMsg = errors[Object.keys(errors)[0]];
        setAnnouncement(firstMsg);
        toast.error(firstMsg);
        focusFirstError(errors, s);
        return;
      }
    }

    setFieldErrors({});
    setFormError('');

    try {
      toast.loading('Diiwaangelinaya ardayga...', { id: CREATE_TOAST_ID });
      const payload = {
        ...formData,
        quranStart: formData.quranSurah
          ? { surah: Number(formData.quranSurah), ayah: Number(formData.quranAyah) || null }
          : null,
        assessments: formData.assessments.filter((r) => r.subject || r.grade),
      };
      delete payload.quranSurah;
      delete payload.quranAyah;

      const { success, student, message } = await createStudent(payload);
      toast.dismiss(CREATE_TOAST_ID);

      if (success) {
        const code = student?.studentId;
        toast.success(code ? `Ardayga si guul leh ayaa loo sameeyay — Koodhka: ${code}` : 'Ardayga si guul leh ayaa loo sameeyay');
        navigate('/getAllStudents');
        return;
      }

      const errMsg = message || 'Qalad ayaa ka dhacay ardayga sameynta';
      setFormError(errMsg);
      setAnnouncement(errMsg);

      const mapped = mapBackendErrorToStep(errMsg);
      if (mapped) {
        if (mapped.field) {
          setFieldErrors({ [mapped.field]: errMsg });
          pendingFocusFieldRef.current = mapped.field;
        }
        setStep(mapped.step);
      }
    } catch {
      toast.dismiss(CREATE_TOAST_ID);
      const errMsg = 'Qalad ayaa ka dhacay ardayga sameynta';
      setFormError(errMsg);
      setAnnouncement(errMsg);
      toast.error(errMsg);
    }
  };

  const setExempt = (exempt) => {
    setFormData((prev) => ({ ...prev, monthlyFee: { ...prev.monthlyFee, exempt } }));
    if (exempt) clearError('monthlyFeeAmount');
  };

  const updateAssessment = (index, key, value) =>
    setFormData((p) => ({
      ...p,
      assessments: p.assessments.map((r, i) => (i === index ? { ...r, [key]: value } : r)),
    }));

  const errorInput = (err) => `${inputCls} ${err ? errorInputCls : ''}`;

  const activeStepMeta = WIZARD_STEPS[step - 1];

  return (
    <div className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-10 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            {/* Breadcrumb */}
            <nav aria-label="Breadcrumb" className="mb-3">
              <ol className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-emerald-100/90 sm:text-sm">
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/getAllStudents')}
                    className="rounded px-1 py-0.5 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                  >
                    Ardayda
                  </button>
                </li>
                <li aria-hidden="true">
                  <FiChevronRight className="h-3.5 w-3.5 text-emerald-200/70" />
                </li>
                <li aria-current="page" className="font-semibold text-white">
                  Ku Dar Arday Cusub
                </li>
              </ol>
            </nav>

            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
                <FiUsers className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                  Ku dar Arday Cusub
                </h1>
                <p className="mt-2 max-w-2xl text-sm text-emerald-100 sm:text-base">
                  Buuxi macluumaadka ardayga, waalidka iyo khidmadda.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/getAllStudents')}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white/15 px-6 text-sm font-semibold ring-1 ring-white/30 backdrop-blur transition hover:bg-white/25 md:w-auto"
          >
            <FiArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            Ku noqo Ardayda
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl space-y-6 px-3 pb-28 sm:px-5 lg:px-8">
        {/* 4-Step Progress Indicator */}
        <StudentWizardStepper
          step={step}
          highestReached={highestReached}
          onSelectStep={handleSelectStep}
        />

        {/* Polite screen-reader announcements */}
        <div className="sr-only" role="status" aria-live="polite">
          {announcement}
        </div>

        <form id="create-student-form" onSubmit={handleSubmit} noValidate className="space-y-6">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-semibold text-rose-700 shadow-sm"
            >
              <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {/* Active step accessible heading target */}
          <fieldset className="space-y-6 border-0 p-0">
            <legend
              ref={stepLegendRef}
              tabIndex={-1}
              className="sr-only"
            >
              Tallaabada {activeStepMeta.number}: {activeStepMeta.label}
            </legend>

            {/* STEP 1 — Macluumaadka Ardayga */}
            {step === 1 && (
              <div className="grid items-start gap-6 lg:grid-cols-[0.82fr_1.18fr]">
                {/* Photo */}
                <SectionCard icon={FiImage} title="Sawirka Ardayga (Ikhtiyaari)">
                  <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
                    {formData.profileImage ? (
                      <img
                        src={formData.profileImage}
                        alt="Ardayga"
                        className="h-24 w-24 shrink-0 rounded-full object-cover ring-4 ring-emerald-100"
                      />
                    ) : (
                      <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-300 ring-4 ring-emerald-100">
                        <FiUser className="h-10 w-10" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                        <label
                          htmlFor={fid('profileImage')}
                          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800 ring-1 ring-emerald-200 transition focus-within:ring-4 focus-within:ring-emerald-200 hover:bg-emerald-100"
                        >
                          <FiCamera className="h-4 w-4" aria-hidden="true" />
                          Dooro sawir
                          <input
                            id={fid('profileImage')}
                            type="file"
                            accept="image/*"
                            onChange={handleProfileImage}
                            className="sr-only"
                          />
                        </label>
                        {formData.profileImage && (
                          <button
                            type="button"
                            onClick={() => setFormData((prev) => ({ ...prev, profileImage: '' }))}
                            className="inline-flex min-h-[44px] items-center gap-1 rounded-2xl px-3 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
                          >
                            <FiX className="h-4 w-4" aria-hidden="true" /> Ka saar
                          </button>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-500">
                        Sawirka ardayga waxaa lagu tusi doonaa liiska iyo profile-ka (ugu badnaan 3 MB).
                      </p>
                    </div>
                  </div>
                </SectionCard>

                {/* Student info */}
                <SectionCard icon={FiUser} title="Macluumaadka Ardayga">
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field
                      id={fid('fullname')}
                      label="Magaca Dhan"
                      required
                      error={fieldErrors.fullname}
                      errorId={eid('fullname')}
                      className="md:col-span-2"
                    >
                      <input
                        ref={registerRef('fullname')}
                        id={fid('fullname')}
                        type="text"
                        name="fullname"
                        value={formData.fullname}
                        onChange={handleChange}
                        className={errorInput(fieldErrors.fullname)}
                        placeholder="Geli magaca dhameystiran"
                        autoComplete="name"
                        enterKeyHint="next"
                        required
                        aria-invalid={fieldErrors.fullname ? 'true' : 'false'}
                        aria-describedby={fieldErrors.fullname ? eid('fullname') : undefined}
                      />
                    </Field>

                    <Field
                      id={fid('gender')}
                      label="Jinsiga"
                      required
                      error={fieldErrors.gender}
                      errorId={eid('gender')}
                    >
                      <select
                        ref={registerRef('gender')}
                        id={fid('gender')}
                        name="gender"
                        value={formData.gender}
                        onChange={handleChange}
                        className={errorInput(fieldErrors.gender)}
                        required
                        aria-invalid={fieldErrors.gender ? 'true' : 'false'}
                        aria-describedby={fieldErrors.gender ? eid('gender') : undefined}
                      >
                        <option value="">-- Dooro --</option>
                        <option value="male">Wiil</option>
                        <option value="female">Gabar</option>
                      </select>
                    </Field>

                    <Field
                      id={fid('age')}
                      label="Da'da (Ikhtiyaari)"
                      error={fieldErrors.age}
                      errorId={eid('age')}
                    >
                      <input
                        ref={registerRef('age')}
                        id={fid('age')}
                        type="number"
                        name="age"
                        value={formData.age}
                        onChange={handleChange}
                        className={errorInput(fieldErrors.age)}
                        placeholder="Geli da'da"
                        min="0"
                        enterKeyHint="next"
                        aria-invalid={fieldErrors.age ? 'true' : 'false'}
                        aria-describedby={fieldErrors.age ? eid('age') : undefined}
                      />
                    </Field>

                    <Field
                      id={fid('classId')}
                      label="Fasalka"
                      required
                      error={fieldErrors.classId}
                      errorId={eid('classId')}
                    >
                      <select
                        ref={registerRef('classId')}
                        id={fid('classId')}
                        name="classId"
                        value={formData.classId}
                        onChange={handleChange}
                        className={errorInput(fieldErrors.classId)}
                        required
                        aria-invalid={fieldErrors.classId ? 'true' : 'false'}
                        aria-describedby={fieldErrors.classId ? eid('classId') : undefined}
                      >
                        <option value="">Dooro Fasalka</option>
                        {classes.map((cls) => (
                          <option key={cls._id} value={cls._id}>{cls.name}</option>
                        ))}
                      </select>
                    </Field>

                    <Field id={fid('educationCategory')} label="Heerka Waxbarashada">
                      <select
                        id={fid('educationCategory')}
                        name="educationCategory"
                        value={formData.educationCategory}
                        onChange={handleChange}
                        className={inputCls}
                      >
                        <option value="QURAN">Quran</option>
                        <option value="HIGAAD">Higaad</option>
                      </select>
                    </Field>
                  </div>
                </SectionCard>
              </div>
            )}

            {/* STEP 2 — Waalidka & Cinwaanka */}
            {step === 2 && (
              <div className="grid items-start gap-6 xl:grid-cols-2">
                {/* Guardian */}
                <SectionCard icon={FiPhone} title="Waalidka / Mas'uulka">
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field
                      id={fid('guardianName')}
                      label="Magaca Waalidka / Mas'uulka"
                      required
                      error={fieldErrors.guardianName}
                      errorId={eid('guardianName')}
                    >
                      <input
                        ref={registerRef('guardianName')}
                        id={fid('guardianName')}
                        type="text"
                        name="guardianName"
                        value={formData.guardianName}
                        onChange={handleChange}
                        className={errorInput(fieldErrors.guardianName)}
                        placeholder="Magaca waalidka/mas'uulka"
                        enterKeyHint="next"
                        required
                        aria-invalid={fieldErrors.guardianName ? 'true' : 'false'}
                        aria-describedby={fieldErrors.guardianName ? eid('guardianName') : undefined}
                      />
                    </Field>

                    <Field
                      id={fid('guardianType')}
                      label="Xiriirka"
                      required
                      error={fieldErrors.guardianType}
                      errorId={eid('guardianType')}
                    >
                      <select
                        ref={registerRef('guardianType')}
                        id={fid('guardianType')}
                        name="guardianType"
                        value={formData.guardianType}
                        onChange={handleChange}
                        className={errorInput(fieldErrors.guardianType)}
                        required
                        aria-invalid={fieldErrors.guardianType ? 'true' : 'false'}
                        aria-describedby={fieldErrors.guardianType ? eid('guardianType') : undefined}
                      >
                        <option value="">-- Dooro Xiriirka --</option>
                        <option value="father">Aabe</option>
                        <option value="mother">Hooyo</option>
                        <option value="guardian">Mas'uul Kale</option>
                      </select>
                    </Field>

                    <Field
                      id={fid('guardianPhone')}
                      label="Telefoonka Mas'uulka"
                      required
                      error={fieldErrors.guardianPhone}
                      errorId={eid('guardianPhone')}
                      className="md:col-span-2"
                    >
                      <input
                        ref={registerRef('guardianPhone')}
                        id={fid('guardianPhone')}
                        type="tel"
                        name="guardianPhone"
                        value={formData.guardianPhone}
                        onChange={handleChange}
                        className={errorInput(fieldErrors.guardianPhone)}
                        placeholder="+252..."
                        inputMode="tel"
                        enterKeyHint="next"
                        required
                        aria-invalid={fieldErrors.guardianPhone ? 'true' : 'false'}
                        aria-describedby={fieldErrors.guardianPhone ? eid('guardianPhone') : undefined}
                      />
                    </Field>

                    <Field id={fid('motherNumber')} label="Lambarka Hooyo (Ikhtiyaari)">
                      <input
                        id={fid('motherNumber')}
                        type="tel"
                        name="motherNumber"
                        value={formData.motherNumber}
                        onChange={handleChange}
                        className={inputCls}
                        placeholder="Geli lambarka hooyo"
                        inputMode="tel"
                        enterKeyHint="next"
                      />
                    </Field>

                    <Field id={fid('fatherNumber')} label="Lambarka Aabo (Ikhtiyaari)">
                      <input
                        id={fid('fatherNumber')}
                        type="tel"
                        name="fatherNumber"
                        value={formData.fatherNumber}
                        onChange={handleChange}
                        className={inputCls}
                        placeholder="Geli lambarka aabo"
                        inputMode="tel"
                        enterKeyHint="next"
                      />
                    </Field>
                  </div>
                </SectionCard>

                {/* Registration & Address */}
                <SectionCard icon={FiCalendar} title="Diiwaan Gelinta iyo Cinwaanka">
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field
                      id={fid('registrationDate')}
                      label="Taariikhda Diiwaan Gelinta"
                      required
                      error={fieldErrors.registrationDate}
                      errorId={eid('registrationDate')}
                      hint="Muhim: Deyn bishii waxaa laga bilaabi doonaa bishan diiwaan gelinta."
                      className="md:col-span-2"
                    >
                      <input
                        ref={registerRef('registrationDate')}
                        id={fid('registrationDate')}
                        type="date"
                        name="registrationDate"
                        value={formData.registrationDate}
                        onChange={handleChange}
                        className={errorInput(fieldErrors.registrationDate)}
                        required
                        aria-invalid={fieldErrors.registrationDate ? 'true' : 'false'}
                        aria-describedby={fieldErrors.registrationDate ? eid('registrationDate') : undefined}
                      />
                    </Field>

                    <Field id={fid('address')} label="Cinwaanka / Xaafadda">
                      <input
                        id={fid('address')}
                        type="text"
                        name="address"
                        value={formData.address}
                        onChange={handleChange}
                        className={inputCls}
                        placeholder="Xaafadda ama cinwaanka buuxa"
                        autoComplete="street-address"
                        enterKeyHint="next"
                      />
                    </Field>

                    <Field id={fid('previousMadrasah')} label="Madrasadii Hore">
                      <input
                        id={fid('previousMadrasah')}
                        type="text"
                        name="previousMadrasah"
                        value={formData.previousMadrasah}
                        onChange={handleChange}
                        className={inputCls}
                        placeholder="Magaca madarasadda hore (ikhtiyaari)"
                        enterKeyHint="next"
                      />
                    </Field>

                    <Field id={fid('notes')} label="Qoraal / Baahi Gaar ah" className="md:col-span-2">
                      <textarea
                        id={fid('notes')}
                        name="notes"
                        value={formData.notes}
                        onChange={handleChange}
                        rows="3"
                        className={inputCls}
                        placeholder="Ku dar qoraallo faahfaahsan (ikhtiyaari)"
                      />
                    </Field>
                  </div>
                </SectionCard>
              </div>
            )}

            {/* STEP 3 — Fee-ga Ardayga (USD) */}
            {step === 3 && (
              <div className="mx-auto w-full max-w-2xl">
                <SectionCard icon={FiDollarSign} title="Fee-ga Ardayga (USD)">
                  <span className={labelCls}>
                    Qaabka Khidmadda <span aria-hidden="true" className="text-rose-500">*</span>
                  </span>
                  <div className="flex flex-wrap gap-3">
                    <SegmentButton selected={!formData.monthlyFee.exempt} onClick={() => setExempt(false)}>
                      Khidmadda Bishii
                    </SegmentButton>
                    <SegmentButton selected={formData.monthlyFee.exempt} onClick={() => setExempt(true)}>
                      Ka Dhaaf / No Fee
                    </SegmentButton>
                  </div>

                  {!formData.monthlyFee.exempt && (
                    <Field
                      id={fid('monthlyFeeAmount')}
                      label="Qadarka Khidmadda Bishii ($)"
                      required
                      hint="Geli lacagta bishii. Isbeddelka mustaqbalka ma saameeyo diiwaannadii hore."
                      className="mt-6 md:max-w-sm"
                      error={fieldErrors.monthlyFeeAmount}
                      errorId={eid('monthlyFeeAmount')}
                    >
                      <input
                        ref={registerRef('monthlyFeeAmount')}
                        id={fid('monthlyFeeAmount')}
                        type="number"
                        min="0.01"
                        step="0.01"
                        name="monthlyFee.amount"
                        value={formData.monthlyFee.amount}
                        onChange={handleChange}
                        className={errorInput(fieldErrors.monthlyFeeAmount)}
                        placeholder="Misol: 10.00"
                        inputMode="decimal"
                        enterKeyHint="next"
                        required
                        aria-invalid={fieldErrors.monthlyFeeAmount ? 'true' : 'false'}
                        aria-describedby={fieldErrors.monthlyFeeAmount ? eid('monthlyFeeAmount') : undefined}
                      />
                    </Field>
                  )}

                  {formData.monthlyFee.exempt && (
                    <p className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm font-medium text-emerald-900">
                      Ardaygan waxaa laga dhaafay khidmadda bishii (No Fee).
                    </p>
                  )}
                </SectionCard>
              </div>
            )}

            {/* STEP 4 — Waxbarashada & Qiimeynta */}
            {step === 4 && (
              <div className="space-y-6">
                {/* Quran / Higaad start */}
                <SectionCard icon={FiBookOpen} title="Suuradda laga bilaabayo">
                  <div className="grid gap-4 md:grid-cols-3">
                    <Field id={fid('quranSurah')} label="Suuradda">
                      <select
                        id={fid('quranSurah')}
                        name="quranSurah"
                        value={formData.quranSurah}
                        onChange={(e) => setFormData((p) => ({ ...p, quranSurah: e.target.value, quranAyah: '' }))}
                        className={inputCls}
                      >
                        <option value="">-- Dooro --</option>
                        {QURAN_SURAHS.map((surah) => (
                          <option key={surah.number} value={surah.number}>{surah.arabic} — {surah.name}</option>
                        ))}
                      </select>
                    </Field>

                    <Field id={fid('quranAyah')} label="Aayadda">
                      <input
                        id={fid('quranAyah')}
                        type="number"
                        min="1"
                        name="quranAyah"
                        value={formData.quranAyah}
                        onChange={handleChange}
                        className={inputCls}
                        inputMode="numeric"
                        enterKeyHint="next"
                      />
                    </Field>

                    <Field id={fid('higaadStart')} label="Higaadda laga bilaabayo">
                      <input
                        id={fid('higaadStart')}
                        type="text"
                        name="higaadStart"
                        value={formData.higaadStart}
                        onChange={handleChange}
                        className={inputCls}
                        enterKeyHint="next"
                      />
                    </Field>
                  </div>
                </SectionCard>

                {/* Assessment */}
                <SectionCard icon={FiAward} title="Imtixaanka Qiimeynta">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="min-w-0 flex-1 text-sm text-slate-500">
                      Maaddo dooro, darajada qor, kuna dar safaf kale haddii loo baahdo.
                    </p>
                    <button
                      type="button"
                      aria-pressed={formData.assessmentActive}
                      onClick={() => setFormData((p) => ({ ...p, assessmentActive: !p.assessmentActive }))}
                      className={`rounded-full px-4 py-1.5 text-sm font-bold text-white shadow transition hover:brightness-110 ${
                        formData.assessmentActive ? 'bg-emerald-600' : 'bg-slate-500'
                      }`}
                    >
                      {formData.assessmentActive ? 'Firfircoon' : 'La joojiyay'}
                    </button>
                  </div>

                  <div className="space-y-3">
                    {formData.assessments.map((row, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <select
                          aria-label={`Maaddada ${index + 1}`}
                          value={row.subject}
                          onChange={(e) => updateAssessment(index, 'subject', e.target.value)}
                          className={`${inputCls} flex-1`}
                        >
                          <option value="">-- Dooro --</option>
                          {ASSESSMENT_SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <input
                          type="text"
                          aria-label={`Darajada ${index + 1}`}
                          value={row.grade}
                          placeholder="Darajada"
                          onChange={(e) => updateAssessment(index, 'grade', e.target.value)}
                          className={`${inputCls} w-28 shrink-0 sm:w-36`}
                        />
                        <button
                          type="button"
                          onClick={() => setFormData((p) => ({ ...p, assessments: p.assessments.filter((_, i) => i !== index) }))}
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-rose-600 transition hover:bg-rose-50"
                          title="Ka saar"
                          aria-label="Ka saar"
                        >
                          <FiTrash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setFormData((p) => ({ ...p, assessments: [...p.assessments, { subject: '', grade: '' }] }))}
                    className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-800 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                  >
                    <FiPlus className="h-4 w-4" aria-hidden="true" /> Ku dar saf
                  </button>
                </SectionCard>
              </div>
            )}
          </fieldset>
        </form>
      </main>

      {/* Sticky Footer Action Bar (desktop + mobile) */}
      <footer className="sticky bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => navigate('/getAllStudents')}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-2xl bg-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400 sm:px-6"
          >
            Jooji
          </button>

          <div className="flex flex-1 items-center justify-end gap-2 sm:flex-initial sm:gap-3">
            {step > 1 && (
              <button
                type="button"
                onClick={handleBack}
                disabled={loading}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:px-6"
              >
                <FiArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Ka noqo</span>
              </button>
            )}

            {step < TOTAL_STEPS ? (
              <button
                type="submit"
                form="create-student-form"
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 sm:flex-initial sm:px-8"
              >
                <span>Xiga</span>
                <FiArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="submit"
                form="create-student-form"
                disabled={loading}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-initial sm:px-8"
              >
                <FiSave className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{loading ? 'Kaydaya...' : 'Kaydi Ardayga'}</span>
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};

export default CreateStudent;
