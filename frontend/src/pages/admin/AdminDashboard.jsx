import { useEffect, useState } from 'react';
import { Building2, BookOpen, GraduationCap, Percent, Users } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api, { extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card, StatCard } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import { PageLoader } from '../../components/ui/LoadingSkeleton';

export default function AdminDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/dashboard/summary')
      .then((res) => setData(res.data?.data || null))
      .catch((err) => toast.error(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader />;

  const stats = data?.stats || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Institutional Admin Dashboard</h1>
        <p className="text-sm text-slate-500">Welcome back, {user?.name}. Live overview across all departments.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title="Total Students" value={stats.totalStudents ?? 0} icon={GraduationCap} accent="blue" />
        <StatCard title="Total Faculty" value={stats.totalFaculty ?? 0} icon={Users} accent="navy" />
        <StatCard title="Departments" value={stats.totalDepartments ?? 0} icon={Building2} accent="emerald" />
        <StatCard title="Subjects" value={stats.totalSubjects ?? 0} icon={BookOpen} accent="amber" />
        <StatCard title="Overall Attendance" value={`${stats.overallAttendance ?? 0}%`} icon={Percent} accent="blue" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Department-wise Student Distribution">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.deptDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="students" name="Students" fill="#1e3a8a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Monthly Attendance Trend (%)">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.attendanceMonthly || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line type="monotone" dataKey="percentage" name="Attendance %" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Recent Admissions">
          {data?.recentAdmissions?.length ? (
            <div className="divide-y divide-slate-100">
              {data.recentAdmissions.map((s) => (
                <div key={s._id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{s.fullName}</p>
                    <p className="text-xs text-slate-500">{s.department?.code} · {s.course?.code}</p>
                  </div>
                  <Badge variant="navy">{s.rollNumber}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No recent admissions.</p>
          )}
        </Card>

        <Card title="Recent Announcements">
          {data?.recentAnnouncements?.length ? (
            <div className="divide-y divide-slate-100">
              {data.recentAnnouncements.map((a) => (
                <div key={a._id} className="py-2.5 flex items-start justify-between gap-2 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{a.title}</p>
                    <p className="text-xs text-slate-500 line-clamp-1">{a.content}</p>
                  </div>
                  <Badge variant="info" className="capitalize">{a.category}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No announcements published.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
