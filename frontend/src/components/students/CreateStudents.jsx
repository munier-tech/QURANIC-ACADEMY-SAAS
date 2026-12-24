import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiSave, FiArrowLeft, FiUser, FiUsers, FiImage, FiDollarSign, FiPhone, FiCalendar, FiBookOpen,
  FiAward, FiPlus, FiTrash2, FiCamera, FiX,
} from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import useStudentsStore from '../../store/studentsStore';
import useClassesStore from '../../store/classesStore';
import { QURAN_SURAHS } from '../../data/quranSurahs';

const CREATE_TOAST_ID = 'student-create';

const ASSESSMENT_SUBJECTS = ['Higaad', 'Quraan', 'إملاء', 'التجويد', 'الخط', 'العقيدة', 'القراءة'];

/* ----------------------------- shared styles ----------------------------- */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6';
const labelCls = 'mb-1.5 block text-sm font-semibold text-slate-700';
const inputCls =
  'w-full min-w-0 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm';
const errorInputCls = 'border-2 border-rose-500 focus:border-rose-600 focus:ring-rose-100';

const SectionCard = ({ icon: Icon, title, children, className = '' }) => (
  <section className={`${cardCls} ${className}`}>
    <h2 className="mb-5 flex items-center gap-3 text-base font-bold text-slate-900">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      {title}
    </h2>
    {children}
  </section>
);

const Field = ({ label, required, hint, children, className = '', error }) => (
  <div className={`min-w-0 ${className}`}>
    <label className={labelCls}>
      {label}
      {required && <span className="ml-1 text-rose-500">*</span>}
    </label>
    {children}
    {error && <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>}
    {hint && !error && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
  </div>
);

const SegmentButton = ({ selected, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={selected}
    className={`rounded-2xl border px-4 py-2.5 text-sm font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 ${
      selected
        ? 'border-emerald-700 bg-emerald-700 text-white shadow-md shadow-emerald-500/30'
        : 'border-slate-200 bg-white text-slate-700 hover:bg-emerald-50'
    }`}
  >
    {children}
  </button>
);

const CreateStudent = () => {
  const navigate = useNavigate();
  const { createStudent, loading } = useStudentsStore();
  const { classes } = useClassesStore();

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

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name.startsWith('monthlyFee.')) {
      const field = name.split('.')[1];
      setFormData(prev => ({ ...prev, monthlyFee: { ...prev.monthlyFee, [field]: field === 'exempt' ? checked : value } }));
      return;
    }
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (fieldErrors[name]) {
      setFieldErrors(prev => { const next = { ...prev }; delete next[name]; return next; });
    }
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
    reader.onload = () => setFormData(prev => ({ ...prev, profileImage: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = {};

    if (!formData.fullname.trim()) errors.fullname = 'Fadlan geli magaca ardayga.';
    if (!formData.gender) errors.gender = 'Fadlan dooro jinsiga ardayga.';
    if (!formData.classId) errors.classId = 'Fadlan dooro fasalka ardayga.';
    if (!formData.guardianName.trim()) errors.guardianName = 'Fadlan geli magaca waalidka ama masuulka.';
    if (!formData.guardianType) errors.guardianType = 'Fadlan dooro xiriirka waalidka/masuulka.';
    if (!formData.guardianPhone.trim()) errors.guardianPhone = 'Fadlan geli telefoonka waalidka/masuulka.';
    if (!formData.registrationDate) errors.registrationDate = 'Fadlan geli taariikhda diiwaan gelinta.';

    if (formData.monthlyFee.exempt) {
      // exempt
    } else {
      if (!formData.monthlyFee.amount || Number(formData.monthlyFee.amount) <= 0) {
        errors.monthlyFeeAmount = 'Fadlan geli qadarka khidmadda bishii.';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const firstKey = Object.keys(errors)[0];
      toast.error(errors[firstKey]);
      return;
    }
    setFieldErrors({});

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
      const { success, student } = await createStudent(payload);
      toast.dismiss(CREATE_TOAST_ID);
      if (success) {
        const code = student?.studentId;
        toast.success(code ? `Ardayga si guul leh ayaa loo sameeyay — Koodhka: ${code}` : 'Ardayga si guul leh ayaa loo sameeyay');
        navigate('/getAllStudents');
      }
    } catch (error) {
      toast.dismiss(CREATE_TOAST_ID);
      toast.error('Qalad ayaa ka dhacay ardayga sameynta');
    }
  };

  const setExempt = (exempt) => setFormData(prev => ({ ...prev, monthlyFee: { ...prev.monthlyFee, exempt } }));
  const updateAssessment = (index, key, value) =>
    setFormData((p) => ({ ...p, assessments: p.assessments.map((r, i) => (i === index ? { ...r, [key]: value } : r)) }));

  const errorInput = (err) => `${inputCls} ${err ? errorInputCls : ''}`;

  return (
    <div className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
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

      <main className="w-full space-y-6 px-3 pb-28 sm:px-5 lg:px-8">
        <form id="create-student-form" onSubmit={handleSubmit} className="space-y-6">
          <div className="grid items-start gap-6 xl:grid-cols-2">
            {/* Photo */}
            <SectionCard icon={FiImage} title="Sawirka Ardayga (Ikhtiyaari)" className="relative z-10 -mt-12 shadow-xl sm:-mt-14">
              <div className="flex flex-wrap items-center gap-5">
                {formData.profileImage ? (
                  <img src={formData.profileImage} alt="Ardayga" className="h-24 w-24 rounded-full object-cover ring-4 ring-emerald-100" />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-full bg-emerald-50 text-emerald-300 ring-4 ring-emerald-100">
                    <FiUser className="h-10 w-10" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800 ring-1 ring-emerald-200 transition focus-within:ring-4 hover:bg-emerald-100">
                      <FiCamera className="h-4 w-4" aria-hidden="true" />
                      Dooro sawir
                      <input type="file" accept="image/*" onChange={handleProfileImage} className="sr-only" />
                    </label>
                    {formData.profileImage && (
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, profileImage: '' }))}
                        className="inline-flex items-center gap-1 rounded-2xl px-3 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
                      >
                        <FiX className="h-4 w-4" aria-hidden="true" /> Ka saar
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">Sawirka ardayga waxaa lagu tusi doonaa liiska iyo profile-ka (ugu badnaan 3 MB).</p>
                </div>
              </div>
            </SectionCard>

            {/* Student info */}
            <SectionCard icon={FiUser} title="Macluumaadka Ardayga" className="relative z-10 -mt-12 shadow-xl sm:-mt-14">
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Magaca Dhan" required error={fieldErrors.fullname} className="md:col-span-2">
                  <input
                    type="text"
                    name="fullname"
                    value={formData.fullname}
                    onChange={handleChange}
                    className={errorInput(fieldErrors.fullname)}
                    placeholder="Geli magaca dhameystiran"
                    required
                  />
                </Field>
                <Field label="Jinsiga" required error={fieldErrors.gender}>
                  <select name="gender" value={formData.gender} onChange={handleChange} className={errorInput(fieldErrors.gender)} required>
                    <option value="">-- Dooro --</option>
                    <option value="male">Wiil</option>
                    <option value="female">Gabar</option>
                  </select>
                </Field>
                <Field label="Da'da (Ikhtiyaari)">
                  <input
                    type="number"
                    name="age"
                    value={formData.age}
                    onChange={handleChange}
                    className={inputCls}
                    placeholder="Geli da'da"
                    min="0"
                  />
                </Field>
                <Field label="Fasalka" required error={fieldErrors.classId}>
                  <select name="classId" value={formData.classId} onChange={handleChange} className={errorInput(fieldErrors.classId)} required>
                    <option value="">Dooro Fasalka</option>
                    {classes.map(cls => (
                      <option key={cls._id} value={cls._id}>{cls.name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Heerka Waxbarashada">
                  <select name="educationCategory" value={formData.educationCategory} onChange={handleChange} className={inputCls}>
                    <option value="QURAN">Quran</option>
                    <option value="HIGAAD">Higaad</option>
                  </select>
                </Field>
              </div>
            </SectionCard>

            {/* Fee */}
            <SectionCard icon={FiDollarSign} title="Fee-ga Ardayga (USD)">
              <span className={labelCls}>Qaabka Khidmadda <span className="text-rose-500">*</span></span>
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
                  label="Qadarka Khidmadda Bishii ($)"
                  required
                  hint="Geli lacagta bishii. Isbeddelka mustaqbalka ma saameeyo diiwaannadii hore."
                  className="mt-5 md:max-w-sm"
                  error={fieldErrors.monthlyFeeAmount}
                >
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    name="monthlyFee.amount"
                    value={formData.monthlyFee.amount}
                    onChange={handleChange}
                    className={errorInput(fieldErrors.monthlyFeeAmount)}
                    placeholder="Misol: 10.00"
                    required
                  />
                </Field>
              )}
            </SectionCard>

            {/* Guardian */}
            <SectionCard icon={FiPhone} title="Waalidka / Mas'uulka">
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Magaca Waalidka / Mas'uulka" required error={fieldErrors.guardianName}>
                  <input
                    type="text"
                    name="guardianName"
                    value={formData.guardianName}
                    onChange={handleChange}
                    className={errorInput(fieldErrors.guardianName)}
                    placeholder="Magaca waalidka/mas'uulka"
                    required
                  />
                </Field>
                <Field label="Xiriirka" required error={fieldErrors.guardianType}>
                  <select name="guardianType" value={formData.guardianType} onChange={handleChange} className={errorInput(fieldErrors.guardianType)} required>
                    <option value="">-- Dooro Xiriirka --</option>
                    <option value="father">Aabe</option>
                    <option value="mother">Hooyo</option>
                    <option value="guardian">Mas'uul Kale</option>
                  </select>
                </Field>
                <Field label="Telefoonka Mas'uulka" required className="md:col-span-2" error={fieldErrors.guardianPhone}>
                  <input
                    type="tel"
                    name="guardianPhone"
                    value={formData.guardianPhone}
                    onChange={handleChange}
                    className={errorInput(fieldErrors.guardianPhone)}
                    placeholder="+252..."
                    required
                  />
                </Field>
                <Field label="Lambarka Hooyo (Ikhtiyaari)">
                  <input
                    type="tel"
                    name="motherNumber"
                    value={formData.motherNumber}
                    onChange={handleChange}
                    className={inputCls}
                    placeholder="Geli lambarka hooyo"
                  />
                </Field>
                <Field label="Lambarka Aabo (Ikhtiyaari)">
                  <input
                    type="tel"
                    name="fatherNumber"
                    value={formData.fatherNumber}
                    onChange={handleChange}
                    className={inputCls}
                    placeholder="Geli lambarka aabo"
                  />
                </Field>
              </div>
            </SectionCard>

            {/* Registration */}
            <SectionCard icon={FiCalendar} title="Diiwaan Gelinta iyo Cinwaanka">
              <div className="grid gap-4 md:grid-cols-2">
                <Field
                  label="Taariikhda Diiwaan Gelinta"
                  required
                  hint="Muhim: Deyn bishii waxaa laga bilaabi doonaa bishan diiwaan gelinta."
                  className="md:col-span-2"
                >
                  <input
                    type="date"
                    name="registrationDate"
                    value={formData.registrationDate}
                    onChange={handleChange}
                    className={errorInput(fieldErrors.registrationDate)}
                    required
                  />
                </Field>
                <Field label="Cinwaanka / Xaafadda">
                  <input
                    type="text"
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    className={inputCls}
                    placeholder="Xaafadda ama cinwaanka buuxa"
                  />
                </Field>
                <Field label="Madrasadii Hore">
                  <input
                    type="text"
                    name="previousMadrasah"
                    value={formData.previousMadrasah}
                    onChange={handleChange}
                    className={inputCls}
                    placeholder="Magaca madarasadda hore (ikhtiyaari)"
                  />
                </Field>
                <Field label="Qoraal / Baahi Gaar ah" className="md:col-span-2">
                  <textarea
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

            {/* Quran / Higaad start */}
            <SectionCard icon={FiBookOpen} title="Suuradda laga bilaabayo">
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Suuradda" className="md:col-span-2">
                  <select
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
                <Field label="Aayadda">
                  <input type="number" min="1" name="quranAyah" value={formData.quranAyah} onChange={handleChange} className={inputCls} />
                </Field>
                <Field label="Higaadda laga bilaabayo">
                  <input type="text" name="higaadStart" value={formData.higaadStart} onChange={handleChange} className={inputCls} />
                </Field>
              </div>
            </SectionCard>

            {/* Assessment */}
            <SectionCard icon={FiAward} title="Imtixaanka Qiimeynta" className="xl:col-span-2">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 flex-1 text-sm text-slate-500">Maaddo dooro, darajada qor, kuna dar safaf kale haddii loo baahdo.</p>
                <button
                  type="button"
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
                      value={row.subject}
                      onChange={(e) => updateAssessment(index, 'subject', e.target.value)}
                      className={`${inputCls} flex-1`}
                    >
                      <option value="">-- Dooro --</option>
                      {ASSESSMENT_SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <input
                      type="text"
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
                className="mt-4 inline-flex items-center gap-1.5 rounded-2xl bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-800 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
              >
                <FiPlus className="h-4 w-4" aria-hidden="true" /> Ku dar saf
              </button>
            </SectionCard>
          </div>

          {/* Desktop actions inside the form */}
          <div className="hidden flex-wrap justify-end gap-3 sm:flex">
            <button
              type="button"
              onClick={() => navigate('/getAllStudents')}
              className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-slate-200 px-6 text-sm font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400"
            >
              Jooji
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FiSave className="h-4 w-4" aria-hidden="true" />
              {loading ? 'Kaydaya...' : 'Kaydi Ardayga'}
            </button>
          </div>
        </form>
      </main>

      {/* Sticky bottom action bar (mobile) */}
      <div className="sticky bottom-0 z-30 flex items-center gap-2 border-t border-slate-200 bg-white/90 px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
        <button
          type="button"
          onClick={() => navigate('/getAllStudents')}
          className="flex min-h-[48px] items-center justify-center rounded-2xl bg-slate-200 px-5 font-semibold text-slate-700 transition hover:bg-slate-300"
        >
          Jooji
        </button>
        <button
          type="submit"
          form="create-student-form"
          disabled={loading}
          className="flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-4 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:opacity-50"
        >
          {loading ? (
            'Kaydaya...'
          ) : (
            <>
              <FiSave className="mr-2 h-5 w-5" aria-hidden="true" />
              Kaydi Ardayga
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default CreateStudent;