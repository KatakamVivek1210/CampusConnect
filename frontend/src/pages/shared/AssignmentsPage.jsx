import { useEffect, useState } from 'react';
import { FileText, Paperclip, Plus, Upload } from 'lucide-react';
import api, { extractErrorMessage, resolveFileUrl } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import { Input, Select, Textarea } from '../../components/ui/FormFields';

export default function AssignmentsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const isFaculty = user?.role === 'faculty' || user?.role === 'hod';

  const [assignments, setAssignments] = useState([]);
  const [teachingTas, setTeachingTas] = useState([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', taId: '', dueDate: '', maxMarks: 20 });
  const [instrFile, setInstrFile] = useState(null);

  const [submitTarget, setSubmitTarget] = useState(null);
  const [subFile, setSubFile] = useState(null);
  const [subNotes, setSubNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const reqs = [api.get('/assignments', { params: { limit: 50 } })];
      if (isFaculty) reqs.push(api.get('/teaching-assignments', { params: { limit: 50 } }));
      const [aRes, taRes] = await Promise.all(reqs);
      setAssignments(aRes.data?.data || []);
      if (taRes) {
        const list = taRes.data?.data || [];
        setTeachingTas(list);
        if (list.length > 0 && !form.taId) setForm((f) => ({ ...f, taId: list[0]._id }));
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    const ta = teachingTas.find((t) => t._id === form.taId);
    if (!ta) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('subject', ta.subject._id);
      fd.append('classRef', ta.classRef._id);
      fd.append('dueDate', form.dueDate);
      fd.append('maxMarks', String(form.maxMarks));
      if (instrFile) fd.append('instructions', instrFile);

      await api.post('/assignments', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Assignment published');
      setCreateOpen(false);
      setInstrFile(null);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitWork = async (e) => {
    e.preventDefault();
    if (!subFile || !submitTarget) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('file', subFile);
      fd.append('notes', subNotes);
      await api.post(`/assignments/${submitTarget._id}/submit`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Assignment submitted');
      setSubmitTarget(null);
      setSubFile(null);
      setSubNotes('');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-700" />
            {isFaculty ? 'Manage Assignments' : 'My Assignments'}
          </h1>
          <p className="text-sm text-slate-500">Coursework deadlines, instructions, and submissions.</p>
        </div>
        {isFaculty && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            Create Assignment
          </Button>
        )}
      </div>

      {loading ? (
        <Card><p className="text-sm text-slate-500 py-8 text-center">Loading assignments...</p></Card>
      ) : assignments.length === 0 ? (
        <Card><EmptyState title="No assignments yet" description="Assignments for your classes will appear here." /></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {assignments.map((a) => {
            const sub = a.mySubmission;
            const overdue = new Date() > new Date(a.dueDate);
            return (
              <Card
                key={a._id}
                title={a.title}
                subtitle={`${a.subject?.code} — ${a.subject?.name} · ${a.classRef?.name}`}
                action={
                  <Badge variant={overdue ? 'danger' : 'info'}>
                    Due {new Date(a.dueDate).toLocaleDateString()}
                  </Badge>
                }
              >
                <p className="text-sm text-slate-600 mb-3">{a.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-3 border-t border-slate-100">
                  <span>Max Marks: <strong>{a.maxMarks}</strong></span>
                  {a.instructionsUrl && (
                    <a href={resolveFileUrl(a.instructionsUrl)} target="_blank" rel="noreferrer" className="text-blue-700 font-medium inline-flex items-center gap-1 hover:underline">
                      <Paperclip className="w-3.5 h-3.5" />
                      Instructions
                    </a>
                  )}
                </div>

                {user?.role === 'student' && (
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    {sub ? (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge variant={sub.status === 'graded' ? 'success' : sub.isLate ? 'warning' : 'info'}>
                            {sub.status.toUpperCase()}
                          </Badge>
                          {sub.marksObtained !== null && (
                            <span className="text-xs font-semibold text-slate-800">
                              Score: {sub.marksObtained}/{a.maxMarks}
                            </span>
                          )}
                        </div>
                        {sub.feedback && <p className="text-xs text-slate-500">Feedback: {sub.feedback}</p>}
                      </div>
                    ) : (
                      <Badge variant="warning">Pending Submission</Badge>
                    )}

                    {(!sub || sub.status !== 'graded') && (
                      <Button size="sm" onClick={() => setSubmitTarget(a)}>
                        <Upload className="w-3.5 h-3.5" />
                        {sub ? 'Resubmit' : 'Submit Work'}
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Assignment">
        <form onSubmit={handleCreate} className="space-y-4">
          <Select label="Class & Subject" required value={form.taId} onChange={(e) => setForm({ ...form, taId: e.target.value })}>
            <option value="">Select Class & Subject</option>
            {teachingTas.map((t) => (
              <option key={t._id} value={t._id}>
                {t.classRef?.name} — {t.subject?.code} ({t.subject?.name})
              </option>
            ))}
          </Select>
          <Input label="Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Textarea label="Instructions / Description" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Due Date" type="datetime-local" required value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            <Input label="Max Marks" type="number" min={1} required value={form.maxMarks} onChange={(e) => setForm({ ...form, maxMarks: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Instruction Attachment (Optional)</label>
            <input type="file" onChange={(e) => setInstrFile(e.target.files?.[0] || null)} className="text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Publish</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(submitTarget)} onClose={() => setSubmitTarget(null)} title={`Submit — ${submitTarget?.title || ''}`}>
        <form onSubmit={handleSubmitWork} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Upload File (PDF, DOC, ZIP)</label>
            <input type="file" required onChange={(e) => setSubFile(e.target.files?.[0] || null)} className="text-xs" />
          </div>
          <Textarea label="Notes (Optional)" value={subNotes} onChange={(e) => setSubNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSubmitTarget(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>Submit</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
