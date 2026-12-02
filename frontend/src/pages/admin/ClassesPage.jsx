import { useEffect, useState } from 'react';
import { UserCheck, Plus, Pencil, Trash2 } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { Input, Select } from '../../components/ui/FormFields';

export default function ClassesPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    department: '',
    course: '',
    academicYear: '',
    year: 1,
    semester: 1,
    section: 'A',
    roomNumber: '',
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [clsRes, dRes, cRes, ayRes] = await Promise.all([
        api.get('/classes', { params: { page, limit: 10 } }),
        api.get('/departments', { params: { limit: 100 } }),
        api.get('/courses', { params: { limit: 100 } }),
        api.get('/academic-years', { params: { limit: 50 } }),
      ]);
      setItems(clsRes.data?.data || []);
      setMeta(clsRes.data?.meta || null);
      setDepartments(dRes.data?.data || []);
      setCourses(cRes.data?.data || []);
      setAcademicYears(ayRes.data?.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [page]);

  const filteredCourses = courses.filter((c) => !form.department || c.department?._id === form.department);

  const openCreate = () => {
    const firstDept = departments[0]?._id || '';
    const firstCourse = courses.find((c) => c.department?._id === firstDept)?._id || '';
    const currentAy = academicYears.find((y) => y.isCurrent)?._id || academicYears[0]?._id || '';
    setEditing(null);
    setForm({ name: '', department: firstDept, course: firstCourse, academicYear: currentAy, year: 1, semester: 1, section: 'A', roomNumber: '' });
    setModalOpen(true);
  };

  const openEdit = (cls) => {
    setEditing(cls);
    setForm({
      name: cls.name,
      department: cls.department?._id || '',
      course: cls.course?._id || '',
      academicYear: cls.academicYear?._id || '',
      year: cls.year,
      semester: cls.semester,
      section: cls.section,
      roomNumber: cls.roomNumber || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/classes/${editing._id}`, form);
        toast.success('Class updated');
      } else {
        await api.post('/classes', form);
        toast.success('Class created');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/classes/${deleteTarget._id}`);
      toast.success('Class deleted');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const columns = [
    { header: 'Class', render: (row) => <span className="font-semibold text-slate-900">{row.name}</span> },
    { header: 'Department / Course', render: (row) => `${row.department?.code || ''} · ${row.course?.name || ''}` },
    { header: 'Year / Sem / Sec', render: (row) => `Y${row.year} · Sem ${row.semester} · Sec ${row.section}` },
    { header: 'Academic Year', render: (row) => <Badge variant="info">{row.academicYear?.name || '—'}</Badge> },
    { header: 'Room', render: (row) => row.roomNumber || '—' },
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-2">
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
            <UserCheck className="w-5 h-5 text-blue-700" />
            Classes & Sections
          </h1>
          <p className="text-sm text-slate-500">Manage class cohorts, semesters, and sections.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" />
          Add Class
        </Button>
      </div>

      <Card>
        <DataTable columns={columns} data={items} loading={loading} meta={meta} onPageChange={setPage} />
      </Card>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Class' : 'Add Class'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Class Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="CSE-3A" />
          <Select
            label="Department"
            required
            value={form.department}
            onChange={(e) => {
              const deptId = e.target.value;
              const match = courses.find((c) => c.department?._id === deptId)?._id || '';
              setForm({ ...form, department: deptId, course: match });
            }}
          >
            <option value="">Select Department</option>
            {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
          </Select>
          <Select label="Course" required value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })}>
            <option value="">Select Course</option>
            {filteredCourses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </Select>
          <Select label="Academic Year" required value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })}>
            <option value="">Select Academic Year</option>
            {academicYears.map((y) => <option key={y._id} value={y._id}>{y.name}</option>)}
          </Select>
          <div className="grid grid-cols-4 gap-3">
            <Input label="Year" type="number" min={1} max={6} required value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} />
            <Input label="Sem" type="number" min={1} max={12} required value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} />
            <Input label="Section" required value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value.toUpperCase() })} />
            <Input label="Room" value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? 'Update' : 'Create'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Class"
        message={`Delete ${deleteTarget?.name}?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
