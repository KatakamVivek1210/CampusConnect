import { useEffect, useState } from 'react';
import { Layers, Plus, Pencil, Trash2 } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import SearchBar from '../../components/ui/SearchBar';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { Input, Select } from '../../components/ui/FormFields';

export default function SubjectsPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', department: '', course: '', semester: 1, credits: 4, type: 'theory' });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [sRes, dRes, cRes] = await Promise.all([
        api.get('/subjects', { params: { page, limit: 10, search, department: deptFilter || undefined } }),
        api.get('/departments', { params: { limit: 100 } }),
        api.get('/courses', { params: { limit: 100 } }),
      ]);
      setItems(sRes.data?.data || []);
      setMeta(sRes.data?.meta || null);
      setDepartments(dRes.data?.data || []);
      setCourses(cRes.data?.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [page, search, deptFilter]);

  const filteredCourses = courses.filter((c) => !form.department || c.department?._id === form.department);

  const openCreate = () => {
    const firstDept = departments[0]?._id || '';
    const firstCourse = courses.find((c) => c.department?._id === firstDept)?._id || '';
    setEditing(null);
    setForm({ name: '', code: '', department: firstDept, course: firstCourse, semester: 1, credits: 4, type: 'theory' });
    setModalOpen(true);
  };

  const openEdit = (subj) => {
    setEditing(subj);
    setForm({
      name: subj.name,
      code: subj.code,
      department: subj.department?._id || '',
      course: subj.course?._id || '',
      semester: subj.semester,
      credits: subj.credits,
      type: subj.type,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/subjects/${editing._id}`, form);
        toast.success('Subject updated');
      } else {
        await api.post('/subjects', form);
        toast.success('Subject created');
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
      await api.delete(`/subjects/${deleteTarget._id}`);
      toast.success('Subject deleted');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const columns = [
    { header: 'Subject', render: (row) => <span className="font-semibold text-slate-900">{row.name}</span> },
    { header: 'Code', render: (row) => <Badge variant="navy">{row.code}</Badge> },
    { header: 'Course', render: (row) => row.course?.name || '—' },
    { header: 'Semester', render: (row) => `Sem ${row.semester}` },
    { header: 'Credits / Type', render: (row) => `${row.credits} cr · ${row.type}` },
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
            <Layers className="w-5 h-5 text-blue-700" />
            Subject Management
          </h1>
          <p className="text-sm text-slate-500">Manage theory, practical, and elective subjects by semester.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" />
          Add Subject
        </Button>
      </div>

      <Card>
        <div className="flex flex-col sm:flex-row gap-3 mb-5">
          <SearchBar
            value={search}
            onChange={(val) => {
              setPage(1);
              setSearch(val);
            }}
            placeholder="Search subjects..."
            className="sm:w-72"
          />
          <Select
            value={deptFilter}
            onChange={(e) => {
              setPage(1);
              setDeptFilter(e.target.value);
            }}
            className="sm:w-56"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>{d.name}</option>
            ))}
          </Select>
        </div>
        <DataTable columns={columns} data={items} loading={loading} meta={meta} onPageChange={setPage} />
      </Card>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Subject' : 'Add Subject'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Subject Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Subject Code" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
          <Select
            label="Department"
            required
            value={form.department}
            onChange={(e) => {
              const deptId = e.target.value;
              const matchingCourse = courses.find((c) => c.department?._id === deptId)?._id || '';
              setForm({ ...form, department: deptId, course: matchingCourse });
            }}
          >
            <option value="">Select Department</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>{d.name}</option>
            ))}
          </Select>
          <Select label="Course" required value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })}>
            <option value="">Select Course</option>
            {filteredCourses.map((c) => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </Select>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Semester" type="number" min={1} max={12} required value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} />
            <Input label="Credits" type="number" min={1} max={10} required value={form.credits} onChange={(e) => setForm({ ...form, credits: e.target.value })} />
            <Select label="Type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="theory">Theory</option>
              <option value="practical">Practical</option>
              <option value="elective">Elective</option>
            </Select>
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
        title="Delete Subject"
        message={`Delete ${deleteTarget?.name}?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
