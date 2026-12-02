import { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { PageLoader } from '../../components/ui/LoadingSkeleton';

export default function StudentResultsPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/results/student/me')
      .then((res) => setData(res.data?.data || null))
      .catch((err) => toast.error(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Award className="w-5 h-5 text-blue-700" />
          My Examination Results
        </h1>
        <p className="text-sm text-slate-500">Published subject-wise grades and semester SGPA reports.</p>
      </div>

      {!data?.semesterResults?.length ? (
        <Card>
          <EmptyState
            title="No published results yet"
            description="Your examination results will appear here once approved and published by your HOD or Admin."
          />
        </Card>
      ) : (
        data.semesterResults.map((sem) => (
          <Card
            key={sem.semester}
            title={`Semester ${sem.semester} Results`}
            subtitle={`SGPA: ${sem.sgpa}`}
            action={<Badge variant={sem.status === 'PASS' ? 'success' : 'danger'}>{sem.status}</Badge>}
          >
            <DataTable
              data={sem.records}
              columns={[
                { header: 'Examination', render: (r) => `${r.examination?.title} (${r.examination?.examType})` },
                { header: 'Subject', render: (r) => `${r.subject?.code} — ${r.subject?.name}` },
                { header: 'Score', render: (r) => `${r.marksObtained} / ${r.maxMarks} (${r.percentage}%)` },
                { header: 'Grade', render: (r) => <Badge variant="navy">{r.grade}</Badge> },
                { header: 'Result', render: (r) => <Badge variant={r.isPass ? 'success' : 'danger'}>{r.isPass ? 'PASS' : 'FAIL'}</Badge> },
              ]}
            />
          </Card>
        ))
      )}
    </div>
  );
}
