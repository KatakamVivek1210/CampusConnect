import { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';

export default function FacultySubjectsPage() {
  const toast = useToast();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/teaching-assignments', { params: { limit: 50 } })
      .then((res) => setAssignments(res.data?.data || []))
      .catch((err) => toast.error(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const columns = [
    { header: 'Subject', render: (row) => <span className="font-semibold text-slate-900">{row.subject?.name}</span> },
    { header: 'Code', render: (row) => <Badge variant="navy">{row.subject?.code}</Badge> },
    { header: 'Type', render: (row) => <span className="capitalize">{row.subject?.type}</span> },
    { header: 'Class', render: (row) => <Badge variant="info">{row.classRef?.name}</Badge> },
    { header: 'Credits / Hours', render: (row) => `${row.subject?.credits || 0} cr · ${row.weeklyHours} hrs/wk` },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Layers className="w-5 h-5 text-blue-700" />
          My Assigned Subjects
        </h1>
        <p className="text-sm text-slate-500">Subjects you are currently teaching.</p>
      </div>
      <Card>
        <DataTable columns={columns} data={assignments} loading={loading} />
      </Card>
    </div>
  );
}
