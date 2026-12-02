import { useEffect, useState } from 'react';
import { Users, Plus, Pencil } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import SearchBar from '../../components/ui/SearchBar';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/FormFields';

export default function FacultyManagementPage({ hodMode = false }) {
  const { user } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    gender: 'male',
    designation: 'Assistant Professor',
    qualification: '',
    specialization: '',
    department: '',
  });
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [fRes, dRes] = await Promise.all([
        api.get('/faculty', { params: { page, limit: 10, search, department: deptFilter || undefined } }),
        api.get('/departments', { params: { limit: 100 } }),
      ]);
      setItems(fRes.data?.data || []);
      setMeta(fRes.data?.meta || null);
      setDepartments(dRes.data?.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [page, search, deptFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      fullName: '',
      email: '',
      password: '',
      phone: '',
      gender: 'male',
      designation: 'Assistant Professor',
      qualification: '',
      specialization: '',
      department: hodMode ? user?.department?._id || user?.department || '' : departments[0]?._id || '',
    });
    setModalOpen(true);
  };

  const openEdit = (fac) => {
    setEditing(fac);
    setForm({
      fullName: fac.fullName,
      email: fac.email,
      password: '',
      phone: fac.phone,
      gender: fac.gender,
      designation: fac.designation,
      qualification: fac.qualification || '',
      specialization: fac.specialization || '',
      department: fac.department?._id || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.password) delete payload.password;
      if (editing) {
        await api.put(`/faculty/${editing._id}`, payload);
        toast.success('Faculty updated');
      } else {
        await api.post('/faculty', payload);
        toast.success('Faculty registered');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (fac) => {
    try {
      await api.patch(`/faculty/${fac._id}/status`, { isActive: !fac.isActive });
      toast.success(`Faculty ${fac.isActive ? 'deactivated' : 'activated'}`);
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
          <p className="font-semibold text-slate-900">{row.fullName}</p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    { header: 'Employee ID', render: (row) => <Badge variant="navy">{row.employeeId}</Badge> },
    {
      header: 'Department / Role',
      render: (row) => (
        <div>
          <p className="text-slate-900">{row.department?.name}</p>
          <p className="text-xs text-slate-500">{row.designation}</p>
        </div>
      ),
    },
    {
      header: 'Status',
      render: (row) => <Badge variant={row.isActive ? 'success' : 'danger'}>{row.isActive ? 'Active' : 'Inactive'}</Badge>,
    },
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => openEdit(row)}>
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleToggle(row)}>
            {row.isActive ? 'Deactivate' : 'Activate'}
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
            <Users className="w-5 h-5 text-blue-700" />
            {hodMode ? 'Department Faculty' : 'Faculty Management'}
          </h1>
          <p className="text-sm text-slate-500">Register and manage teaching faculty accounts.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" />
          Register Faculty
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
            placeholder="Search name, employee ID..."
            className="sm:w-72"
          />
          {!hodMode && (
            <Select
              value={deptFilter}
              onChange={(e) => {
                setPage(1);
                setDeptFilter(e.target.value);
              }}
              className="sm:w-56"
            >
              <option value="">All Departments</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          )}
        </div>
        <DataTable columns={columns} data={items} loading={loading} meta={meta} onPageChange={setPage} />
      </Card>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Faculty' : 'Register Faculty'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Full Name" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          <Input label="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          {!editing && (
            <Input label="Initial Password (default Faculty@123)" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          )}
          <div className="grid grid-cols-2 gap-3">
            <Input label="Phone" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Select label="Gender" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </Select>
          </div>
          <Select label="Department" required disabled={hodMode} value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
            <option value="">Select Department</option>
            {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Designation" required value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
            <Input label="Qualification" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} />
          </div>
          <Input label="Specialization" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? 'Save' : 'Register'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
