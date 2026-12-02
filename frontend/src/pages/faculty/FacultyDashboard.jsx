import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ClipboardCheck, Clock, FileText, UserCheck } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card, StatCard } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/LoadingSkeleton';

export default function FacultyDashboard() {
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Faculty Dashboard</h1>
          <p className="text-sm text-slate-500">Academic workspace for {user?.name}.</p>
        </div>
        <Link to="/faculty/attendance">
          <Button>
            <ClipboardCheck className="w-4 h-4" />
            Mark Attendance
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Assigned Subjects" value={stats.assignedSubjects ?? 0} icon={BookOpen} accent="blue" />
        <StatCard title="Assigned Classes" value={stats.assignedClasses ?? 0} icon={UserCheck} accent="navy" />
        <StatCard title="Today's Lectures" value={stats.todaysClasses ?? 0} icon={Clock} accent="emerald" />
        <StatCard title="Pending Evaluations" value={stats.pendingEvaluations ?? 0} icon={FileText} accent="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Today's Timetable">
          {data?.todaysTimetable?.length ? (
            <div className="space-y-2.5">
              {data.todaysTimetable.map((slot) => (
                <div key={slot._id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{slot.subject?.code} — {slot.subject?.name}</p>
                    <p className="text-xs text-slate-500">{slot.classRef?.name} · Room {slot.classroom}</p>
                  </div>
                  <Badge variant="navy">P{slot.period} ({slot.startTime})</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No lectures scheduled for today.</p>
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
            <p className="text-xs text-slate-500">No recent notices.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
