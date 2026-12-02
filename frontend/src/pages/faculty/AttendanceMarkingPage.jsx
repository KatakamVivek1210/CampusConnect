import { useEffect, useState } from 'react';
import { ClipboardCheck, CheckCheck } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { Input, Select } from '../../components/ui/FormFields';
import EmptyState from '../../components/ui/EmptyState';

export default function AttendanceMarkingPage() {
  const toast = useToast();
  const [assignments, setAssignments] = useState([]);
  const [selectedTaId, setSelectedTaId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [period, setPeriod] = useState(1);
  const [students, setStudents] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get('/teaching-assignments', { params: { limit: 50 } })
      .then((res) => {
        const list = res.data?.data || [];
        setAssignments(list);
        if (list.length > 0) setSelectedTaId(list[0]._id);
      })
      .catch((err) => toast.error(extractErrorMessage(err)));
  }, []);

  const currentTa = assignments.find((a) => a._id === selectedTaId);

  useEffect(() => {
    if (!currentTa?.classRef?._id) {
      setStudents([]);
      return;
    }
    setLoading(true);
    api
      .get('/students', { params: { classRef: currentTa.classRef._id, limit: 100 } })
      .then((res) => {
        const list = res.data?.data || [];
        setStudents(list);
        const initial = {};
        list.forEach((s) => {
          initial[s._id] = 'present';
        });
        setStatuses(initial);
      })
      .catch((err) => toast.error(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [selectedTaId]);

  const markAll = (status) => {
    const next = {};
    students.forEach((s) => {
      next[s._id] = status;
    });
    setStatuses(next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentTa || students.length === 0) return;
    setSubmitting(true);
    try {
      const records = students.map((s) => ({
        student: s._id,
        status: statuses[s._id] || 'present',
      }));
      await api.post('/attendance/bulk', {
        classRef: currentTa.classRef._id,
        subject: currentTa.subject._id,
        date,
        period: Number(period),
        records,
      });
      toast.success(`Attendance marked for ${records.length} students`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-blue-700" />
          Mark Attendance
        </h1>
        <p className="text-sm text-slate-500">Mark period-wise attendance for your assigned subjects and classes.</p>
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Assigned Class & Subject"
              required
              value={selectedTaId}
              onChange={(e) => setSelectedTaId(e.target.value)}
            >
              <option value="">Select Class & Subject</option>
              {assignments.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.classRef?.name} — {a.subject?.code} ({a.subject?.name})
                </option>
              ))}
            </Select>
            <Input label="Date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
            <Select label="Period" value={period} onChange={(e) => setPeriod(e.target.value)}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
                <option key={p} value={p}>Period {p}</option>
              ))}
            </Select>
          </div>

          {students.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="text-xs text-slate-600">
                Total Students: <strong>{students.length}</strong> · Present:{' '}
                <strong className="text-emerald-700">
                  {Object.values(statuses).filter((s) => s === 'present').length}
                </strong>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => markAll('present')}>
                  <CheckCheck className="w-3.5 h-3.5" />
                  All Present
                </Button>
                <Button variant="secondary" size="sm" onClick={() => markAll('absent')}>
                  All Absent
                </Button>
              </div>
            </div>
          )}

          {loading ? (
            <p className="text-sm text-slate-500 py-6 text-center">Loading class roster...</p>
          ) : students.length === 0 ? (
            <EmptyState title="No students in selected class" description="Select an assigned class with enrolled students." />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="px-4 py-3">Roll No</th>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((s) => (
                    <tr key={s._id}>
                      <td className="px-4 py-2.5"><Badge variant="navy">{s.rollNumber}</Badge></td>
                      <td className="px-4 py-2.5 text-sm font-medium text-slate-900">{s.fullName}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          {['present', 'absent', 'on-leave'].map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setStatuses({ ...statuses, [s._id]: st })}
                              className={`px-3 py-1 rounded-md text-xs font-medium capitalize border transition-colors ${
                                statuses[s._id] === st
                                  ? st === 'present'
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : st === 'absent'
                                    ? 'bg-rose-600 text-white border-rose-600'
                                    : 'bg-amber-500 text-white border-amber-500'
                                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {students.length > 0 && (
            <div className="flex justify-end">
              <Button type="submit" loading={submitting} size="lg">
                Submit Attendance
              </Button>
            </div>
          )}
        </form>
      </Card>
    </div>
  );
}
