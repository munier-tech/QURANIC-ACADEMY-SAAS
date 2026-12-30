import React, { useState, useEffect } from 'react';
import axios from '../../config/axios';
import useTeachersStore from '../../store/teachersStore';
import useClassesStore from '../../store/classesStore';
import {
  GraduationCap, Mail, Phone, BookOpen, FileText, User,
  Search, Edit, Trash2, Save, X, Loader2, ChevronLeft, ChevronRight,
  CheckCircle2, Users,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import CertificateViewer from '../CertificateViewer';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';

const TOAST_IDS = { remove: 'teacher-delete', update: 'teacher-edit' };

const cardCls = 'rounded-2xl border border-emerald-200 bg-white shadow-sm shadow-emerald-900/10';
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900';
const inputCls =
  'w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-3 py-2 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25';

const GetAllTeachers = () => {
  const { t } = useTeacherLanguage();
  const { teachers, fetchTeachers, deleteTeacher, updateTeacher, loading, deleting, updating } = useTeachersStore();
  const { classes, fetchClasses } = useClassesStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '', number: '', email: '', subject: '',
    assignedClasses: [],
    branch_id: '',
    profilePicture: null, certificate: null,
    previewImage: null, certificatePreview: null,
  });
  const [currentPage, setCurrentPage] = useState(1);
  const teachersPerPage = 8;
  const [selectedCertificate, setSelectedCertificate] = useState(null);
  const [showCertificateViewer, setShowCertificateViewer] = useState(false);
  const [branches, setBranches] = useState([]);

  useEffect(() => { fetchTeachers(); fetchClasses(); }, [fetchTeachers, fetchClasses]);

  useEffect(() => {
    axios.get('/v1/school/branches')
      .then(res => setBranches(res.data.branches || []))
      .catch(() => setBranches([]));
  }, []);

  const handleSearch = (e) => { setSearchQuery(e.target.value); setCurrentPage(1); };

  const filteredTeachers = teachers.filter((t) =>
    t.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.subject?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.number?.includes(searchQuery)
  );

  const indexOfLastTeacher = currentPage * teachersPerPage;
  const indexOfFirstTeacher = indexOfLastTeacher - teachersPerPage;
  const currentTeachers = filteredTeachers.slice(indexOfFirstTeacher, indexOfLastTeacher);
  const totalPages = Math.ceil(filteredTeachers.length / teachersPerPage);

  const handleDelete = async (id) => {
    if (window.confirm(t('teacherDeleteConfirm'))) {
      toast.loading(t('teacherDeleting'), { id: TOAST_IDS.remove });
      const result = await deleteTeacher(id);
      toast.dismiss(TOAST_IDS.remove);
      if (result.success) toast.success(t('teacherDeletedSuccess'));
    }
  };

  const handleEdit = (teacher) => {
    setEditingTeacher(teacher._id);
    setEditForm({
      name: teacher.name,
      number: teacher.number,
      email: teacher.email,
      subject: teacher.subject,
      branch_id: teacher.branch?._id || '',
      assignedClasses: teacher.assignedClasses?.map((cls) => cls._id) || [],
      profilePicture: null,
      certificate: null,
      previewImage: teacher.profilePicture,
      certificatePreview: teacher.certificate,
    });
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleClassToggle = (classId) => {
    setEditForm((prev) => {
      const assignedClasses = prev.assignedClasses || [];
      return {
        ...prev,
        assignedClasses: assignedClasses.includes(classId)
          ? assignedClasses.filter((id) => id !== classId)
          : [...assignedClasses, classId],
      };
    });
  };

  const convertFileToBase64 = (file, callback) => {
    const reader = new FileReader();
    reader.onloadend = () => callback(reader.result);
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    convertFileToBase64(file, (base64) => {
      setEditForm((prev) => ({ ...prev, profilePicture: base64, previewImage: base64 }));
    });
  };

  const handleCertificateChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    convertFileToBase64(file, (base64) => {
      setEditForm((prev) => ({ ...prev, certificate: base64, certificatePreview: base64 }));
    });
  };

  const handleEditSubmit = async (id) => {
    const payload = {
      name: editForm.name,
      number: editForm.number,
      email: editForm.email,
      subject: editForm.subject,
      branch_id: editForm.branch_id || null,
      assignedClasses: editForm.assignedClasses,
      profilePicture: editForm.profilePicture,
      certificate: editForm.certificate,
    };
    toast.loading(t('teacherUpdating'), { id: TOAST_IDS.update });
    const result = await updateTeacher(id, payload);
    toast.dismiss(TOAST_IDS.update);
    if (result.success) {
      toast.success(t('teacherUpdatedSuccess'));
      setEditingTeacher(null);
    }
  };

  const cancelEdit = () => setEditingTeacher(null);
  const handleViewCertificate = (url, name) => { setSelectedCertificate({ url, name }); setShowCertificateViewer(true); };
  const closeCertificateViewer = () => { setShowCertificateViewer(false); setSelectedCertificate(null); };

  /* ============== LOADING ============== */
  if (loading && teachers.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white p-6">
        <div className={`${cardCls} mx-auto max-w-7xl px-6 py-14 text-center`}>
          <div className="mx-auto flex max-w-xs flex-col items-center gap-3">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-emerald-300 border-t-emerald-700" />
            <span className="text-sm font-medium text-emerald-900">{t('loading') || 'Loading...'}</span>
          </div>
        </div>
      </div>
    );
  }

  /* ============== EMPTY (no teachers at all) ============== */
  if (teachers.length === 0 && !loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white p-6">
        <div className={`${cardCls} mx-auto max-w-4xl px-6 py-16 text-center`}>
          <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <GraduationCap className="h-8 w-8" />
            </div>
            <h3 className="text-lg font-bold text-emerald-950">{t('noTeachersFound')}</h3>
            <p className="text-sm font-medium text-emerald-800">{t('noTeachersYet')}</p>
          </div>
        </div>
      </div>
    );
  }

  /* ============== MAIN ============== */
  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white">
      <div className="mx-auto w-full max-w-7xl px-3 py-6 sm:px-6">

        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-lg shadow-emerald-700/30">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-emerald-950">{t('teachersTitle')}</h1>
              <p className="text-sm font-medium text-emerald-800">{t('teachersSubtitle')}</p>
            </div>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700" />
            <input
              type="text"
              placeholder={t('searchTeachers')}
              className={`${inputCls} pl-10`}
              value={searchQuery}
              onChange={handleSearch}
            />
          </div>
        </div>

        {/* Grid */}
        {filteredTeachers.length === 0 ? (
          <div className={`${cardCls} px-6 py-14 text-center`}>
            <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <Search className="h-7 w-7" />
              </div>
              <p className="text-sm font-medium text-emerald-900">{t('noTeachersMatch')}</p>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {currentTeachers.map((teacher) => {
                const isEditing = editingTeacher === teacher._id;

                /* ============ EDIT CARD ============ */
                if (isEditing) {
                  return (
                    <div key={teacher._id} className={`${cardCls} overflow-hidden`}>
                      <div className="flex items-center gap-2 border-b border-emerald-200 bg-emerald-50/60 px-4 py-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-md">
                          <Edit className="h-4 w-4" />
                        </div>
                        <h3 className="text-sm font-bold text-emerald-950">{t('edit')}</h3>
                      </div>

                      <div className="space-y-3 p-4">
                        <div>
                          <label className={labelCls}>{t('nameLabel')}</label>
                          <input type="text" name="name" value={editForm.name} onChange={handleEditChange} className={inputCls} />
                        </div>
                        <div>
                          <label className={labelCls}>{t('emailLabel')}</label>
                          <input type="email" name="email" value={editForm.email} onChange={handleEditChange} className={inputCls} />
                        </div>
                        <div>
                          <label className={labelCls}>{t('phoneLabel')}</label>
                          <input type="text" name="number" value={editForm.number} onChange={handleEditChange} className={inputCls} />
                        </div>
                        <div>
                          <label className={labelCls}>{t('subjectLabel')}</label>
                          <input type="text" name="subject" value={editForm.subject} onChange={handleEditChange} className={inputCls} />
                        </div>

                        <div>
                          <label className={labelCls}>{t('classBranch')}</label>
                          <select
                            name="branch_id"
                            value={editForm.branch_id || ''}
                            onChange={handleEditChange}
                            className={inputCls}
                          >
                            <option value="">{t('classBranchUnassigned')}</option>
                            {branches.map(b => (
                              <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                          </select>
                        </div>

                        {/* Classes */}
                        <div>
                          <label className={labelCls}>{t('selectedClasses')}</label>
                          <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto rounded-xl border border-emerald-300 bg-white p-2 sm:grid-cols-2">
                            {classes.length > 0 ? classes.map((cls) => {
                              const isSelected = editForm.assignedClasses?.includes(cls._id);
                              return (
                                <button
                                  key={cls._id}
                                  type="button"
                                  onClick={() => handleClassToggle(cls._id)}
                                  className={`flex items-start gap-2 rounded-lg border p-2 text-left transition ${
                                    isSelected
                                      ? 'border-emerald-500 bg-emerald-100 text-emerald-950'
                                      : 'border-emerald-200 bg-emerald-50/30 text-emerald-900 hover:bg-emerald-50'
                                  }`}
                                >
                                  <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 ${
                                    isSelected ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-emerald-300 bg-white'
                                  }`}>
                                    {isSelected && <CheckCircle2 className="h-3 w-3" />}
                                  </span>
                                  <span className="min-w-0">
                                    <span className="block text-xs font-bold">{cls.name}</span>
                                    {cls.level && <span className="block text-[10px] font-medium text-emerald-700">{cls.level}</span>}
                                  </span>
                                </button>
                              );
                            }) : (
                              <div className="col-span-full rounded-lg border border-dashed border-emerald-300 px-3 py-4 text-center text-xs font-medium text-emerald-800">
                                {t('noClassesAvailable')}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Profile picture */}
                        <div>
                          <label className={labelCls}>{t('pictureLabel')}</label>
                          <div className="flex items-center gap-3">
                            {editForm.previewImage && editForm.previewImage !== 'no profile picture' ? (
                              <img src={editForm.previewImage} alt={t('pictureLabel')} className="h-12 w-12 rounded-full object-cover ring-2 ring-emerald-200" />
                            ) : (
                              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
                                <User className="h-6 w-6 text-emerald-600" />
                              </div>
                            )}
                            <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" id={`profile-${teacher._id}`} />
                            <label htmlFor={`profile-${teacher._id}`} className="cursor-pointer rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-50">
                              {t('changeLabel')}
                            </label>
                          </div>
                        </div>

                        {/* Certificate */}
                        <div>
                          <label className={labelCls}>{t('certificateLabel')}</label>
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx"
                            onChange={handleCertificateChange}
                            className="block w-full cursor-pointer rounded-lg border border-emerald-300 bg-white text-xs font-medium text-emerald-800 file:mr-3 file:rounded-l-lg file:border-0 file:bg-emerald-100 file:px-3 file:py-2 file:text-xs file:font-bold file:text-emerald-900 hover:file:bg-emerald-200"
                          />
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 pt-1">
                          <button
                            onClick={() => handleEditSubmit(teacher._id)}
                            disabled={updating}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 py-2 text-xs font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900 disabled:from-emerald-300 disabled:to-emerald-300"
                          >
                            {updating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} {t('save')}
                          </button>
                          <button
                            onClick={cancelEdit}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                          >
                            <X className="h-3.5 w-3.5" /> {t('cancel')}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                }

                /* ============ VIEW CARD ============ */
                return (
                  <div key={teacher._id} className={`${cardCls} overflow-hidden`}>
                    {/* Header banner */}
                    <div className="relative bg-gradient-to-br from-emerald-600 via-emerald-700 to-emerald-800 p-4 text-center">
                      {teacher.profilePicture && teacher.profilePicture !== 'no profile picture' ? (
                        <img src={teacher.profilePicture} alt={teacher.name} className="mx-auto h-20 w-20 rounded-full border-4 border-white object-cover shadow-md" />
                      ) : (
                        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-white/20 shadow-md">
                          <User className="h-8 w-8 text-white" />
                        </div>
                      )}
                      <h2 className="mt-2 text-lg font-bold text-white">{teacher.name}</h2>
                      <p className="text-xs font-medium text-emerald-100">{t('teacherSubjectPrefix', { subject: teacher.subject })}</p>
                    </div>

                    {/* Body */}
                    <div className="space-y-3 p-4">
                      <div className="flex items-start gap-3">
                        <Mail className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-800">{t('emailLabel')}</p>
                          <p className="break-all text-sm font-semibold text-emerald-950">{teacher.email}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <Phone className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-800">{t('phoneLabel')}</p>
                          <p className="text-sm font-semibold text-emerald-950">{teacher.number || t('notProvided')}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-800">{t('subjectLabel')}</p>
                          <p className="text-sm font-semibold text-emerald-950">{teacher.subject}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <Building className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-800">{t('classBranch')}</p>
                          <p className="text-sm font-semibold text-emerald-950">{teacher.branch?.name || t('notAssigned')}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <Users className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-800">{t('selectedClasses')}</p>
                          <p className="text-sm font-semibold text-emerald-950">
                            {teacher.assignedClasses && teacher.assignedClasses.length > 0
                              ? teacher.assignedClasses.map((cls) => cls.name).join(', ')
                              : t('notAssigned')}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-800">{t('certificateLabel')}</p>
                          {teacher.certificate && teacher.certificate !== 'no certificate' ? (
                            <button
                              onClick={() => handleViewCertificate(teacher.certificate, teacher.name)}
                              className="text-sm font-bold text-emerald-800 underline-offset-2 hover:text-emerald-950 hover:underline"
                            >
                              {t('viewCertificate')}
                            </button>
                          ) : (
                            <p className="text-sm font-medium italic text-emerald-700/80">{t('notFoundShort')}</p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 border-t border-emerald-200 p-3">
                      <button
                        onClick={() => handleEdit(teacher)}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-100 py-2 text-xs font-bold text-emerald-900 ring-1 ring-emerald-300 transition hover:bg-emerald-200"
                      >
                        <Edit className="h-3.5 w-3.5" /> {t('edit')}
                      </button>
                      <button
                        onClick={() => handleDelete(teacher._id)}
                        disabled={deleting}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-100 py-2 text-xs font-bold text-rose-800 ring-1 ring-rose-300 transition hover:bg-rose-200 disabled:opacity-50"
                      >
                        {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} {t('delete')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-white px-4 py-3 shadow-sm">
                <button
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" /> {t('previous')}
                </button>
                <span className="text-sm font-bold text-emerald-900">{t('pageOf', { page: currentPage, total: totalPages })}</span>
                <button
                  onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {t('next')} <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Certificate viewer */}
      {showCertificateViewer && selectedCertificate && (
        <CertificateViewer
          certificateUrl={selectedCertificate.url}
          teacherName={selectedCertificate.name}
          onClose={closeCertificateViewer}
        />
      )}
    </div>
  );
};

export default GetAllTeachers;