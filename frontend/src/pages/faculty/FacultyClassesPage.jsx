import { useEffect, useState } from 'react';
import { UserCheck, Users } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';

export default function FacultyClassesPage() {
  const toast = useToast();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rosterClass, setRosterClass] = useState(null);
  const [students, setStudents] = useState([]);

  useEffect(() => {
    api
      .get('/teaching-assignments', { params: { limit: 50 } })
      .then((res) => setAssignments(res.data?.data || []))
      .catch((err) => toast.error(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const viewRoster = async (cls) => {
    setRosterClass(cls);
    try {
      const res = await api.get('/students', { params: { classRef: cls._id, limit: 100 } });
      setStudents(res.data?.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const uniqueClasses = Array.from(
    new Map(assignments.filter((a) => a.classRef).map((a) => [a.classRef._id, a])).values()
  );

  const columns = [
    { header: 'Class', render: (row) => <span className="font-semibold text-slate-900">{row.classRef?.name}</span> },
    { header: 'Year / Sem / Sec', render: (row) => `Y${row.classRef?.year} · Sem ${row.classRef?.semester} · Sec ${row.classRef?.section}` },
    { header: 'Room', render: (row) => row.classRef?.roomNumber || '—' },
    { header: 'Subject', render: (row) => <Badge variant="info">{row.subject?.code} — {row.subject?.name}</Badge> },
    {
      header: 'Actions',
      render: (row) => (
        <Button variant="secondary" size="sm" onClick={() => viewRoster(row.classRef)}>
          <Users className="w-3.5 h-3.5" />
          View Students
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-blue-700" />
          My Assigned Classes
        </h1>
        <p className="text-sm text-slate-500">Classes allocated to you and their enrolled student rosters.</p>
      </div>
      <Card>
        <DataTable columns={columns} data={uniqueClasses} loading={loading} />
      </Card>

      <Modal isOpen={Boolean(rosterClass)} onClose={() => setRosterClass(null)} title={`Student Roster — ${rosterClass?.name || ''}`} maxWidth="max-w-2xl">
        <DataTable
          columns={[
            { header: 'Roll No', render: (s) => <Badge variant="navy">{s.rollNumber}</Badge> },
            { header: 'Name', render: (s) => <span className="font-medium text-slate-900">{s.fullName}</span> },
            { header: 'Email', key: 'email' },
            { header: 'Phone', key: 'phone' },
          ]}
          data={students}
        />
      </Modal>
    </div>
  );
}
