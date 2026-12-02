import { useEffect, useState } from 'react';
import { Download, FolderOpen, Plus, Trash2 } from 'lucide-react';
import api, { extractErrorMessage, resolveFileUrl } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Input, Select, Textarea } from '../../components/ui/FormFields';

export default function StudyMaterialsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const canUpload = ['faculty', 'hod'].includes(user?.role);

  const [materials, setMaterials] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', taId: '' });
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const reqs = [api.get('/study-materials')];
      if (canUpload) reqs.push(api.get('/teaching-assignments', { params: { limit: 50 } }));
      const [mRes, taRes] = await Promise.all(reqs);
      setMaterials(mRes.data?.data || []);
      if (taRes) {
        const list = taRes.data?.data || [];
        setAssignments(list);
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

  const handleUpload = async (e) => {
    e.preventDefault();
    const ta = assignments.find((t) => t._id === form.taId);
    if (!ta || !file) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('subject', ta.subject._id);
      fd.append('classRef', ta.classRef._id);
      fd.append('file', file);

      await api.post('/study-materials', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Study material uploaded');
      setModalOpen(false);
      setFile(null);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/study-materials/${id}`);
      toast.success('Deleted');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const columns = [
    {
      header: 'Title',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.title}</p>
          <p className="text-xs text-slate-500">{r.description || r.fileName}</p>
        </div>
      ),
    },
    { header: 'Subject', render: (r) => `${r.subject?.code} — ${r.subject?.name}` },
    { header: 'Format', render: (r) => <Badge variant="navy" className="uppercase">{r.fileType}</Badge> },
    { header: 'Uploaded By', render: (r) => r.faculty?.fullName || '—' },
    {
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-2">
          <a href={resolveFileUrl(r.fileUrl)} target="_blank" rel="noreferrer">
            <Button variant="secondary" size="sm">
              <Download className="w-3.5 h-3.5" />
              Download
            </Button>
          </a>
          {canUpload && (
            <Button variant="ghost" size="sm" onClick={() => handleDelete(r._id)}>
              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-blue-700" />
            Study Materials
          </h1>
          <p className="text-sm text-slate-500">Subject-wise lecture notes, slides, and reference documents.</p>
        </div>
        {canUpload && (
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Upload Material
          </Button>
        )}
      </div>

      <Card>
        <DataTable columns={columns} data={materials} loading={loading} />
      </Card>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Upload Study Material">
        <form onSubmit={handleUpload} className="space-y-4">
          <Select label="Subject & Class" required value={form.taId} onChange={(e) => setForm({ ...form, taId: e.target.value })}>
            <option value="">Select Subject & Class</option>
            {assignments.map((t) => (
              <option key={t._id} value={t._id}>{t.subject?.code} — {t.subject?.name} ({t.classRef?.name})</option>
            ))}
          </Select>
          <Input label="Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Textarea label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">File (PDF, PPT, DOC)</label>
            <input type="file" required accept=".pdf,.ppt,.pptx,.doc,.docx,.txt" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Upload</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
