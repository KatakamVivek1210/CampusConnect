import { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';

export default function MarksOverviewPage() {
  const toast = useToast();
  const [reports, setReports] = useState([]);
  const [marks, setMarks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/results/reports'),
      api.get('/marks', { params: { limit: 50 } }),
    ])
      .then(([repRes, mRes]) => {
        setReports(repRes.data?.data?.subjectPerformance || []);
        setMarks(mRes.data?.data || []);
      })
      .catch((err) => toast.error(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Award className="w-5 h-5 text-blue-700" />
          Examination Performance & Marks Overview
        </h1>
        <p className="text-sm text-slate-500">Subject-wise pass rates, averages, and recent marks entries.</p>
      </div>

      {reports.length > 0 && (
        <Card title="Subject-wise Pass Rate (%)">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reports}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="subjectCode" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="passRate" name="Pass Rate %" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <Card title="Subject Performance Summary">
        <DataTable
          loading={loading}
          data={reports}
          rowKey={(r) => r.subjectId}
          columns={[
            { header: 'Subject', render: (r) => <span className="font-semibold text-slate-900">{r.subjectCode} — {r.subjectName}</span> },
            { header: 'Evaluated', key: 'totalStudents' },
            { header: 'Passed / Failed', render: (r) => `${r.passed} pass · ${r.failed} fail` },
            { header: 'Avg %', render: (r) => `${r.avgPercentage}%` },
            { header: 'Pass Rate', render: (r) => <Badge variant={r.passRate >= 60 ? 'success' : 'warning'}>{r.passRate}%</Badge> },
          ]}
        />
      </Card>

      <Card title="Recent Marks Entries">
        <DataTable
          loading={loading}
          data={marks}
          columns={[
            { header: 'Exam', render: (r) => r.examination?.title },
            { header: 'Student', render: (r) => `${r.student?.rollNumber} — ${r.student?.fullName}` },
            { header: 'Subject', render: (r) => r.subject?.code },
            { header: 'Score', render: (r) => `${r.marksObtained} / ${r.maxMarks} (${r.percentage}%)` },
            { header: 'Grade', render: (r) => <Badge variant={r.isPass ? 'success' : 'danger'}>{r.grade}</Badge> },
          ]}
        />
      </Card>
    </div>
  );
}
