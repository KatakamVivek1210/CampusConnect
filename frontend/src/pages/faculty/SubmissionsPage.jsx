import { useEffect, useState } from 'react';
import { CheckSquare, ExternalLink } from 'lucide-react';
import api, { extractErrorMessage, resolveFileUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Input, Textarea } from '../../components/ui/FormFields';

export default function SubmissionsPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [gradeTarget, setGradeTarget] = useState(null);
  const [marks, setMarks] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/assignments/submissions');
      setItems(res.data?.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleGrade = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/assignments/submissions/${gradeTarget._id}/grade`, {
        marksObtained: Number(marks),
        feedback,
      });
      toast.success('Submission graded');
      setGradeTarget(null);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { header: 'Assignment', render: (r) => `${r.assignment?.title} (${r.assignment?.subject?.code})` },
    { header: 'Student', render: (r) => `${r.student?.rollNumber} — ${r.student?.fullName}` },
    {
      header: 'Submitted',
      render: (r) => (
        <div className="flex items-center gap-2">
          <span className="text-xs">{new Date(r.submittedAt).toLocaleDateString()}</span>
          {r.isLate && <Badge variant="warning">Late</Badge>}
        </div>
      ),
    },
    {
      header: 'File',
      render: (r) => (
        <a href={resolveFileUrl(r.fileUrl)} target="_blank" rel="noreferrer" className="text-blue-700 text-xs font-medium inline-flex items-center gap-1 hover:underline">
          <ExternalLink className="w-3.5 h-3.5" />
          {r.fileName || 'View File'}
        </a>
      ),
    },
    {
      header: 'Status / Score',
      render: (r) =>
        r.status === 'graded' ? (
          <Badge variant="success">
            {r.marksObtained} / {r.assignment?.maxMarks}
          </Badge>
        ) : (
          <Badge variant="info">Pending Review</Badge>
        ),
    },
    {
      header: 'Action',
      render: (r) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setGradeTarget(r);
            setMarks(r.marksObtained ?? '');
            setFeedback(r.feedback || '');
          }}
        >
          {r.status === 'graded' ? 'Update Grade' : 'Evaluate'}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <CheckSquare className="w-5 h-5 text-blue-700" />
          Assignment Submissions
        </h1>
        <p className="text-sm text-slate-500">Review student files, track late submissions, and assign grades.</p>
      </div>
      <Card>
        <DataTable columns={columns} data={items} loading={loading} />
      </Card>

      <Modal isOpen={Boolean(gradeTarget)} onClose={() => setGradeTarget(null)} title="Evaluate Submission">
        <form onSubmit={handleGrade} className="space-y-4">
          <Input
            label={`Marks (Max ${gradeTarget?.assignment?.maxMarks || 20})`}
            type="number"
            min={0}
            max={gradeTarget?.assignment?.maxMarks || 20}
            required
            value={marks}
            onChange={(e) => setMarks(e.target.value)}
          />
          <Textarea label="Feedback" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setGradeTarget(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save Evaluation</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
