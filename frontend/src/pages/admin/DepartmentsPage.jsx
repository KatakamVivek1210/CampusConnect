import { useEffect, useState } from 'react';
import { Building2, Plus, Pencil, Trash2, UserCheck } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import SearchBar from '../../components/ui/SearchBar';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { Input, Select, Textarea } from '../../components/ui/FormFields';

export default function DepartmentsPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', description: '' });
  const [saving, setSaving] = useState(false);

  const [hodModal, setHodModal] = useState(null);
  const [facultyUsers, setFacultyUsers] = useState([]);
  const [selectedHodId, setSelectedHodId] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/departments', { params: { page, limit: 10, search } });
      setItems(res.data?.data || []);
      setMeta(res.data?.meta || null);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [page, search]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', code: '', description: '' });
    setModalOpen(true);
  };

  const openEdit = (dept) => {
    setEditing(dept);
    setForm({ name: dept.name, code: dept.code, description: dept.description || '' });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/departments/${editing._id}`, form);
        toast.success('Department updated');
      } else {
        await api.post('/departments', form);
        toast.success('Department created');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openAssignHod = async (dept) => {
    setHodModal(dept);
    setSelectedHodId(dept.hod?._id || '');
    try {
      const res = await api.get('/users', { params: { department: dept._id, limit: 100 } });
      const candidates = (res.data?.data || []).filter((u) => ['faculty', 'hod'].includes(u.role));
      setFacultyUsers(candidates);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleAssignHod = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/departments/${hodModal._id}/hod`, { userId: selectedHodId || null });
      toast.success('Department HOD updated');
      setHodModal(null);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/departments/${deleteTarget._id}`);
      toast.success('Department deleted');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const columns = [
    {
      header: 'Department',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500 line-clamp-1">{row.description || '—'}</p>
        </div>
      ),
    },
    { header: 'Code', render: (row) => <Badge variant="navy">{row.code}</Badge> },
    {
      header: 'Head of Department',
      render: (row) =>
        row.hod ? (
          <div>
            <p className="font-medium text-slate-900">{row.hod.name}</p>
            <p className="text-xs text-slate-500">{row.hod.email}</p>
          </div>
        ) : (
          <Badge variant="warning">Unassigned</Badge>
        ),
    },
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => openAssignHod(row)}>
            <UserCheck className="w-3.5 h-3.5" />
            Assign HOD
          </Button>
          <Button variant="ghost" size="sm" onClick={() => openEdit(row)}>
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(row)}>
            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-700" />
            Department Management
          </h1>
          <p className="text-sm text-slate-500">Create academic departments and assign HODs.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" />
          Add Department
        </Button>
      </div>

      <Card>
        <div className="mb-5">
          <SearchBar
            value={search}
            onChange={(val) => {
              setPage(1);
              setSearch(val);
            }}
            placeholder="Search departments..."
            className="sm:w-72"
          />
        </div>
        <DataTable columns={columns} data={items} loading={loading} meta={meta} onPageChange={setPage} />
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Department' : 'Create Department'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Department Name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g., Computer Science & Engineering"
          />
          <Input
            label="Code"
            required
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            placeholder="e.g., CSE"
          />
          <Textarea
            label="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(hodModal)}
        onClose={() => setHodModal(null)}
        title={`Assign HOD — ${hodModal?.name || ''}`}
      >
        <form onSubmit={handleAssignHod} className="space-y-4">
          <Select
            label="Select Department Faculty Member"
            value={selectedHodId}
            onChange={(e) => setSelectedHodId(e.target.value)}
          >
            <option value="">-- Unassign HOD --</option>
            {facultyUsers.map((u) => (
              <option key={u._id} value={u._id}>
                {u.name} ({u.email})
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setHodModal(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Assignment
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Department"
        message={`Are you sure you want to delete ${deleteTarget?.name}?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
