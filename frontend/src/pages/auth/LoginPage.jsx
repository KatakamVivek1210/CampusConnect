import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { GraduationCap, Lock, Mail } from 'lucide-react';
import { ROLE_HOME, useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage } from '../../api/client';
import Button from '../../components/ui/Button';

export default function LoginPage() {
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (user) {
    return <Navigate to={ROLE_HOME[user.role] || '/'} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = await login(email, password);
      toast.success(`Welcome back, ${loggedUser.name}`);
      navigate(ROLE_HOME[loggedUser.role] || '/', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid credentials'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center mx-auto shadow-sm">
          <GraduationCap className="w-6 h-6" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-slate-900 tracking-tight">CampusConnect</h1>
        <p className="mt-1 text-sm text-slate-500">Sign in to your institutional portal</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm rounded-xl border border-slate-200 sm:px-8">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Institutional Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@campusconnect.edu"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-700">Password</label>
                <Link to="/forgot-password" className="text-xs font-medium text-blue-700 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <Button type="submit" loading={submitting} className="w-full" size="lg">
              Sign In
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500">
            <p className="font-medium text-slate-700 mb-1.5">Seeded Demo Accounts (Dev/Test):</p>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@campusconnect.edu');
                  setPassword('Admin@1234');
                }}
                className="text-left px-2 py-1 rounded bg-slate-50 hover:bg-slate-100 border border-slate-200"
              >
                <span className="font-semibold text-slate-800">Admin:</span> admin@...
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('hod.cse@campusconnect.edu');
                  setPassword('Hod@12345');
                }}
                className="text-left px-2 py-1 rounded bg-slate-50 hover:bg-slate-100 border border-slate-200"
              >
                <span className="font-semibold text-slate-800">HOD (CSE):</span> hod.cse@...
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('faculty1@campusconnect.edu');
                  setPassword('Faculty@123');
                }}
                className="text-left px-2 py-1 rounded bg-slate-50 hover:bg-slate-100 border border-slate-200"
              >
                <span className="font-semibold text-slate-800">Faculty:</span> faculty1@...
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('student1@campusconnect.edu');
                  setPassword('Student@123');
                }}
                className="text-left px-2 py-1 rounded bg-slate-50 hover:bg-slate-100 border border-slate-200"
              >
                <span className="font-semibold text-slate-800">Student:</span> student1@...
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
