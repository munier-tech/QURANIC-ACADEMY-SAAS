import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { FiPlus, FiSearch, FiFilter, FiX, FiTrash2, FiUserPlus, FiEye } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import { useSubjectStore } from '../../store/subjectsStore';
import useStudentsStore from '../../store/studentsStore';
import axios from '../../config/axios';
import RecordExportActions from '../common/RecordExportActions';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';

const TOAST_IDS = {
  assign: 'subject-assign-student',
  remove: 'subject-remove-student',
};

const translations = {
  header: {
    title: "Maamulka Ardayda Maaddada",
    subtitle: (subjectName, count) => `${subjectName} - ${count} ${count === 1 ? 'arday' : 'arday'} ayaa la helay`,
  },
  buttons: {
    assignStudent: "Ku Dar Arday",
    remove: "Ka Saari",
    viewReport: "Dawo Warbixinta",
    cancel: "Jooji",
    confirm: "Xaqiiji",
  },
  table: {
    no: "NO",
    student: "Arday",
    class: "Fasal",
    subject: "Maaddo",
    date: "Taariikh",
    active: "Active",
    actions: "Ficilada",
  },
  dialogs: {
    assignTitle: "Ku Dar Arday Maaddada",
    assignLabel: "Dooro Ardayga",
    removeTitle: "Ka Saari Ardayga Maaddada",
    removeMessage: "Ma hubtaa inaad rabto inaad ka saarto ardaygan maaddadan? Diiwaannadii hore waa la ilaalin doonaa.",
  },
  searchPlaceholder: "Raadi ardayga...",
  status: {
    active: "Active",
    inactive: "Inactive",
  },
  noSubjectSelected: "Fadlan dooro maadda",
};

const SubjectStudentManagement = () => {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const { language } = useTeacherLanguage();
  const { subjects, getAllSubjects } = useSubjectStore();
  const { students } = useStudentsStore();

  const [selectedSubject, setSelectedSubject] = useState(null);
  const [subjectStudents, setSubjectStudents] = useState([]);
  const [availableStudents, setAvailableStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [isRemoveDialogOpen, setIsRemoveDialogOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentToRemove, setStudentToRemove] = useState(null);

  useEffect(() => {
    getAllSubjects();
  }, [getAllSubjects]);

  useEffect(() => {
    if (subjectId) {
      const subject = subjects.find(s => s._id === subjectId);
      if (subject) {
        setSelectedSubject(subject);
        loadSubjectStudents(subjectId);
      }
    }
  }, [subjectId, subjects]);

  const loadSubjectStudents = async (subjId) => {
    setLoading(true);
    try {
      const res = await axios.get(`/students/subjects/${subjId}/students`);
      setSubjectStudents(res.data.rows || []);
      
      const assignedIds = new Set((res.data.rows || []).map(r => r.studentId));
      const unassigned = (students || []).filter(s => s.isActive !== false && !assignedIds.has(s._id));
      setAvailableStudents(unassigned);
    } catch (error) {
      console.error('Error loading subject students:', error);
      toast.error('Ardayda maaddadan lama soo saari karin');
    } finally {
      setLoading(false);
    }
  };

  const handleAssignStudent = async () => {
    if (!selectedSubject || !selectedStudentId) {
      toast.error('Fadlan dooro ardayga');
      return;
    }

    try {
      toast.loading('Ardayga maaddada lagu darayaa...', { id: TOAST_IDS.assign });
      const res = await axios.post(`/students/subjects/${selectedSubject._id}/students`, { studentId: selectedStudentId });
      toast.dismiss(TOAST_IDS.assign);
      if (res.data.success) {
        toast.success(`${res.data.assigned} arday ayaa maaddada lagu daray`);
        setIsAssignDialogOpen(false);
        setSelectedStudentId('');
        loadSubjectStudents(selectedSubject._id);
      }
    } catch (error) {
      toast.dismiss(TOAST_IDS.assign);
      toast.error('Ardayda maaddada laguma dari karin');
    }
  };

  const handleRemoveStudent = async () => {
    if (!selectedSubject || !studentToRemove) return;

    try {
      toast.loading('Ardayga maaddada laga saarayaa...', { id: TOAST_IDS.remove });
      await axios.delete(`/students/subjects/${selectedSubject._id}/students/${studentToRemove.studentId}`);
      toast.dismiss(TOAST_IDS.remove);
      toast.success('Ardayga maaddada laga saaray');
      setIsRemoveDialogOpen(false);
      setStudentToRemove(null);
      loadSubjectStudents(selectedSubject._id);
    } catch (error) {
      toast.dismiss(TOAST_IDS.remove);
      toast.error('Ardayga maaddada lagama saari karin');
    }
  };

  const filteredSubjectStudents = subjectStudents.filter(row => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (row.fullname || '').toLowerCase().includes(q) ||
      (row.code || '').toLowerCase().includes(q) ||
      (row.className || '').toLowerCase().includes(q)
    );
  });

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('so-SO');
  };

  if (!selectedSubject) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="bg-white rounded-lg shadow p-8 text-center">
          <h1 className="text-2xl font-bold text-gray-800 mb-4">Maamulka Ardayda Maaddada</h1>
          <p className="text-gray-500 mb-6">{translations.noSubjectSelected}</p>
          <select 
            className="w-full md:w-1/2 mx-auto border rounded-md p-2 focus:ring-2 focus:ring-emerald-500"
            onChange={(e) => navigate(`/subjects/${e.target.value}/students`)}
          >
            <option value="">-- Dooro Maadda --</option>
            {subjects.map(s => (
              <option key={s._id} value={s._id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-6">
        <button 
          onClick={() => navigate('/AllSubjects')}
          className="flex items-center gap-2 text-emerald-600 hover:text-emerald-800"
        >
          <FiX /> Ku noqo Maadooyinka
        </button>
      </div>

      <div 
        className="bg-white rounded-lg shadow overflow-hidden"
      >
        <div className="px-6 py-4 border-b bg-gray-50 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">{selectedSubject.name}</h1>
            <p className="text-sm text-gray-500">
              {translations.header.subtitle(selectedSubject.name, subjectStudents.length)}
            </p>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
            <div className="relative flex-1">
              <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder={translations.searchPlaceholder}
                className="pl-10 pr-4 py-2 w-full border rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            
            <button
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-md hover:bg-emerald-700"
              onClick={() => setIsAssignDialogOpen(true)}
              disabled={availableStudents.length === 0}
            >
              <FiUserPlus className="w-4 h-4" />
              {translations.buttons.assignStudent}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="qa-table min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {translations.table.no}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {translations.table.student}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {translations.table.class}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {translations.table.subject}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {translations.table.date}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {translations.table.active}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {translations.table.actions}
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredSubjectStudents.map((row, index) => (
                <tr key={row.studentId || row._id || index} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                    {index + 1}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap font-medium text-gray-900">
                    <div className="flex flex-col">
                      <span>{row.fullname}</span>
                      {row.code && (
                        <span className="text-xs text-gray-500 font-mono">ID: {row.code}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                    {row.className || '—'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                    {selectedSubject.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                    {formatDate(row.assignedAt)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                      row.isActive 
                        ? 'bg-emerald-100 text-emerald-700' 
                        : 'bg-stone-100 text-stone-600'
                    }`}>
                      {row.isActive ? translations.status.active : translations.status.inactive}
                    </span>
                    {!row.studentIsActive && (
                      <span className="ml-2 text-xs text-rose-600">(Ardayga ka baxay)</span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-200 px-2 py-1 text-emerald-700 hover:bg-emerald-50"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/getOneStudent?studentId=${encodeURIComponent(row.studentId)}`);
                        }}
                        title="View Report"
                      >
                        <FiEye className="h-4 w-4" />
                        <span>View</span>
                      </button>
                      <RecordExportActions
                        compact
                        direction={language === 'ar' ? 'rtl' : 'ltr'}
                        screenshotLabel="Save Screenshot"
                        title="Warbixinta Ardayga"
                        subtitle={row.fullname}
                        fileName={`student-${row.fullname}-${selectedSubject.name}`}
                        fields={[
                          { label: 'Magaca ardayga', value: row.fullname },
                          { label: 'Aqoonsiga', value: row.code || row.studentId },
                          { label: 'Fasalka', value: row.className || '—' },
                          { label: 'Maadda', value: selectedSubject.name },
                          { label: 'Taariikhda qoynta', value: formatDate(row.assignedAt) },
                          { label: 'Xaaladda', value: row.isActive ? 'Active' : 'Inactive' },
                        ]}
                      />
                      {row.isActive && (
                        <button
                          className="text-red-600 hover:text-red-900 p-1"
                          onClick={(e) => {
                            e.stopPropagation();
                            setStudentToRemove(row);
                            setIsRemoveDialogOpen(true);
                          }}
                          title="Ka saari maaddadan"
                        >
                          <FiTrash2 className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredSubjectStudents.length === 0 && !loading && (
          <div className="px-6 py-16 text-center">
            <FiUserPlus className="mx-auto mb-3 h-12 w-12 text-gray-300" />
            <p className="text-sm font-bold text-gray-700">Ma jiraan arday maaddadan ku qoynta</p>
            <p className="mt-1 text-xs text-gray-500">Ku dar arday cusub si aad u bilowdo</p>
          </div>
        )}
      </div>

      {/* Assign Student Modal */}
      {isAssignDialogOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-6">
              <h3 className="text-lg font-medium leading-6 text-gray-900">
                {translations.dialogs.assignTitle}
              </h3>
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {translations.dialogs.assignLabel}
                </label>
                <select
                  className="w-full border rounded-md p-2"
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                >
                  <option value="">-- Dooro Ardayga --</option>
                  {availableStudents.map(student => (
                    <option key={student._id} value={student._id}>
                      {student.fullname} {student.studentId ? `(${student.studentId})` : ''} - {student.class?.name || 'Fasal lama xirin'}
                    </option>
                  ))}
                </select>
                {availableStudents.length === 0 && (
                  <p className="mt-2 text-sm text-amber-600">Ma jiraan arday qalfo ah. Dhammaan ardayda waa maaddadan ku qoynta.</p>
                )}
              </div>
            </div>
            <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse rounded-b-lg">
              <button
                type="button"
                className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-emerald-600 text-base font-medium text-white hover:bg-emerald-700 sm:ml-3 sm:w-auto sm:text-sm"
                onClick={handleAssignStudent}
                disabled={!selectedStudentId}
              >
                {translations.buttons.confirm}
              </button>
              <button
                type="button"
                className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                onClick={() => { setIsAssignDialogOpen(false); setSelectedStudentId(''); }}
              >
                {translations.buttons.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove Student Modal */}
      {isRemoveDialogOpen && studentToRemove && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-6">
              <h3 className="text-lg font-medium leading-6 text-gray-900">
                {translations.dialogs.removeTitle}
              </h3>
              <div className="mt-4">
                <p className="text-sm text-gray-500">
                  {translations.dialogs.removeMessage}
                </p>
                <p className="mt-2 font-medium text-gray-900">{studentToRemove.fullname}</p>
              </div>
            </div>
            <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse rounded-b-lg">
              <button
                type="button"
                className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-red-600 text-base font-medium text-white hover:bg-red-700 sm:ml-3 sm:w-auto sm:text-sm"
                onClick={handleRemoveStudent}
              >
                {translations.buttons.remove}
              </button>
              <button
                type="button"
                className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                onClick={() => { setIsRemoveDialogOpen(false); setStudentToRemove(null); }}
              >
                {translations.buttons.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SubjectStudentManagement;