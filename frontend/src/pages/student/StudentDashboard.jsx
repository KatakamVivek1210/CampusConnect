import { useEffect, useState } from 'react';
import { Award, CalendarDays, ClipboardCheck, FileText } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import api, { extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card, StatCard } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import { PageLoader } from '../../components/ui/LoadingSkeleton';

export default function StudentDashboard() {
  const { user, profile } = useAuth();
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
        <h1 className="text-xl font-bold text-slate-900">Student Dashboard</h1>
        <p className="text-sm text-slate-500">
          {user?.name} · {profile?.rollNumber || data?.profile?.rollNumber} · {data?.profile?.classRef?.name || ''}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Overall Attendance"
          value={`${stats.overallAttendance ?? 0}%`}
          icon={ClipboardCheck}
          accent={stats.overallAttendance < 75 ? 'rose' : 'emerald'}
        />
        <StatCard title="Pending Assignments" value={stats.pendingAssignments ?? 0} icon={FileText} accent="amber" />
        <StatCard title="Upcoming Exams" value={stats.upcomingExams ?? 0} icon={CalendarDays} accent="navy" />
        <StatCard title="Published Results" value={stats.publishedResults ?? 0} icon={Award} accent="blue" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Subject-wise Attendance (%)">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.subjectAttendance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="subject" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="percentage" name="Attendance %" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Today's Timetable">
          {data?.todaysTimetable?.length ? (
            <div className="space-y-2.5">
              {data.todaysTimetable.map((slot) => (
                <div key={slot._id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{slot.subject?.code} — {slot.subject?.name}</p>
                    <p className="text-xs text-slate-500">{slot.faculty?.fullName} · Room {slot.classroom}</p>
                  </div>
                  <Badge variant="navy">P{slot.period} ({slot.startTime})</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No lectures scheduled for today.</p>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Pending Assignments">
          {data?.pendingAssignmentsList?.length ? (
            <div className="divide-y divide-slate-100">
              {data.pendingAssignmentsList.map((a) => (
                <div key={a._id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{a.title}</p>
                    <p className="text-xs text-slate-500">{a.subject?.code}</p>
                  </div>
                  <Badge variant="warning">Due {new Date(a.dueDate).toLocaleDateString()}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No pending assignments.</p>
          )}
        </Card>

        <Card title="Recent Published Marks">
          {data?.recentMarks?.length ? (
            <div className="divide-y divide-slate-100">
              {data.recentMarks.map((m) => (
                <div key={m._id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{m.subject?.code} — {m.examination?.title}</p>
                    <p className="text-xs text-slate-500">{m.marksObtained}/{m.maxMarks} ({m.percentage}%)</p>
                  </div>
                  <Badge variant={m.isPass ? 'success' : 'danger'}>{m.grade}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No published marks yet.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
