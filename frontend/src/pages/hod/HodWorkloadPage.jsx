import { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';

export default function HodWorkloadPage() {
  const toast = useToast();
  const [report, setReport] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/faculty/workload')
      .then((res) => setReport(res.data?.data || []))
      .catch((err) => toast.error(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const columns = [
    {
      header: 'Faculty Member',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.fullName}</p>
          <p className="text-xs text-slate-500">{row.employeeId} · {row.designation}</p>
        </div>
      ),
    },
    { header: 'Subjects', render: (row) => <Badge variant="info">{row.subjectCount} subjects</Badge> },
    { header: 'Weekly Hours', render: (row) => <Badge variant="navy">{row.totalWeeklyHours} hrs/wk</Badge> },
    {
      header: 'Allocations',
      render: (row) =>
        row.assignments?.length
          ? row.assignments.map((a) => `${a.subject?.code} (${a.classRef?.name})`).join(', ')
          : 'No active allocations',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-blue-700" />
          Faculty Workload Report
        </h1>
        <p className="text-sm text-slate-500">Weekly teaching hours and subject allocations across your department.</p>
      </div>

      {report.length > 0 && (
        <Card title="Weekly Teaching Hours Distribution">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="fullName" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="totalWeeklyHours" name="Weekly Hours" fill="#1e3a8a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <Card>
        <DataTable columns={columns} data={report} loading={loading} />
      </Card>
    </div>
  );
}
