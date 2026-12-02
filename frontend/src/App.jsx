import { Navigate, Route, Routes } from 'react-router-dom';
import { ROLE_HOME, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import DashboardLayout from './components/layout/DashboardLayout';
import LoginPage from './pages/auth/LoginPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import UserManagementPage from './pages/admin/UserManagementPage';
import DepartmentsPage from './pages/admin/DepartmentsPage';
import CoursesPage from './pages/admin/CoursesPage';
import SubjectsPage from './pages/admin/SubjectsPage';
import AcademicYearsPage from './pages/admin/AcademicYearsPage';
import ClassesPage from './pages/admin/ClassesPage';
import StudentsListPage from './pages/admin/StudentsListPage';
import StudentFormPage from './pages/admin/StudentFormPage';
import StudentDetailsPage from './pages/admin/StudentDetailsPage';
import FacultyManagementPage from './pages/admin/FacultyManagementPage';
import TeachingAssignmentsPage from './pages/admin/TeachingAssignmentsPage';
import AttendanceReportsPage from './pages/admin/AttendanceReportsPage';
import ExaminationsPage from './pages/admin/ExaminationsPage';
import MarksOverviewPage from './pages/admin/MarksOverviewPage';
import HodDashboard from './pages/hod/HodDashboard';
import HodWorkloadPage from './pages/hod/HodWorkloadPage';
import HodApprovalsPage from './pages/hod/HodApprovalsPage';
import FacultyDashboard from './pages/faculty/FacultyDashboard';
import FacultyClassesPage from './pages/faculty/FacultyClassesPage';
import FacultySubjectsPage from './pages/faculty/FacultySubjectsPage';
import AttendanceMarkingPage from './pages/faculty/AttendanceMarkingPage';
import AttendanceHistoryPage from './pages/faculty/AttendanceHistoryPage';
import MarksEntryPage from './pages/faculty/MarksEntryPage';
import SubmissionsPage from './pages/faculty/SubmissionsPage';
import StudentDashboard from './pages/student/StudentDashboard';
import StudentAttendancePage from './pages/student/StudentAttendancePage';
import StudentResultsPage from './pages/student/StudentResultsPage';
import NotificationsPage from './pages/student/NotificationsPage';
import AnnouncementsPage from './pages/shared/AnnouncementsPage';
import TimetablePage from './pages/shared/TimetablePage';
import AssignmentsPage from './pages/shared/AssignmentsPage';
import StudyMaterialsPage from './pages/shared/StudyMaterialsPage';
import ProfileSettingsPage from './pages/shared/ProfileSettingsPage';
import { PageLoader } from './components/ui/LoadingSkeleton';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <PageLoader />
      </div>
    );
  }
  return <Navigate to={user ? ROLE_HOME[user.role] || '/login' : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
        <Route path="/admin" element={<DashboardLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="students" element={<StudentsListPage />} />
          <Route path="students/new" element={<StudentFormPage />} />
          <Route path="students/:id" element={<StudentDetailsPage />} />
          <Route path="students/:id/edit" element={<StudentFormPage />} />
          <Route path="faculty" element={<FacultyManagementPage />} />
          <Route path="departments" element={<DepartmentsPage />} />
          <Route path="courses" element={<CoursesPage />} />
          <Route path="subjects" element={<SubjectsPage />} />
          <Route path="academic-years" element={<AcademicYearsPage />} />
          <Route path="classes" element={<ClassesPage />} />
          <Route path="teaching-assignments" element={<TeachingAssignmentsPage />} />
          <Route path="attendance" element={<AttendanceReportsPage />} />
          <Route path="examinations" element={<ExaminationsPage />} />
          <Route path="marks" element={<MarksOverviewPage />} />
          <Route path="timetable" element={<TimetablePage mode="admin" />} />
          <Route path="announcements" element={<AnnouncementsPage />} />
          <Route path="users" element={<UserManagementPage />} />
          <Route path="settings" element={<ProfileSettingsPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute allowedRoles={['hod']} />}>
        <Route path="/hod" element={<DashboardLayout />}>
          <Route index element={<HodDashboard />} />
          <Route path="students" element={<StudentsListPage hodMode />} />
          <Route path="students/:id" element={<StudentDetailsPage />} />
          <Route path="faculty" element={<FacultyManagementPage hodMode />} />
          <Route path="attendance" element={<AttendanceReportsPage />} />
          <Route path="performance" element={<MarksOverviewPage />} />
          <Route path="workload" element={<HodWorkloadPage />} />
          <Route path="approvals" element={<HodApprovalsPage />} />
          <Route path="announcements" element={<AnnouncementsPage />} />
          <Route path="settings" element={<ProfileSettingsPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute allowedRoles={['faculty']} />}>
        <Route path="/faculty" element={<DashboardLayout />}>
          <Route index element={<FacultyDashboard />} />
          <Route path="classes" element={<FacultyClassesPage />} />
          <Route path="subjects" element={<FacultySubjectsPage />} />
          <Route path="attendance" element={<AttendanceMarkingPage />} />
          <Route path="attendance-history" element={<AttendanceHistoryPage />} />
          <Route path="marks" element={<MarksEntryPage />} />
          <Route path="assignments" element={<AssignmentsPage />} />
          <Route path="submissions" element={<SubmissionsPage />} />
          <Route path="materials" element={<StudyMaterialsPage />} />
          <Route path="timetable" element={<TimetablePage mode="faculty" />} />
          <Route path="announcements" element={<AnnouncementsPage />} />
          <Route path="settings" element={<ProfileSettingsPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute allowedRoles={['student']} />}>
        <Route path="/student" element={<DashboardLayout />}>
          <Route index element={<StudentDashboard />} />
          <Route path="profile" element={<StudentDetailsPage selfMode />} />
          <Route path="attendance" element={<StudentAttendancePage />} />
          <Route path="results" element={<StudentResultsPage />} />
          <Route path="timetable" element={<TimetablePage mode="student" />} />
          <Route path="assignments" element={<AssignmentsPage />} />
          <Route path="materials" element={<StudyMaterialsPage />} />
          <Route path="announcements" element={<AnnouncementsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="settings" element={<ProfileSettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
