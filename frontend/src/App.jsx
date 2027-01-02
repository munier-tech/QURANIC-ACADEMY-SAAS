import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import {  Loader2 } from 'lucide-react';
import useAuthStore from './store/authStore';
import usePlatformAuthStore, { isPlatformAdmin, isSchoolAdmin, isTeacher, homePathFor } from './store/platformAuthStore';
import DashboardLayout from './layouts/DashboardLayout';
import ThemeProvider from './components/ThemeProvider';

// Quranic Academy multi-tenant platform (Go API)
import Home from './pages/public/Home';
import { FeaturesPage, HowItWorksPage, AboutPage, ContactPage } from './pages/public/PublicPages';
import RegisterPage from './pages/auth/Register';
import LoginPage from './pages/auth/LoginPage';
import ApplicationStatusPage, { ApplicationSubmittedPage } from './pages/auth/ApplicationStatus';
import { PlatformDashboardPage, PlatformApplicationsPage, PlatformSchoolsPage, PlatformUsersPage, PlatformSubscriptionsPage, PlatformPlansPage, PlatformAuditPage } from './pages/platform/PlatformPages';
import { DashboardFor, StudentsFor, TeachersPage, ClassesFor, AttendanceFor, QuranFor, ReportsFor, BranchesFor, SchoolSettingsPage, SchoolUsersPage, SchoolSubscriptionPage } from './pages/school/SchoolPages';
import PendingApproval from './pages/PendingApproval';
import AccountStatus from './pages/AccountStatus';
import { WhatsAppMessagesPage } from './pages/platform/WhatsAppMessagesPage';

// Pages
import ResetPassword from './pages/ResetPassword';
import Signup from './pages/signUp';
import Dashboard from './pages/Dashboard';
import UserManagement from './pages/UserManagement';
import PlansTasksPage from './pages/PlansTasksPage';
import TasksDashboard from './pages/TasksDashboard';
import FilteredTaskPage from './pages/FilteredTaskPage';
import StudentFinancePage from './pages/StudentFinancePage';
import DebtReportPage from './pages/DebtReportPage';
import UserLoginDevices from './pages/UserLoginDevices';
import TeacherDashboard from './pages/TeacherDashboard';
import TeacherProfile from './pages/TeacherProfile';
import AdminLanguageSettings from './pages/AdminLanguageSettings';
import SettingsPage from './pages/SettingsPage';
import { TeacherLanguageProvider } from './context/TeacherLanguageContext';

// Components
import GetAllTeachers from './components/teachers/getTeachers';
import CreateTeachers from './components/teachers/createTeachers';
import GetAllStudents from './components/students/getAllStudents';
import CreateStudent from './components/students/CreateStudents';
import GetStudentById from './components/students/getStudentById';
import CreateTeacherAttendance from './components/teachers/createTeacherAttendance';
import GetTeacherAttendanceByDate from './components/teachers/getTeachersAttendance';
import GetAllClasses from './components/classes/getAllClasses';
import CreateClass from './components/classes/createClass';
import ClassDetails from './components/classes/classDetails';
import CreateAttendance from './components/attendances/CreateAttendance';
import GetAttendanceByDate from './components/attendances/GetAttendanceByDate';
import CreateExams from './components/exams/CreateExams';
import GetAllSubjects from './components/subjects/GetAllSubjects';
import NotFound from './pages/notFoundPage';
import CreateSubject from './components/subjects/CreateSubject';
import CreateClassExam from './components/exams/CreateClassExam';
import GetClassExams from './components/exams/GetClassExams';
import DeactivatedStudents from './components/students/DeactivatedStudents';
import EditStudent from './components/students/EditStudents';
import TransferStudents from './components/students/TransferStudents';
import SubjectStudentManagement from './components/students/SubjectStudentManagement';
import SubjectRegistration from './components/subjects/SubjectRegistration';
import ExamsList from './components/exams/ExamsList';
import MarksEntry from './components/exams/MarksEntry';
import ClassExamReport from './components/exams/ClassExamReport';
import StudentExamReport from './components/exams/StudentExamReport';
import ExamFormats from './components/exams/ExamFormats';
import DisciplineManagement from './components/discipline/DisciplineManagement';
import HealthFile from './health/HealthFile';
import FeeFile from './fees/FeeFile';
import SalaryFile from './salaries/SalaryFile';
import StudentExams from './components/students/StudentExams';
import SubcisSection from './components/subci/SubciSection';
import QuranSection from './components/quran/QuranSection';
import SubcisManage from './components/subci/SubciManage';
import HealthCheck from './components/HealthCheck';
import QuranCompletionList from './components/quran/QuranCompletionList';
import QuranStoppedCreate from './components/quran/QuranStoppedCreate';
import QuranStoppedList from './components/quran/QuranStoppedList';
import HigaadSection from './components/higaad/HigaadSection';
import HigaadTahdiid from './components/higaad/HigaadTahdiid';
import ActivityManagement from './components/activities/ActivityManagement';
import HalaqaDailyQuranCreate from './components/quran/HalaqaDailyQuranCreate';
import HalaqaRecordCreate from './components/subci/HalaqaRecordCreate';
import TeacherAdditionalReport from './components/reports/TeacherAdditionalReport';
import AdminReports from './components/reports/AdminReports';
import TeacherWorkspaceLayout from './components/teacher/TeacherWorkspaceLayout';
import Holidays from './components/holidays/Holidays';
import HolidayWarningHost from './components/holidays/HolidayWarningHost';
import MonthlyExams from './components/monthlyExam/MonthlyExams';
import MonthlyExamGrading from './components/monthlyExam/MonthlyExamGrading';
import MonthlyExamReports from './components/monthlyExam/MonthlyExamReports';
import StudentFeesLayout from './layouts/StudentFeesLayout';
import LacagQabasho from './components/studentFees/LacagQabasho';
import WarbixintaArdayda from './components/studentFees/WarbixintaArdayda';
import WarbixintaLacagaha from './components/studentFees/WarbixintaLacagaha';
import XasuustaBallamaha from './components/studentFees/XasuustaBallamaha';

// Finance Components
import Finance from './components/finance/Finance';
import AddFinance from './components/finance/AddFinance';
import GetAllFinance from './components/finance/GetAllFinance';
import GetFinanceById from './components/finance/GetFinanceById';
import GenerateMonthlyFinance from './components/finance/GenerateMonthlyFinance';
import FinanceSummary from './components/finance/FinanceSummary';
import CurrencyPage from './components/finance/CurrencyPage';
import ExpensesPage from './components/finance/ExpensesPage';
import FamilyFees from './fees/FamilyFees';
import CreateMultipleStudents from './components/students/CreateMultipeStudents';
import CreateDailyQuranSession from './components/quran/CreateDailyQuran';
import DailyQuranLessonHistory from './components/quran/DailyQuranLessonHistory';
import ViewDailyQuranRecords from './components/quran/ViewDailyQuranRecords';

const isSuperAdminRole = (role) => role === 'super_admin' || role === 'superAdmin';
const isAdminAccessRole = (role) => isSuperAdminRole(role) || role === 'admin' || role === 'school_owner';

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, isAuthChecked } = useAuthStore();
  const platformUser = usePlatformAuthStore((s) => s.user);
  const platformChecked = usePlatformAuthStore((s) => s.isAuthChecked);

  if (!isAuthChecked || !platformChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (isAuthenticated || platformUser) ? <DashboardLayout>{children}</DashboardLayout> : <Navigate to="/login" replace />;
};

// Admin Only Route Component
const AdminRoute = ({ children }) => {
  const { user, isAuthChecked } = useAuthStore();
  console.log('AdminRoute user:', user, 'isAuthChecked:', isAuthChecked);
  if (!isAuthChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }
  if (!isAdminAccessRole(user?.role)) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg shadow-sm">
          <h3 className="text-lg font-medium text-red-800">Lama Ogola</h3>
          <p className="mt-2 text-sm text-red-700">
            Uma lihid wax awooda inad wax ka ogaato xogta ku kaydsan pagekan.
          </p>
        </div>
      </div>
    );
  }
  return children;
};

const isFinanceRole = (role) => role === 'admin' || role === 'school_owner';

const FinanceRoute = ({ children }) => {
  const { user, isAuthChecked } = useAuthStore();

  if (!isAuthChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (!isFinanceRole(user?.role)) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg shadow-sm">
          <h3 className="text-lg font-medium text-red-800">Lama Ogola</h3>
          <p className="mt-2 text-sm text-red-700">
            Kaliya Admin ayaa u oggolaan in uu galo qaybta Dhaqaalaha.
          </p>
        </div>
      </div>
    );
  }

  return children;
};

const TeacherRoute = ({ children }) => {
  const { user, isAuthChecked } = useAuthStore();
  const platformUser = usePlatformAuthStore((s) => s.user);
  if (!isAuthChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }
  const role = user?.role || (platformUser ? (platformUser.role === 'teacher' ? 'teacher' : platformUser.role) : null);
  if (role !== 'teacher') {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

// Public Route Component (no dashboard layout)
const PublicRoute = ({ children }) => {
  const { isAuthenticated, isAuthChecked } = useAuthStore();
  const platformUser = usePlatformAuthStore((s) => s.user);
  const application = usePlatformAuthStore((s) => s.application);
  const platformChecked = usePlatformAuthStore((s) => s.isAuthChecked);

  if (!isAuthChecked || !platformChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (platformUser) return <Navigate to={homePathFor(platformUser, application)} replace />;
  const { user } = useAuthStore.getState();
  return isAuthenticated ? <Navigate to={user?.role === 'teacher' ? '/teacher/dashboard' : '/dashboard'} replace /> : children;
};

// ---- Quranic Academy platform guards (backend enforces too; these only route) ----
const PlatformLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-50">
    <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
  </div>
);

const PlatformAdminGuard = ({ children }) => {
  const { user, application, isAuthChecked } = usePlatformAuthStore();
  if (!isAuthChecked) return <PlatformLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (!isPlatformAdmin(user)) return <Navigate to={homePathFor(user, application)} replace />;
  return children;
};

const SchoolAdminGuard = ({ children }) => {
  const { user, application, isAuthChecked } = usePlatformAuthStore();
  if (!isAuthChecked) return <PlatformLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (isSchoolAdmin(user) && user.schoolId && user.accountStatus === 'active') return children;
  return <Navigate to={homePathFor(user, application)} replace />;
};

const TeacherGuard = ({ children }) => {
  const { user, application, isAuthChecked } = usePlatformAuthStore();
  if (!isAuthChecked) return <PlatformLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (isTeacher(user) && user.schoolId && user.accountStatus === 'active') return children;
  return <Navigate to={homePathFor(user, application)} replace />;
};

const PlatformPublicGuard = ({ children }) => {
  const { user, application, isAuthChecked } = usePlatformAuthStore();
  if (!isAuthChecked) return <PlatformLoader />;
  if (user) return <Navigate to={homePathFor(user, application)} replace />;
  return children;
};

const LandingRoot = () => {
  const { user, application, isAuthChecked } = usePlatformAuthStore();
  if (!isAuthChecked) return <PlatformLoader />;
  if (user) return <Navigate to={homePathFor(user, application)} replace />;
  return <Home />;
};

const UnknownRoute = () => {
  const { user, application, isAuthChecked } = usePlatformAuthStore();
  const legacy = useAuthStore();
  if (!isAuthChecked) return <PlatformLoader />;
  if (user) return <Navigate to={homePathFor(user, application)} replace />;
  if (legacy.isAuthenticated) return <Navigate to={legacy.user?.role === 'teacher' ? '/teacher/dashboard' : '/dashboard'} replace />;
  return <Navigate to="/" replace />;
};

function App() {
  const navigate = useNavigate();
  const { checkAuth } = useAuthStore();
  const checkPlatformAuth = usePlatformAuthStore((s) => s.checkAuth);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const onSessionExpired = () => {
      const here = window.location.pathname;
      usePlatformAuthStore.getState().logout().catch(() => {});
      if (here !== '/login') navigate('/login', { replace: true });
    };
    window.addEventListener('qa-session-expired', onSessionExpired);

    // Browser Back/Forward protection: when the page is restored from the
    // back-forward cache (bfcache), re-validate authentication before any
    // protected content can render.
    const onPageShow = (event) => {
      if (event.persisted) {
        // Page was restored from cache; force a fresh auth check.
        const here = window.location.pathname;
        const platform = usePlatformAuthStore.getState();
        const legacy = useAuthStore.getState();
        const authed = platform.user || legacy.isAuthenticated;
        if (!authed || !platform.isAuthChecked || !legacy.isAuthChecked) {
          usePlatformAuthStore.getState().logout().catch(() => {});
          if (here !== '/login') navigate('/login', { replace: true });
        }
      }
    };
    window.addEventListener('pageshow', onPageShow);

    // Also handle popstate (history navigation without bfcache restore).
    const onPopState = () => {
      const here = window.location.pathname;
      const platform = usePlatformAuthStore.getState();
      const legacy = useAuthStore.getState();
      const authed = platform.user || legacy.isAuthenticated;
      const protectedPaths = ['/dashboard', '/teacher/dashboard', '/finance', '/platform/dashboard', '/getAllStudents', '/classes', '/students', '/fees', '/quran', '/attendance', '/discipline', '/health', '/higaad', '/holidays'];
      const isProtected = protectedPaths.some(p => here.startsWith(p));
      if (isProtected && !authed) {
        navigate('/login', { replace: true });
      }
    };
    window.addEventListener('popstate', onPopState);

    return () => {
      window.removeEventListener('qa-session-expired', onSessionExpired);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('popstate', onPopState);
    };
  }, [navigate]);

  useEffect(() => {
    const init = async () => {
      const platformOk = await checkPlatformAuth().catch(() => false);
      if (!platformOk) {
        await checkAuth().catch(() => false);
      } else {
        useAuthStore.setState({ isAuthChecked: true });
      }
      setIsLoading(false);
    };
    init();
  }, [checkAuth, checkPlatformAuth]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-emerald-600 dark:text-emerald-400 mx-auto mb-4" size={25} />
          <p className="text-emerald-600 dark:text-emerald-400 font-semi-bold">Loading Quranic Academy...</p>
        </div>
      </div>
    );
  }

  return (
    <ThemeProvider>
      <TeacherLanguageProvider>
      <HolidayWarningHost />
      <Routes>
        {/* Temporary Health Check Route for Testing */}
        <Route
          path="/health"
          element={<HealthCheck />}
        />

        {/* ===== Quranic Academy multi-tenant platform (primary) ===== */}
        <Route path="/" element={<LandingRoot />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/register" element={<PlatformPublicGuard><RegisterPage /></PlatformPublicGuard>} />
        <Route path="/application-submitted" element={<ApplicationSubmittedPage />} />
        <Route path="/application-status" element={<ApplicationStatusPage />} />
        <Route path="/login" element={<PlatformPublicGuard><LoginPage /></PlatformPublicGuard>} />
        <Route path="/pending-approval" element={<PendingApproval />} />
        <Route path="/rejected" element={<AccountStatus status="rejected" />} />
        <Route path="/platform/whatsapp/messages" element={<PlatformAdminGuard><WhatsAppMessagesPage /></PlatformAdminGuard>} />
        <Route path="/suspended" element={<AccountStatus status="suspended" />} />

        {/* Platform Super Admin */}
        <Route path="/platform" element={<PlatformAdminGuard><Navigate to="/platform/dashboard" replace /></PlatformAdminGuard>} />
        <Route path="/platform/dashboard" element={<PlatformAdminGuard><PlatformDashboardPage /></PlatformAdminGuard>} />
        <Route path="/platform/applications" element={<PlatformAdminGuard><PlatformApplicationsPage /></PlatformAdminGuard>} />
        <Route path="/platform/schools" element={<PlatformAdminGuard><PlatformSchoolsPage /></PlatformAdminGuard>} />
        <Route path="/platform/users" element={<PlatformAdminGuard><PlatformUsersPage /></PlatformAdminGuard>} />
        <Route path="/platform/subscriptions" element={<PlatformAdminGuard><PlatformSubscriptionsPage /></PlatformAdminGuard>} />
        <Route path="/platform/plans" element={<PlatformAdminGuard><PlatformPlansPage /></PlatformAdminGuard>} />
        <Route path="/platform/audit-logs" element={<PlatformAdminGuard><PlatformAuditPage /></PlatformAdminGuard>} />

        {/* School tenant (owner/admin) */}
        <Route path="/school" element={<SchoolAdminGuard><Navigate to="/school/dashboard" replace /></SchoolAdminGuard>} />
        <Route path="/school/dashboard" element={<SchoolAdminGuard><DashboardFor base="/school" /></SchoolAdminGuard>} />
        <Route path="/school/students" element={<SchoolAdminGuard><StudentsFor base="/school" /></SchoolAdminGuard>} />
        <Route path="/school/teachers" element={<SchoolAdminGuard><TeachersPage /></SchoolAdminGuard>} />
        <Route path="/school/users" element={<SchoolAdminGuard><SchoolUsersPage /></SchoolAdminGuard>} />
        <Route path="/school/subscription" element={<SchoolAdminGuard><SchoolSubscriptionPage /></SchoolAdminGuard>} />
        <Route path="/school/classes" element={<SchoolAdminGuard><ClassesFor base="/school" /></SchoolAdminGuard>} />
        <Route path="/branches" element={<SchoolAdminGuard><BranchesFor /></SchoolAdminGuard>} />
        <Route path="/dashboard/branches" element={<Navigate to="/branches" replace />} />
        <Route path="/school/branches" element={<Navigate to="/branches" replace />} />
        <Route path="/school/attendance" element={<SchoolAdminGuard><AttendanceFor base="/school" /></SchoolAdminGuard>} />
        <Route path="/school/quran" element={<SchoolAdminGuard><QuranFor base="/school" /></SchoolAdminGuard>} />
        <Route path="/school/reports" element={<SchoolAdminGuard><ReportsFor base="/school" /></SchoolAdminGuard>} />
        <Route path="/school/settings" element={<SchoolAdminGuard><SchoolSettingsPage /></SchoolAdminGuard>} />

        {/* Teacher tenant (assigned classes only, enforced by API) */}
        <Route path="/teacher" element={<TeacherGuard><Navigate to="/teacher/dashboard" replace /></TeacherGuard>} />
        <Route path="/teacher/dashboard" element={<ProtectedRoute><TeacherRoute><TeacherDashboard /></TeacherRoute></ProtectedRoute>} />
        <Route path="/teacher/classes" element={<TeacherGuard><ClassesFor base="/teacher" /></TeacherGuard>} />
        <Route path="/teacher/students" element={<TeacherGuard><StudentsFor base="/teacher" /></TeacherGuard>} />
        <Route path="/teacher/attendance" element={<TeacherGuard><AttendanceFor base="/teacher" /></TeacherGuard>} />
        <Route path="/teacher/quran" element={<TeacherGuard><QuranFor base="/teacher" /></TeacherGuard>} />
        <Route path="/teacher/reports" element={<TeacherGuard><ReportsFor base="/teacher" /></TeacherGuard>} />

        {/* ===== Original Quranic Academy dashboards, integrated in Quranic Academy ===== */}
        <Route
          path="/legacy-login"
          element={<Navigate to="/login" replace />}
        />

        <Route
          path="/reset-password"
          element={
            <PublicRoute>
              <ResetPassword />
            </PublicRoute>
          }
        />

      {/* Signup inside the dashboard (admin-only) */}
      <Route
        path="/signup"
        element={
          <ProtectedRoute>
            <AdminRoute>
              <Signup />
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      {/* Dashboard Overview */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <Dashboard />
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/getAllStudents"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <GetAllStudents />
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/createStudent"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <CreateStudent />
            </AdminRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/createMultipleStudents"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <CreateMultipleStudents />
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/getOneStudent"
        element={
          <ProtectedRoute>
            <GetStudentById />
          </ProtectedRoute>
        }
      />

      <Route
        path="/studentExams"
        element={
          <ProtectedRoute>
            <StudentExams />
          </ProtectedRoute>
        }
      />
      <Route
        path="/CreateDailyQuranSession"
        element={
          <ProtectedRoute>
            <CreateDailyQuranSession/>
          </ProtectedRoute>
        }
      />

      <Route
        path="/daily-quran/view"
        element={
          <ProtectedRoute>
            <DailyQuranLessonHistory />
          </ProtectedRoute>
        }
      />
      <Route
        path="/daily-quran/records"
        element={
          <ProtectedRoute>
            <ViewDailyQuranRecords />
          </ProtectedRoute>
        }
      />

      <Route
        path="/subci"
        element={
          <ProtectedRoute>
            <>
              <SubcisSection />
            </>
          </ProtectedRoute>
        }
      />

      <Route
        path="/subci/manage"
        element={
          <ProtectedRoute>
            <SubcisManage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/quran/*"
        element={
          <ProtectedRoute>
            <Routes>
              <Route index element={<Navigate to="daily-recording" replace />} />
              <Route path="daily-recording" element={<CreateDailyQuranSession />} />
              <Route path="completion" element={<QuranCompletionList />} />
              <Route path="completion/list" element={<QuranCompletionList />} />
              <Route path="stopped" element={<QuranStoppedList />} />
              <Route path="stopped/create" element={<QuranStoppedCreate />} />
              <Route path="class-report" element={<ViewDailyQuranRecords reportMode="class" />} />
              <Route path="student-report" element={<ViewDailyQuranRecords reportMode="student" />} />
              <Route path="*" element={<Navigate to="daily-recording" replace />} />
            </Routes>
          </ProtectedRoute>
        }
      />

      <Route
        path="/addClass"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <CreateClass />
            </AdminRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/classes"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <GetAllClasses />
            </AdminRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/getAll"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <GetAllClasses />
            </AdminRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/createAttendance"
        element={
          <ProtectedRoute>
            <CreateAttendance />
          </ProtectedRoute>
        }
      />

      <Route
        path="/AttendanceByDate"
        element={
          <ProtectedRoute>
            <GetAttendanceByDate />
          </ProtectedRoute>
        }
      />

      <Route
        path="/users"
        element={
          <ProtectedRoute>
            <AdminRoute>
              <UserManagement />
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/getAllUsers"
        element={
          <ProtectedRoute>
            <AdminRoute>
              <UserManagement />
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/addTeachers"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <CreateTeachers />
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/getAllTeachers"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <GetAllTeachers />
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/createTeacherAttendance"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <CreateTeacherAttendance />
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/GetTeacherAttendanceByDate"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <GetTeacherAttendanceByDate />
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      {/* Placeholder Routes */}
      <Route
        path="/classes/:classId"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <ClassDetails/>
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/addExams"
        element={
          <ProtectedRoute>
            <CreateExams/>
          </ProtectedRoute>
        }
      />

      <Route
        path="/addClassExams"
        element={
          <ProtectedRoute>
            <CreateClassExam/>
          </ProtectedRoute>
        }
      />

      <Route
        path="/allExams"
        element={
          <ProtectedRoute>
            <GetClassExams/>
          </ProtectedRoute>
        }
      />
      <Route
        path="/AllSubjects"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <GetAllSubjects/>
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/AddSubjects"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <CreateSubject/>
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/studentdiscipline"
        element={
          <ProtectedRoute>
            <AdminRoute>
              <DisciplineManagement />
            </AdminRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/studentHealth"
        element={
          <ProtectedRoute>
            <HealthFile/>
          </ProtectedRoute>
        }
      />
      <Route
        path="/studentFees"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <FeeFile/>
            </AdminRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/familyFees"
        element={
          <ProtectedRoute>
            <AdminRoute>
              <FamilyFees/>
            </AdminRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacherSalaries"
        element={
          <ProtectedRoute>
            <AdminRoute>
            <SalaryFile/>
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      {/* Finance Routes */}
      <Route
        path="/finance"
        element={
          <ProtectedRoute>
            <FinanceRoute>
              <Finance />
            </FinanceRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/finance/add"
        element={
          <ProtectedRoute>
            <FinanceRoute>
            <AddFinance />
            </FinanceRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/finance/getAll"
        element={
          <ProtectedRoute>
            <FinanceRoute>
            <GetAllFinance />
            </FinanceRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/finance/get/:financeId"
        element={
          <ProtectedRoute>
            <FinanceRoute>
            <GetFinanceById />
            </FinanceRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/finance/generate-monthly"
        element={
          <ProtectedRoute>
            <FinanceRoute>
              <GenerateMonthlyFinance />
            </FinanceRoute>
          </ProtectedRoute>
        }
      />

      <Route
        path="/finance/summary"
        element={
          <ProtectedRoute>
            <FinanceRoute>
              <FinanceSummary />
            </FinanceRoute>
          </ProtectedRoute>
        }
      />

      {/* ===== Genuine Quranic Academy modules integrated ===== */}
      <Route path="/admin/dashboard-reports" element={<ProtectedRoute><AdminRoute><AdminReports /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/reports/classes" element={<ProtectedRoute><AdminRoute><AdminReports view="classes" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/reports/classes/:classId" element={<ProtectedRoute><AdminRoute><AdminReports view="class-detail" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/reports/debt" element={<ProtectedRoute><AdminRoute><AdminReports view="debt" /></AdminRoute></ProtectedRoute>} />
      <Route path="/finance/debts" element={<ProtectedRoute><AdminRoute><DebtReportPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/students/:studentId/finance" element={<ProtectedRoute><AdminRoute><StudentFinancePage /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/reports/finance" element={<ProtectedRoute><AdminRoute><AdminReports view="finance" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/reports/student-fees/:studentId" element={<ProtectedRoute><AdminRoute><AdminReports view="student-fees" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/reports/students" element={<ProtectedRoute><AdminRoute><AdminReports view="students" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/reports/teachers" element={<ProtectedRoute><AdminRoute><AdminReports view="teachers" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/reports/student-exams" element={<ProtectedRoute><AdminRoute><AdminReports view="student-exams" /></AdminRoute></ProtectedRoute>} />

      <Route
        path="/tasks/*"
        element={
          <ProtectedRoute>
            <AdminRoute>
              <Routes>
                <Route index element={<Navigate to="plans" replace />} />
                <Route path="plans" element={<PlansTasksPage />} />
                <Route path="dashboard" element={<TasksDashboard />} />
                <Route path="ongoing" element={<FilteredTaskPage />} />
                <Route path="pending" element={<FilteredTaskPage />} />
                <Route path="completed" element={<FilteredTaskPage />} />
                <Route path="cancelled" element={<FilteredTaskPage />} />
                <Route path="overdue" element={<FilteredTaskPage />} />
                <Route path="*" element={<Navigate to="/tasks/plans" replace />} />
              </Routes>
            </AdminRoute>
          </ProtectedRoute>
        }
      />

      <Route path="/teacher/attendance/create" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="attendance" activeAction="create"><CreateAttendance /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/attendance/class-report" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="attendance" activeAction="classReport"><GetAttendanceByDate reportMode="class" /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/attendance/student-report" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="attendance" activeAction="studentReport"><GetAttendanceByDate reportMode="student" /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/exams/create" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="exams" activeAction="create"><ExamsList /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/exams/class-report" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="exams" activeAction="classReport"><ClassExamReport /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/exams/student-report" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="exams" activeAction="studentReport"><StudentExamReport /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/exams/:id/marks" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="exams" activeAction="create"><MarksEntry /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/monthly-exams" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="monthlyExams" activeAction="create"><MonthlyExams /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/monthly-exams/grading" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="monthlyExams" activeAction="create"><MonthlyExamGrading /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/monthly-exams/reports/class" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="monthlyExams" activeAction="classReport"><MonthlyExamReports mode="class" /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/monthly-exams/reports/student" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="monthlyExams" activeAction="studentReport"><MonthlyExamReports mode="student" /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/daily-quran/create" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="dailyQuran" activeAction="create"><CreateDailyQuranSession /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/daily-quran/class-report" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="dailyQuran" activeAction="classReport"><ViewDailyQuranRecords reportMode="class" /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/daily-quran/student-report" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="dailyQuran" activeAction="studentReport"><ViewDailyQuranRecords reportMode="student" /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/subcis/create" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="subcis" activeAction="create"><HalaqaRecordCreate /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/subcis/halaqas" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="subcis" activeAction="halaqas"><SubcisManage /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/subcis/halaqas/:halaqaId/daily-quran" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="subcis" activeAction="halaqas"><HalaqaDailyQuranCreate /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/subcis/class-report" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="subcis" activeAction="classReport"><TeacherAdditionalReport moduleType="subcis" reportMode="class" /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/subcis/student-report" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="subcis" activeAction="studentReport"><TeacherAdditionalReport moduleType="subcis" reportMode="student" /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/tahdiid/create" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="tahdiid" activeAction="create"><QuranSection /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/tahdiid/class-report" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="tahdiid" activeAction="classReport"><TeacherAdditionalReport moduleType="tahdiid" reportMode="class" /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/tahdiid/student-report" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="tahdiid" activeAction="studentReport"><TeacherAdditionalReport moduleType="tahdiid" reportMode="student" /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/higaad/students" element={<ProtectedRoute><TeacherRoute><Navigate to="/teacher/higaad/create" replace /></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/higaad/create" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="higaad" activeAction="create"><HigaadSection mode="create" /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/higaad/tahdiid" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="higaadTahdiid" activeAction="create"><HigaadTahdiid /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/higaad/class-report" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="higaad" activeAction="classReport"><HigaadSection mode="class-report" /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/higaad/student-report" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="higaad" activeAction="studentReport"><HigaadSection mode="student-report" /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/discipline/create" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="discipline" activeAction="create"><DisciplineManagement /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/discipline/class-report" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="discipline" activeAction="classReport"><DisciplineManagement /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/discipline/student-report" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="discipline" activeAction="studentReport"><DisciplineManagement /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/profile" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="profile" activeAction="profile"><TeacherProfile /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/teacher/activities" element={<ProtectedRoute><TeacherRoute><TeacherWorkspaceLayout moduleKey="activity" activeAction="activityManagement"><ActivityManagement /></TeacherWorkspaceLayout></TeacherRoute></ProtectedRoute>} />
      <Route path="/activities" element={<ProtectedRoute><AdminRoute><ActivityManagement /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/settings" element={<ProtectedRoute><AdminRoute><AdminLanguageSettings /></AdminRoute></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><AdminRoute><SettingsPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/settings/profile" element={<ProtectedRoute><AdminRoute><SettingsPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/settings/madarasa-info" element={<ProtectedRoute><AdminRoute><SettingsPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/settings/academic-year" element={<ProtectedRoute><AdminRoute><SettingsPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/settings/exam-settings" element={<ProtectedRoute><AdminRoute><SettingsPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/settings/languages" element={<ProtectedRoute><AdminRoute><SettingsPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/settings/payment-accounts" element={<ProtectedRoute><AdminRoute><SettingsPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/settings/change-password" element={<ProtectedRoute><AdminRoute><SettingsPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/settings/login-devices" element={<ProtectedRoute><AdminRoute><SettingsPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/settings/back-home" element={<ProtectedRoute><AdminRoute><SettingsPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/settings/tahdiid" element={<ProtectedRoute><AdminRoute><SettingsPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/settings/logout" element={<ProtectedRoute><AdminRoute><SettingsPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/higaad/learning-points" element={<ProtectedRoute><AdminRoute><HigaadSection mode="learning-points" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/attendance/create" element={<ProtectedRoute><AdminRoute><CreateAttendance /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/attendance/class-report" element={<ProtectedRoute><AdminRoute><GetAttendanceByDate reportMode="class" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/attendance/student-report" element={<ProtectedRoute><AdminRoute><GetAttendanceByDate reportMode="student" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/exams/create" element={<ProtectedRoute><AdminRoute><CreateClassExam /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/exams/class-report" element={<ProtectedRoute><AdminRoute><GetClassExams reportMode="class" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/exams/student-report" element={<ProtectedRoute><AdminRoute><GetClassExams reportMode="student" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/daily-quran/create" element={<ProtectedRoute><AdminRoute><CreateDailyQuranSession /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/daily-quran/class-report" element={<ProtectedRoute><AdminRoute><ViewDailyQuranRecords reportMode="class" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/daily-quran/student-report" element={<ProtectedRoute><AdminRoute><ViewDailyQuranRecords reportMode="student" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/subcis/create" element={<ProtectedRoute><AdminRoute><HalaqaRecordCreate /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/subcis/halaqas" element={<ProtectedRoute><AdminRoute><SubcisManage adminMode /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/subcis/class-report" element={<ProtectedRoute><AdminRoute><TeacherAdditionalReport moduleType="subcis" reportMode="class" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/subcis/student-report" element={<ProtectedRoute><AdminRoute><TeacherAdditionalReport moduleType="subcis" reportMode="student" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/higaad/create" element={<ProtectedRoute><AdminRoute><HigaadSection mode="create" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/higaad/class-report" element={<ProtectedRoute><AdminRoute><HigaadSection mode="class-report" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/higaad/student-report" element={<ProtectedRoute><AdminRoute><HigaadSection mode="student-report" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/higaad-tahdiid/create" element={<ProtectedRoute><AdminRoute><HigaadTahdiid /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/tahdiid/create" element={<ProtectedRoute><AdminRoute><QuranSection /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/tahdiid/class-report" element={<ProtectedRoute><AdminRoute><TeacherAdditionalReport moduleType="tahdiid" reportMode="class" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/tahdiid/student-report" element={<ProtectedRoute><AdminRoute><TeacherAdditionalReport moduleType="tahdiid" reportMode="student" /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/discipline/create" element={<ProtectedRoute><AdminRoute><DisciplineManagement /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/discipline/class-report" element={<ProtectedRoute><AdminRoute><DisciplineManagement /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/discipline/student-report" element={<ProtectedRoute><AdminRoute><DisciplineManagement /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/activities" element={<ProtectedRoute><AdminRoute><ActivityManagement /></AdminRoute></ProtectedRoute>} />
      <Route path="/admin/modules/profile" element={<ProtectedRoute><AdminRoute><TeacherProfile /></AdminRoute></ProtectedRoute>} />
      <Route path="/deactivatedStudents" element={<ProtectedRoute><AdminRoute><DeactivatedStudents /></AdminRoute></ProtectedRoute>} />
      <Route path="/editStudent/:id" element={<ProtectedRoute><AdminRoute><EditStudent /></AdminRoute></ProtectedRoute>} />
      <Route path="/transferStudents" element={<ProtectedRoute><AdminRoute><TransferStudents /></AdminRoute></ProtectedRoute>} />
      <Route path="/subjects/:subjectId/students" element={<ProtectedRoute><AdminRoute><SubjectStudentManagement /></AdminRoute></ProtectedRoute>} />
      <Route path="/subjects/students" element={<ProtectedRoute><AdminRoute><SubjectStudentManagement /></AdminRoute></ProtectedRoute>} />
      <Route path="/subject-registration" element={<ProtectedRoute><AdminRoute><SubjectRegistration /></AdminRoute></ProtectedRoute>} />
      <Route path="/users/:id/devices" element={<ProtectedRoute><AdminRoute><UserLoginDevices /></AdminRoute></ProtectedRoute>} />
      <Route path="/finance/currency" element={<ProtectedRoute><AdminRoute><CurrencyPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/finance/expenses" element={<ProtectedRoute><AdminRoute><ExpensesPage /></AdminRoute></ProtectedRoute>} />
      <Route path="/exams" element={<ProtectedRoute><AdminRoute><ExamsList /></AdminRoute></ProtectedRoute>} />
      <Route path="/exams/:id/marks" element={<ProtectedRoute><AdminRoute><MarksEntry /></AdminRoute></ProtectedRoute>} />
      <Route path="/exams/class-report" element={<ProtectedRoute><AdminRoute><ClassExamReport /></AdminRoute></ProtectedRoute>} />
      <Route path="/exams/student-report" element={<ProtectedRoute><AdminRoute><StudentExamReport /></AdminRoute></ProtectedRoute>} />
      <Route path="/exams/formats" element={<ProtectedRoute><AdminRoute><ExamFormats /></AdminRoute></ProtectedRoute>} />
      <Route path="/monthly-exams" element={<ProtectedRoute><AdminRoute><MonthlyExams /></AdminRoute></ProtectedRoute>} />
      <Route path="/monthly-exams/grading" element={<ProtectedRoute><AdminRoute><MonthlyExamGrading /></AdminRoute></ProtectedRoute>} />
      <Route path="/monthly-exams/reports/class" element={<ProtectedRoute><AdminRoute><MonthlyExamReports mode="class" /></AdminRoute></ProtectedRoute>} />
      <Route path="/monthly-exams/reports/student" element={<ProtectedRoute><AdminRoute><MonthlyExamReports mode="student" /></AdminRoute></ProtectedRoute>} />
      <Route path="/holidays" element={<ProtectedRoute><AdminRoute><Holidays /></AdminRoute></ProtectedRoute>} />
      <Route path="/student-fees" element={<ProtectedRoute><AdminRoute><StudentFeesLayout /></AdminRoute></ProtectedRoute>}>
        <Route index element={<LacagQabasho />} />
        <Route path="collection" element={<LacagQabasho />} />
        <Route path="student-report" element={<WarbixintaArdayda />} />
        <Route path="financial-report" element={<WarbixintaLacagaha />} />
        <Route path="appointments" element={<XasuustaBallamaha />} />
      </Route>

      <Route
        path="*"
        element={<UnknownRoute />}
      />
      </Routes>
      </TeacherLanguageProvider>
    </ThemeProvider>
  );
}

export default App;
