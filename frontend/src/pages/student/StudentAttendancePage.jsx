import { useEffect, useState } from 'react';
import { AlertTriangle, ClipboardCheck } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card, StatCard } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Select, Textarea } from '../../components/ui/FormFields';

export default function StudentAttendancePage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [corrTarget, setCorrTarget] = useState(null);
  const [requestedStatus, setRequestedStatus] = useState('present');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAttendance = async () => {
    setLoading(true);
    try {
      const res = await api.get('/attendance/student/me');
      setData(res.data?.data || null);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAttendance();
  }, []);

  const handleRequestCorrection = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post(`/attendance/${corrTarget._id}/correction-request`, { requestedStatus, reason });
      toast.success('Correction request submitted to HOD');
      setCorrTarget(null);
      setReason('');
      loadAttendance();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-blue-700" />
          My Attendance
        </h1>
        <p className="text-sm text-slate-500">Subject-wise attendance percentage and session log.</p>
      </div>

      {data && (
        <>
          {data.overall.isShortage && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-3 text-rose-900 text-sm">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>
                <strong>Attendance Shortage Alert:</strong> Your overall attendance ({data.overall.percentage}%) is below the required {data.threshold}%.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title="Overall Attendance" value={`${data.overall.percentage}%`} accent={data.overall.isShortage ? 'rose' : 'emerald'} />
            <StatCard title="Classes Attended" value={data.overall.attended} accent="blue" />
            <StatCard title="Total Conducted" value={data.overall.total} accent="navy" />
          </div>

          <Card title="Subject-wise Breakdown">
            <DataTable
              loading={loading}
              data={data.subjectSummary || []}
              rowKey={(r) => r.subjectId}
              columns={[
                { header: 'Subject', render: (r) => <span className="font-semibold text-slate-900">{r.subjectCode} — {r.subjectName}</span> },
                { header: 'Present / Total', render: (r) => `${r.present} / ${r.total}` },
                { header: 'Absent / Leave', render: (r) => `${r.absent} absent · ${r.onLeave} leave` },
                {
                  header: 'Percentage',
                  render: (r) => <Badge variant={r.isShortage ? 'danger' : 'success'}>{r.percentage}%</Badge>,
                },
              ]}
            />
          </Card>

          <Card title="Recent Attendance Sessions">
            <DataTable
              loading={loading}
              data={data.recentRecords || []}
              columns={[
                { header: 'Date / Period', render: (r) => `${r.dateKey} · P${r.period}` },
                { header: 'Subject', render: (r) => `${r.subject?.code} — ${r.subject?.name}` },
                {
                  header: 'Status',
                  render: (r) => <Badge variant={r.status === 'present' ? 'success' : r.status === 'absent' ? 'danger' : 'warning'}>{r.status}</Badge>,
                },
                {
                  header: 'Correction',
                  render: (r) =>
                    r.correctionRequest?.status && r.correctionRequest.status !== 'none' ? (
                      <Badge variant="info">Request: {r.correctionRequest.status}</Badge>
                    ) : r.status !== 'present' ? (
                      <Button variant="secondary" size="sm" onClick={() => setCorrTarget(r)}>
                        Request Correction
                      </Button>
                    ) : (
                      '—'
                    ),
                },
              ]}
            />
          </Card>
        </>
      )}

      <Modal isOpen={Boolean(corrTarget)} onClose={() => setCorrTarget(null)} title="Request Attendance Correction">
        <form onSubmit={handleRequestCorrection} className="space-y-4">
          <Select label="Requested Status" value={requestedStatus} onChange={(e) => setRequestedStatus(e.target.value)}>
            <option value="present">Present</option>
            <option value="on-leave">On Leave</option>
          </Select>
          <Textarea
            label="Reason / Evidence"
            required
            minLength={5}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain why this record should be corrected..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCorrTarget(null)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Submit Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
