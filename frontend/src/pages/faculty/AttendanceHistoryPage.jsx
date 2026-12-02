import { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/FormFields';

export default function AttendanceHistoryPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dateKey, setDateKey] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/attendance/history', {
        params: { page, limit: 15, dateKey: dateKey || undefined, status: statusFilter || undefined },
      });
      setItems(res.data?.data || []);
      setMeta(res.data?.meta || null);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [page, dateKey, statusFilter]);

  const handleQuickEdit = async (row, nextStatus) => {
    try {
      await api.put(`/attendance/${row._id}`, { status: nextStatus });
      toast.success('Attendance updated');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const columns = [
    { header: 'Date / Period', render: (r) => `${r.dateKey} · P${r.period}` },
    {
      header: 'Student',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.student?.fullName}</p>
          <p className="text-xs text-slate-500">{r.student?.rollNumber}</p>
        </div>
      ),
    },
    { header: 'Class / Subject', render: (r) => `${r.classRef?.name} · ${r.subject?.code}` },
    {
      header: 'Status',
      render: (r) => (
        <Badge variant={r.status === 'present' ? 'success' : r.status === 'absent' ? 'danger' : 'warning'}>
          {r.status}
        </Badge>
      ),
    },
    {
      header: 'Edit',
      render: (r) => (
        <div className="flex gap-1">
          {r.status !== 'present' && (
            <Button variant="secondary" size="sm" onClick={() => handleQuickEdit(r, 'present')}>
              Mark Present
            </Button>
          )}
          {r.status !== 'absent' && (
            <Button variant="ghost" size="sm" onClick={() => handleQuickEdit(r, 'absent')}>
              Mark Absent
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-blue-700" />
          Attendance History
        </h1>
        <p className="text-sm text-slate-500">Review and update attendance records you have submitted.</p>
      </div>

      <Card>
        <div className="flex flex-wrap gap-3 mb-5">
          <Input type="date" value={dateKey} onChange={(e) => { setPage(1); setDateKey(e.target.value); }} className="w-48" />
          <Select value={statusFilter} onChange={(e) => { setPage(1); setStatusFilter(e.target.value); }} className="w-44">
            <option value="">All Statuses</option>
            <option value="present">Present</option>
            <option value="absent">Absent</option>
            <option value="on-leave">On Leave</option>
          </Select>
        </div>
        <DataTable columns={columns} data={items} loading={loading} meta={meta} onPageChange={setPage} />
      </Card>
    </div>
  );
}
