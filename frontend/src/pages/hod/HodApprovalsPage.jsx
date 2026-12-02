import { useEffect, useState } from 'react';
import { CheckSquare } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

export default function HodApprovalsPage() {
  const toast = useToast();
  const [attReqs, setAttReqs] = useState([]);
  const [marksReqs, setMarksReqs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [aRes, mRes] = await Promise.all([
        api.get('/attendance/correction-requests'),
        api.get('/marks/correction-requests'),
      ]);
      setAttReqs(aRes.data?.data || []);
      setMarksReqs(mRes.data?.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const reviewAttendance = async (id, decision) => {
    try {
      await api.patch(`/attendance/${id}/correction-review`, { decision });
      toast.success(`Attendance correction ${decision}`);
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const reviewMarks = async (id, decision) => {
    try {
      await api.patch(`/marks/${id}/correction-review`, { decision });
      toast.success(`Marks correction ${decision}`);
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <CheckSquare className="w-5 h-5 text-blue-700" />
          Pending Approval Requests
        </h1>
        <p className="text-sm text-slate-500">Review attendance and marks correction requests for your department.</p>
      </div>

      <Card title="Attendance Correction Requests">
        <DataTable
          loading={loading}
          data={attReqs}
          emptyTitle="No pending attendance requests"
          columns={[
            { header: 'Student', render: (r) => `${r.student?.rollNumber} — ${r.student?.fullName}` },
            { header: 'Subject / Date', render: (r) => `${r.subject?.code} · ${r.dateKey} P${r.period}` },
            {
              header: 'Change',
              render: (r) => (
                <span>
                  <Badge variant="danger">{r.status}</Badge> → <Badge variant="success">{r.correctionRequest?.requestedStatus}</Badge>
                </span>
              ),
            },
            { header: 'Reason', render: (r) => r.correctionRequest?.reason },
            {
              header: 'Decision',
              render: (r) => (
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => reviewAttendance(r._id, 'approved')}>Approve</Button>
                  <Button size="sm" variant="danger" onClick={() => reviewAttendance(r._id, 'rejected')}>Reject</Button>
                </div>
              ),
            },
          ]}
        />
      </Card>

      <Card title="Marks Correction Requests">
        <DataTable
          loading={loading}
          data={marksReqs}
          emptyTitle="No pending marks requests"
          columns={[
            { header: 'Exam / Subject', render: (r) => `${r.examination?.title} · ${r.subject?.code}` },
            { header: 'Student', render: (r) => `${r.student?.rollNumber} — ${r.student?.fullName}` },
            { header: 'Marks Change', render: (r) => `${r.marksObtained} → ${r.correctionRequest?.requestedMarks}` },
            { header: 'Reason', render: (r) => r.correctionRequest?.reason },
            {
              header: 'Decision',
              render: (r) => (
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => reviewMarks(r._id, 'approved')}>Approve</Button>
                  <Button size="sm" variant="danger" onClick={() => reviewMarks(r._id, 'rejected')}>Reject</Button>
                </div>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
