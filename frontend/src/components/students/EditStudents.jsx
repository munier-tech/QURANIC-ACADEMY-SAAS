import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  FiSave, FiArrowLeft, FiTrash2, FiRotateCcw, FiX, FiPlus, FiUser, FiImage, FiDollarSign, FiPhone,
  FiBookOpen, FiAward, FiCamera, FiUserX,
} from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import useStudentsStore from '../../store/studentsStore';
import useClassesStore from '../../store/classesStore';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { QURAN_SURAHS } from '../../data/quranSurahs';

const SAVE_TOAST_ID = 'student-edit-save';
const STATUS_TOAST_ID = 'student-edit-status';

// Assessment subjects (Maaddo) — kept separate from the Exams module.
const ASSESSMENT_SUBJECTS = ['Higaad', 'Quraan', 'إملاء', 'التجويد', 'الخط', 'العقيدة', 'القراءة'];

const DICT = {
  so: {
    title: 'Edit Ardayga', back: 'Ku noqo Ardayda', save: 'Kaydi', saving: 'Kaydaya...',
    deactivate: 'Hakii', activate: 'Hawlgelin', deactivated: 'La hakiyay', active: 'Firfircoon',
    photo: 'Sawirka Ardayga (Ikhtiyaari)', changePhoto: 'Beddel sawirka', removePhoto: 'Ka saar sawirka',
    fullname: 'Magaca Ardayga', gender: 'Jinsi', male: 'Wiil', female: 'Gabar',
    class: 'Fasalka', monthlyFee: 'Fee-ga Bishii (USD)', feeType: 'Qaabka Khidmadda',
    fixed: 'Khidmadda Bishii', exempt: 'Ka Dhaaf / No Fee', amount: 'Qadarka Khidmadda Bishii ($)',
    paidLabel: 'Lacag la bixiyay', balanceLabel: 'Haraaga',
    guardianName: 'Magaca Masuulka', guardianType: 'Xidhiidhka', guardianPhone: 'Telefoon',
    address: 'Cinwaan', father: 'Aabe', mother: 'Hooyo', other: 'Mas\'uul Kale',
    quranStart: 'Suuradda laga bilaabayo', ayah: 'Aayadda', higaadStart: 'Higaadda laga bilaabayo (ikhtiyaari)',
    assessmentTitle: 'Imtixaanka Qiimeynta', assessmentHelp: 'Maaddo dooro, darajada qor, kuna dar safaf kale haddii loo baahdo.',
    subject: 'Maaddo', grade: 'Darajada', addRow: 'Ku dar saf', removeRow: 'Ka saar',
    assessmentOn: 'Firfircoon', assessmentOff: 'La joojiyay',
    noStudent: 'Ardayga lama helin', loadError: 'Ardayga lama soo gelin karin',
    savedOk: 'Ardayga waa la cusboonaysiiyay', statusUpdated: 'Xaaladda ardayga waa la beddelay',
    basics: 'Macluumaadka Aasaasiga ah', guardianTitle: 'Waalidka / Mas\'uulka', startTitle: 'Bilowga Waxbarashada',
  },
  en: {
    title: 'Edit Student', back: 'Back to Students', save: 'Save', saving: 'Saving...',
    deactivate: 'Deactivate', activate: 'Activate', deactivated: 'Deactivated', active: 'Active',
    photo: 'Student Photo (Optional)', changePhoto: 'Change photo', removePhoto: 'Remove photo',
    fullname: 'Full Name', gender: 'Gender', male: 'Male', female: 'Female',
    class: 'Class', monthlyFee: 'Monthly Fee (USD)', feeType: 'Fee arrangement',
    fixed: 'Fixed Monthly Fee', exempt: 'Exempt / No Fee', amount: 'Monthly Fee Amount ($)',
    paidLabel: 'Paid', balanceLabel: 'Balance',
    guardianName: 'Guardian Name', guardianType: 'Relationship', guardianPhone: 'Phone',
    address: 'Address', father: 'Father', mother: 'Mother', other: 'Other Guardian',
    quranStart: 'Starting Surah', ayah: 'Ayah', higaadStart: 'Starting Higaad Point (Optional)',
    assessmentTitle: 'Assessment', assessmentHelp: 'Choose a subject, write the grade, and add more rows if needed.',
    subject: 'Subject', grade: 'Grade', addRow: 'Add row', removeRow: 'Remove',
    assessmentOn: 'Active', assessmentOff: 'Deactivated',
    noStudent: 'Student not found', loadError: 'Could not load the student',
    savedOk: 'Student updated successfully', statusUpdated: 'Student status updated',
    basics: 'Basic Information', guardianTitle: 'Guardian', startTitle: 'Learning Start',
  },
  ar: {
    title: 'تعديل الطالب', back: 'العودة إلى الطلاب', save: 'حفظ', saving: 'جارٍ الحفظ...',
    deactivate: 'تعطيل', activate: 'تفعيل', deactivated: 'معطّل', active: 'نشط',
    photo: 'صورة الطالب (اختياري)', changePhoto: 'تغيير الصورة', removePhoto: 'إزالة الصورة',
    fullname: 'اسم الطالب', gender: 'الجنس', male: 'ذكر', female: 'أنثى',
    class: 'الفصل', monthlyFee: 'الرسوم الشهرية (USD)', feeType: 'نظام الرسوم',
    fixed: 'رسوم شهرية ثابتة', exempt: 'إعفاء / بدون رسوم', amount: 'مبلغ الرسوم الشهري ($)',
    paidLabel: 'المدفوع', balanceLabel: 'الرصيد',
    guardianName: 'اسم ولي الأمر', guardianType: 'صلة القرابة', guardianPhone: 'الهاتف',
    address: 'العنوان', father: 'الأب', mother: 'الأم', other: 'ولي أمر آخر',
    quranStart: 'السورة التي بدأ منها', ayah: 'الآية', higaadStart: 'نقطة بداية الحفظ (اختياري)',
    assessmentTitle: 'التقييم', assessmentHelp: 'اختر المادة، اكتب الدرجة، وأضف صفوفًا أخرى إذا لزم الأمر.',
    subject: 'المادة', grade: 'الدرجة', addRow: 'إضافة صف', removeRow: 'إزالة',
    assessmentOn: 'نشط', assessmentOff: 'معطّل',
    noStudent: 'لم يتم العثور على الطالب', loadError: 'تعذر تحميل الطالب',
    savedOk: 'تم تحديث الطالب بنجاح', statusUpdated: 'تم تحديث حالة الطالب',
    basics: 'المعلومات الأساسية', guardianTitle: 'ولي الأمر', startTitle: 'بداية التعلّم',
  },
};

/* ------------------------------------------------------------------ */
/* System design (emerald + gold)                                      */
/* ------------------------------------------------------------------ */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = 'rounded-2xl bg-white shadow-sm ring-1 ring-emerald-100';
const labelCls = 'mb-1.5 block text-sm font-semibold text-stone-700';
const inputCls =
  'w-full min-w-0 rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-400';
const primaryBtnCls =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 px-7 text-sm font-bold text-white shadow-lg shadow-emerald-900/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60';

const SectionCard = ({ icon: Icon, title, children, className = '' }) => (
  <section className={`${cardCls} p-5 sm:p-6 ${className}`}>
    <h2 className="mb-5 flex items-center gap-3 text-base font-bold text-emerald-900">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      {title}
    </h2>
    {children}
  </section>
);

const Field = ({ label, required, hint, children, className = '' }) => (
  <div className={`min-w-0 ${className}`}>
    <label className={labelCls}>
      {label}
      {required && <span className="ml-1 text-rose-500">*</span>}
    </label>
    {children}
    {hint && <p className="mt-1.5 text-xs text-stone-500">{hint}</p>}
  </div>
);

const SegmentButton = ({ selected, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={selected}
    className={`rounded-xl border-2 px-4 py-2.5 text-sm font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 ${
      selected
        ? 'border-emerald-700 bg-emerald-700 text-white shadow-md shadow-emerald-900/20'
        : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
    }`}
  >
    {children}
  </button>
);

const Spinner = () => (
  <div className="flex h-screen items-center justify-center">
    <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-emerald-600" />
  </div>
);

const EditStudent = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { language } = useTeacherLanguage();
  const t = DICT[language] || DICT.so;
  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const { selectedStudent, fetchStudentById, updateStudent, setStudentActive, loading } = useStudentsStore();
  const { classes, fetchClasses } = useClassesStore();

  const [formData, setFormData] = useState(null);
  const [statusBusy, setStatusBusy] = useState(false);

  useEffect(() => { fetchClasses(); }, [fetchClasses]);

  useEffect(() => {
    let active = true;
    fetchStudentById(id).then((res) => {
      if (!active || !res?.success || !res.student) return;
      const s = res.student;
      setFormData({
        fullname: s.fullname || '',
        gender: s.gender || 'male',
        classId: s.class?._id || '',
        profileImage: s.profileImage || '',
        monthlyFee: {
          amount: s.monthlyFee?.amount ?? '',
          exempt: Boolean(s.monthlyFee?.exempt),
        },
        guardianName: s.guardianName || '',
        guardianType: s.guardianType || '',
        guardianPhone: s.guardianPhone || '',
        address: s.address || '',
        quranSurah: s.quranStart?.surah ?? '',
        quranAyah: s.quranStart?.ayah ?? '',
        higaadStart: s.higaadStart || '',
        assessmentActive: Boolean(s.assessmentActive),
        assessments: Array.isArray(s.assessments) && s.assessments.length
          ? s.assessments.map((a) => ({ subject: a.subject || '', grade: a.grade || '' }))
          : [{ subject: '', grade: '' }],
      });
    });
    return () => { active = false; };
  }, [id, fetchStudentById]);

  const selectedSurah = useMemo(
    () => QURAN_SURAHS.find((surah) => String(surah.number) === String(formData?.quranSurah)),
    [formData?.quranSurah]
  );

  if (!formData || !selectedStudent) {
    return <Spinner />;
  }

  const setField = (name, value) => setFormData((prev) => ({ ...prev, [name]: value }));

  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error(t.photo); e.target.value = ''; return; }
    if (file.size > 3 * 1024 * 1024) { toast.error('3 MB'); e.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => setField('profileImage', String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const updateAssessment = (index, key, value) => {
    setFormData((prev) => ({
      ...prev,
      assessments: prev.assessments.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
    }));
  };
  const addAssessment = () => setFormData((prev) => ({ ...prev, assessments: [...prev.assessments, { subject: '', grade: '' }] }));
  const removeAssessment = (index) => setFormData((prev) => ({ ...prev, assessments: prev.assessments.filter((_, i) => i !== index) }));
  const setExempt = (exempt) => setFormData((p) => ({ ...p, monthlyFee: { ...p.monthlyFee, exempt } }));

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.fullname.trim()) { toast.error(t.fullname); return; }
    if (!formData.monthlyFee.exempt && (!formData.monthlyFee.amount || Number(formData.monthlyFee.amount) <= 0)) {
      toast.error(t.amount); return;
    }
    const payload = {
      fullname: formData.fullname,
      gender: formData.gender,
      classId: formData.classId || null,
      profileImage: formData.profileImage,
      monthlyFee: { amount: formData.monthlyFee.amount, exempt: formData.monthlyFee.exempt },
      guardianName: formData.guardianName,
      guardianType: formData.guardianType,
      guardianPhone: formData.guardianPhone,
      address: formData.address,
      quranStart: formData.quranSurah ? { surah: Number(formData.quranSurah), ayah: Number(formData.quranAyah) || null } : null,
      higaadStart: formData.higaadStart,
      assessmentActive: formData.assessmentActive,
      assessments: formData.assessments.filter((r) => r.subject || r.grade),
    };
    try {
      toast.loading(t.saving, { id: SAVE_TOAST_ID });
      const { success } = await updateStudent(id, payload);
      toast.dismiss(SAVE_TOAST_ID);
      if (success) { toast.success(t.savedOk); await fetchStudentById(id); }
    } catch (err) {
      toast.dismiss(SAVE_TOAST_ID);
      toast.error(t.loadError || 'Failed to load student');
    }
  };

  const toggleStatus = async () => {
    const nextActive = selectedStudent.isActive === false;
    setStatusBusy(true);
    try {
      toast.loading(t.saving, { id: STATUS_TOAST_ID });
      const { success } = await setStudentActive(id, nextActive);
      toast.dismiss(STATUS_TOAST_ID);
      if (success) { toast.success(t.statusUpdated); await fetchStudentById(id); }
    } catch {
      toast.dismiss(STATUS_TOAST_ID);
    } finally {
      setStatusBusy(false);
    }
  };

  const isActive = selectedStudent.isActive !== false;
  const feeTotal = selectedStudent.fee?.total || 0;
  const feePaid = selectedStudent.fee?.paid || 0;

  return (
    <div dir={dir} className="w-full space-y-6 px-3 py-4 sm:px-5 sm:py-6 lg:px-8">
      {/* Banner */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-700 px-6 py-5 text-white shadow-md ring-1 ring-amber-300/30">
        <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: STAR_PATTERN }} />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            {formData.profileImage ? (
              <img src={formData.profileImage} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-amber-300" />
            ) : (
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-emerald-950 shadow-lg shadow-amber-500/30">
                <FiUser className="h-7 w-7" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-200">{t.title}</p>
              <h1 className="truncate text-xl font-semibold sm:text-2xl" title={selectedStudent.fullname}>{selectedStudent.fullname}</h1>
              <p className="font-mono text-xs text-emerald-100">{selectedStudent.studentId || '—'}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${isActive ? 'bg-emerald-200 text-emerald-950' : 'bg-rose-200 text-rose-950'}`}>
              <span className={`h-2 w-2 rounded-full ${isActive ? 'bg-emerald-600' : 'bg-rose-600'}`} aria-hidden="true" />
              {isActive ? t.active : t.deactivated}
            </span>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-white/25"
            >
              <FiArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              {t.back}
            </button>
          </div>
        </div>
      </header>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid items-start gap-6 xl:grid-cols-2">
          {/* Photo */}
          <SectionCard icon={FiImage} title={t.photo}>
            <div className="flex flex-wrap items-center gap-5">
              {formData.profileImage ? (
                <img src={formData.profileImage} alt="" className="h-24 w-24 rounded-full object-cover ring-4 ring-emerald-100" />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-emerald-50 text-emerald-300 ring-4 ring-emerald-100">
                  <FiUser className="h-10 w-10" aria-hidden="true" />
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800 ring-1 ring-emerald-200 transition focus-within:ring-4 hover:bg-emerald-100">
                  <FiCamera className="h-4 w-4" aria-hidden="true" />
                  {t.changePhoto}
                  <input type="file" accept="image/*" onChange={handlePhoto} className="sr-only" />
                </label>
                {formData.profileImage && (
                  <button
                    type="button"
                    onClick={() => setField('profileImage', '')}
                    className="inline-flex items-center gap-1 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
                  >
                    <FiX className="h-4 w-4" aria-hidden="true" /> {t.removePhoto}
                  </button>
                )}
              </div>
            </div>
          </SectionCard>

          {/* Basics */}
          <SectionCard icon={FiUser} title={t.basics}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={t.fullname} required className="md:col-span-2">
                <input type="text" value={formData.fullname} onChange={(e) => setField('fullname', e.target.value)} required className={inputCls} />
              </Field>
              <Field label={t.gender}>
                <select value={formData.gender} onChange={(e) => setField('gender', e.target.value)} className={inputCls}>
                  <option value="male">{t.male}</option>
                  <option value="female">{t.female}</option>
                </select>
              </Field>
              <Field label={t.class}>
                <select value={formData.classId} onChange={(e) => setField('classId', e.target.value)} className={inputCls}>
                  <option value="">—</option>
                  {classes.map((cls) => (
                    <option key={cls._id} value={cls._id}>{cls.name}{cls.nameAr ? ` (${cls.nameAr})` : ''}</option>
                  ))}
                </select>
              </Field>
            </div>
          </SectionCard>

          {/* Fee */}
          <SectionCard icon={FiDollarSign} title={t.monthlyFee}>
            <span className={labelCls}>{t.feeType}</span>
            <div className="flex flex-wrap gap-3">
              <SegmentButton selected={!formData.monthlyFee.exempt} onClick={() => setExempt(false)}>{t.fixed}</SegmentButton>
              <SegmentButton selected={formData.monthlyFee.exempt} onClick={() => setExempt(true)}>{t.exempt}</SegmentButton>
            </div>
            {!formData.monthlyFee.exempt && (
              <Field label={t.amount} required className="mt-5 md:max-w-sm">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.monthlyFee.amount}
                  onChange={(e) => setFormData((p) => ({ ...p, monthlyFee: { ...p.monthlyFee, amount: e.target.value } }))}
                  className={inputCls}
                />
              </Field>
            )}
            <div className="mt-5 grid max-w-md grid-cols-2 gap-3">
              <div className="rounded-xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
                <p className="text-xs font-semibold text-emerald-800">{t.paidLabel}</p>
                <p className="mt-1 text-xl font-extrabold text-emerald-700">${feePaid}</p>
              </div>
              <div className="rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200">
                <p className="text-xs font-semibold text-amber-800">{t.balanceLabel}</p>
                <p className="mt-1 text-xl font-extrabold text-amber-700">${Math.max(0, feeTotal - feePaid)}</p>
              </div>
            </div>
          </SectionCard>

          {/* Guardian */}
          <SectionCard icon={FiPhone} title={t.guardianTitle}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={t.guardianName}>
                <input type="text" value={formData.guardianName} onChange={(e) => setField('guardianName', e.target.value)} className={inputCls} />
              </Field>
              <Field label={t.guardianType}>
                <select value={formData.guardianType} onChange={(e) => setField('guardianType', e.target.value)} className={inputCls}>
                  <option value="">—</option>
                  <option value="father">{t.father}</option>
                  <option value="mother">{t.mother}</option>
                  <option value="guardian">{t.other}</option>
                </select>
              </Field>
              <Field label={t.guardianPhone}>
                <input type="tel" value={formData.guardianPhone} onChange={(e) => setField('guardianPhone', e.target.value)} className={inputCls} />
              </Field>
              <Field label={t.address}>
                <input type="text" value={formData.address} onChange={(e) => setField('address', e.target.value)} className={inputCls} />
              </Field>
            </div>
          </SectionCard>

          {/* Quran / Higaad start */}
          <SectionCard icon={FiBookOpen} title={t.startTitle}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={t.quranStart} className="md:col-span-2">
                <select
                  value={formData.quranSurah}
                  onChange={(e) => setFormData((p) => ({ ...p, quranSurah: e.target.value, quranAyah: '' }))}
                  className={inputCls}
                >
                  <option value="">—</option>
                  {QURAN_SURAHS.map((surah) => (
                    <option key={surah.number} value={surah.number}>{surah.arabic} — {surah.name}</option>
                  ))}
                </select>
              </Field>
              <Field label={t.ayah}>
                <input
                  type="number"
                  min="1"
                  max={selectedSurah?.ayahCount || undefined}
                  value={formData.quranAyah}
                  onChange={(e) => setField('quranAyah', e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Field label={t.higaadStart}>
                <input type="text" value={formData.higaadStart} onChange={(e) => setField('higaadStart', e.target.value)} className={inputCls} />
              </Field>
            </div>
          </SectionCard>

          {/* Assessment */}
          <SectionCard icon={FiAward} title={t.assessmentTitle}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 flex-1 text-sm text-stone-500">{t.assessmentHelp}</p>
              <button
                type="button"
                onClick={() => setField('assessmentActive', !formData.assessmentActive)}
                className={`rounded-full px-4 py-1.5 text-sm font-bold text-white shadow transition hover:brightness-110 ${
                  formData.assessmentActive ? 'bg-emerald-600' : 'bg-stone-500'
                }`}
              >
                {formData.assessmentActive ? t.assessmentOn : t.assessmentOff}
              </button>
            </div>
            <div className="space-y-3">
              {formData.assessments.map((row, index) => (
                <div key={index} className="flex items-center gap-2">
                  <select
                    value={row.subject}
                    onChange={(e) => updateAssessment(index, 'subject', e.target.value)}
                    className={`${inputCls} flex-1`}
                  >
                    <option value="">—</option>
                    {ASSESSMENT_SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <input
                    type="text"
                    value={row.grade}
                    onChange={(e) => updateAssessment(index, 'grade', e.target.value)}
                    placeholder={t.grade}
                    className={`${inputCls} w-28 shrink-0 sm:w-36`}
                  />
                  <button
                    type="button"
                    onClick={() => removeAssessment(index)}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-rose-600 transition hover:bg-rose-50"
                    title={t.removeRow}
                    aria-label={t.removeRow}
                  >
                    <FiTrash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={addAssessment}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-800 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
            >
              <FiPlus className="h-4 w-4" aria-hidden="true" /> {t.addRow}
            </button>
          </SectionCard>
        </div>

        {/* Actions */}
        <div className={`${cardCls} flex flex-col gap-3 p-5 sm:flex-row sm:justify-end`}>
          <button
            type="button"
            onClick={toggleStatus}
            disabled={statusBusy}
            className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-6 text-sm font-bold transition disabled:opacity-60 ${
              isActive
                ? 'border-rose-200 bg-white text-rose-700 hover:bg-rose-50'
                : 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            {isActive ? <FiUserX className="h-4 w-4" aria-hidden="true" /> : <FiRotateCcw className="h-4 w-4" aria-hidden="true" />}
            {isActive ? t.deactivate : t.activate}
          </button>
          <button type="submit" disabled={loading} className={primaryBtnCls}>
            <FiSave className="h-4 w-4" aria-hidden="true" />
            {loading ? t.saving : t.save}
          </button>
        </div>
      </form>
    </div>
  );
};

export default EditStudent;