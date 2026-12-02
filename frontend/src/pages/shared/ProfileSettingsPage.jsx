import { useState } from 'react';
import api, { extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Input } from '../../components/ui/FormFields';

export default function ProfileSettingsPage() {
  const { user, profile } = useAuth();
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    setSaving(true);
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      toast.success('Password updated successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Profile & Security Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          View your institutional account details and update your password.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Account Overview">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between py-2 border-b border-slate-100">
              <dt className="text-slate-500">Full Name</dt>
              <dd className="font-medium text-slate-900">{user?.name}</dd>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <dt className="text-slate-500">Email</dt>
              <dd className="font-medium text-slate-900">{user?.email}</dd>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <dt className="text-slate-500">Role</dt>
              <dd>
                <Badge variant="navy" className="uppercase">{user?.role}</Badge>
              </dd>
            </div>
            {user?.department?.name && (
              <div className="flex justify-between py-2 border-b border-slate-100">
                <dt className="text-slate-500">Department</dt>
                <dd className="font-medium text-slate-900">{user.department.name}</dd>
              </div>
            )}
            {profile?.rollNumber && (
              <div className="flex justify-between py-2 border-b border-slate-100">
                <dt className="text-slate-500">Roll Number</dt>
                <dd className="font-medium text-slate-900">{profile.rollNumber}</dd>
              </div>
            )}
            {profile?.employeeId && (
              <div className="flex justify-between py-2 border-b border-slate-100">
                <dt className="text-slate-500">Employee ID</dt>
                <dd className="font-medium text-slate-900">{profile.employeeId}</dd>
              </div>
            )}
            <div className="flex justify-between py-2">
              <dt className="text-slate-500">Account Status</dt>
              <dd>
                <Badge variant={user?.isActive ? 'success' : 'danger'}>
                  {user?.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </dd>
            </div>
          </dl>
        </Card>

        <Card title="Change Password" subtitle="Updating your password invalidates all other active sessions.">
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <Input
              label="Current Password"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <Input
              label="New Password"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Input
              label="Confirm New Password"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <Button type="submit" loading={saving}>
              Update Password
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
