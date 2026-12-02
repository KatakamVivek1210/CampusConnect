import { useEffect, useState } from 'react';
import { ClipboardCheck, Plus, Trash2 } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/FormFields';

export default function TeachingAssignmentsPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [classes, setClasses] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ faculty: '', subject: '', classRef: '', academicYear: '', weeklyHours: 4 });
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [taRes, fRes, sRes, cRes, ayRes] = await Promise.all([
        api.get('/teaching-assignments', { params: { limit: 50 } }),
        api.get('/faculty', { params: { limit: 100 } }),
        api.get('/subjects', { params: { limit: 100 } }),
        api.get('/classes', { params: { limit: 100 } }),
        api.get('/academic-years', { params: { limit: 50 } }),
      ]);
      setItems(taRes.data?.data || []);
      setFaculty(fRes.data?.data || []);
      setSubjects(sRes.data?.data || []);
      setClasses(cRes.data?.data || []);
      setAcademicYears(ayRes.data?.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/teaching-assignments', form);
      toast.success('Faculty assigned to subject and class');
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/teaching-assignments/${id}`);
      toast.success('Allocation removed');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const columns = [
    {
      header: 'Faculty',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.faculty?.fullName}</p>
          <p className="text-xs text-slate-500">{row.faculty?.employeeId}</p>
        </div>
      ),
    },
    {
      header: 'Subject',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.subject?.name}</p>
          <p className="text-xs text-slate-500">{row.subject?.code} · Sem {row.subject?.semester}</p>
        </div>
      ),
    },
    { header: 'Class', render: (row) => <Badge variant="info">{row.classRef?.name}</Badge> },
    { header: 'Weekly Hours', render: (row) => `${row.weeklyHours} hrs/wk` },
    { header: 'Academic Year', render: (row) => row.academicYear?.name || '—' },
    {
      header: 'Actions',
      render: (row) => (
        <Button variant="ghost" size="sm" onClick={() => handleDelete(row._id)}>
          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-blue-700" />
            Teaching Assignments
          </h1>
          <p className="text-sm text-slate-500">Allocate faculty members to subjects and classes.</p>
        </div>
        <Button
          onClick={() => {
            const currentAy = academicYears.find((y) => y.isCurrent)?._id || academicYears[0]?._id || '';
            setForm({ faculty: '', subject: '', classRef: '', academicYear: currentAy, weeklyHours: 4 });
            setModalOpen(true);
          }}
        >
          <Plus className="w-4 h-4" />
          Allocate Faculty
        </Button>
      </div>

      <Card>
        <DataTable columns={columns} data={items} loading={loading} />
      </Card>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Assign Faculty to Subject & Class">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select label="Faculty" required value={form.faculty} onChange={(e) => setForm({ ...form, faculty: e.target.value })}>
            <option value="">Select Faculty</option>
            {faculty.map((f) => <option key={f._id} value={f._id}>{f.fullName} ({f.employeeId})</option>)}
          </Select>
          <Select label="Class" required value={form.classRef} onChange={(e) => setForm({ ...form, classRef: e.target.value })}>
            <option value="">Select Class</option>
            {classes.map((c) => <option key={c._id} value={c._id}>{c.name} (Sem {c.semester})</option>)}
          </Select>
          <Select label="Subject" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
            <option value="">Select Subject</option>
            {subjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.code} · Sem {s.semester})</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Academic Year" required value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })}>
              <option value="">Select Year</option>
              {academicYears.map((y) => <option key={y._id} value={y._id}>{y.name}</option>)}
            </Select>
            <Input label="Weekly Hours" type="number" min={1} max={20} required value={form.weeklyHours} onChange={(e) => setForm({ ...form, weeklyHours: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Assign</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
