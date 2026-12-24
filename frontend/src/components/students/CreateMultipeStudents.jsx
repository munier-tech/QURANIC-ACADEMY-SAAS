// src/components/students/CreateMultipeStudents.jsx
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiSave, FiArrowLeft, FiPlus, FiMinus, FiUpload, FiFile, FiAlertCircle, FiCheckCircle, FiUsers } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import { motion } from 'framer-motion';
import axios from '../../config/axios';
import useStudentsStore from '../../store/studentsStore';
import useClassesStore from '../../store/classesStore';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const BULK_TOAST_ID = 'students-create-bulk';

const containerVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, staggerChildren: 0.08 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

/* ----------------------------- shared styles ----------------------------- */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6';
const labelCls = 'mb-1.5 block text-sm font-semibold text-slate-700';
const inputCls =
  'w-full min-h-[48px] min-w-0 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm';
const secondaryBtnCls =
  'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-200 px-6 text-sm font-semibold text-slate-700 transition hover:bg-slate-300 active:bg-slate-400 disabled:opacity-50';
const primaryBtnCls =
  'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-50';

const emptyStudent = () => ({
  fullname: '',
  age: '',
  gender: 'male',
  educationCategory: 'QURAN',
  guardianName: '',
  guardianType: '',
  guardianPhone: '',
  registrationDate: '',
  address: '',
  previousMadrasah: '',
  notes: '',
  motherNumber: '',
  fatherNumber: '',
  fee: { total: '', paid: '' },
});

const GENDERS = [
  { value: 'male', label: 'Lab / Male' },
  { value: 'female', label: 'Dheddig / Female' },
];

const GUARDIAN_TYPES = [
  { value: 'father', label: 'Aabe / Father' },
  { value: 'mother', label: 'Hooyo / Mother' },
  { value: 'guardian', label: "Mas'uul Kale / Guardian" },
];

const CreateMultipleStudents = () => {
  const navigate = useNavigate();
  const { classes, fetchClasses } = useClassesStore();
  const { createMultipleStudents, creatingMultiple } = useStudentsStore();

  const [step, setStep] = useState('home');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [uploadMode, setUploadMode] = useState('manual');
  const [students, setStudents] = useState([emptyStudent()]);
  const [excelFile, setExcelFile] = useState(null);

  const [preview, setPreview] = useState({ valid: [], invalid: [], counts: { total: 0, valid: 0, invalid: 0 }, classId: '' });

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  /* ---------- Manual mode ---------- */
  const addRow = () => setStudents(prev => [...prev, emptyStudent()]);
  const removeRow = (index) => setStudents(prev => prev.filter((_, i) => i !== index));

  const handleChange = (index, e) => {
    const { name, value } = e.target;
    setStudents(prev => prev.map((s, i) => {
      if (i !== index) return s;
      if (name.includes('fee.')) {
        const key = name.split('.')[1];
        return { ...s, fee: { ...s.fee, [key]: value } };
      }
      return { ...s, [name]: value };
    }));
  };

  const validateManualStudents = () => {
    if (!selectedClassId) {
      return { ok: false, message: 'Fadlan dooro fasalka' };
    }
    for (const s of students) {
      if (!s.fullname || !s.motherNumber || !s.fatherNumber) {
        return { ok: false, message: 'Fadlan buuxi magaca iyo lambarrada waalidka ee arday kasta' };
      }
      if (s.age !== '' && Number(s.age) < 0) return { ok: false, message: `Da'da ${s.fullname} waa khalad` };
    }
    return { ok: true };
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    const v = validateManualStudents();
    if (!v.ok) return toast.error(v.message);

    const payload = {
      students: students.map(s => ({
        fullname: s.fullname,
        age: s.age === '' ? undefined : Number(s.age),
        gender: s.gender,
        classId: selectedClassId,
        guardianName: s.guardianName,
        guardianType: s.guardianType,
        guardianPhone: s.guardianPhone,
        registrationDate: s.registrationDate,
        address: s.address,
        previousMadrasah: s.previousMadrasah,
        notes: s.notes,
        motherNumber: s.motherNumber,
        fatherNumber: s.fatherNumber,
        fee: {
          total: s.fee.total === '' ? undefined : Number(s.fee.total),
          paid: s.fee.paid === '' ? undefined : Number(s.fee.paid),
        },
      })),
      classId: selectedClassId,
    };

    toast.loading(`Diiwaangelinaya ${students.length} arday...`, { id: BULK_TOAST_ID });
    try {
      const res = await createMultipleStudents(payload, null);
      toast.dismiss(BULK_TOAST_ID);
      if (res.success) {
        toast.success(`${payload.students.length} arday si guul leh ayaa loo abuuray`);
        navigate('/getAllStudents');
      }
    } catch (err) {
      toast.dismiss(BULK_TOAST_ID);
      toast.error('Qalad ayaa dhacay');
    }
  };

  /* ---------- Excel mode ---------- */
  const handleExcelSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const validTypes = [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.oasis.opendocument.spreadsheet',
    ];
    const fileExtension = file.name.split('.').pop().toLowerCase();
    const isValidType = validTypes.includes(file.type) || ['xls', 'xlsx', 'ods'].includes(fileExtension);
    if (!isValidType) {
      toast.error('Fadlan dooro faylka Excel (xls, xlsx)');
      return;
    }
    setExcelFile(file);
  };

  const downloadTemplate = () => {
    const url = (axios.defaults.baseURL || '/api') + '/students/create-multiple/template';
    window.location.href = url;
    toast.success('Template-ka Excel waa la soo dejisay!');
  };

  const uploadForPreview = async (e) => {
    e.preventDefault();
    if (!excelFile) return toast.error('Fadlan dooro faylka Excel aad ku upload gareyso');
    if (uploadMode === 'excel' && !selectedClassId) {
      // optional for Excel
    }

    const formData = new FormData();
    formData.append('file', excelFile);

    toast.loading('Excel-ka waa la tajaajiyayaa...', { id: BULK_TOAST_ID });
    try {
      const res = await axios.post('/students/create-multiple/preview', formData);
      toast.dismiss(BULK_TOAST_ID);
      if (res.data.success) {
        setPreview({
          valid: res.data.valid || [],
          invalid: res.data.invalid || [],
          counts: res.data.counts || { total: 0, valid: 0, invalid: 0 },
          classId: selectedClassId || '',
        });
        setStep('preview');
      }
    } catch (err) {
      toast.dismiss(BULK_TOAST_ID);
      toast.error(apiErr(err, 'Qalad ayaa dhacay markii la tajaajiyay faylka'));
    }
  };

  const importPreview = async () => {
    if (preview.valid.length === 0) return toast.error('Ma jiro ardayda loo seli karo');
    toast.loading('Ardayda waa la abuurayaa...', { id: BULK_TOAST_ID });
    try {
      const res = await axios.post('/students/create-multiple/confirm', {
        rows: preview.valid,
      });
      toast.dismiss(BULK_TOAST_ID);
      if (res.data.success) {
        const created = preview.valid.length;
        const failed = preview.invalid.length;
        const warnings = res.data.warnings || [];
        let msg = `${created} arday si guul leh ayaa loo abuuray`;
        if (failed) msg += `, ${failed} way fashilmeen (duplicate ama xog ka maqan)`;
        toast.success(msg);
        if (warnings.length) {
          warnings.forEach(w => toast.error(w, { duration: 6000 }));
        }
        setStep('done');
      }
    } catch (err) {
      toast.dismiss(BULK_TOAST_ID);
      toast.error(apiErr(err, 'Qalad ayaa dhacay markii la aburinayo ardayda'));
    }
  };

  /* ---------- Preview table renderer ---------- */
  const renderPreviewTable = (title, rows, kind) => (
    <div className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
        <h3 className="font-semibold text-slate-900">{title}</h3>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${
            kind === 'valid'
              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
              : 'bg-rose-50 text-rose-700 ring-rose-200'
          }`}
        >
          {rows.length}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="qa-table w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {kind === 'valid' ? (
                <>
                  <th className="px-4 py-3">Row</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Gender</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Fee Type</th>
                  <th className="px-4 py-3">Guardian</th>
                  <th className="px-4 py-3">Guardian Phone</th>
                </>
              ) : (
                <>
                  <th className="px-4 py-3">Row</th>
                  <th className="px-4 py-3">Errors</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Mother Phone</th>
                  <th className="px-4 py-3">Father Phone</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r, i) => {
              const errs = kind === 'valid' ? [] : r.errors;
              return (
                <tr key={i} className={kind === 'valid' ? 'hover:bg-emerald-50/40' : 'bg-rose-50/60'}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-600">#{r.RowNumber}</td>
                  {kind === 'valid' ? (
                    <>
                      <td className="px-4 py-3 font-medium text-slate-900">{r.FullName}</td>
                      <td className="px-4 py-3 text-slate-700">{r.Gender}</td>
                      <td className="px-4 py-3 text-slate-700">{r.ClassRef || '—'}</td>
                      <td className="px-4 py-3 text-slate-700">{r.FeeType || '—'}</td>
                      <td className="px-4 py-3 text-slate-700">{r.GuardianName || '—'}</td>
                      <td className="px-4 py-3 text-slate-700">{r.GuardianPhone || '—'}</td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          {errs.map((err, j) => (
                            <div key={j} className="text-xs font-medium leading-tight text-rose-700">• {err}</div>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{r.FullName || '(no name)'}</td>
                      <td className="px-4 py-3 text-slate-700">{r.MotherPhone}</td>
                      <td className="px-4 py-3 text-slate-700">{r.FatherPhone}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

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
                Ku dar Ardayo Badan
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-emerald-100 sm:text-base">
                Dooro habka: gacanta (manual) ama upload Excel (xls, xlsx).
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

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="mx-auto w-full max-w-5xl space-y-6"
        >
          {/* ============ HOME / UPLOAD ============ */}
          {step === 'home' && (
            <motion.section
              variants={itemVariants}
              className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}
            >
              <form onSubmit={uploadMode === 'manual' ? handleManualSubmit : uploadForPreview} className="space-y-6">
                {/* Class selection */}
                <motion.div
                  variants={itemVariants}
                  className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4"
                >
                  <label className="mb-2 block text-sm font-semibold text-emerald-900">
                    Dooro Fasalka {uploadMode === 'excel' ? '(ikhtiyaari — har qor ardayku uu jiraa fasalka ku saabsan ah)' : '(wajabi ah)'}
                  </label>
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Dooro Fasalka</option>
                    {classes.map(c => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                  <p className="mt-2 text-xs text-emerald-700">
                    {uploadMode === 'excel'
                      ? 'Kila qor waxay u jiraa fasalka kadib (Fasalka column). Hadii aad kor ku doori doontay, waxaa loo darayaa fasalka aad halkan dooratay.'
                      : 'Ardayda oo dhan waxay noqon doonaan fasalka aad kor ku dooratay.'}
                  </p>
                </motion.div>

                {/* Upload mode */}
                <motion.div variants={itemVariants} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                      uploadMode === 'manual'
                        ? 'border-emerald-500 bg-emerald-50 ring-4 ring-emerald-100'
                        : 'border-slate-200 bg-white hover:bg-emerald-50/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="uploadMode"
                      value="manual"
                      checked={uploadMode === 'manual'}
                      onChange={() => setUploadMode('manual')}
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <span className="font-semibold text-slate-900">Gacanta ku dar (Manual)</span>
                      <p className="text-xs text-slate-500">Ku dar ardayda mid mid gacanta</p>
                    </div>
                  </label>
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                      uploadMode === 'excel'
                        ? 'border-emerald-500 bg-emerald-50 ring-4 ring-emerald-100'
                        : 'border-slate-200 bg-white hover:bg-emerald-50/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="uploadMode"
                      value="excel"
                      checked={uploadMode === 'excel'}
                      onChange={() => setUploadMode('excel')}
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <span className="font-semibold text-slate-900">Upload Excel</span>
                      <p className="text-xs text-slate-500">Ku dar ardayda faylka Excel</p>
                    </div>
                  </label>
                </motion.div>

                {uploadMode === 'manual' ? (
                  <motion.div variants={itemVariants}>
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="text-base font-bold text-slate-900">Ardayda Gacanta Lagu Darayo</h3>
                      <button
                        type="button"
                        onClick={addRow}
                        className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110"
                      >
                        <FiPlus className="h-4 w-4" aria-hidden="true" /> Ku dar Arday
                      </button>
                    </div>
                    <div className="max-h-[32rem] space-y-4 overflow-y-auto pr-1">
                      {students.map((s, idx) => (
                        <div key={idx} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                          <div className="mb-3 flex items-center justify-between">
                            <h4 className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-xs text-white">
                                {idx + 1}
                              </span>
                              Arday {idx + 1}
                            </h4>
                            {students.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeRow(idx)}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-rose-600 transition hover:bg-rose-50"
                                aria-label="Remove student"
                              >
                                <FiMinus className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                            <div>
                              <label className={labelCls}>Magaca Dhan *</label>
                              <input name="fullname" value={s.fullname} onChange={(e) => handleChange(idx, e)} placeholder="Magaca ardayga" className={inputCls} required />
                            </div>
                            <div>
                              <label className={labelCls}>Da'da</label>
                              <input name="age" type="number" min="0" value={s.age} onChange={(e) => handleChange(idx, e)} placeholder="Da'da ardayga" className={inputCls} />
                            </div>
                            <div>
                              <label className={labelCls}>Jinsiga</label>
                              <select name="gender" value={s.gender} onChange={(e) => handleChange(idx, e)} className={inputCls}>
                                {GENDERS.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
                              </select>
                            </div>
                            <div>
                              <label className={labelCls}>Lambarka Hooyo *</label>
                              <input name="motherNumber" type="tel" value={s.motherNumber} onChange={(e) => handleChange(idx, e)} placeholder="0612345678" className={inputCls} required />
                            </div>
                            <div>
                              <label className={labelCls}>Lambarka Aabo *</label>
                              <input name="fatherNumber" type="tel" value={s.fatherNumber} onChange={(e) => handleChange(idx, e)} placeholder="0612345679" className={inputCls} required />
                            </div>
                            <div>
                              <label className={labelCls}>Magaca Waalidka</label>
                              <input name="guardianName" value={s.guardianName} onChange={(e) => handleChange(idx, e)} placeholder="Magaca waalidka/mas'uulka" className={inputCls} />
                            </div>
                            <div>
                              <label className={labelCls}>Xiriirka Waalidka</label>
                              <select name="guardianType" value={s.guardianType} onChange={(e) => handleChange(idx, e)} className={inputCls}>
                                <option value="">-- Dooro --</option>
                                {GUARDIAN_TYPES.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
                              </select>
                            </div>
                            <div className="lg:col-span-2">
                              <label className={labelCls}>Taariikhda Diiwaan Gelinta</label>
                              <input name="registrationDate" type="date" value={s.registrationDate} onChange={(e) => handleChange(idx, e)} className={inputCls} />
                            </div>
                            <div className="lg:col-span-2">
                              <label className={labelCls}>Cinwaanka / Xaafadda</label>
                              <input name="address" value={s.address} onChange={(e) => handleChange(idx, e)} placeholder="Xaafadda ama cinwaanka" className={inputCls} />
                            </div>
                            <div className="lg:col-span-2">
                              <label className={labelCls}>Madrasadii Hore</label>
                              <input name="previousMadrasah" value={s.previousMadrasah} onChange={(e) => handleChange(idx, e)} placeholder="Madrasadii hore" className={inputCls} />
                            </div>
                            <div className="lg:col-span-2">
                              <label className={labelCls}>Qoraal / Baahi</label>
                              <textarea name="notes" value={s.notes} onChange={(e) => handleChange(idx, e)} rows="2" className={inputCls} placeholder="Qoraallo faahfaahsan" />
                            </div>
                            <div>
                              <label className={labelCls}>Wadarta Lacagta</label>
                              <input name="fee.total" type="number" step="0.01" min="0" value={s.fee.total} onChange={(e) => handleChange(idx, e)} placeholder="Wadarta lacagta" className={inputCls} />
                            </div>
                            <div>
                              <label className={labelCls}>Lacagta La Bixiyay</label>
                              <input name="fee.paid" type="number" step="0.01" min="0" value={s.fee.paid} onChange={(e) => handleChange(idx, e)} placeholder="Lacagta la bixiyay" className={inputCls} />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div variants={itemVariants}>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
                      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h3 className="text-base font-bold text-slate-900">Upload Faylka Excel</h3>
                          <p className="text-sm text-slate-500">Soo dejii template-ka, buuxi, ka dib soo rar</p>
                        </div>
                        <button
                          type="button"
                          onClick={downloadTemplate}
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                        >
                          <FiFile className="h-4 w-4" aria-hidden="true" /> Soo Deji Template
                        </button>
                      </div>
                      <div className="space-y-4">
                        <div className="flex flex-col gap-4 sm:flex-row">
                          <label className="flex h-32 w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 transition hover:border-emerald-500 hover:bg-emerald-50 sm:w-64">
                            <div className="flex flex-col items-center justify-center pb-4 pt-5">
                              <FiUpload className="mb-2 h-8 w-8 text-slate-400" aria-hidden="true" />
                              <p className="text-sm text-slate-500">
                                <span className="font-semibold">Click here</span> or drag and drop
                              </p>
                              <p className="text-xs text-slate-400">Excel files only (XLS, XLSX)</p>
                            </div>
                            <input
                              type="file"
                              accept=".xls,.xlsx,.ods,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                              onChange={handleExcelSelect}
                              className="hidden"
                            />
                          </label>
                          <div className="flex-1">
                            {excelFile ? (
                              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                                <p className="font-semibold text-emerald-900">Faylka waa la soo geliyay!</p>
                                <p className="text-sm text-emerald-700">{excelFile.name}</p>
                                <p className="text-xs text-emerald-600">{(excelFile.size / 1024).toFixed(2)} KB</p>
                              </div>
                            ) : (
                              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                                <p className="text-sm font-medium text-amber-800">Ma jiro wax fayl ah la soo geliyay</p>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                          <h4 className="mb-2 font-semibold text-emerald-900">Tilmaamaha:</h4>
                          <ul className="space-y-1 text-sm text-emerald-800">
                            <li>• Soo dejiso template-ka kor</li>
                            <li>• Buuxi xogta ardayda Excel-ka (magaca, jinsiga, fasalka, waalidka, telefoon, taariikh, cinwa, notes)</li>
                            <li>• Ardayda oo dhan waxay gashaan fasalka aad kor ku dooratay</li>
                            <li>• Faylku waa inuu yahay Excel (xls, xlsx)</li>
                            <li>• Marka hore waxaad aragtaa ardayda saxda ah iyo fashilka ah, iska inta qaatay</li>
                          </ul>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                <motion.div variants={itemVariants} className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-5">
                  <button type="button" onClick={() => navigate('/getAllStudents')} className={secondaryBtnCls}>
                    Bax
                  </button>
                  <button
                    type="submit"
                    disabled={creatingMultiple || (uploadMode === 'manual' && !selectedClassId)}
                    className={primaryBtnCls}
                  >
                    <FiSave className="h-4 w-4" aria-hidden="true" />
                    {creatingMultiple ? 'Kaydinayaa...' : `Kaydi ${uploadMode === 'manual' ? students.length + ' Arday' : 'Excel Preview'}`}
                  </button>
                </motion.div>
              </form>
            </motion.section>
          )}

          {/* ============ PREVIEW ============ */}
          {step === 'preview' && (
            <motion.section
              variants={itemVariants}
              className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}
            >
              <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Ilo Qiyaastay (Import Preview)</h2>
                  <p className="mt-1 text-sm text-slate-500">Ardayda saxda ah ayaa lagu darayaa. Fashilka ah way mar karta ahayn.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('home')}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-200"
                >
                  <FiArrowLeft className="h-4 w-4" aria-hidden="true" /> Mar celin
                </button>
              </div>

              <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-center gap-3">
                  <FiCheckCircle className="h-6 w-6 shrink-0 text-emerald-600" aria-hidden="true" />
                  <div>
                    <h3 className="font-bold text-emerald-900">{preview.counts.valid} arday oo sax ah</h3>
                    <p className="text-sm text-emerald-800">Waxayno lagu darayaa fasalka {preview.classId}</p>
                  </div>
                </div>
                {preview.counts.invalid > 0 && (
                  <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3">
                    <div className="flex items-center gap-2">
                      <FiAlertCircle className="h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
                      <span className="font-semibold text-rose-800">{preview.counts.invalid} qor ah way fashileen</span>
                    </div>
                    <p className="mt-1 text-sm text-rose-700">Qoraalkan waxay jiraan qalado, wayna mar karta ahayn marka loo import garaya.</p>
                  </div>
                )}
              </div>

              <div className="grid gap-6 md:grid-cols-12">
                <div className="md:col-span-7">
                  {renderPreviewTable('Ardayda oo Sax Ah (Lagu Daraya)', preview.valid, 'valid')}
                </div>
                <div className="md:col-span-5">
                  {preview.counts.invalid > 0 ? (
                    renderPreviewTable('Qoraha Fashilka (Ma Daray)', preview.invalid, 'invalid')
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
                      <p className="font-medium text-emerald-700">Ma jiro qoraalo fashil.</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-5">
                <button type="button" onClick={() => setStep('home')} className={secondaryBtnCls}>
                  Mar celin
                </button>
                <button
                  type="button"
                  disabled={preview.valid.length === 0 || creatingMultiple}
                  onClick={importPreview}
                  className={primaryBtnCls}
                >
                  <FiSave className="h-4 w-4" aria-hidden="true" />
                  {creatingMultiple ? 'Kaydinayaa...' : `Import Garay ${preview.valid.length} Arday`}
                </button>
              </div>
            </motion.section>
          )}

          {/* ============ DONE ============ */}
          {step === 'done' && (
            <motion.section
              variants={itemVariants}
              className={`${cardCls} relative z-10 -mt-12 py-16 text-center shadow-xl sm:-mt-14`}
            >
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <FiCheckCircle className="h-8 w-8" aria-hidden="true" />
              </div>
              <h2 className="mb-2 text-2xl font-bold text-slate-900">Import-ka Si Guul Leh Ayaa Leehay</h2>
              <p className="mb-8 text-slate-500">Ardayda ayaa hoos ku daray fasalka iyo waxay noqon doontaa liiska ardayda.</p>
              <button
                type="button"
                onClick={() => navigate('/getAllStudents')}
                className={primaryBtnCls}
              >
                <FiArrowLeft className="h-4 w-4" aria-hidden="true" />
                Ku noqo Ardayda
              </button>
            </motion.section>
          )}
        </motion.div>
      </main>
    </div>
  );
};

export default CreateMultipleStudents;