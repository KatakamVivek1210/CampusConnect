import { useEffect, useState } from 'react';
import { AlertTriangle, BarChart3 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card, StatCard } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import { Input } from '../../components/ui/FormFields';

export default function AttendanceReportsPage() {
  const toast = useToast();
  const [report, setReport] = useState(null);
  const [month, setMonth] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get('/attendance/reports', { params: { month: month || undefined } })
      .then((res) => setReport(res.data?.data || null))
      .catch((err) => toast.error(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [month]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-700" />
            Attendance Analytics & Shortage Reports
          </h1>
          <p className="text-sm text-slate-500">Monthly attendance trends and students below the threshold.</p>
        </div>
        <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-48" />
      </div>

      {report && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title="Overall Attendance" value={`${report.overallPercentage}%`} accent="blue" />
            <StatCard title="Total Sessions Marked" value={report.totalRecords} accent="navy" />
            <StatCard
              title={`Shortage (< ${report.threshold}%)`}
              value={report.shortageCount}
              icon={AlertTriangle}
              accent={report.shortageCount > 0 ? 'rose' : 'emerald'}
            />
          </div>

          {report.monthlyStats?.length > 0 && (
            <Card title="Monthly Attendance Percentage">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.monthlyStats}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="percentage" name="Attendance %" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}
        </>
      )}

      <Card title="Student Attendance Summary & Shortages">
        <DataTable
          loading={loading}
          data={report?.studentStats || []}
          rowKey={(r) => r.studentId}
          columns={[
            { header: 'Roll No', render: (r) => <Badge variant="navy">{r.rollNumber}</Badge> },
            { header: 'Student', render: (r) => <span className="font-medium text-slate-900">{r.fullName}</span> },
            { header: 'Attended / Total', render: (r) => `${r.present} / ${r.total}` },
            {
              header: 'Percentage',
              render: (r) => (
                <Badge variant={r.percentage < (report?.threshold || 75) ? 'danger' : 'success'}>
                  {r.percentage}%
                </Badge>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
