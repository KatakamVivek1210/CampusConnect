import { useEffect, useState } from 'react';
import { AlertTriangle, CheckSquare, ClipboardCheck, GraduationCap, Users } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import api, { extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card, StatCard } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import { PageLoader } from '../../components/ui/LoadingSkeleton';

export default function HodDashboard() {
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
        <h1 className="text-xl font-bold text-slate-900">HOD Department Dashboard</h1>
        <p className="text-sm text-slate-500">
          {user?.department?.name || 'Department'} metrics and pending approvals for {user?.name}.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title="Dept Students" value={stats.deptStudents ?? 0} icon={GraduationCap} accent="blue" />
        <StatCard title="Dept Faculty" value={stats.deptFaculty ?? 0} icon={Users} accent="navy" />
        <StatCard title="Dept Attendance" value={`${stats.departmentAttendance ?? 0}%`} icon={ClipboardCheck} accent="emerald" />
        <StatCard title="Low Attendance" value={stats.lowAttendanceCount ?? 0} icon={AlertTriangle} accent="rose" />
        <StatCard title="Pending Approvals" value={stats.pendingApprovals ?? 0} icon={CheckSquare} accent="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Subject-wise Pass Rate (%)">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.subjectPerformance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="subject" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="passRate" name="Pass Rate %" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Faculty Weekly Workload (Hours)">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.facultyWorkload || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="hours" name="Weekly Hours" fill="#0f172a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card title="Low-Attendance Students Alert">
        {data?.lowAttendanceStudents?.length ? (
          <div className="divide-y divide-slate-100">
            {data.lowAttendanceStudents.map((s) => (
              <div key={s.rollNumber} className="py-2.5 flex items-center justify-between text-sm">
                <span className="font-medium text-slate-900">{s.rollNumber} — {s.fullName}</span>
                <Badge variant="danger">{s.percentage}%</Badge>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">All students meet the minimum attendance threshold.</p>
        )}
      </Card>
    </div>
  );
}
