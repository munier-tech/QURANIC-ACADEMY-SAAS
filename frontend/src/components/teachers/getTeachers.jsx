import React, { useState, useEffect } from 'react';
import axios from '../../config/axios';
import useTeachersStore from '../../store/teachersStore';
import useClassesStore from '../../store/classesStore';
import {
  GraduationCap, Mail, Phone, BookOpen, FileText, User,
  Search, Edit, Trash2, Save, X, Loader2, ChevronLeft, ChevronRight,
  CheckCircle2, Users, Building,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import CertificateViewer from '../CertificateViewer';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';

const TOAST_IDS = { remove: 'teacher-delete', update: 'teacher-edit' };

/* ----------------------------- shared styles ----------------------------- */
const cardCls = 'rounded-2xl border border-[#E9E4F2] bg-white shadow-sm';
const labelCls = 'mb-2 block text-base font-semibold text-[#1F1B2E]';
const inputCls =
  'w-full min-h-[52px] min-w-0 rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15';
const secondaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8] disabled:opacity-50';
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';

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
      <div className="flex min-h-screen items-center justify-center bg-[#F7F5FA]" role="status">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-[#6D4AA8]" />
      </div>
    );
  }

  /* ============== EMPTY (no teachers at all) ============== */
  if (teachers.length === 0 && !loading) {
    return (
      <div className="min-h-screen w-full bg-[#F7F5FA]">
        <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
              <GraduationCap className="h-7 w-7" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">{t('teachersTitle')}</h1>
              <p className="mt-1 text-base text-[#6E6782] sm:text-lg">{t('teachersSubtitle')}</p>
            </div>
          </div>
        </header>
        <main className="w-full bg-white py-16 text-center">
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
              <GraduationCap className="h-8 w-8" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-bold text-[#1F1B2E]">{t('noTeachersFound')}</h3>
            <p className="text-base text-[#6E6782]">{t('noTeachersYet')}</p>
          </div>
        </main>
      </div>
    );
  }

  /* ============== MAIN ============== */
  return (
    <div className="min-h-screen w-full bg-[#F7F5FA]">
      {/* Header — flat white band, no side margin */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
              <GraduationCap className="h-7 w-7" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">{t('teachersTitle')}</h1>
              <p className="mt-1 text-base text-[#6E6782] sm:text-lg">{t('teachersSubtitle')}</p>
            </div>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6D4AA8]" aria-hidden="true" />
            <input
              type="text"
              placeholder={t('searchTeachers')}
              className={`${inputCls} pl-12`}
              value={searchQuery}
              onChange={handleSearch}
            />
          </div>
        </div>
      </header>

      <main className="w-full bg-white py-6">
        {filteredTeachers.length === 0 ? (
          <div className="py-16 text-center">
            <div className="flex flex-col items-center gap-3">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <Search className="h-7 w-7" aria-hidden="true" />
              </div>
              <p className="text-base font-semibold text-[#1F1B2E]">{t('noTeachersMatch')}</p>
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
                      <div className="flex items-center gap-2 border-b border-[#E9E4F2] bg-[#F3EFFA] py-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6D4AA8] text-white shadow-md">
                          <Edit className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <h3 className="text-base font-bold text-[#1F1B2E]">{t('edit')}</h3>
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
                          <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto rounded-xl border border-[#E9E4F2] bg-white p-2 sm:grid-cols-2">
                            {classes.length > 0 ? classes.map((cls) => {
                              const isSelected = editForm.assignedClasses?.includes(cls._id);
                              return (
                                <button
                                  key={cls._id}
                                  type="button"
                                  onClick={() => handleClassToggle(cls._id)}
                                  className={`flex items-start gap-2 rounded-lg border p-2 text-left transition ${
                                    isSelected
                                      ? 'border-[#6D4AA8] bg-[#F3EFFA] text-[#1F1B2E]'
                                      : 'border-[#E9E4F2] bg-[#F7F5FA] text-[#1F1B2E] hover:bg-[#F3EFFA]'
                                  }`}
                                >
                                  <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 ${
                                    isSelected ? 'border-[#6D4AA8] bg-[#6D4AA8] text-white' : 'border-[#E9E4F2] bg-white'
                                  }`}>
                                    {isSelected && <CheckCircle2 className="h-3 w-3" />}
                                  </span>
                                  <span className="min-w-0">
                                    <span className="block text-xs font-bold">{cls.name}</span>
                                    {cls.level && <span className="block text-[10px] font-medium text-[#6E6782]">{cls.level}</span>}
                                  </span>
                                </button>
                              );
                            }) : (
                              <div className="col-span-full rounded-lg border border-dashed border-[#E9E4F2] px-3 py-4 text-center text-xs font-medium text-[#6E6782]">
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
                              <img src={editForm.previewImage} alt={t('pictureLabel')} className="h-12 w-12 rounded-full object-cover ring-2 ring-[#F3EFFA]" />
                            ) : (
                              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F3EFFA]">
                                <User className="h-6 w-6 text-[#6D4AA8]" aria-hidden="true" />
                              </div>
                            )}
                            <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" id={`profile-${teacher._id}`} />
                            <label htmlFor={`profile-${teacher._id}`} className="cursor-pointer rounded-lg border border-[#E9E4F2] bg-white px-3 py-1.5 text-xs font-bold text-[#6D4AA8] transition hover:bg-[#F3EFFA]">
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
                            className="block w-full cursor-pointer rounded-lg border border-[#E9E4F2] bg-white text-xs font-medium text-[#6E6782] file:mr-3 file:rounded-l-lg file:border-0 file:bg-[#F3EFFA] file:px-3 file:py-2 file:text-xs file:font-bold file:text-[#6D4AA8] hover:file:bg-[#EDE7F8]"
                          />
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 pt-1">
                          <button
                            onClick={() => handleEditSubmit(teacher._id)}
                            disabled={updating}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#6D4AA8] py-2.5 text-sm font-bold text-white shadow-md shadow-[#6D4AA8]/25 transition hover:bg-[#5A3C8E] disabled:opacity-50"
                          >
                            {updating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" aria-hidden="true" />} {t('save')}
                          </button>
                          <button
                            onClick={cancelEdit}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E9E4F2] py-2.5 text-sm font-bold text-[#1F1B2E] transition hover:bg-[#F3EFFA]"
                          >
                            <X className="h-4 w-4" aria-hidden="true" /> {t('cancel')}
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
                    <div className="relative bg-[#6D4AA8] p-4 text-center">
                      {teacher.profilePicture && teacher.profilePicture !== 'no profile picture' ? (
                        <img src={teacher.profilePicture} alt={teacher.name} className="mx-auto h-20 w-20 rounded-full border-4 border-white object-cover shadow-md" />
                      ) : (
                        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-white/15 shadow-md">
                          <User className="h-8 w-8 text-white" aria-hidden="true" />
                        </div>
                      )}
                      <h2 className="mt-2 text-lg font-bold text-white">{teacher.name}</h2>
                      <p className="text-xs font-medium text-white/80">{t('teacherSubjectPrefix', { subject: teacher.subject })}</p>
                    </div>

                    {/* Body */}
                    <div className="space-y-3 p-4">
                      <div className="flex items-start gap-3">
                        <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#6D4AA8]" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-[#6E6782]">{t('emailLabel')}</p>
                          <p className="break-all text-sm font-semibold text-[#1F1B2E]">{teacher.email}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#6D4AA8]" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-[#6E6782]">{t('phoneLabel')}</p>
                          <p className="text-sm font-semibold text-[#1F1B2E]">{teacher.number || t('notProvided')}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#6D4AA8]" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-[#6E6782]">{t('subjectLabel')}</p>
                          <p className="text-sm font-semibold text-[#1F1B2E]">{teacher.subject}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <Building className="mt-0.5 h-4 w-4 shrink-0 text-[#6D4AA8]" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-[#6E6782]">{t('classBranch')}</p>
                          <p className="text-sm font-semibold text-[#1F1B2E]">{teacher.branch?.name || t('notAssigned')}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#6D4AA8]" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-[#6E6782]">{t('selectedClasses')}</p>
                          <p className="text-sm font-semibold text-[#1F1B2E]">
                            {teacher.assignedClasses && teacher.assignedClasses.length > 0
                              ? teacher.assignedClasses.map((cls) => cls.name).join(', ')
                              : t('notAssigned')}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#6D4AA8]" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-[#6E6782]">{t('certificateLabel')}</p>
                          {teacher.certificate && teacher.certificate !== 'no certificate' ? (
                            <button
                              onClick={() => handleViewCertificate(teacher.certificate, teacher.name)}
                              className="text-sm font-bold text-[#6D4AA8] underline-offset-2 hover:text-[#5A3C8E] hover:underline"
                            >
                              {t('viewCertificate')}
                            </button>
                          ) : (
                            <p className="text-sm font-medium italic text-[#6E6782]">{t('notFoundShort')}</p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 border-t border-[#E9E4F2] p-3">
                      <button
                        onClick={() => handleEdit(teacher)}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F3EFFA] py-2.5 text-sm font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2] transition hover:bg-[#EDE7F8]"
                      >
                        <Edit className="h-4 w-4" aria-hidden="true" /> {t('edit')}
                      </button>
                      <button
                        onClick={() => handleDelete(teacher._id)}
                        disabled={deleting}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-50 py-2.5 text-sm font-bold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-100 disabled:opacity-50"
                      >
                        {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />} {t('delete')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination — flat band */}
            {totalPages > 1 && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E9E4F2] pt-4">
                <button
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className={secondaryBtnCls}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" /> {t('previous')}
                </button>
                <span className="text-sm font-bold text-[#6E6782]">{t('pageOf', { page: currentPage, total: totalPages })}</span>
                <button
                  onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className={secondaryBtnCls}
                >
                  {t('next')} <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        )}
      </main>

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