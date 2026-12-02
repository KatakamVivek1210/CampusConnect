import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CreditCard, Upload } from 'lucide-react';
import api, { extractErrorMessage, resolveFileUrl } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { PageLoader } from '../../components/ui/LoadingSkeleton';

export default function StudentDetailsPage({ selfMode = false }) {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();

  const [student, setStudent] = useState(null);
  const [idCard, setIdCard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const loadStudent = async () => {
    setLoading(true);
    try {
      const endpoint = selfMode ? '/students/me' : `/students/${id}`;
      const res = await api.get(endpoint);
      setStudent(res.data?.data || null);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudent();
  }, [id, selfMode]);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !student) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('photo', file);
      await api.post(`/students/${student._id}/photo`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Profile photograph updated');
      loadStudent();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const openIdCard = async () => {
    try {
      const res = await api.get(`/students/${student._id}/id-card`);
      setIdCard(res.data?.data || null);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  if (loading) return <PageLoader />;
  if (!student) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          {!selfMode && (
            <Link to={user?.role === 'hod' ? '/hod/students' : '/admin/students'}>
              <Button variant="secondary" size="sm">
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
            </Link>
          )}
          <div>
            <h1 className="text-xl font-bold text-slate-900">{student.fullName}</h1>
            <p className="text-sm text-slate-500">Roll No: {student.rollNumber}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={openIdCard}>
            <CreditCard className="w-4 h-4" />
            View ID Card
          </Button>
          {(user?.role === 'admin' || selfMode) && (
            <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Uploading...' : 'Upload Photo'}
              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </label>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card title="Student Identity">
          <div className="flex flex-col items-center text-center">
            {student.profilePhotoUrl ? (
              <img
                src={resolveFileUrl(student.profilePhotoUrl)}
                alt={student.fullName}
                className="w-28 h-28 rounded-full object-cover border-2 border-slate-200"
              />
            ) : (
              <div className="w-28 h-28 rounded-full bg-slate-900 text-white flex items-center justify-center text-2xl font-bold">
                {student.fullName?.slice(0, 2).toUpperCase()}
              </div>
            )}
            <h3 className="mt-3 font-semibold text-slate-900">{student.fullName}</h3>
            <p className="text-xs text-slate-500">{student.email}</p>
            <div className="mt-3 flex gap-2">
              <Badge variant="navy">{student.rollNumber}</Badge>
              <Badge variant={student.isActive ? 'success' : 'danger'}>
                {student.isActive ? 'Active' : 'Inactive'}
              </Badge>
            </div>
          </div>
        </Card>

        <Card title="Academic Details" className="lg:col-span-2">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div><dt className="text-xs text-slate-500">Department</dt><dd className="font-medium">{student.department?.name}</dd></div>
            <div><dt className="text-xs text-slate-500">Course</dt><dd className="font-medium">{student.course?.name}</dd></div>
            <div><dt className="text-xs text-slate-500">Class / Section</dt><dd className="font-medium">{student.classRef?.name || `Sec ${student.section}`}</dd></div>
            <div><dt className="text-xs text-slate-500">Year / Semester</dt><dd className="font-medium">Year {student.year} · Sem {student.semester}</dd></div>
            <div><dt className="text-xs text-slate-500">Admission Year</dt><dd className="font-medium">{student.admissionYear}</dd></div>
            <div><dt className="text-xs text-slate-500">Phone</dt><dd className="font-medium">{student.phone}</dd></div>
            <div><dt className="text-xs text-slate-500">Date of Birth</dt><dd className="font-medium">{student.dateOfBirth ? new Date(student.dateOfBirth).toLocaleDateString() : '—'}</dd></div>
            <div><dt className="text-xs text-slate-500">Gender</dt><dd className="font-medium capitalize">{student.gender}</dd></div>
          </dl>
        </Card>

        <Card title="Guardian & Address" className="lg:col-span-3">
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div><dt className="text-xs text-slate-500">Father's Name</dt><dd className="font-medium">{student.parentDetails?.fatherName || '—'}</dd></div>
            <div><dt className="text-xs text-slate-500">Mother's Name</dt><dd className="font-medium">{student.parentDetails?.motherName || '—'}</dd></div>
            <div><dt className="text-xs text-slate-500">Guardian Contact</dt><dd className="font-medium">{student.parentDetails?.guardianPhone || '—'}</dd></div>
            <div className="sm:col-span-3">
              <dt className="text-xs text-slate-500">Address</dt>
              <dd className="font-medium">
                {[student.address?.line1, student.address?.city, student.address?.state, student.address?.postalCode]
                  .filter(Boolean)
                  .join(', ') || '—'}
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      <Modal isOpen={Boolean(idCard)} onClose={() => setIdCard(null)} title="Institutional Student ID Card" maxWidth="max-w-md">
        {idCard && (
          <div className="border-2 border-slate-900 rounded-xl overflow-hidden bg-white">
            <div className="bg-slate-900 text-white px-5 py-3 text-center">
              <p className="text-xs uppercase tracking-widest text-blue-300">CampusConnect</p>
              <h4 className="text-sm font-bold">{idCard.institution}</h4>
            </div>
            <div className="p-5 flex items-center gap-4">
              {idCard.profilePhotoUrl ? (
                <img src={resolveFileUrl(idCard.profilePhotoUrl)} alt={idCard.fullName} className="w-20 h-24 object-cover rounded-lg border border-slate-300" />
              ) : (
                <div className="w-20 h-24 rounded-lg bg-slate-100 border border-slate-300 flex items-center justify-center text-lg font-bold text-slate-600">
                  {idCard.fullName?.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="text-xs space-y-1">
                <p className="text-sm font-bold text-slate-900">{idCard.fullName}</p>
                <p className="font-semibold text-blue-700">{idCard.rollNumber}</p>
                <p className="text-slate-600">{idCard.course} ({idCard.departmentCode})</p>
                <p className="text-slate-600">Year {idCard.year} · Sem {idCard.semester} · Sec {idCard.section}</p>
                <p className="text-slate-500">Valid Thru: {idCard.validThrough}</p>
              </div>
            </div>
            <div className="px-5 py-2 bg-slate-50 border-t border-slate-200 flex justify-between items-center text-[11px] text-slate-500">
              <span>Status: {idCard.status}</span>
              <button type="button" onClick={() => window.print()} className="text-blue-700 font-semibold hover:underline">
                Print ID Card
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
