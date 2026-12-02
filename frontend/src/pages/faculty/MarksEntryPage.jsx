import { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import api, { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import DataTable from '../../components/ui/DataTable';
import Modal from '../../components/ui/Modal';

export default function MarksEntryPage() {
  const toast = useToast();
  const [exams, setExams] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [selectedTaId, setSelectedTaId] = useState('');
  const [students, setStudents] = useState([]);
  const [marksMap, setMarksMap] = useState({});
  const [existingMarks, setExistingMarks] = useState([]);
  const [saving, setSaving] = useState(false);

  const [corrTarget, setCorrTarget] = useState(null);
  const [requestedMarks, setRequestedMarks] = useState('');
  const [reason, setReason] = useState('');

  const loadMeta = async () => {
    try {
      const [eRes, taRes, mRes] = await Promise.all([
        api.get('/examinations', { params: { limit: 50 } }),
        api.get('/teaching-assignments', { params: { limit: 50 } }),
        api.get('/marks', { params: { limit: 50 } }),
      ]);
      const examList = eRes.data?.data || [];
      const taList = taRes.data?.data || [];
      setExams(examList);
      setAssignments(taList);
      setExistingMarks(mRes.data?.data || []);
      if (examList.length > 0 && !selectedExamId) setSelectedExamId(examList[0]._id);
      if (taList.length > 0 && !selectedTaId) setSelectedTaId(taList[0]._id);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  useEffect(() => {
    loadMeta();
  }, []);

  const currentTa = assignments.find((a) => a._id === selectedTaId);
  const currentExam = exams.find((e) => e._id === selectedExamId);

  useEffect(() => {
    if (!currentTa?.classRef?._id) {
      setStudents([]);
      return;
    }
    api
      .get('/students', { params: { classRef: currentTa.classRef._id, limit: 100 } })
      .then((res) => {
        const list = res.data?.data || [];
        setStudents(list);
        const init = {};
        list.forEach((s) => {
          init[s._id] = '';
        });
        setMarksMap(init);
      })
      .catch((err) => toast.error(extractErrorMessage(err)));
  }, [selectedTaId]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!currentExam || !currentTa) return;
    const entries = students
      .filter((s) => marksMap[s._id] !== '' && marksMap[s._id] !== undefined)
      .map((s) => ({ student: s._id, marksObtained: Number(marksMap[s._id]) }));

    if (entries.length === 0) {
      toast.error('Enter marks for at least one student');
      return;
    }

    setSaving(true);
    try {
      await api.post('/marks/bulk', {
        examination: currentExam._id,
        subject: currentTa.subject._id,
        classRef: currentTa.classRef._id,
        entries,
      });
      toast.success('Marks uploaded successfully');
      loadMeta();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const submitCorrection = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/marks/${corrTarget._id}/correction-request`, {
        requestedMarks: Number(requestedMarks),
        reason,
      });
      toast.success('Marks correction request submitted');
      setCorrTarget(null);
      setRequestedMarks('');
      setReason('');
      loadMeta();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Award className="w-5 h-5 text-blue-700" />
          Marks Entry
        </h1>
        <p className="text-sm text-slate-500">Enter examination marks for your assigned subjects before result publication.</p>
      </div>

      <Card title="Upload Student Marks">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Examination" required value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)}>
              <option value="">Select Examination</option>
              {exams.map((ex) => (
                <option key={ex._id} value={ex._id}>
                  {ex.title} ({ex.examType} · Max {ex.maxMarks}) {ex.isPublished ? '[Published]' : ''}
                </option>
              ))}
            </Select>
            <Select label="Assigned Class & Subject" required value={selectedTaId} onChange={(e) => setSelectedTaId(e.target.value)}>
              <option value="">Select Class & Subject</option>
              {assignments.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.classRef?.name} — {a.subject?.code} ({a.subject?.name})
                </option>
              ))}
            </Select>
          </div>

          {students.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="px-4 py-3">Roll No</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Marks (Max {currentExam?.maxMarks || 100})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((s) => (
                    <tr key={s._id}>
                      <td className="px-4 py-2.5"><Badge variant="navy">{s.rollNumber}</Badge></td>
                      <td className="px-4 py-2.5 text-sm font-medium text-slate-900">{s.fullName}</td>
                      <td className="px-4 py-2.5 w-48">
                        <input
                          type="number"
                          min={0}
                          max={currentExam?.maxMarks || 100}
                          step="0.5"
                          value={marksMap[s._id] ?? ''}
                          onChange={(e) => setMarksMap({ ...marksMap, [s._id]: e.target.value })}
                          placeholder="0"
                          className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {students.length > 0 && (
            <div className="flex justify-end">
              <Button type="submit" loading={saving} disabled={currentExam?.isPublished}>
                Save Marks
              </Button>
            </div>
          )}
        </form>
      </Card>

      <Card title="Submitted Marks & Correction Requests">
        <DataTable
          data={existingMarks}
          columns={[
            { header: 'Exam', render: (r) => r.examination?.title },
            { header: 'Student', render: (r) => `${r.student?.rollNumber} — ${r.student?.fullName}` },
            { header: 'Subject', render: (r) => r.subject?.code },
            { header: 'Marks', render: (r) => `${r.marksObtained} / ${r.maxMarks}` },
            { header: 'Grade', render: (r) => <Badge variant={r.isPass ? 'success' : 'danger'}>{r.grade}</Badge> },
            {
              header: 'Actions',
              render: (r) =>
                r.correctionRequest?.status && r.correctionRequest.status !== 'none' ? (
                  <Badge variant="info">Corr: {r.correctionRequest.status}</Badge>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setCorrTarget(r);
                      setRequestedMarks(String(r.marksObtained));
                    }}
                  >
                    Request Correction
                  </Button>
                ),
            },
          ]}
        />
      </Card>

      <Modal isOpen={Boolean(corrTarget)} onClose={() => setCorrTarget(null)} title="Request Marks Correction">
        <form onSubmit={submitCorrection} className="space-y-4">
          <Input
            label={`Corrected Marks (Max ${corrTarget?.maxMarks || 100})`}
            type="number"
            min={0}
            max={corrTarget?.maxMarks || 100}
            required
            value={requestedMarks}
            onChange={(e) => setRequestedMarks(e.target.value)}
          />
          <Textarea label="Justification" required minLength={5} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCorrTarget(null)}>Cancel</Button>
            <Button type="submit">Submit Correction</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
