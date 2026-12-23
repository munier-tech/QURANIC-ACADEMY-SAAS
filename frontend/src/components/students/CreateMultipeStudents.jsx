// src/components/students/CreateMultipeStudents.jsx
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiSave, FiArrowLeft, FiPlus, FiMinus, FiUpload, FiFile, FiAlertCircle, FiCheckCircle } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import { motion } from 'framer-motion';
import axios from '../../config/axios';
import useStudentsStore from '../../store/studentsStore';
import useClassesStore from '../../store/classesStore';

const BULK_TOAST_ID = 'students-create-bulk';

const containerVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, staggerChildren: 0.08 } }
};
const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } }
};

const inputCls =
  'p-2 border border-gray-300 rounded w-full focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition';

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
  fee: { total: '', paid: '' }
});

const GENDERS = [
  { value: 'male', label: 'Lab / Male' },
  { value: 'female', label: 'Dheddig / Female' }
];

const GUARDIAN_TYPES = [
  { value: 'father', label: 'Aabe / Father' },
  { value: 'mother', label: 'Hooyo / Mother' },
  { value: 'guardian', label: "Mas'uul Kale / Guardian" }
];

const CreateMultipleStudents = () => {
  const navigate = useNavigate();
  const { classes, fetchClasses } = useClassesStore();
  const { createMultipleStudents, creatingMultiple } = useStudentsStore();

  const [step, setStep] = useState('home'); // home | preview | done
  const [selectedClassId, setSelectedClassId] = useState('');
  const [uploadMode, setUploadMode] = useState('manual'); // 'manual' | 'excel'
  const [students, setStudents] = useState([emptyStudent()]);
  const [excelFile, setExcelFile] = useState(null);

  // Preview state
  const [preview, setPreview] = useState({ valid: [], invalid: [], counts: { total: 0, valid: 0, invalid: 0 }, classId: '' });

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  // ---------- Manual mode ----------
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
          paid: s.fee.paid === '' ? undefined : Number(s.fee.paid)
        }
      })),
      classId: selectedClassId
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

  // ---------- Excel mode ----------
  const handleExcelSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const validTypes = [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.oasis.opendocument.spreadsheet'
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
      // Excel mode: each row carries its own class ref; class selection is optional here.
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
          classId: selectedClassId || ''
        });
        setStep('preview');
      }
    } catch (err) {
      toast.dismiss(BULK_TOAST_ID);
      toast.error(err.response?.data?.message || 'Qalad ayaa dhacay markii la tajaajiyay faylka');
    }
  };

  const importPreview = async () => {
    if (preview.valid.length === 0) return toast.error('Ma jiro ardayda loo seli karo');
    toast.loading('Ardayda waa la abuurayaa...', { id: BULK_TOAST_ID });
    try {
      const res = await axios.post('/students/create-multiple/confirm', {
        rows: preview.valid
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
      toast.error(err.response?.data?.message || 'Qalad ayaa dhacay markii la aburinayo ardayda');
    }
  };

  // ---------- Render ----------
  const renderPreviewTable = (title, rows, kind) => (
    <div className="border border-gray-200 rounded-lg bg-white shadow-sm">
      <div className="px-4 py-3 border-b bg-gray-50 flex justify-between items-center">
        <h3 className="font-semibold text-gray-800">{title}</h3>
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${kind === 'valid' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
          {rows.length}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              {kind === 'valid' ? (
                <tr>
                  <th className="px-4 py-2 text-left text-[10px] font-bold uppercase text-gray-500">Row</th>
                  <th className="px-4 py-2 text-left text-[10px] font-bold uppercase text-gray-500">Student Name</th>
                  <th className="px-4 py-2 text-left text-[10px] font-bold uppercase text-gray-500">Gender</th>
                  <th className="px-4 py-2 text-left text-[10px] font-bold uppercase text-gray-500">Class</th>
                  <th className="px-4 py-2 text-left text-[10px] font-bold uppercase text-gray-500">Fee Type</th>
                  <th className="px-4 py-2 text-left text-[10px] font-bold uppercase text-gray-500">Guardian</th>
                  <th className="px-4 py-2 text-left text-[10px] font-bold uppercase text-gray-500">Guardian Phone</th>
                </tr>
              ) : (
                <tr>
                  <th className="px-4 py-2 text-left text-[10px] font-bold uppercase text-gray-500">Row</th>
                  <th className="px-4 py-2 text-left text-[10px] font-bold uppercase text-gray-500">Errors</th>
                  <th className="px-4 py-2 text-left text-[10px] font-bold uppercase text-gray-500">Student Name</th>
                  <th className="px-4 py-2 text-left text-[10px] font-bold uppercase text-gray-500">Mother Phone</th>
                  <th className="px-4 py-2 text-left text-[10px] font-bold uppercase text-gray-500">Father Phone</th>
                </tr>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r, i) => {
              const errs = kind === 'valid' ? [] : r.errors;
              return (
                <tr key={i} className={kind === 'valid' ? 'hover:bg-emerald-50/60' : 'bg-rose-50/60'}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-gray-600">#{r.RowNumber}</td>
                  {kind === 'valid' ? (
                    <>
                      <td className="px-4 py-3 text-gray-900 font-medium">{r.FullName}</td>
                      <td className="px-4 py-3 text-gray-700">{r.Gender}</td>
                      <td className="px-4 py-3 text-gray-700">{r.ClassRef || '—'}</td>
                      <td className="px-4 py-3 text-gray-700">{r.FeeType || '—'}</td>
                      <td className="px-4 py-3 text-gray-700">{r.GuardianName || '—'}</td>
                      <td className="px-4 py-3 text-gray-700">{r.GuardianPhone || '—'}</td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          {errs.map((err, j) => (
                            <div key={j} className="text-rose-700 text-xs font-medium leading-tight">• {err}</div>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-900 font-medium">{r.FullName || '(no name)'}</td>
                      <td className="px-4 py-3 text-gray-700">{r.MotherPhone}</td>
                      <td className="px-4 py-3 text-gray-700">{r.FatherPhone}</td>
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
    <motion.div className="container mx-auto px-4 py-8" variants={containerVariants} initial="hidden" animate="visible">
      <motion.div className="mb-6" variants={itemVariants}>
        <motion.button onClick={() => navigate('/getAllStudents')}
          className="flex items-center gap-2 text-emerald-600 hover:text-emerald-800">
          <FiArrowLeft /> Ku noqo Ardayda
        </motion.button>
      </motion.div>

      {/* ============ HOME / UPLOAD ============ */}
      {step === 'home' && (
        <motion.div className="bg-white rounded-lg shadow overflow-hidden" variants={itemVariants} whileHover={{ boxShadow: "0 10px 25px -3px rgba(0,0,0,0.08)" }}>
          <div className="px-6 py-4 border-b bg-gray-50">
            <h1 className="text-2xl font-bold text-gray-800">Ku dar Ardayo Badan (Multiple Students)</h1>
            <p className="text-sm text-gray-600 mt-1">Dooro habka: gacanta (manual) ama upload Excel (xls, xlsx).</p>
          </div>

          <form onSubmit={uploadMode === 'manual' ? handleManualSubmit : uploadForPreview} className="p-6 space-y-6">
            {/* Class Selection */}
            <motion.div className="border p-4 rounded-md bg-emerald-50" variants={itemVariants}>
              <label className="block mb-2 font-semibold text-emerald-900">Dooro Fasalka {uploadMode === 'excel' ? '(ikhtiyaari — har qor ardayku uu jiraa fasalka ku saabsan ah)' : '(wajabi ah)'}</label>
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
              <p className="text-xs text-emerald-700 mt-2">{uploadMode === 'excel' ? 'Kila qor waxay u jiraa fasalka kadib (Fasalka column). Hadii aad kor ku doori doontay, waxaa loo darayaa fasalka aad halkan dooratay.' : 'Ardayda oo dhan waxay noqon doonaan fasalka aad kor ku dooratay.'}</p>
            </motion.div>

            {/* Upload Mode */}
            <motion.div className="flex items-center gap-6 p-4 border rounded-md" variants={itemVariants}>
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="radio" name="uploadMode" value="manual" checked={uploadMode === 'manual'} onChange={() => setUploadMode('manual')} className="w-4 h-4 text-emerald-600" />
                <div>
                  <span className="font-medium">Gacanta ku dar (Manual)</span>
                  <p className="text-xs text-gray-600">Ku dar ardayda mid mid gacanta</p>
                </div>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="radio" name="uploadMode" value="excel" checked={uploadMode === 'excel'} onChange={() => setUploadMode('excel')} className="w-4 h-4 text-emerald-600" />
                <div>
                  <span className="font-medium">Upload Excel</span>
                  <p className="text-xs text-gray-600">Ku dar ardayda faylka Excel</p>
                </div>
              </label>
            </motion.div>

            {uploadMode === 'manual' ? (
              <motion.div variants={itemVariants}>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-semibold text-lg">Ardayda Gacanta Lagu Darayo</h3>
                  <button type="button" onClick={addRow} className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700">
                    <FiPlus /> Ku dar Arday
                  </button>
                </div>
                <div className="space-y-4 max-h-96 overflow-y-auto p-2">
                  {students.map((s, idx) => (
                    <div key={idx} className="border border-gray-200 p-4 rounded-lg bg-white shadow-sm">
                      <div className="flex justify-between items-center mb-3">
                        <h4 className="font-semibold text-emerald-800">Arday {idx + 1}</h4>
                        <div className="flex items-center gap-2">
                          {students.length > 1 && (
                            <button type="button" onClick={() => removeRow(idx)} className="p-2 rounded text-red-600 hover:bg-red-50">
                              <FiMinus />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Magaca Dhan *</label>
                          <input name="fullname" value={s.fullname} onChange={(e) => handleChange(idx, e)} placeholder="Magaca ardayga" className={inputCls} required />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Da'da</label>
                          <input name="age" type="number" min="0" value={s.age} onChange={(e) => handleChange(idx, e)} placeholder="Da'da ardayga" className={inputCls} />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Jinsiga</label>
                          <select name="gender" value={s.gender} onChange={(e) => handleChange(idx, e)} className={inputCls}>
                            {GENDERS.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Lambarka Hooyo *</label>
                          <input name="motherNumber" type="tel" value={s.motherNumber} onChange={(e) => handleChange(idx, e)} placeholder="0612345678" className={inputCls} required />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Lambarka Aabo *</label>
                          <input name="fatherNumber" type="tel" value={s.fatherNumber} onChange={(e) => handleChange(idx, e)} placeholder="0612345679" className={inputCls} required />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Magaca Waalidka</label>
                          <input name="guardianName" value={s.guardianName} onChange={(e) => handleChange(idx, e)} placeholder="Magaca waalidka/mas'uulka" className={inputCls} />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Xiriirka Waalidka</label>
                          <select name="guardianType" value={s.guardianType} onChange={(e) => handleChange(idx, e)} className={inputCls}>
                            <option value="">-- Dooro --</option>
                            {GUARDIAN_TYPES.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
                          </select>
                        </div>
                        <div className="lg:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-1">Taariikhda Diiwaan Gelinta</label>
                          <input name="registrationDate" type="date" value={s.registrationDate} onChange={(e) => handleChange(idx, e)} className={inputCls} />
                        </div>
                        <div className="lg:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-1">Cinwaanka / Xaafadda</label>
                          <input name="address" value={s.address} onChange={(e) => handleChange(idx, e)} placeholder="Xaafadda ama cinwaanka" className={inputCls} />
                        </div>
                        <div className="lg:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-1">Madrasadii Hore</label>
                          <input name="previousMadrasah" value={s.previousMadrasah} onChange={(e) => handleChange(idx, e)} placeholder="Madrasadii hore" className={inputCls} />
                        </div>
                        <div className="lg:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-1">Qoraal / Baahi</label>
                          <textarea name="notes" value={s.notes} onChange={(e) => handleChange(idx, e)} rows="2" className={inputCls} placeholder="Qoraallo faahfaahsan" />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Wadarta Lacagta</label>
                          <input name="fee.total" type="number" step="0.01" min="0" value={s.fee.total} onChange={(e) => handleChange(idx, e)} placeholder="Wadarta lacagta" className={inputCls} />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Lacagta La Bixiyay</label>
                          <input name="fee.paid" type="number" step="0.01" min="0" value={s.fee.paid} onChange={(e) => handleChange(idx, e)} placeholder="Lacagta la bixiyay" className={inputCls} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div variants={itemVariants}>
                <div className="border border-gray-200 p-6 rounded-lg bg-white">
                  <div className="flex justify-between items-center mb-4">
                    <div>
                      <h3 className="font-semibold text-lg">Upload Faylka Excel</h3>
                      <p className="text-sm text-gray-600">Soo dejii template-ka, buuxi, ka dib soo rar</p>
                    </div>
                    <button type="button" onClick={downloadTemplate} className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700">
                      <FiFile /> Soo Deji Template
                    </button>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <label className="flex flex-col items-center justify-center w-64 h-32 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-emerald-500 hover:bg-emerald-50">
                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                          <FiUpload className="w-8 h-8 text-gray-400 mb-2" />
                          <p className="text-sm text-gray-500">
                            <span className="font-semibold">Click here</span> or drag and drop
                          </p>
                          <p className="text-xs text-gray-400">Excel files only (XLS, XLSX)</p>
                        </div>
                        <input type="file" accept=".xls,.xlsx,.ods,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={handleExcelSelect} className="hidden" />
                      </label>
                      <div className="flex-1">
                        {excelFile ? (
                          <div className="p-4 bg-green-50 border border-green-200 rounded">
                            <p className="font-medium text-green-800">Faylka waa la soo geliyay!</p>
                            <p className="text-sm text-green-700">{excelFile.name}</p>
                            <p className="text-xs text-green-600">{(excelFile.size / 1024).toFixed(2)} KB</p>
                          </div>
                        ) : (
                          <div className="p-4 bg-yellow-50 border border-yellow-200 rounded">
                            <p className="text-yellow-800">Ma jiro wax fayl ah la soo geliyay</p>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="bg-emerald-50 p-4 rounded border border-emerald-200">
                      <h4 className="font-medium text-emerald-900 mb-2">Tilmaamaha:</h4>
                      <ul className="text-sm text-emerald-800 space-y-1">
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

            <motion.div className="flex justify-end gap-3 pt-6 border-t" variants={itemVariants}>
              <button type="button" onClick={() => navigate('/getAllStudents')} className="px-6 py-2 border border-gray-300 rounded text-gray-700 hover:bg-gray-50">
                Bax
              </button>
              <button type="submit" disabled={creatingMultiple || (uploadMode === 'manual' && !selectedClassId)} className="px-6 py-2 bg-emerald-600 text-white rounded hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2">
                <FiSave />
                {creatingMultiple ? 'Kaydinayaa...' : `Kaydi ${uploadMode === 'manual' ? students.length + ' Arday' : 'Excel Preview'}`}
              </button>
            </motion.div>
          </form>
        </motion.div>
      )}

      {/* ============ PREVIEW ============ */}
      {step === 'preview' && (
        <motion.div className="bg-white rounded-lg shadow overflow-hidden" variants={itemVariants} whileHover={{ boxShadow: "0 10px 25px -3px rgba(0,0,0,0.08)" }}>
          <div className="px-6 py-4 border-b bg-gray-50 flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Ilo Qiyaastay (Import Preview)</h1>
              <p className="text-sm text-gray-600 mt-1">Ardayda saxda ah ayaa lagu darayaa. Fashilka ah way mar karta ahayn.</p>
            </div>
            <motion.button onClick={() => setStep('home')} className="flex items-center gap-2 text-emerald-600 hover:text-emerald-800">
              <FiArrowLeft /> Mar celin
            </motion.button>
          </div>

          <div className="p-6">
            <div className="mb-6 p-4 rounded-lg border bg-emerald-50 border-emerald-200">
              <div className="flex items-center gap-3">
                <FiCheckCircle className="w-6 h-6 text-emerald-600" />
                <div>
                  <h3 className="font-bold text-emerald-900">{preview.counts.valid} arday oo sax ah</h3>
                  <p className="text-sm text-emerald-800">Waxayno lagu darayaa fasalka {preview.classId}</p>
                </div>
              </div>
              {preview.counts.invalid > 0 && (
                <div className="mt-3 p-3 rounded bg-rose-50 border border-rose-200">
                  <div className="flex items-center gap-2">
                    <FiAlertCircle className="w-5 h-5 text-rose-600" />
                    <span className="font-semibold text-rose-800">{preview.counts.invalid} qor ah way fashileen</span>
                  </div>
                  <p className="text-sm text-rose-700 mt-1">Qoraalkan waxay jiraan qalado, wayna mar karta ahayn marka loo import garaya.</p>
                </div>
              )}
            </div>

            <div className="grid gap-6 md:grid-cols-12">
              <div className="md:col-span-7">
                {renderPreviewTable('Ardayda oo Sax Ah (Lagu Daraya)', preview.valid, 'valid')}
              </div>
              <div className="md:col-span-5">
                {preview.counts.invalid > 0 ? renderPreviewTable('Qoraha Fashilka (Ma Daray)', preview.invalid, 'invalid') : (
                  <div className="border border-gray-200 rounded-lg bg-white p-6 text-center">
                    <p className="text-emerald-700 font-medium">Ma jiro qoraalo fashil.</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-6 border-t px-6 pb-8">
            <button type="button" onClick={() => setStep('home')} className="px-6 py-2 border border-gray-300 rounded text-gray-700 hover:bg-gray-50">
              Mar celin
            </button>
            <button type="button" disabled={preview.valid.length === 0 || creatingMultiple} onClick={importPreview} className="px-6 py-2 bg-emerald-600 text-white rounded hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2">
              <FiSave />
              {creatingMultiple ? 'Kaydinayaa...' : `Import Garay ${preview.valid.length} Arday`}
            </button>
          </div>
        </motion.div>
      )}

      {/* ============ DONE ============ */}
      {step === 'done' && (
        <motion.div className="text-center py-20" variants={itemVariants}>
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 mx-auto mb-4">
            <FiCheckCircle className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">Import-ka Si Guul Leh Ayaa Leehay</h2>
          <p className="text-gray-600 mb-8">Ardayda ayaa hoos ku daray fasalka iyo waxay noqon doontaa liiska ardayda.</p>
          <button onClick={() => navigate('/getAllStudents')} className="bg-emerald-600 text-white px-6 py-2 rounded hover:bg-emerald-700">
            <FiArrowLeft /> Ku noqo Ardayda
          </button>
        </motion.div>
      )}
    </motion.div>
  );
};

export default CreateMultipleStudents;
