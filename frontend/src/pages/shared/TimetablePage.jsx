import { useEffect, useState } from 'react';
import { Clock, Plus, Trash2 } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import { Input, Select } from '../../components/ui/FormFields';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function TimetablePage({ mode = 'admin' }) {
  const { user } = useAuth();
  const toast = useToast();
  const canEdit = mode === 'admin';

  const [slots, setSlots] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    classRef: '',
    subject: '',
    faculty: '',
    academicYear: '',
    dayOfWeek: 'Monday',
    period: 1,
    startTime: '09:00',
    endTime: '09:50',
    classroom: 'LH-101',
  });
  const [saving, setSaving] = useState(false);

  const loadTimetable = async () => {
    setLoading(true);
    try {
      const params = {};
      if (mode === 'faculty') params.my = 'true';
      if (mode === 'admin' && selectedClass) params.classRef = selectedClass;
      const res = await api.get('/timetables', { params });
      setSlots(res.data?.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canEdit) {
      Promise.all([
        api.get('/classes', { params: { limit: 100 } }),
        api.get('/subjects', { params: { limit: 100 } }),
        api.get('/faculty', { params: { limit: 100 } }),
        api.get('/academic-years', { params: { limit: 50 } }),
      ])
        .then(([cRes, sRes, fRes, ayRes]) => {
          setClasses(cRes.data?.data || []);
          setSubjects(sRes.data?.data || []);
          setFaculty(fRes.data?.data || []);
          setAcademicYears(ayRes.data?.data || []);
        })
        .catch(() => {});
    }
  }, [canEdit]);

  useEffect(() => {
    loadTimetable();
  }, [selectedClass, mode]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/timetables', form);
      toast.success('Timetable slot added');
      setModalOpen(false);
      loadTimetable();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/timetables/${id}`);
      toast.success('Slot removed');
      loadTimetable();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-blue-700" />
            Weekly Timetable
          </h1>
          <p className="text-sm text-slate-500">
            {mode === 'student'
              ? 'Your class lecture schedule.'
              : mode === 'faculty'
              ? 'Your assigned weekly teaching schedule.'
              : 'Create and manage conflict-free weekly timetables.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {canEdit && (
            <>
              <Select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)} className="w-48">
                <option value="">All Classes</option>
                {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </Select>
              <Button
                onClick={() => {
                  const currentAy = academicYears.find((y) => y.isCurrent)?._id || academicYears[0]?._id || '';
                  setForm({
                    classRef: selectedClass || classes[0]?._id || '',
                    subject: subjects[0]?._id || '',
                    faculty: faculty[0]?._id || '',
                    academicYear: currentAy,
                    dayOfWeek: 'Monday',
                    period: 1,
                    startTime: '09:00',
                    endTime: '09:50',
                    classroom: 'LH-101',
                  });
                  setModalOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                Add Slot
              </Button>
            </>
          )}
        </div>
      </div>

      {loading ? (
        <Card><p className="text-sm text-slate-500 py-8 text-center">Loading timetable...</p></Card>
      ) : slots.length === 0 ? (
        <Card><EmptyState title="No timetable slots found" description="Schedule lectures to populate the weekly timetable." /></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {DAYS.map((day) => {
            const daySlots = slots.filter((s) => s.dayOfWeek === day).sort((a, b) => a.period - b.period);
            return (
              <Card key={day} title={day} subtitle={`${daySlots.length} scheduled period(s)`}>
                {daySlots.length === 0 ? (
                  <p className="text-xs text-slate-400">No classes scheduled</p>
                ) : (
                  <div className="space-y-3">
                    {daySlots.map((slot) => (
                      <div key={slot._id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge variant="navy">P{slot.period}</Badge>
                            <span className="text-xs font-medium text-slate-500">
                              {slot.startTime} - {slot.endTime}
                            </span>
                            <Badge variant="info">{slot.classroom}</Badge>
                          </div>
                          <p className="text-sm font-semibold text-slate-900">
                            {slot.subject?.code} — {slot.subject?.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {slot.classRef?.name} · {slot.faculty?.fullName}
                          </p>
                        </div>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleDelete(slot._id)}
                            className="text-slate-400 hover:text-rose-600 p-1"
                            aria-label="Delete slot"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Timetable Slot">
        <form onSubmit={handleCreate} className="space-y-4">
          <Select label="Class" required value={form.classRef} onChange={(e) => setForm({ ...form, classRef: e.target.value })}>
            <option value="">Select Class</option>
            {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </Select>
          <Select label="Subject" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
            <option value="">Select Subject</option>
            {subjects.map((s) => <option key={s._id} value={s._id}>{s.code} — {s.name}</option>)}
          </Select>
          <Select label="Faculty" required value={form.faculty} onChange={(e) => setForm({ ...form, faculty: e.target.value })}>
            <option value="">Select Faculty</option>
            {faculty.map((f) => <option key={f._id} value={f._id}>{f.fullName} ({f.employeeId})</option>)}
          </Select>
          <Select label="Academic Year" required value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })}>
            <option value="">Select Academic Year</option>
            {academicYears.map((y) => <option key={y._id} value={y._id}>{y.name}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Day of Week" value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}>
              {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
            </Select>
            <Input label="Period (1-8)" type="number" min={1} max={8} required value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Start Time" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
            <Input label="End Time" required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
            <Input label="Classroom" required value={form.classroom} onChange={(e) => setForm({ ...form, classroom: e.target.value.toUpperCase() })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save Slot</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
