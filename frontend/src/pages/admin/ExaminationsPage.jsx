import { useEffect, useState } from 'react';
import { Award, CheckCircle, Plus } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/FormFields';

export default function ExaminationsPage() {
  const toast = useToast();
  const [exams, setExams] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    examType: 'internal',
    academicYear: '',
    department: '',
    course: '',
    semester: 1,
    examDate: '',
    maxMarks: 100,
    passingMarks: 40,
  });
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [eRes, dRes, cRes, ayRes] = await Promise.all([
        api.get('/examinations', { params: { limit: 50 } }),
        api.get('/departments', { params: { limit: 100 } }),
        api.get('/courses', { params: { limit: 100 } }),
        api.get('/academic-years', { params: { limit: 50 } }),
      ]);
      setExams(eRes.data?.data || []);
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
  }, []);

  const filteredCourses = courses.filter((c) => !form.department || c.department?._id === form.department);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/examinations', form);
      toast.success('Examination created');
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (exam) => {
    try {
      await api.patch(`/examinations/${exam._id}/publish`);
      toast.success(`Results published for ${exam.title}`);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const columns = [
    {
      header: 'Examination',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.title}</p>
          <p className="text-xs text-slate-500 capitalize">{r.examType} · {new Date(r.examDate).toLocaleDateString()}</p>
        </div>
      ),
    },
    { header: 'Program', render: (r) => `${r.department?.code} · ${r.course?.code} · Sem ${r.semester}` },
    { header: 'Marks Config', render: (r) => `Pass ${r.passingMarks} / Max ${r.maxMarks}` },
    {
      header: 'Status',
      render: (r) => <Badge variant={r.isPublished ? 'success' : 'warning'}>{r.isPublished ? 'Published' : 'Draft'}</Badge>,
    },
    {
      header: 'Actions',
      render: (r) =>
        !r.isPublished ? (
          <Button variant="primary" size="sm" onClick={() => handlePublish(r)}>
            <CheckCircle className="w-3.5 h-3.5" />
            Approve & Publish
          </Button>
        ) : (
          <span className="text-xs text-slate-400">Published</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-5 h-5 text-blue-700" />
            Examination Management
          </h1>
          <p className="text-sm text-slate-500">Schedule internal, practical, and semester exams and publish results.</p>
        </div>
        <Button
          onClick={() => {
            const firstDept = departments[0]?._id || '';
            const firstCourse = courses.find((c) => c.department?._id === firstDept)?._id || '';
            const currentAy = academicYears.find((y) => y.isCurrent)?._id || academicYears[0]?._id || '';
            setForm({
              title: '',
              examType: 'internal',
              academicYear: currentAy,
              department: firstDept,
              course: firstCourse,
              semester: 1,
              examDate: new Date().toISOString().slice(0, 10),
              maxMarks: 100,
              passingMarks: 40,
            });
            setModalOpen(true);
          }}
        >
          <Plus className="w-4 h-4" />
          Create Examination
        </Button>
      </div>

      <Card>
        <DataTable columns={columns} data={exams} loading={loading} />
      </Card>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Schedule Examination">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input label="Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="End Semester Exam Nov 2026" />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Type" value={form.examType} onChange={(e) => setForm({ ...form, examType: e.target.value })}>
              <option value="internal">Internal</option>
              <option value="practical">Practical</option>
              <option value="semester">Semester</option>
            </Select>
            <Input label="Exam Date" type="date" required value={form.examDate} onChange={(e) => setForm({ ...form, examDate: e.target.value })} />
          </div>
          <Select label="Academic Year" required value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })}>
            <option value="">Select Academic Year</option>
            {academicYears.map((y) => <option key={y._id} value={y._id}>{y.name}</option>)}
          </Select>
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
          <div className="grid grid-cols-3 gap-3">
            <Input label="Semester" type="number" min={1} max={12} required value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} />
            <Input label="Max Marks" type="number" min={1} required value={form.maxMarks} onChange={(e) => setForm({ ...form, maxMarks: e.target.value })} />
            <Input label="Passing Marks" type="number" min={0} required value={form.passingMarks} onChange={(e) => setForm({ ...form, passingMarks: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Create</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
