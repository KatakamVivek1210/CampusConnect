import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Eye, GraduationCap, Pencil, Plus, Upload } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import SearchBar from '../../components/ui/SearchBar';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Select } from '../../components/ui/FormFields';

export default function StudentsListPage({ hodMode = false }) {
  const toast = useToast();
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [year, setYear] = useState('');
  const [semester, setSemester] = useState('');
  const [section, setSection] = useState('');
  const [page, setPage] = useState(1);

  const [importOpen, setImportOpen] = useState(false);
  const [csvFile, setCsvFile] = useState(null);
  const [importing, setImporting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [sRes, dRes] = await Promise.all([
        api.get('/students', {
          params: {
            page,
            limit: 10,
            search,
            department: department || undefined,
            year: year || undefined,
            semester: semester || undefined,
            section: section || undefined,
          },
        }),
        api.get('/departments', { params: { limit: 100 } }),
      ]);
      setStudents(sRes.data?.data || []);
      setMeta(sRes.data?.meta || null);
      setDepartments(dRes.data?.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [page, search, department, year, semester, section]);

  const handleToggleStatus = async (student) => {
    try {
      await api.patch(`/students/${student._id}/status`, { isActive: !student.isActive });
      toast.success(`Student ${student.isActive ? 'deactivated' : 'activated'}`);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleExport = async () => {
    try {
      const res = await api.get('/students/export', {
        params: { department: department || undefined, year: year || undefined, semester: semester || undefined },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'campusconnect-students.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleImport = async (e) => {
    e.preventDefault();
    if (!csvFile) return;
    setImporting(true);
    try {
      const formData = new FormData();
      formData.append('file', csvFile);
      const res = await api.post('/students/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data?.message || 'Import complete');
      setImportOpen(false);
      setCsvFile(null);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setImporting(false);
    }
  };

  const basePath = hodMode ? '/hod/students' : '/admin/students';

  const columns = [
    {
      header: 'Student',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.fullName}</p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    { header: 'Roll No.', render: (row) => <Badge variant="navy">{row.rollNumber}</Badge> },
    {
      header: 'Program',
      render: (row) => (
        <div>
          <p className="text-slate-900">{row.department?.code} · {row.course?.code}</p>
          <p className="text-xs text-slate-500">Year {row.year} · Sem {row.semester} · Sec {row.section}</p>
        </div>
      ),
    },
    {
      header: 'Status',
      render: (row) => <Badge variant={row.isActive ? 'success' : 'danger'}>{row.isActive ? 'Active' : 'Inactive'}</Badge>,
    },
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Link to={`${basePath}/${row._id}`}>
            <Button variant="ghost" size="sm" title="View Details">
              <Eye className="w-3.5 h-3.5" />
            </Button>
          </Link>
          {!hodMode && (
            <>
              <Link to={`/admin/students/${row._id}/edit`}>
                <Button variant="ghost" size="sm" title="Edit">
                  <Pencil className="w-3.5 h-3.5" />
                </Button>
              </Link>
              <Button variant="secondary" size="sm" onClick={() => handleToggleStatus(row)}>
                {row.isActive ? 'Deactivate' : 'Activate'}
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-blue-700" />
            {hodMode ? 'Department Students' : 'Student Management'}
          </h1>
          <p className="text-sm text-slate-500">Search, filter, import/export, and manage student records.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={handleExport}>
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
          {!hodMode && (
            <>
              <Button variant="secondary" onClick={() => setImportOpen(true)}>
                <Upload className="w-4 h-4" />
                Import CSV
              </Button>
              <Link to="/admin/students/new">
                <Button>
                  <Plus className="w-4 h-4" />
                  Add Student
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>

      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
          <SearchBar
            value={search}
            onChange={(val) => {
              setPage(1);
              setSearch(val);
            }}
            placeholder="Search name, roll no, email..."
            className="lg:col-span-2"
          />
          {!hodMode && (
            <Select
              value={department}
              onChange={(e) => {
                setPage(1);
                setDepartment(e.target.value);
              }}
            >
              <option value="">All Departments</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          )}
          <Select
            value={year}
            onChange={(e) => {
              setPage(1);
              setYear(e.target.value);
            }}
          >
            <option value="">All Years</option>
            {[1, 2, 3, 4].map((y) => <option key={y} value={y}>Year {y}</option>)}
          </Select>
          <Select
            value={semester}
            onChange={(e) => {
              setPage(1);
              setSemester(e.target.value);
            }}
          >
            <option value="">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Semester {s}</option>)}
          </Select>
          <Select
            value={section}
            onChange={(e) => {
              setPage(1);
              setSection(e.target.value);
            }}
          >
            <option value="">All Sections</option>
            {['A', 'B', 'C', 'D'].map((sec) => <option key={sec} value={sec}>Section {sec}</option>)}
          </Select>
        </div>

        <DataTable columns={columns} data={students} loading={loading} meta={meta} onPageChange={setPage} />
      </Card>

      <Modal isOpen={importOpen} onClose={() => setImportOpen(false)} title="Import Students from CSV">
        <form onSubmit={handleImport} className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Required CSV columns: <code>FullName, Email, Phone, Gender, DepartmentCode, CourseCode, Year, Semester, Section, AdmissionYear</code>
          </p>
          <input
            type="file"
            accept=".csv,text/csv"
            required
            onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
            className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setImportOpen(false)}>Cancel</Button>
            <Button type="submit" loading={importing}>Import CSV</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
