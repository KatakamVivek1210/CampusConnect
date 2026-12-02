import mongoose from 'mongoose';
import Attendance from '../models/Attendance.js';
import TeachingAssignment from '../models/TeachingAssignment.js';
import Faculty from '../models/Faculty.js';
import Student from '../models/Student.js';
import ClassModel from '../models/Class.js';
import Subject from '../models/Subject.js';
import AcademicYear from '../models/AcademicYear.js';
import Notification from '../models/Notification.js';
import { withTransaction } from '../config/db.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { buildPaginationMeta, getPaginationParams } from '../utils/pagination.js';
import { recordAuditLog } from '../utils/audit.js';
import { assertValidObjectId } from '../utils/objectId.js';

const toDateKey = (dateStr) => String(dateStr).slice(0, 10);

const getThreshold = async () => {
  const current = await AcademicYear.findOne({ isCurrent: true }).lean();
  return current?.attendanceThreshold ?? 75;
};

export const markBulkAttendance = asyncHandler(async (req, res) => {
  const { classRef, subject, date, period, records } = req.body;
  const dateKey = toDateKey(date);

  const [cls, subj] = await Promise.all([
    ClassModel.findById(classRef),
    Subject.findById(subject),
  ]);
  if (!cls) throw new ApiError(404, 'Class not found');
  if (!subj) throw new ApiError(404, 'Subject not found');
  if (String(subj.course) !== String(cls.course) || String(subj.department) !== String(cls.department)) {
    throw new ApiError(400, 'Subject does not belong to the selected Class');
  }

  let facultyProfile;
  if (req.user.role === 'faculty' || req.user.role === 'hod') {
    facultyProfile = await Faculty.findOne({ user: req.user._id });
    if (!facultyProfile) throw new ApiError(403, 'Faculty profile not found');

    const isAssigned = await TeachingAssignment.exists({
      faculty: facultyProfile._id,
      subject: subj._id,
      classRef: cls._id,
      isActive: true,
    });
    if (!isAssigned) {
      throw new ApiError(403, 'Only faculty assigned to this subject and class can mark attendance');
    }
  } else {
    // Admin fallback: verify a teaching assignment exists or pick assigned faculty
    const ta = await TeachingAssignment.findOne({ subject: subj._id, classRef: cls._id, isActive: true });
    if (!ta) throw new ApiError(400, 'No faculty is assigned to teach this subject for this class');
    facultyProfile = await Faculty.findById(ta.faculty);
  }

  const studentIds = records.map((r) => r.student);
  const validStudents = await Student.find({
    _id: { $in: studentIds },
    classRef: cls._id,
    isActive: true,
  })
    .select('_id user fullName')
    .lean();

  if (validStudents.length !== new Set(studentIds).size) {
    throw new ApiError(400, 'One or more students do not belong to this class or are inactive');
  }

  const existingDuplicate = await Attendance.findOne({
    student: { $in: studentIds },
    subject: subj._id,
    dateKey,
    period,
  }).lean();
  if (existingDuplicate) {
    throw new ApiError(409, `Attendance already marked for ${dateKey} period ${period}`);
  }

  const docs = records.map((r) => ({
    student: r.student,
    classRef: cls._id,
    subject: subj._id,
    department: cls.department,
    faculty: facultyProfile._id,
    date: new Date(`${dateKey}T00:00:00.000Z`),
    dateKey,
    period,
    status: r.status,
    remarks: r.remarks || '',
  }));

  const inserted = await Attendance.insertMany(docs);

  // Send attendance alerts to absent students
  const absentStudentIds = new Set(records.filter((r) => r.status === 'absent').map((r) => String(r.student)));
  const notifications = validStudents
    .filter((s) => absentStudentIds.has(String(s._id)))
    .map((s) => ({
      recipient: s.user,
      title: `Marked Absent: ${subj.code}`,
      message: `You were marked absent for ${subj.name} on ${dateKey} (Period ${period}).`,
      type: 'attendance',
      link: '/student/attendance',
    }));

  if (notifications.length > 0) {
    await Notification.insertMany(notifications);
  }

  await recordAuditLog({
    req,
    action: 'ATTENDANCE_MARK_BULK',
    entityType: 'Attendance',
    entityId: `${cls._id}:${subj._id}:${dateKey}:P${period}`,
    metadata: { count: inserted.length, dateKey, period },
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `Attendance recorded for ${inserted.length} students`,
    data: { count: inserted.length, dateKey, period },
  });
});

export const updateAttendanceRecord = asyncHandler(async (req, res) => {
  const record = await Attendance.findById(req.params.id);
  if (!record) throw new ApiError(404, 'Attendance record not found');

  if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac || String(record.faculty) !== String(fac._id)) {
      throw new ApiError(403, 'You can only edit attendance records you marked');
    }
  } else if (req.user.role === 'hod') {
    if (String(record.department) !== String(req.user.department)) {
      throw new ApiError(403, 'Cannot edit attendance outside your department');
    }
  }

  record.status = req.body.status;
  if (req.body.remarks !== undefined) record.remarks = req.body.remarks;
  await record.save();

  await recordAuditLog({
    req,
    action: 'ATTENDANCE_UPDATE',
    entityType: 'Attendance',
    entityId: record._id,
    metadata: { status: record.status },
  });

  return sendSuccess(res, { message: 'Attendance updated', data: record });
});

export const getAttendanceHistory = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPaginationParams(req.query);
  const filter = {};

  if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac) throw new ApiError(403, 'Faculty profile not found');
    filter.faculty = fac._id;
  } else if (req.user.role === 'hod') {
    filter.department = req.user.department;
  }

  if (req.query.classRef) filter.classRef = req.query.classRef;
  if (req.query.subject) filter.subject = req.query.subject;
  if (req.query.dateKey) filter.dateKey = toDateKey(req.query.dateKey);
  if (req.query.status) filter.status = req.query.status;

  const [items, total] = await Promise.all([
    Attendance.find(filter)
      .populate('student', 'rollNumber fullName')
      .populate('classRef', 'name')
      .populate('subject', 'name code')
      .populate('faculty', 'fullName employeeId')
      .sort({ dateKey: -1, period: -1 })
      .skip(skip)
      .limit(limit),
    Attendance.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Attendance history retrieved',
    data: items,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const getStudentAttendance = asyncHandler(async (req, res) => {
  const targetStudentId =
    req.params.id === 'me'
      ? (await Student.findOne({ user: req.user._id }).select('_id').lean())?._id
      : req.params.id;

  if (!targetStudentId) throw new ApiError(404, 'Student profile not found');

  const student = await Student.findById(targetStudentId)
    .populate('department', 'name code')
    .populate('classRef', 'name')
    .lean();
  if (!student) throw new ApiError(404, 'Student not found');

  if (req.user.role === 'student' && String(student.user) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only view your own attendance');
  }
  if (req.user.role === 'hod' && String(student.department?._id || student.department) !== String(req.user.department)) {
    throw new ApiError(403, 'Cannot view attendance outside your department');
  }
  if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac) throw new ApiError(403, 'Faculty profile not found');
    const assigned = await TeachingAssignment.exists({
      faculty: fac._id,
      classRef: student.classRef?._id || student.classRef,
      isActive: true,
    });
    if (!assigned) {
      throw new ApiError(403, 'You can only view attendance for students in your assigned classes');
    }
  }

  const threshold = await getThreshold();
  const records = await Attendance.find({ student: student._id })
    .populate('subject', 'name code')
    .sort({ dateKey: -1, period: -1 })
    .lean();

  const bySubject = new Map();
  let totalConducted = 0;
  let totalAttended = 0;

  for (const r of records) {
    totalConducted += 1;
    if (r.status === 'present') totalAttended += 1;

    const sid = String(r.subject?._id || r.subject);
    if (!bySubject.has(sid)) {
      bySubject.set(sid, {
        subjectId: sid,
        subjectName: r.subject?.name || 'Subject',
        subjectCode: r.subject?.code || '',
        total: 0,
        present: 0,
        absent: 0,
        onLeave: 0,
      });
    }
    const entry = bySubject.get(sid);
    entry.total += 1;
    if (r.status === 'present') entry.present += 1;
    else if (r.status === 'absent') entry.absent += 1;
    else entry.onLeave += 1;
  }

  const subjectSummary = Array.from(bySubject.values()).map((s) => {
    const percentage = s.total > 0 ? Number(((s.present / s.total) * 100).toFixed(2)) : 0;
    return {
      ...s,
      percentage,
      isShortage: percentage < threshold,
    };
  });

  const overallPercentage = totalConducted > 0 ? Number(((totalAttended / totalConducted) * 100).toFixed(2)) : 0;

  return sendSuccess(res, {
    message: 'Student attendance retrieved',
    data: {
      student: {
        _id: student._id,
        rollNumber: student.rollNumber,
        fullName: student.fullName,
        department: student.department,
        classRef: student.classRef,
      },
      threshold,
      overall: {
        total: totalConducted,
        attended: totalAttended,
        percentage: overallPercentage,
        isShortage: totalConducted > 0 && overallPercentage < threshold,
      },
      subjectSummary,
      recentRecords: records.slice(0, 50),
    },
  });
});

export const requestAttendanceCorrection = asyncHandler(async (req, res) => {
  const record = await Attendance.findById(req.params.id);
  if (!record) throw new ApiError(404, 'Attendance record not found');

  if (req.user.role === 'student') {
    const stu = await Student.findOne({ user: req.user._id }).lean();
    if (!stu || String(stu._id) !== String(record.student)) {
      throw new ApiError(403, 'You can only request correction for your own attendance');
    }
  } else if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac || String(fac._id) !== String(record.faculty)) {
      throw new ApiError(403, 'You can only request correction for your own marked records');
    }
  }

  if (record.correctionRequest?.status === 'pending') {
    throw new ApiError(409, 'A correction request is already pending for this record');
  }

  record.correctionRequest = {
    status: 'pending',
    requestedStatus: req.body.requestedStatus,
    reason: req.body.reason,
    requestedBy: req.user._id,
    requestedAt: new Date(),
  };
  await record.save();

  return sendSuccess(res, { message: 'Attendance correction request submitted', data: record });
});

export const listCorrectionRequests = asyncHandler(async (req, res) => {
  const filter = { 'correctionRequest.status': req.query.status || 'pending' };
  if (req.user.role === 'hod') {
    filter.department = req.user.department;
  }

  const items = await Attendance.find(filter)
    .populate('student', 'rollNumber fullName')
    .populate('subject', 'name code')
    .populate('classRef', 'name')
    .populate('correctionRequest.requestedBy', 'name role')
    .sort({ 'correctionRequest.requestedAt': -1 })
    .limit(100);

  return sendSuccess(res, { message: 'Correction requests retrieved', data: items });
});

export const reviewCorrectionRequest = asyncHandler(async (req, res) => {
  const { decision, reviewNote } = req.body;
  const record = await Attendance.findById(req.params.id).populate('student', 'user fullName');
  if (!record) throw new ApiError(404, 'Attendance record not found');

  if (req.user.role === 'hod' && String(record.department) !== String(req.user.department)) {
    throw new ApiError(403, 'Cannot review correction requests outside your department');
  }
  if (record.correctionRequest?.status !== 'pending') {
    throw new ApiError(400, 'No pending correction request on this record');
  }

  await withTransaction(async (session) => {
    record.correctionRequest.status = decision;
    record.correctionRequest.reviewedBy = req.user._id;
    record.correctionRequest.reviewedAt = new Date();
    record.correctionRequest.reviewNote = reviewNote || '';

    if (decision === 'approved' && record.correctionRequest.requestedStatus) {
      record.status = record.correctionRequest.requestedStatus;
    }
    await record.save({ session });

    if (record.student?.user) {
      await Notification.create(
        [
          {
            recipient: record.student.user,
            title: `Attendance Correction ${decision === 'approved' ? 'Approved' : 'Rejected'}`,
            message: `Your attendance record on ${record.dateKey} (Period ${record.period}) was ${decision}.`,
            type: 'approval',
            link: '/student/attendance',
          },
        ],
        { session }
      );
    }
  });

  await recordAuditLog({
    req,
    action: `ATTENDANCE_CORRECTION_${decision.toUpperCase()}`,
    entityType: 'Attendance',
    entityId: record._id,
  });

  return sendSuccess(res, { message: `Correction request ${decision}`, data: record });
});

export const getAttendanceReports = asyncHandler(async (req, res) => {
  const match = {};
  if (req.user.role === 'hod') {
    if (!req.user.department) throw new ApiError(403, 'HOD has no assigned department');
    if (req.query.department && String(req.query.department) !== String(req.user.department)) {
      throw new ApiError(403, 'Cannot access reports outside your department');
    }
    match.department = assertValidObjectId(req.user.department, 'department');
  } else if (req.query.department) {
    match.department = assertValidObjectId(req.query.department, 'department');
  }

  if (req.query.classRef) match.classRef = assertValidObjectId(req.query.classRef, 'classRef');
  if (req.query.month) {
    match.dateKey = { $regex: `^${String(req.query.month).slice(0, 7)}` };
  }

  const threshold = await getThreshold();

  const [studentStats, monthlyStats] = await Promise.all([
    Attendance.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$student',
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          onLeave: { $sum: { $cond: [{ $eq: ['$status', 'on-leave'] }, 1, 0] } },
        },
      },
      {
        $lookup: {
          from: 'students',
          localField: '_id',
          foreignField: '_id',
          as: 'studentInfo',
        },
      },
      { $unwind: '$studentInfo' },
      {
        $project: {
          studentId: '$_id',
          rollNumber: '$studentInfo.rollNumber',
          fullName: '$studentInfo.fullName',
          total: 1,
          present: 1,
          absent: 1,
          onLeave: 1,
          percentage: {
            $round: [{ $multiply: [{ $divide: ['$present', '$total'] }, 100] }, 2],
          },
        },
      },
      { $sort: { percentage: 1 } },
    ]),
    Attendance.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $substr: ['$dateKey', 0, 7] },
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
        },
      },
      {
        $project: {
          month: '$_id',
          total: 1,
          present: 1,
          percentage: {
            $round: [{ $multiply: [{ $divide: ['$present', '$total'] }, 100] }, 2],
          },
        },
      },
      { $sort: { month: 1 } },
    ]),
  ]);

  const shortageStudents = studentStats.filter((s) => s.percentage < threshold);
  const totalSessions = studentStats.reduce((a, b) => a + b.total, 0);
  const totalPresent = studentStats.reduce((a, b) => a + b.present, 0);
  const overallPercentage = totalSessions > 0 ? Number(((totalPresent / totalSessions) * 100).toFixed(2)) : 0;

  return sendSuccess(res, {
    message: 'Attendance reports retrieved',
    data: {
      threshold,
      overallPercentage,
      totalRecords: totalSessions,
      shortageCount: shortageStudents.length,
      shortageStudents,
      studentStats,
      monthlyStats,
    },
  });
});
