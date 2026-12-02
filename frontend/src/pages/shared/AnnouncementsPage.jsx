import { useEffect, useState } from 'react';
import { Eye, Megaphone, Paperclip, Pin, Plus, Trash2 } from 'lucide-react';
import api, { extractErrorMessage, resolveFileUrl } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import { Input, Select, Textarea } from '../../components/ui/FormFields';

export default function AnnouncementsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const canCreate = ['admin', 'hod', 'faculty'].includes(user?.role);

  const [items, setItems] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    content: '',
    category: 'general',
    scope: user?.role === 'faculty' ? 'class' : user?.role === 'hod' ? 'department' : 'college',
    department: '',
    classRef: '',
    expiresAt: '',
    isPinned: false,
    isPublished: true,
  });
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const requests = [
        api.get('/announcements', { params: { limit: 50, category: categoryFilter || undefined } }),
      ];
      if (canCreate) {
        if (user?.role === 'faculty') {
          requests.push(Promise.resolve({ data: { data: [] } }));
          requests.push(
            api.get('/teaching-assignments', { params: { limit: 100 } }).then((res) => {
              const uniqueClasses = Array.from(
                new Map(
                  (res.data?.data || [])
                    .filter((t) => t.classRef)
                    .map((t) => [t.classRef._id, t.classRef])
                ).values()
              );
              return { data: { data: uniqueClasses } };
            })
          );
        } else {
          requests.push(api.get('/departments', { params: { limit: 100 } }));
          requests.push(api.get('/classes', { params: { limit: 100 } }));
        }
      }
      const [aRes, dRes, cRes] = await Promise.all(requests);
      setItems(aRes.data?.data || []);
      if (dRes) setDepartments(dRes.data?.data || []);
      if (cRes) setClasses(cRes.data?.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [categoryFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) fd.append(k, String(v));
      });
      if (file) fd.append('attachment', file);

      await api.post('/announcements', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Announcement posted');
      setModalOpen(false);
      setFile(null);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await api.post(`/announcements/${id}/read`);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleToggle = async (notice, field) => {
    try {
      await api.patch(`/announcements/${notice._id}`, { [field]: !notice[field] });
      toast.success('Announcement updated');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/announcements/${id}`);
      toast.success('Announcement deleted');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-blue-700" />
            Announcements & Notices
          </h1>
          <p className="text-sm text-slate-500">Institutional circulars, examination notices, holidays, and events.</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-44">
            <option value="">All Categories</option>
            <option value="general">General</option>
            <option value="examination">Examination</option>
            <option value="holiday">Holiday</option>
            <option value="event">Event</option>
            <option value="urgent">Urgent</option>
          </Select>
          {canCreate && (
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" />
              Post Notice
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <Card><p className="text-sm text-slate-500 py-8 text-center">Loading announcements...</p></Card>
      ) : items.length === 0 ? (
        <Card><EmptyState title="No announcements" description="There are no active announcements matching your filter." /></Card>
      ) : (
        <div className="space-y-4">
          {items.map((n) => (
            <div
              key={n._id}
              className={`bg-white rounded-xl border p-5 shadow-xs ${
                n.isPinned ? 'border-blue-300 ring-1 ring-blue-100' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {n.isPinned && <Badge variant="navy"><Pin className="w-3 h-3 mr-1" />Pinned</Badge>}
                    <Badge variant={n.category === 'urgent' ? 'danger' : n.category === 'examination' ? 'warning' : 'info'} className="capitalize">
                      {n.category}
                    </Badge>
                    <Badge variant="neutral" className="capitalize">{n.scope}</Badge>
                    {!n.isPublished && <Badge variant="warning">Draft</Badge>}
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{n.title}</h3>
                  <p className="text-sm text-slate-600 whitespace-pre-line">{n.content}</p>
                  {n.attachmentUrl && (
                    <a
                      href={resolveFileUrl(n.attachmentUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline pt-1"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      {n.attachmentName || 'Download Attachment'}
                    </a>
                  )}
                  <p className="text-xs text-slate-400 pt-1">
                    Posted by {n.createdBy?.name} ({n.createdBy?.role}) · {new Date(n.createdAt).toLocaleString()} · {n.readCount || 0} read
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!n.isReadByMe && (
                    <Button variant="secondary" size="sm" onClick={() => handleMarkRead(n._id)}>
                      <Eye className="w-3.5 h-3.5" />
                      Mark Read
                    </Button>
                  )}
                  {(user?.role === 'admin' || String(n.createdBy?._id) === String(user?._id)) && (
                    <>
                      <Button variant="ghost" size="sm" onClick={() => handleToggle(n, 'isPinned')}>
                        {n.isPinned ? 'Unpin' : 'Pin'}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleToggle(n, 'isPublished')}>
                        {n.isPublished ? 'Unpublish' : 'Publish'}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(n._id)}>
                        <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Publish Announcement">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input label="Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Textarea label="Content" required rows={4} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="general">General</option>
              <option value="examination">Examination</option>
              <option value="holiday">Holiday</option>
              <option value="event">Event</option>
              <option value="urgent">Urgent</option>
            </Select>
            <Select label="Audience Scope" value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}>
              {user?.role === 'admin' && <option value="college">College-wide</option>}
              {['admin', 'hod'].includes(user?.role) && <option value="department">Department</option>}
              <option value="class">Class-specific</option>
            </Select>
          </div>
          {form.scope === 'department' && user?.role === 'admin' && (
            <Select label="Department" required value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
              <option value="">Select Department</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          )}
          {form.scope === 'class' && (
            <Select label="Class" required value={form.classRef} onChange={(e) => setForm({ ...form, classRef: e.target.value })}>
              <option value="">Select Class</option>
              {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Input label="Expiry Date (Optional)" type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">PDF / Document Attachment</label>
              <input type="file" accept=".pdf,.doc,.docx,.png,.jpg" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-xs text-slate-600" />
            </div>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.isPinned} onChange={(e) => setForm({ ...form, isPinned: e.target.checked })} />
              Pin Notice
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} />
              Publish Immediately
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Post Notice</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
