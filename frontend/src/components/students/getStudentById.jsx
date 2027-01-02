import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import {
  FiSearch,
  FiUser,
  FiDollarSign,
  FiEdit2,
  FiActivity,
  FiBook,
  FiAlertTriangle,
  FiTrendingUp,
  FiMapPin,
  FiPhone,
  FiCalendar,
  FiAward,
  FiLayers,
  FiHome,
  FiFileText,
  FiBookOpen,
  FiUsers,
  FiClipboard,
} from 'react-icons/fi';
import useStudentsStore from '../../store/studentsStore';
import useClassesStore from '../../store/classesStore';
import { useSubjectStore } from '../../store/subjectsStore';
import DateRangeFilter from '../common/DateRangeFilter';
import RecordExportActions from '../common/RecordExportActions';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';
import { QURAN_SURAHS } from '../../data/quranSurahs';
import axios from '../../config/axios';

const TOAST_IDS = {
  fee: 'student-fee-payment',
  assign: 'student-assign-class-page',
};

// Somali translations
const translations = {
  search: {
    placeholder: "Raadi arday magaciisa...",
    noResults: "Lama helin arday",
    age: "Da'da",
    class: "Fasalka",
    typeToSearch: "Raadi arday si aad u aragto macluumaadkiisa oo dhan"
  },
  student: {
    header: "Magaca Ardayga",
    id: "Aqoonsi",
    class: "Fasalka",
    none: "Ma lahan",
    edit: "Wax ka beddel",
    cancel: "Jooji",
    save: "Kaydi",
    gender: "Jinsiga",
    male: "Lab",
    female: "Dheddig",
    age: "Da'da",
    motherContact: "Lambarka Hooyo",
    fatherContact: "Lambarka Aabo"
  },
  details: {
    studentSection: "Macluumaadka Ardayga",
    code: "Koodhka Ardayga",
    education: "Heerka Waxbarashada",
    registrationDate: "Taariikhda Diiwaan Gelinta",
    guardianSection: "Waalidka / Mas'uulka",
    guardianName: "Magaca Mas'uulka",
    relation: "Xiriirka",
    guardianPhone: "Telefoonka Mas'uulka",
    otherSection: "Cinwaan iyo Qoraal",
    address: "Cinwaanka",
    previousMadrasah: "Madrasadii Hore",
    notes: "Qoraal",
    startSection: "Bilowga Waxbarashada",
    quranStart: "Suuradda laga bilaabay",
    higaadStart: "Higaadda laga bilaabay",
    ayah: "Aayadda",
    monthlyFee: "Khidmadda Bishii",
    exempt: "Ka Dhaaf",
    perMonth: "/bishii",
    assessment: "Imtixaanka Qiimeynta",
    assessmentOn: "Firfircoon",
    assessmentOff: "La joojiyay",
    years: "sanno",
    inactive: "Ka baxay",
    active: "Firfircoon",
  },
  relations: {
    father: "Aabe",
    mother: "Hooyo",
    guardian: "Mas'uul Kale",
  },
  tabs: {
    basic: "Macluumaadka",
    health: "Caafimaadka",
    exams: "Imtixaannada",
    discipline: "Anshaxa",
    progress: "Horumarka",
    subjects: "Maadooyinka"
  },
  health: {
    condition: "Xaalad",
    date: "Taariikh",
    note: "Qoraal",
    treated: "La daweeyay",
    pending: "Sugaya",
    noRecords: "Lama hayo diiwaan caafimaad"
  },
  exams: {
    subject: "Mawduuca",
    score: "Dhibcaha",
    grade: "Darajo",
    examType: "Nooca",
    date: "Taariikh",
    noRecords: "Lama hayo diiwaan imtixaan",
    average: "Celceliska",
    bestScore: "Qiimaha ugu sarreeya",
    totalExams: "Wadarta Imtixaannada"
  },
  discipline: {
    type: "Nooca",
    description: "Sharaxaad",
    date: "Taariikh",
    resolved: "La xalliyay",
    pending: "Sugaya",
    noRecords: "Lama hayo diiwaan dabeecad"
  },
  progress: {
    overall: "Horumarka Guud",
    subjectPerformance: "Qiimaynta Mawduucyada",
    gradeDistribution: "Qaybinta Darajooyinka",
    recommendations: "Talooyin",
    excellent: "Horumarkaagu waa heer sare! Sii wad.",
    good: "Waxqabad wanaagsan, sii wad dadaalka.",
    average: "Dadaal dheeri ah ayaa loo baahan yahay.",
    needsImprovement: "Waxaa loo baahan yahay horumar.",
    studyMore: "Waa inaad wax badan barataa."
  },
  fee: {
    title: "Lacagta",
    total: "Wadarta",
    paid: "La bixiyay",
    balance: "Haraaga",
    status: "Xaaladda",
    noFee: "Lacag la'aan",
    paidFull: "La bixiyay",
    overpaid: "Dheeraad",
    pending: "Kadhiman",
    recordPayment: "Diiwaan geli",
    currentBalance: "Haraaga hadda",
    amount: "Qadarka ($)",
    confirm: "Xaqiiji",
    assignClass: "U qoondee fasalka",
    paymentHistory: "Taariikhda bixinta"
  },
  buttons: {
    recordPayment: "Bixinta",
    assignClass: "Fasalka",
    saveChanges: "Kaydi",
    cancel: "Jooji",
    viewDetails: "Faahfaahin"
  }
};

const TAB_ICONS = {
  basic: FiUser,
  health: FiActivity,
  exams: FiBook,
  discipline: FiAlertTriangle,
  progress: FiTrendingUp,
  subjects: FiLayers,
};

/* ------------------------------------------------------------------ */
/* System design (purple + white, flat bands)                          */
/* ------------------------------------------------------------------ */
const cardCls = 'rounded-2xl border border-[#E9E4F2] bg-white p-5';
const labelCls = 'mb-2 block text-base font-semibold text-[#1F1B2E]';
const inputCls =
  'w-full min-h-[52px] min-w-0 rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15';
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';
const outlineBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-[#E9E4F2] bg-white px-6 text-base font-semibold text-[#6D4AA8] transition hover:bg-[#F3EFFA]';
const secondaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8] disabled:opacity-50';

const CHIP_TONES = {
  emerald: 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  rose: 'bg-rose-50 text-rose-800 ring-rose-200',
  sky: 'bg-sky-50 text-sky-800 ring-sky-200',
  purple: 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]',
  stone: 'bg-[#F7F5FA] text-[#6E6782] ring-[#E9E4F2]',
  glass: 'bg-white/15 text-white ring-white/25',
};

const Chip = ({ children, tone = 'emerald' }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${CHIP_TONES[tone]}`}>
    {children}
  </span>
);

const SectionCard = ({ icon: Icon, title, children, className = '' }) => (
  <section className={`${cardCls} ${className}`}>
    <h3 className="mb-4 flex items-center gap-3 text-base font-bold text-[#1F1B2E]">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      {title}
    </h3>
    {children}
  </section>
);

const InfoItem = ({ icon: Icon, label, children, className = '' }) => (
  <div className={`min-w-0 rounded-xl bg-[#F7F5FA] p-3.5 ring-1 ring-[#E9E4F2] ${className}`}>
    <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#6E6782]">
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-[#6D4AA8]" aria-hidden="true" />}
      <span className="truncate">{label}</span>
    </p>
    <div className="break-words text-sm font-semibold text-[#1F1B2E]">{children || '—'}</div>
  </div>
);

const EmptyBlock = ({ icon: Icon, children }) => (
  <div className="flex flex-col items-center gap-2 py-12 text-center">
    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
      <Icon className="h-6 w-6" aria-hidden="true" />
    </span>
    <p className="text-sm font-semibold text-[#6E6782]">{children}</p>
  </div>
);

const StatTile = ({ label, children, tone = 'stone' }) => {
  const tones = {
    stone: 'bg-[#F7F5FA] ring-[#E9E4F2]',
    emerald: 'bg-[#F3EFFA] ring-[#E9E4F2]',
    amber: 'bg-amber-50 ring-amber-200',
  };
  return (
    <div className={`rounded-xl p-4 ring-1 ${tones[tone]}`}>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#6E6782]">{label}</p>
      <div className="text-xl font-extrabold text-[#1F1B2E]">{children}</div>
    </div>
  );
};

const Modal = ({ title, onClose, children, footer }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    onClick={onClose}
  >
    <div
      className="f-pop w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-[#E9E4F2]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="relative bg-[#6D4AA8] px-6 py-4 text-white">
        <h3 className="relative text-lg font-semibold">{title}</h3>
      </div>
      <div className="space-y-4 p-6">{children}</div>
      <div className="flex justify-end gap-3 border-t border-[#E9E4F2] bg-[#F7F5FA] px-6 py-4">{footer}</div>
    </div>
  </div>
);

const GetStudentById = () => {
  const { language, t } = useTeacherLanguage();
  const apiErr = (error, fallback) => {
    const { code, message } = extractApiError(error);
    return translateError(code, message || fallback);
  };
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedStudentId = searchParams.get('studentId');
  const {
    students,
    selectedStudent,
    fetchStudents,
    fetchStudentById,
    clearSelectedStudent,
    trackFeePayment,
    assignStudentToClass,
    searchStudents,
  } = useStudentsStore();

  const { classes, fetchClasses } = useClassesStore();
  const { subjects, getAllSubjects } = useSubjectStore();

  // State management
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [totalFee, setTotalFee] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [isFeeModalOpen, setIsFeeModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isSelecting, setIsSelecting] = useState(false);
  const [activeTab, setActiveTab] = useState('basic');
  const [studentSubjectIds, setStudentSubjectIds] = useState([]);
  const [recordRanges, setRecordRanges] = useState({});

  const dateLocale = language === 'ar' ? 'ar' : 'so-SO';
  const fmtDate = (value) => {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(dateLocale);
  };

  const dateKey = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const pad = (part) => String(part).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  };
  const filteredReportRecords = (records, key) => {
    const range = recordRanges[key];
    if (!range) return records || [];
    return (records || []).filter((record) => {
      const date = dateKey(record.date);
      return date && date >= range.startDate && date <= range.endDate;
    });
  };
  const handleReportRange = (key, range) => {
    setRecordRanges((current) => ({ ...current, health: range, exams: range, discipline: range, [key]: range }));
  };

  useEffect(() => {
    setStudentSubjectIds((selectedStudent?.subjects || []).map((subject) => String(subject?._id || subject)));
  }, [selectedStudent?._id, selectedStudent?.subjects]);

  const saveStudentSubjects = async () => {
    if (!selectedStudent?._id) return;
    try {
      await axios.put(`/students/${selectedStudent._id}/subjects`, { subjects: studentSubjectIds });
      await fetchStudentById(selectedStudent._id);
      toast.success('Maadooyinka ardayga waa la kaydiyey');
    } catch (error) {
      toast.error(apiErr(error, 'Maadooyinka lama kaydin karin'));
    }
  };

  // Helper function to calculate grade with colors
  const getGradeDetails = (marks, total) => {
    if (!total || total === 0) return { grade: 'N/A', tone: 'stone', percentage: 0 };

    const percentage = (marks / total) * 100;
    let grade, tone;

    if (percentage >= 90) { grade = 'A+'; tone = 'emerald'; }
    else if (percentage >= 80) { grade = 'A'; tone = 'sky'; }
    else if (percentage >= 70) { grade = 'B+'; tone = 'purple'; }
    else if (percentage >= 60) { grade = 'B'; tone = 'amber'; }
    else if (percentage >= 50) { grade = 'C'; tone = 'amber'; }
    else if (percentage >= 40) { grade = 'D'; tone = 'purple'; }
    else { grade = 'F'; tone = 'rose'; }

    return { grade, tone, percentage };
  };

  // Get progress color based on percentage
  const getProgressColor = (percentage) => {
    if (percentage >= 80) return 'bg-[#6D4AA8]';
    if (percentage >= 60) return 'bg-[#7C5CB8]';
    if (percentage >= 40) return 'bg-amber-500';
    return 'bg-rose-500';
  };

  // Calculate average performance
  const calculateAveragePerformance = () => {
    if (!selectedStudent?.examRecords?.length) return 0;

    let totalPercentage = 0;
    let validExams = 0;

    selectedStudent.examRecords.forEach(exam => {
      const obtainedMarks = exam.obtainedMarks || exam.marks || 0;
      const totalMarks = exam.totalMarks || exam.total || 0;
      if (totalMarks > 0) {
        totalPercentage += (obtainedMarks / totalMarks) * 100;
        validExams++;
      }
    });

    return validExams > 0 ? totalPercentage / validExams : 0;
  };

  const getSubjectName = (exam) => {
    if (exam.subjectId?.name) {
      return exam.subjectId.name;
    }

    if (exam.subjectId && typeof exam.subjectId === 'string') {
      const subject = subjects.find(s => s._id === exam.subjectId);
      return subject?.name || `Mawduuca: ${exam.subjectId.slice(-6)}`;
    }

    if (exam.subjectId?._id) {
      const subject = subjects.find(s => s._id === exam.subjectId._id);
      return subject?.name || exam.subjectId.name || `Mawduuca: ${exam.subjectId._id.slice(-6)}`;
    }

    return "Qiimayn Guud";
  };

  // Group exams by subject
  const groupExamsBySubject = () => {
    if (!selectedStudent?.examRecords?.length) return [];

    const subjectMap = new Map();

    selectedStudent.examRecords.forEach(exam => {
      const subjectName = getSubjectName(exam);
      const obtainedMarks = exam.obtainedMarks || exam.marks || 0;
      const totalMarks = exam.totalMarks || exam.total || 0;

      if (!subjectMap.has(subjectName)) {
        subjectMap.set(subjectName, { totalMarks: 0, obtainedMarks: 0, count: 0 });
      }

      const subject = subjectMap.get(subjectName);
      subject.totalMarks += totalMarks;
      subject.obtainedMarks += obtainedMarks;
      subject.count++;
    });

    return Array.from(subjectMap.entries()).map(([name, data]) => ({
      name,
      percentage: data.totalMarks > 0 ? (data.obtainedMarks / data.totalMarks) * 100 : 0,
      totalExams: data.count
    }));
  };

  // Data loading
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        await Promise.all([fetchStudents(), fetchClasses(), getAllSubjects()]);
      } catch (error) {
        toast.error('Khalad ayaa dhacay markii la soo gelinayay xogta');
      }
    };
    loadInitialData();
    return () => clearSelectedStudent();
  }, [fetchStudents, fetchClasses, getAllSubjects, clearSelectedStudent]);

  // Search functionality
  useEffect(() => {
    setFilteredStudents(
      searchQuery.trim() === '' ? [] : searchStudents(searchQuery)
    );
  }, [searchQuery, students, searchStudents]);

  const handleSelectStudent = async (id) => {
    setIsSelecting(true);
    setRecordRanges({});
    try {
      await fetchStudentById(id);
    } catch (error) {
      toast.error('Khalad ayaa dhacay markii la soo gelinayay macluumaadka ardayga');
    } finally {
      setIsSelecting(false);
    }
  };

  const handleSearchKeyDown = async (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();

    const query = searchQuery.trim();
    if (!query) return;

    if (filteredStudents.length > 0) {
      await handleSelectStudent(filteredStudents[0]._id);
      return;
    }

    const looksLikeObjectId = /^[a-fA-F0-9]{24}$/.test(query);
    if (looksLikeObjectId) {
      await handleSelectStudent(query);
      return;
    }

    const match = students.find(s =>
      s.studentId?.toLowerCase() === query.toLowerCase() ||
      String(s._id).slice(-6).toLowerCase() === query.toLowerCase()
    );
    if (match?._id) {
      await handleSelectStudent(match._id);
      return;
    }

    toast.error('Arday lama helin');
  };

  useEffect(() => {
    if (!requestedStudentId) return undefined;
    let active = true;
    setIsSelecting(true);
    fetchStudentById(requestedStudentId).then((response) => {
      if (!active || !response?.success || !response.student) return;
      setRecordRanges({});
    }).finally(() => {
      if (active) setIsSelecting(false);
    });
    return () => { active = false; };
  }, [requestedStudentId, fetchStudentById]);

  const handleFeePayment = async () => {
    if (!totalFee || !paidAmount || isNaN(totalFee) || isNaN(paidAmount)) {
      toast.error('Fadlan geli qadarka saxda ah');
      return;
    }

    try {
      toast.loading('Diiwaangelinaya lacagta...', { id: TOAST_IDS.fee });
      const { success } = await trackFeePayment(selectedStudent._id, {
        total: parseFloat(totalFee),
        paid: parseFloat(paidAmount),
      });
      toast.dismiss(TOAST_IDS.fee);

      if (success) {
        toast.success('Lacagta si guul leh ayaa loo diiwaan geliyay');
        setIsFeeModalOpen(false);
        setTotalFee('');
        setPaidAmount('');
        await fetchStudentById(selectedStudent._id);
      }
    } catch {
      toast.dismiss(TOAST_IDS.fee);
      toast.error('Qalad ayaa ka dhacay markii la diiwaan gelinayay lacagta');
    }
  };

  const handleAssignClass = async () => {
    if (!selectedClassId) {
      toast.error('Fadlan dooro fasalka');
      return;
    }

    try {
      toast.loading('Fasalka loo qoondeynayaa ardayga...', { id: TOAST_IDS.assign });
      const { success } = await assignStudentToClass(selectedStudent._id, selectedClassId);
      toast.dismiss(TOAST_IDS.assign);
      if (success) {
        toast.success('Fasalka si guul leh ayaa loo qoondeeyay');
        setIsAssignModalOpen(false);
        await fetchStudentById(selectedStudent._id);
      }
    } catch {
      toast.dismiss(TOAST_IDS.assign);
      toast.error('Qalad ayaa ka dhacay markii la qoondeynayay fasalka');
    }
  };

  const getFeeStatus = () => {
    const total = selectedStudent?.fee?.total || 0;
    const paid = selectedStudent?.fee?.paid || 0;
    const balance = total - paid;

    if (total === 0) return { status: translations.fee.noFee, tone: 'stone' };
    if (balance < 0) return { status: translations.fee.overpaid, tone: 'purple' };
    if (balance === 0) return { status: translations.fee.paidFull, tone: 'emerald' };
    return { status: translations.fee.pending, tone: 'rose' };
  };

  /* ---------------- Tabs ---------------- */

  // Basic info: every student field
  const renderBasicInfo = () => {
    const s = selectedStudent;
    const surah = QURAN_SURAHS.find((item) => String(item.number) === String(s.quranStart?.surah));
    const quranStartText = surah
      ? `${surah.arabic} — ${surah.name}${s.quranStart?.ayah ? ` · ${translations.details.ayah} ${s.quranStart.ayah}` : ''}`
      : '';
    const feeStatus = getFeeStatus();
    const assessments = Array.isArray(s.assessments) ? s.assessments.filter((row) => row.subject || row.grade) : [];

    return (
      <div className="space-y-5">
        <div className="grid items-start gap-5 xl:grid-cols-2">
          {/* Student */}
          <SectionCard icon={FiUser} title={translations.details.studentSection}>
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoItem label={translations.student.header} className="sm:col-span-2">{s.fullname}</InfoItem>
              <InfoItem label={translations.details.code}>{s.studentId}</InfoItem>
              <InfoItem icon={FiCalendar} label={translations.student.age}>
                {s.age ? `${s.age} ${translations.details.years}` : ''}
              </InfoItem>
              <InfoItem label={translations.student.gender}>
                {s.gender === 'male' ? translations.student.male : s.gender === 'female' ? translations.student.female : ''}
              </InfoItem>
              <InfoItem label={translations.details.education}>
                {(s.educationCategory || 'QURAN') === 'HIGAAD' ? 'Higaad' : 'Quran'}
              </InfoItem>
              <InfoItem icon={FiMapPin} label={translations.student.class}>{s.class?.name || translations.student.none}</InfoItem>
              <InfoItem icon={FiCalendar} label={translations.details.registrationDate}>{fmtDate(s.registrationDate)}</InfoItem>
            </div>
          </SectionCard>

          {/* Guardian */}
          <SectionCard icon={FiUsers} title={translations.details.guardianSection}>
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoItem label={translations.details.guardianName}>{s.guardianName}</InfoItem>
              <InfoItem label={translations.details.relation}>{translations.relations[s.guardianType] || ''}</InfoItem>
              <InfoItem icon={FiPhone} label={translations.details.guardianPhone} className="sm:col-span-2">{s.guardianPhone}</InfoItem>
              <InfoItem icon={FiPhone} label={translations.student.motherContact}>{s.motherNumber}</InfoItem>
              <InfoItem icon={FiPhone} label={translations.student.fatherContact}>{s.fatherNumber}</InfoItem>
            </div>
          </SectionCard>

          {/* Address / notes */}
          <SectionCard icon={FiHome} title={translations.details.otherSection}>
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoItem icon={FiMapPin} label={translations.details.address}>{s.address}</InfoItem>
              <InfoItem icon={FiBookOpen} label={translations.details.previousMadrasah}>{s.previousMadrasah}</InfoItem>
              <InfoItem icon={FiFileText} label={translations.details.notes} className="sm:col-span-2">{s.notes}</InfoItem>
            </div>
          </SectionCard>

          {/* Learning start */}
          <SectionCard icon={FiBookOpen} title={translations.details.startSection}>
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoItem label={translations.details.quranStart}>{quranStartText}</InfoItem>
              <InfoItem label={translations.details.higaadStart}>{s.higaadStart}</InfoItem>
            </div>
          </SectionCard>

          {/* Assessment */}
          <SectionCard icon={FiClipboard} title={translations.details.assessment}>
            <div className="mb-3">
              <Chip tone={s.assessmentActive ? 'emerald' : 'stone'}>
                {s.assessmentActive ? translations.details.assessmentOn : translations.details.assessmentOff}
              </Chip>
            </div>
            {assessments.length > 0 ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {assessments.map((row, index) => (
                  <div key={index} className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F5FA] px-3.5 py-2.5 ring-1 ring-[#E9E4F2]">
                    <span dir="auto" className="min-w-0 truncate text-sm font-semibold text-[#1F1B2E]">{row.subject || '—'}</span>
                    <Chip tone="amber">{row.grade || '—'}</Chip>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#6E6782]">—</p>
            )}
          </SectionCard>

          {/* Fee */}
          <SectionCard icon={FiDollarSign} title={translations.fee.title}>
            <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-[#6E6782]">{translations.details.monthlyFee}:</span>
              {s.monthlyFee?.exempt ? (
                <Chip tone="amber">{translations.details.exempt}</Chip>
              ) : s.monthlyFee?.amount ? (
                <span className="font-bold text-[#6D4AA8]">${Number(s.monthlyFee.amount).toFixed(2)}{translations.details.perMonth}</span>
              ) : (
                <span className="text-[#6E6782]">—</span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <StatTile label={translations.fee.total}>${s.fee?.total || 0}</StatTile>
              <StatTile label={translations.fee.paid} tone="emerald">
                <span className="text-[#6D4AA8]">${s.fee?.paid || 0}</span>
              </StatTile>
              <StatTile label={translations.fee.balance} tone="amber">
                <span className="text-amber-700">${(s.fee?.total || 0) - (s.fee?.paid || 0)}</span>
              </StatTile>
              <StatTile label={translations.fee.status}>
                <Chip tone={feeStatus.tone}>{feeStatus.status}</Chip>
              </StatTile>
            </div>
          </SectionCard>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-3 border-t border-[#E9E4F2] pt-5 sm:flex-row">
          <button type="button" onClick={() => setIsFeeModalOpen(true)} className={primaryBtnCls}>
            <FiDollarSign className="h-4 w-4" aria-hidden="true" /> {translations.buttons.recordPayment}
          </button>
          <button type="button" onClick={() => setIsAssignModalOpen(true)} className={outlineBtnCls}>
            <FiUser className="h-4 w-4" aria-hidden="true" /> {translations.buttons.assignClass}
          </button>
        </div>
      </div>
    );
  };

  // Health Records Tab
  const renderHealthRecords = () => {
    const records = filteredReportRecords(selectedStudent.healthRecords, 'health');
    return (
      <div className="space-y-4">
        {records.length > 0 && (
          <div className="flex justify-end">
            <RecordExportActions
              direction={language === 'ar' ? 'rtl' : 'ltr'}
              screenshotLabel="Sawir"
              title="Warbixinta Caafimaadka Ardayga"
              subtitle={`${selectedStudent.fullname} · ${recordRanges.health?.label || 'Dhammaan diiwaannada'}`}
              fileName={`health-report-${selectedStudent.fullname}`}
              fields={[
                { label: 'Ardayga', value: selectedStudent.fullname },
                { label: 'Fasalka', value: selectedStudent.class?.name || translations.student.none },
                { label: 'Muddada', value: recordRanges.health?.label || 'Dhammaan diiwaannada' },
                { label: 'Tirada diiwaannada', value: records.length },
              ]}
              dataTable={{
                headers: ['Taariikh', 'Xaaladda caafimaadka', 'Qoraal'],
                rows: records.map((record) => [record.date ? new Date(record.date).toLocaleDateString(dateLocale) : '—', record.healthStatus || record.condition || '—', record.notes || record.note || '—']),
              }}
            />
          </div>
        )}
        {records.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {records.map((record, index) => (
              <article key={record._id || index} className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-[#E9E4F2] transition hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words text-sm font-bold text-[#1F1B2E]">{record.healthStatus || record.condition || 'Xog caafimaad'}</h3>
                  <span className="shrink-0 text-xs text-[#6E6782]">{fmtDate(record.date) || '—'}</span>
                </div>
                <p className="mt-2 break-words text-sm text-[#6E6782]">{record.notes || record.note || '—'}</p>
                <div className="mt-3">
                  <Chip tone={record.treated ? 'emerald' : 'amber'}>
                    {record.treated ? translations.health.treated : record.healthStatus || translations.health.pending}
                  </Chip>
                </div>
                <div className="mt-3 border-t border-[#E9E4F2] pt-3">
                  <RecordExportActions
                    title="Warbixinta Caafimaadka Ardayga"
                    subtitle={`${selectedStudent.fullname} · ${selectedStudent.class?.name || translations.student.none}`}
                    fileName={`health-${selectedStudent.fullname}-${record.date || index}`}
                    direction={language === 'ar' ? 'rtl' : 'ltr'}
                    screenshotLabel="Sawir"
                    fields={[
                      { label: 'Ardayga', value: selectedStudent.fullname },
                      { label: 'Fasalka', value: selectedStudent.class?.name || translations.student.none },
                      { label: 'Muddada warbixinta', value: recordRanges.health?.label || 'Dhammaan diiwaannada' },
                      { label: 'Taariikh', value: record.date ? new Date(record.date).toLocaleDateString(dateLocale) : '—' },
                      { label: 'Xaaladda caafimaadka', value: record.healthStatus || record.condition || '—' },
                      { label: 'Qoraal', value: record.notes || record.note || '—' },
                    ]}
                  />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyBlock icon={FiActivity}>{translations.health.noRecords}</EmptyBlock>
        )}
      </div>
    );
  };

  // Exam Records Tab
  const renderExamRecords = () => {
    const examTypeTranslations = {
      final: "Final",
      midterm: "Midterm",
      "mid-term": "Mid-term",
      quiz: "Quiz",
      assignment: "Assignment",
      test: "Test"
    };

    const records = filteredReportRecords(selectedStudent.examRecords, 'exams');
    return (
      <div className="space-y-4">
        {records.length > 0 && (
          <div className="flex justify-end">
            <RecordExportActions
              direction={language === 'ar' ? 'rtl' : 'ltr'}
              screenshotLabel="Sawir"
              title="Warbixinta Imtixaanka Ardayga"
              subtitle={`${selectedStudent.fullname} · ${recordRanges.exams?.label || 'Dhammaan diiwaannada'}`}
              fileName={`exam-report-${selectedStudent.fullname}`}
              fields={[
                { label: 'Ardayga', value: selectedStudent.fullname },
                { label: 'Fasalka', value: selectedStudent.class?.name || translations.student.none },
                { label: 'Muddada', value: recordRanges.exams?.label || 'Dhammaan diiwaannada' },
                { label: 'Tirada diiwaannada', value: records.length },
              ]}
              dataTable={{
                headers: ['Taariikh', 'Maadada', 'Nooca', 'Dhibcaha', 'Boqolkiiba', 'Darajada', 'Macallinka'],
                rows: records.map((exam) => {
                  const marks = exam.obtainedMarks || exam.marks || 0;
                  const total = exam.totalMarks || exam.total || 0;
                  return [exam.date ? new Date(exam.date).toLocaleDateString(dateLocale) : '—', getSubjectName(exam), exam.examType || '—', `${marks}/${total}`, total ? `${((marks / total) * 100).toFixed(1)}%` : '—', getGradeDetails(marks, total).grade, exam.teacher?.name || '—'];
                }),
              }}
            />
          </div>
        )}
        {records.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {records.map((exam, index) => {
              const subjectName = getSubjectName(exam);
              const obtainedMarks = exam.obtainedMarks || exam.marks || 0;
              const totalMarks = exam.totalMarks || exam.total || 0;
              const { grade, tone, percentage } = getGradeDetails(obtainedMarks, totalMarks);

              return (
                <article key={exam._id || index} className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-[#E9E4F2] transition hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-[#1F1B2E]" title={subjectName}>{subjectName}</h3>
                      <p className="mt-0.5 text-xs text-[#6E6782]">
                        {examTypeTranslations[exam.examType] || exam.examType || 'Imtixaan'}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-[#6E6782]">{fmtDate(exam.date) || 'Lama qorin'}</span>
                  </div>

                  <div className="my-3 flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#6E6782]">
                      {obtainedMarks}/{totalMarks} <span className="mx-1 text-[#E9E4F2]">•</span> {percentage.toFixed(1)}%
                    </p>
                    <Chip tone={tone}>{grade}</Chip>
                  </div>

                  {totalMarks > 0 && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E9E4F2]">
                      <div
                        className={`h-1.5 rounded-full transition-all duration-500 ${getProgressColor(percentage)}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  )}
                  <div className="mt-3 border-t border-[#E9E4F2] pt-3">
                    <RecordExportActions
                      title="Warbixinta Imtixaanka Ardayga"
                      subtitle={`${selectedStudent.fullname} · ${selectedStudent.class?.name || translations.student.none}`}
                      fileName={`exam-${selectedStudent.fullname}-${exam.date || index}`}
                      direction={language === 'ar' ? 'rtl' : 'ltr'}
                      screenshotLabel="Sawir"
                      fields={[
                        { label: 'Ardayga', value: selectedStudent.fullname },
                        { label: 'Fasalka', value: selectedStudent.class?.name || translations.student.none },
                        { label: 'Muddada warbixinta', value: recordRanges.exams?.label || 'Dhammaan diiwaannada' },
                        { label: 'Taariikh', value: exam.date ? new Date(exam.date).toLocaleDateString(dateLocale) : '—' },
                        { label: 'Maadada', value: subjectName },
                        { label: 'Nooca imtixaanka', value: exam.examType },
                        { label: 'Dhibcaha', value: `${obtainedMarks}/${totalMarks}` },
                        { label: 'Boqolkiiba', value: `${percentage.toFixed(1)}%` },
                        { label: 'Darajada', value: grade },
                        { label: 'Macallinka', value: exam.teacher?.name || '—' },
                        { label: 'Sannad dugsiyeedka', value: exam.academicYear || '—' },
                      ]}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyBlock icon={FiBook}>{translations.exams.noRecords}</EmptyBlock>
        )}
      </div>
    );
  };

  // Discipline Tab
  const renderDiscipline = () => {
    const records = filteredReportRecords(selectedStudent.disciplineReports, 'discipline');
    return (
      <div className="space-y-4">
        {records.length > 0 && (
          <div className="flex justify-end">
            <RecordExportActions
              direction={language === 'ar' ? 'rtl' : 'ltr'}
              screenshotLabel="Sawir"
              title="Warbixinta Anshaxa Ardayga"
              subtitle={`${selectedStudent.fullname} · ${recordRanges.discipline?.label || 'Dhammaan diiwaannada'}`}
              fileName={`discipline-report-${selectedStudent.fullname}`}
              fields={[
                { label: 'Ardayga', value: selectedStudent.fullname },
                { label: 'Fasalka', value: selectedStudent.class?.name || translations.student.none },
                { label: 'Muddada', value: recordRanges.discipline?.label || 'Dhammaan diiwaannada' },
                { label: 'Tirada diiwaannada', value: records.length },
              ]}
              dataTable={{
                headers: ['Taariikh', 'Dhacdada', 'Sababta', 'Qaybta', 'Heerka', 'Xaaladda', 'Faallo'],
                rows: records.map((report) => [report.date ? new Date(report.date).toLocaleDateString(dateLocale) : '—', report.type || report.issue || '—', report.reason || '—', report.category || '—', report.incidentLevel || '—', report.status || '—', report.comment || report.note || '—']),
              }}
            />
          </div>
        )}
        {records.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {records.map((report, index) => (
              <article key={report._id || index} className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-[#E9E4F2] transition hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words text-sm font-bold text-[#1F1B2E]">{report.type || report.issue || '—'}</h3>
                  <span className="shrink-0 text-xs text-[#6E6782]">{fmtDate(report.date) || '—'}</span>
                </div>
                <p className="mt-2 break-words text-sm text-[#6E6782]">{report.reason}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {report.category && <Chip tone="stone">{report.category}</Chip>}
                  {report.incidentLevel && <Chip tone="amber">{report.incidentLevel}</Chip>}
                  {report.status && <Chip>{report.status}</Chip>}
                </div>
                <div className="mt-3 border-t border-[#E9E4F2] pt-3">
                  <RecordExportActions
                    title="Warbixinta Anshaxa Ardayga"
                    subtitle={`${selectedStudent.fullname} · ${selectedStudent.class?.name || translations.student.none}`}
                    fileName={`discipline-${selectedStudent.fullname}-${report.date || index}`}
                    direction={language === 'ar' ? 'rtl' : 'ltr'}
                    screenshotLabel="Sawir"
                    fields={[
                      { label: 'Ardayga', value: selectedStudent.fullname },
                      { label: 'Fasalka', value: selectedStudent.class?.name || translations.student.none },
                      { label: 'Muddada warbixinta', value: recordRanges.discipline?.label || 'Dhammaan diiwaannada' },
                      { label: 'Taariikh', value: report.date ? new Date(report.date).toLocaleDateString(dateLocale) : '—' },
                      { label: 'Dhacdada', value: report.type || report.issue || '—' },
                      { label: 'Sababta', value: report.reason || '—' },
                      { label: 'Qaybta', value: report.category || '—' },
                      { label: 'Heerka', value: report.incidentLevel || '—' },
                      { label: 'Xaaladda', value: report.status || '—' },
                      { label: 'Faallo', value: report.comment || report.note || '—' },
                    ]}
                  />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyBlock icon={FiAlertTriangle}>{translations.discipline.noRecords}</EmptyBlock>
        )}
      </div>
    );
  };

  // Progress Tab
  const renderProgress = () => {
    const averagePerformance = calculateAveragePerformance();
    const subjectPerformance = groupExamsBySubject();

    let performanceMessage = '';
    let performanceColor = '';

    if (averagePerformance >= 80) {
      performanceMessage = translations.progress.excellent;
      performanceColor = 'text-[#6D4AA8]';
    } else if (averagePerformance >= 60) {
      performanceMessage = translations.progress.good;
      performanceColor = 'text-[#7C5CB8]';
    } else if (averagePerformance >= 40) {
      performanceMessage = translations.progress.average;
      performanceColor = 'text-amber-700';
    } else {
      performanceMessage = translations.progress.needsImprovement;
      performanceColor = 'text-rose-700';
    }

    return (
      <div className="space-y-5">
        <section className="rounded-2xl bg-[#F3EFFA] p-5 ring-1 ring-[#E9E4F2]">
          <h3 className="mb-4 flex items-center gap-3 text-base font-bold text-[#1F1B2E]">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
              <FiTrendingUp className="h-4 w-4" aria-hidden="true" />
            </span>
            {translations.progress.overall}
          </h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-[#6E6782]">Celceliska Guud</span>
              <span className={`text-2xl font-extrabold ${performanceColor}`}>{averagePerformance.toFixed(1)}%</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-white ring-1 ring-[#E9E4F2]">
              <div
                className={`h-3 rounded-full transition-all duration-500 ${getProgressColor(averagePerformance)}`}
                style={{ width: `${averagePerformance}%` }}
              />
            </div>
            <p className={`text-sm font-medium ${performanceColor}`}>{performanceMessage}</p>
          </div>
        </section>

        {subjectPerformance.length > 0 && (
          <SectionCard icon={FiBook} title={translations.progress.subjectPerformance}>
            <div className="space-y-4">
              {subjectPerformance.map((subject, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-sm font-semibold text-[#1F1B2E]">{subject.name}</span>
                    <span className="shrink-0 text-xs text-[#6E6782]">{subject.totalExams} imtixaan</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E9E4F2]">
                      <div
                        className={`h-2 rounded-full transition-all duration-500 ${getProgressColor(subject.percentage)}`}
                        style={{ width: `${subject.percentage}%` }}
                      />
                    </div>
                    <span className="min-w-[3.25rem] text-right text-sm font-bold text-[#1F1B2E]">{subject.percentage.toFixed(1)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        )}

        {selectedStudent?.examRecords?.length > 0 && (
          <SectionCard icon={FiAward} title={translations.progress.gradeDistribution}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7">
              {['A+', 'A', 'B+', 'B', 'C', 'D', 'F'].map(grade => {
                const count = selectedStudent.examRecords.filter(exam => {
                  const obtainedMarks = exam.obtainedMarks || exam.marks || 0;
                  const totalMarks = exam.totalMarks || exam.total || 0;
                  const { grade: examGrade } = getGradeDetails(obtainedMarks, totalMarks);
                  return examGrade === grade;
                }).length;

                if (count === 0) return null;

                return (
                  <div key={grade} className="rounded-xl bg-[#F3EFFA] p-3 text-center ring-1 ring-[#E9E4F2]">
                    <div className="text-2xl font-extrabold text-[#6D4AA8]">{grade}</div>
                    <div className="text-xs text-[#6E6782]">{count} imtixaan</div>
                  </div>
                );
              })}
            </div>
          </SectionCard>
        )}
      </div>
    );
  };

  // Subjects Tab
  const renderSubjects = () => (
    <section className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-[#1F1B2E]">Maadooyinka Ardayga</h2>
        <p className="text-sm text-[#6E6782]">Dooro maadooyinka ardaygan loogu talagalay.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {(subjects || []).map((subject) => {
          const checked = studentSubjectIds.includes(String(subject._id));
          return (
            <label
              key={subject._id}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 transition focus-within:ring-4 focus-within:ring-[#6D4AA8]/20 ${
                checked ? 'border-[#6D4AA8] bg-[#F3EFFA]' : 'border-[#E9E4F2] bg-white hover:bg-[#F7F5FA]'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setStudentSubjectIds((ids) => e.target.checked ? [...new Set([...ids, String(subject._id)])] : ids.filter((id) => id !== String(subject._id)))}
                className="h-4 w-4 accent-[#6D4AA8]"
              />
              <span dir="auto" className="min-w-0 truncate text-sm font-semibold text-[#1F1B2E]">{subject.name}</span>
              {subject.code && <span className="ml-auto shrink-0 text-xs text-[#6E6782]">{subject.code}</span>}
            </label>
          );
        })}
        {subjects.length === 0 && <p className="text-sm text-[#6E6782]">Ma jiraan maadooyin la diiwaangeliyey.</p>}
      </div>
      <button type="button" onClick={saveStudentSubjects} className={primaryBtnCls}>Kaydi maadooyinka</button>
    </section>
  );

  const studentIsInactive = selectedStudent?.isActive === false;

  return (
    <div className="min-h-screen w-full bg-[#F7F5FA]">
      {/* Flat white header band — full-bleed */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
              <FiUser className="h-7 w-7" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">Ardayga</h1>
              <p className="mt-1 text-base text-[#6E6782] sm:text-lg">Raadi arday si aad u aragto macluumaadkiisa oo dhan.</p>
            </div>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 pb-10 pt-6">
        {/* Search — flat white band */}
        <section className="w-full border-b border-[#E9E4F2] bg-white py-6">
          <div className="relative max-w-2xl">
            <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6E6782]" aria-hidden="true" />
            <input
              type="text"
              placeholder={translations.search.placeholder}
              className={`${inputCls} pl-11`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
            />
          </div>

          {filteredStudents.length > 0 && (
            <div className="mt-3 max-h-80 divide-y divide-[#E9E4F2] overflow-y-auto rounded-xl ring-1 ring-[#E9E4F2] md:max-w-2xl">
              {filteredStudents.map((student) => (
                <button
                  type="button"
                  key={student._id}
                  onClick={() => handleSelectStudent(student._id)}
                  className="block w-full px-4 py-3 text-left transition hover:bg-[#F3EFFA]"
                >
                  <div className="truncate text-sm font-semibold text-[#1F1B2E]">{student.fullname}</div>
                  <div className="mt-0.5 text-xs text-[#6E6782]">
                    {student.class?.name || translations.student.none} • {translations.search.age}: {student.age}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Loading */}
        {isSelecting && (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-[#6D4AA8]"></div>
            <p className="mt-4 text-sm text-[#6E6782]">Soo dejinta macluumaadka...</p>
          </div>
        )}

        {/* Nothing selected yet */}
        {!isSelecting && !selectedStudent && (
          <div className="w-full bg-white py-6">
            <EmptyBlock icon={FiSearch}>{translations.search.typeToSearch}</EmptyBlock>
          </div>
        )}

        {/* Student dashboard */}
        {!isSelecting && selectedStudent && (
          <>
            {/* Banner — flat purple band */}
            <header className="w-full bg-[#6D4AA8] py-6 text-white">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-4">
                  {selectedStudent.profileImage ? (
                    <img src={selectedStudent.profileImage} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-white/40" />
                  ) : (
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/15 text-2xl font-black text-white ring-1 ring-white/30">
                      {(selectedStudent.fullname || '?').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <h1 className="truncate text-xl font-semibold sm:text-2xl" title={selectedStudent.fullname}>{selectedStudent.fullname}</h1>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Chip tone="glass">ID: {selectedStudent.studentId || selectedStudent._id.slice(-8)}</Chip>
                      <Chip tone="glass">{translations.student.class}: {selectedStudent.class?.name || translations.student.none}</Chip>
                      <Chip tone="glass">{(selectedStudent.educationCategory || 'QURAN') === 'HIGAAD' ? 'Higaad' : 'Quran'}</Chip>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${studentIsInactive ? 'bg-rose-200 text-rose-950' : 'bg-white text-[#6D4AA8]'}`}>
                        <span className={`h-2 w-2 rounded-full ${studentIsInactive ? 'bg-rose-600' : 'bg-[#6D4AA8]'}`} aria-hidden="true" />
                        {studentIsInactive ? translations.details.inactive : translations.details.active}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/editStudent/${selectedStudent._id}`)}
                  className="inline-flex min-h-[52px] items-center gap-2 rounded-xl bg-white px-5 text-base font-bold text-[#6D4AA8] shadow-lg shadow-black/10 transition hover:bg-[#F3EFFA]"
                >
                  <FiEdit2 className="h-4 w-4" aria-hidden="true" />
                  {translations.student.edit}
                </button>
              </div>
            </header>

            <section className="w-full bg-white py-6">
              {/* Tabs */}
              <div className="overflow-x-auto">
                <nav className="inline-flex min-w-max gap-1 rounded-xl bg-[#F3EFFA] p-1 ring-1 ring-[#E9E4F2]">
                  {Object.entries(translations.tabs).map(([key, label]) => {
                    const TabIcon = TAB_ICONS[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setActiveTab(key)}
                        aria-pressed={activeTab === key}
                        className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-bold transition ${
                          activeTab === key
                            ? 'bg-[#6D4AA8] text-white shadow-md shadow-[#6D4AA8]/25'
                            : 'text-[#1F1B2E] hover:bg-[#EDE7F8]'
                        }`}
                      >
                        <TabIcon className="h-4 w-4" aria-hidden="true" />
                        {label}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="mt-5">
                <div className={`mb-5 rounded-xl bg-[#F3EFFA]/60 p-4 ring-1 ring-[#E9E4F2] ${['health', 'exams', 'discipline'].includes(activeTab) ? '' : 'hidden'}`}>
                  <DateRangeFilter
                    key={selectedStudent._id}
                    onApply={(range) => handleReportRange(activeTab, range)}
                    languageAware
                  />
                </div>
                {activeTab === 'basic' && renderBasicInfo()}
                {activeTab === 'health' && renderHealthRecords()}
                {activeTab === 'exams' && renderExamRecords()}
                {activeTab === 'discipline' && renderDiscipline()}
                {activeTab === 'progress' && renderProgress()}
                {activeTab === 'subjects' && renderSubjects()}
              </div>
            </section>
          </>
        )}
      </main>

      {/* Payment Modal */}
      {isFeeModalOpen && (
        <Modal
          title={translations.fee.recordPayment}
          onClose={() => setIsFeeModalOpen(false)}
          footer={(
            <>
              <button type="button" onClick={() => setIsFeeModalOpen(false)} className={secondaryBtnCls}>
                {translations.buttons.cancel}
              </button>
              <button type="button" onClick={handleFeePayment} className={primaryBtnCls}>
                {translations.fee.confirm}
              </button>
            </>
          )}
        >
          <div>
            <span className={labelCls}>Ardayga</span>
            <p className="text-sm font-semibold text-[#1F1B2E]">{selectedStudent?.fullname}</p>
          </div>
          <div>
            <span className={labelCls}>{translations.fee.currentBalance}</span>
            <p className="text-2xl font-extrabold text-amber-700">
              ${(selectedStudent?.fee?.total || 0) - (selectedStudent?.fee?.paid || 0)}
            </p>
          </div>
          <div>
            <label className={labelCls}>{translations.fee.total}</label>
            <input
              type="number"
              className={inputCls}
              placeholder={translations.fee.amount}
              value={totalFee}
              onChange={(e) => setTotalFee(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>{translations.fee.paid}</label>
            <input
              type="number"
              className={inputCls}
              placeholder={translations.fee.amount}
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
            />
          </div>
        </Modal>
      )}

      {/* Assign Class Modal */}
      {isAssignModalOpen && (
        <Modal
          title={translations.fee.assignClass}
          onClose={() => setIsAssignModalOpen(false)}
          footer={(
            <>
              <button type="button" onClick={() => setIsAssignModalOpen(false)} className={secondaryBtnCls}>
                {translations.buttons.cancel}
              </button>
              <button type="button" onClick={handleAssignClass} className={primaryBtnCls}>
                {translations.fee.assignClass}
              </button>
            </>
          )}
        >
          <div>
            <span className={labelCls}>Ardayga</span>
            <p className="text-sm font-semibold text-[#1F1B2E]">{selectedStudent?.fullname}</p>
          </div>
          <div>
            <span className={labelCls}>Fasalka hadda</span>
            <p className="text-sm font-semibold text-[#1F1B2E]">{selectedStudent?.class?.name || translations.student.none}</p>
          </div>
          <div>
            <label className={labelCls}>Dooro fasalka cusub</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className={inputCls}
            >
              <option value="">-- {translations.student.class} --</option>
              {classes.map((cls) => (
                <option key={cls._id} value={cls._id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default GetStudentById;