import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Building2,
  BookOpen,
  Layers,
  CalendarDays,
  UserCheck,
  ClipboardCheck,
  Award,
  Clock,
  Megaphone,
  FileText,
  FolderOpen,
  Bell,
  ShieldCheck,
  Settings,
  X,
  CheckSquare,
  BarChart3,
} from 'lucide-react';

const NAV_BY_ROLE = {
  admin: [
    { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true },
    { label: 'Students', to: '/admin/students', icon: GraduationCap },
    { label: 'Faculty', to: '/admin/faculty', icon: Users },
    { label: 'Departments', to: '/admin/departments', icon: Building2 },
    { label: 'Courses', to: '/admin/courses', icon: BookOpen },
    { label: 'Subjects', to: '/admin/subjects', icon: Layers },
    { label: 'Academic Years', to: '/admin/academic-years', icon: CalendarDays },
    { label: 'Classes & Sections', to: '/admin/classes', icon: UserCheck },
    { label: 'Teaching Allocations', to: '/admin/teaching-assignments', icon: ClipboardCheck },
    { label: 'Attendance Reports', to: '/admin/attendance', icon: BarChart3 },
    { label: 'Examinations', to: '/admin/examinations', icon: Award },
    { label: 'Marks & Results', to: '/admin/marks', icon: CheckSquare },
    { label: 'Timetable', to: '/admin/timetable', icon: Clock },
    { label: 'Announcements', to: '/admin/announcements', icon: Megaphone },
    { label: 'User Accounts', to: '/admin/users', icon: ShieldCheck },
    { label: 'Profile & Settings', to: '/admin/settings', icon: Settings },
  ],
  hod: [
    { label: 'Dashboard', to: '/hod', icon: LayoutDashboard, end: true },
    { label: 'Department Students', to: '/hod/students', icon: GraduationCap },
    { label: 'Department Faculty', to: '/hod/faculty', icon: Users },
    { label: 'Attendance Reports', to: '/hod/attendance', icon: ClipboardCheck },
    { label: 'Academic Performance', to: '/hod/performance', icon: Award },
    { label: 'Faculty Workload', to: '/hod/workload', icon: BarChart3 },
    { label: 'Approval Requests', to: '/hod/approvals', icon: CheckSquare },
    { label: 'Announcements', to: '/hod/announcements', icon: Megaphone },
    { label: 'Profile & Settings', to: '/hod/settings', icon: Settings },
  ],
  faculty: [
    { label: 'Dashboard', to: '/faculty', icon: LayoutDashboard, end: true },
    { label: 'My Classes', to: '/faculty/classes', icon: UserCheck },
    { label: 'My Subjects', to: '/faculty/subjects', icon: Layers },
    { label: 'Mark Attendance', to: '/faculty/attendance', icon: ClipboardCheck },
    { label: 'Attendance History', to: '/faculty/attendance-history', icon: BarChart3 },
    { label: 'Marks Entry', to: '/faculty/marks', icon: Award },
    { label: 'Assignments', to: '/faculty/assignments', icon: FileText },
    { label: 'Submissions', to: '/faculty/submissions', icon: CheckSquare },
    { label: 'Study Materials', to: '/faculty/materials', icon: FolderOpen },
    { label: 'Timetable', to: '/faculty/timetable', icon: Clock },
    { label: 'Announcements', to: '/faculty/announcements', icon: Megaphone },
    { label: 'Profile & Settings', to: '/faculty/settings', icon: Settings },
  ],
  student: [
    { label: 'Dashboard', to: '/student', icon: LayoutDashboard, end: true },
    { label: 'My Profile', to: '/student/profile', icon: GraduationCap },
    { label: 'My Attendance', to: '/student/attendance', icon: ClipboardCheck },
    { label: 'My Results', to: '/student/results', icon: Award },
    { label: 'My Timetable', to: '/student/timetable', icon: Clock },
    { label: 'My Assignments', to: '/student/assignments', icon: FileText },
    { label: 'Study Materials', to: '/student/materials', icon: FolderOpen },
    { label: 'Announcements', to: '/student/announcements', icon: Megaphone },
    { label: 'Notifications', to: '/student/notifications', icon: Bell },
    { label: 'Settings', to: '/student/settings', icon: Settings },
  ],
};

export default function Sidebar({ role, open, onClose }) {
  const items = NAV_BY_ROLE[role] || [];

  const navContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200 w-64">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white text-sm">
            CC
          </div>
          <div>
            <p className="text-sm font-bold text-white leading-tight">CampusConnect</p>
            <p className="text-[11px] text-slate-400 uppercase tracking-wider">{role} Portal</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden p-1 rounded text-slate-400 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{navContent}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/60" onClick={onClose} />
          <aside className="relative z-50">{navContent}</aside>
        </div>
      )}
    </>
  );
}
