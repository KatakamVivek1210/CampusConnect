import { useEffect, useState } from 'react';
import { CalendarDays, Plus, Pencil } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Input } from '../../components/ui/FormFields';

export default function AcademicYearsPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', startDate: '', endDate: '', isCurrent: false, attendanceThreshold: 75 });
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/academic-years', { params: { limit: 50 } });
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

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '2026-2027', startDate: '2026-07-01', endDate: '2027-05-31', isCurrent: true, attendanceThreshold: 75 });
    setModalOpen(true);
  };

  const openEdit = (ay) => {
    setEditing(ay);
    setForm({
      name: ay.name,
      startDate: ay.startDate?.slice(0, 10) || '',
      endDate: ay.endDate?.slice(0, 10) || '',
      isCurrent: ay.isCurrent,
      attendanceThreshold: ay.attendanceThreshold ?? 75,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/academic-years/${editing._id}`, form);
        toast.success('Academic year updated');
      } else {
        await api.post('/academic-years', form);
        toast.success('Academic year created');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { header: 'Academic Year', render: (row) => <span className="font-semibold text-slate-900">{row.name}</span> },
    {
      header: 'Period',
      render: (row) => `${new Date(row.startDate).toLocaleDateString()} — ${new Date(row.endDate).toLocaleDateString()}`,
    },
    { header: 'Min Attendance', render: (row) => `${row.attendanceThreshold ?? 75}%` },
    {
      header: 'Status',
      render: (row) => <Badge variant={row.isCurrent ? 'success' : 'neutral'}>{row.isCurrent ? 'Current' : 'Archived'}</Badge>,
    },
    {
      header: 'Actions',
      render: (row) => (
        <Button variant="ghost" size="sm" onClick={() => openEdit(row)}>
          <Pencil className="w-3.5 h-3.5" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-blue-700" />
            Academic Year Management
          </h1>
          <p className="text-sm text-slate-500">Configure academic sessions and attendance thresholds.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" />
          Add Academic Year
        </Button>
      </div>

      <Card>
        <DataTable columns={columns} data={items} loading={loading} />
      </Card>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Academic Year' : 'Add Academic Year'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Academic Year Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="2026-2027" />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Start Date" type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            <Input label="End Date" type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
          </div>
          <Input
            label="Attendance Shortage Threshold (%)"
            type="number"
            min={0}
            max={100}
            required
            value={form.attendanceThreshold}
            onChange={(e) => setForm({ ...form, attendanceThreshold: e.target.value })}
          />
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.isCurrent}
              onChange={(e) => setForm({ ...form, isCurrent: e.target.checked })}
              className="rounded border-slate-300"
            />
            Set as Current Academic Year
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? 'Update' : 'Create'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
