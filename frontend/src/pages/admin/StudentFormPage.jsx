import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/FormFields';
import { PageLoader } from '../../components/ui/LoadingSkeleton';

const INITIAL = {
  fullName: '',
  email: '',
  password: '',
  phone: '',
  dateOfBirth: '',
  gender: 'male',
  department: '',
  course: '',
  classRef: '',
  year: 1,
  semester: 1,
  section: 'A',
  admissionYear: new Date().getFullYear(),
  address: { line1: '', city: '', state: '', postalCode: '' },
  parentDetails: { fatherName: '', motherName: '', guardianName: '', guardianPhone: '', guardianEmail: '' },
};

export default function StudentFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState(INITIAL);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [dRes, cRes, clsRes] = await Promise.all([
          api.get('/departments', { params: { limit: 100 } }),
          api.get('/courses', { params: { limit: 100 } }),
          api.get('/classes', { params: { limit: 100 } }),
        ]);
        setDepartments(dRes.data?.data || []);
        setCourses(cRes.data?.data || []);
        setClasses(clsRes.data?.data || []);

        if (isEdit) {
          const sRes = await api.get(`/students/${id}`);
          const s = sRes.data?.data;
          setForm({
            fullName: s.fullName || '',
            email: s.email || '',
            password: '',
            phone: s.phone || '',
            dateOfBirth: s.dateOfBirth ? s.dateOfBirth.slice(0, 10) : '',
            gender: s.gender || 'male',
            department: s.department?._id || '',
            course: s.course?._id || '',
            classRef: s.classRef?._id || '',
            year: s.year || 1,
            semester: s.semester || 1,
            section: s.section || 'A',
            admissionYear: s.admissionYear || new Date().getFullYear(),
            address: { line1: '', city: '', state: '', postalCode: '', ...(s.address || {}) },
            parentDetails: {
              fatherName: '',
              motherName: '',
              guardianName: '',
              guardianPhone: '',
              guardianEmail: '',
              ...(s.parentDetails || {}),
            },
          });
        }
      } catch (err) {
        toast.error(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, isEdit]);

  const filteredCourses = courses.filter((c) => !form.department || c.department?._id === form.department);
  const filteredClasses = classes.filter((cl) => !form.course || cl.course?._id === form.course);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, classRef: form.classRef || null };
      if (!payload.password) delete payload.password;

      if (isEdit) {
        await api.put(`/students/${id}`, payload);
        toast.success('Student updated successfully');
      } else {
        await api.post('/students', payload);
        toast.success('Student registered successfully');
      }
      navigate('/admin/students');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <Link to="/admin/students">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-900">{isEdit ? 'Edit Student' : 'Register New Student'}</h1>
          <p className="text-sm text-slate-500">Roll number is automatically generated if omitted.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card title="Personal & Account Information">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Full Name" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            <Input label="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            {!isEdit && (
              <Input
                label="Initial Password (default Student@123)"
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            )}
            <Input label="Phone" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input label="Date of Birth" type="date" required value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
            <Select label="Gender" required value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </Select>
          </div>
        </Card>

        <Card title="Academic Assignment">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Department"
              required
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value, course: '', classRef: '' })}
            >
              <option value="">Select Department</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
            <Select
              label="Course"
              required
              value={form.course}
              onChange={(e) => setForm({ ...form, course: e.target.value, classRef: '' })}
            >
              <option value="">Select Course</option>
              {filteredCourses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
            <Select
              label="Assign Class (Optional)"
              value={form.classRef}
              onChange={(e) => {
                const cl = classes.find((x) => x._id === e.target.value);
                setForm({
                  ...form,
                  classRef: e.target.value,
                  year: cl ? cl.year : form.year,
                  semester: cl ? cl.semester : form.semester,
                  section: cl ? cl.section : form.section,
                });
              }}
            >
              <option value="">Unassigned</option>
              {filteredClasses.map((cl) => <option key={cl._id} value={cl._id}>{cl.name}</option>)}
            </Select>
            <Input label="Year" type="number" min={1} max={6} required value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} />
            <Input label="Semester" type="number" min={1} max={12} required value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} />
            <Input label="Section" required value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value.toUpperCase() })} />
            <Input label="Admission Year" type="number" required value={form.admissionYear} onChange={(e) => setForm({ ...form, admissionYear: e.target.value })} />
          </div>
        </Card>

        <Card title="Parent / Guardian & Address Details">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Father's Name" value={form.parentDetails.fatherName} onChange={(e) => setForm({ ...form, parentDetails: { ...form.parentDetails, fatherName: e.target.value } })} />
            <Input label="Mother's Name" value={form.parentDetails.motherName} onChange={(e) => setForm({ ...form, parentDetails: { ...form.parentDetails, motherName: e.target.value } })} />
            <Input label="Guardian Phone" value={form.parentDetails.guardianPhone} onChange={(e) => setForm({ ...form, parentDetails: { ...form.parentDetails, guardianPhone: e.target.value } })} />
            <Input label="Guardian Email" type="email" value={form.parentDetails.guardianEmail} onChange={(e) => setForm({ ...form, parentDetails: { ...form.parentDetails, guardianEmail: e.target.value } })} />
            <Input label="Address Line" value={form.address.line1} onChange={(e) => setForm({ ...form, address: { ...form.address, line1: e.target.value } })} />
            <Input label="City" value={form.address.city} onChange={(e) => setForm({ ...form, address: { ...form.address, city: e.target.value } })} />
            <Input label="State" value={form.address.state} onChange={(e) => setForm({ ...form, address: { ...form.address, state: e.target.value } })} />
            <Input label="Postal Code" value={form.address.postalCode} onChange={(e) => setForm({ ...form, address: { ...form.address, postalCode: e.target.value } })} />
          </div>
        </Card>

        <div className="flex justify-end gap-3">
          <Link to="/admin/students">
            <Button variant="secondary">Cancel</Button>
          </Link>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save Changes' : 'Register Student'}
          </Button>
        </div>
      </form>
    </div>
  );
}
