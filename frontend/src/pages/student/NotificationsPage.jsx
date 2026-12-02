import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';

export default function NotificationsPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications', { params: { limit: 50 } });
      setItems(res.data?.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const markOne = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const markAll = async () => {
    try {
      await api.patch('/notifications/read-all');
      toast.success('All notifications marked read');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Bell className="w-5 h-5 text-blue-700" />
            Notifications
          </h1>
          <p className="text-sm text-slate-500">Attendance alerts, exam publications, and academic updates.</p>
        </div>
        {items.some((n) => !n.isRead) && (
          <Button variant="secondary" size="sm" onClick={markAll}>
            <CheckCheck className="w-4 h-4" />
            Mark All Read
          </Button>
        )}
      </div>

      <Card>
        {loading ? (
          <p className="text-sm text-slate-500 py-8 text-center">Loading notifications...</p>
        ) : items.length === 0 ? (
          <EmptyState title="You're all caught up" description="No notifications at the moment." />
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((n) => (
              <div
                key={n._id}
                className={`py-4 flex items-start justify-between gap-4 ${n.isRead ? 'opacity-70' : ''}`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant={n.isRead ? 'neutral' : 'info'} className="capitalize">{n.type}</Badge>
                    <h4 className="text-sm font-semibold text-slate-900">{n.title}</h4>
                  </div>
                  <p className="text-sm text-slate-600 mt-1">{n.message}</p>
                  <p className="text-xs text-slate-400 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
                {!n.isRead && (
                  <Button variant="ghost" size="sm" onClick={() => markOne(n._id)}>
                    Mark Read
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
