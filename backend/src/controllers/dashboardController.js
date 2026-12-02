import mongoose from 'mongoose';
import Student from '../models/Student.js';
import Faculty from '../models/Faculty.js';
import Department from '../models/Department.js';
import Subject from '../models/Subject.js';
import Attendance from '../models/Attendance.js';
import Announcement from '../models/Announcement.js';
import Marks from '../models/Marks.js';
import Examination from '../models/Examination.js';
import Timetable from '../models/Timetable.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import TeachingAssignment from '../models/TeachingAssignment.js';
import AcademicYear from '../models/AcademicYear.js';
import { asyncHandler, ApiError } from '../middleware/errorHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const getTodayName = () => WEEKDAYS[new Date().getDay()];

export const getDashboardSummary = asyncHandler(async (req, res) => {
  const role = req.user.role;
  const currentAy = await AcademicYear.findOne({ isCurrent: true }).lean();
  const threshold = currentAy?.attendanceThreshold ?? 75;

  if (role === 'admin') {
    const [
      totalStudents,
      totalFaculty,
      totalDepartments,
      totalSubjects,
      recentAdmissions,
      recentAnnouncements,
      deptDistribution,
      attendanceMonthly,
      attendanceTotals,
      examPerformance,
    ] = await Promise.all([
      Student.countDocuments({ isActive: true }),
      Faculty.countDocuments({ isActive: true }),
      Department.countDocuments({ isActive: true }),
      Subject.countDocuments({ isActive: true }),
      Student.find({ isActive: true })
        .populate('department', 'code')
        .populate('course', 'code')
        .sort({ createdAt: -1 })
        .limit(5)
        .select('rollNumber fullName department course admissionYear createdAt')
        .lean(),
      Announcement.find({ isPublished: true }).sort({ isPinned: -1, createdAt: -1 }).limit(5).lean(),
      Student.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $lookup: { from: 'departments', localField: '_id', foreignField: '_id', as: 'dept' } },
        { $unwind: '$dept' },
        { $project: { name: '$dept.code', fullName: '$dept.name', students: '$count' } },
      ]),
      Attendance.aggregate([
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
            percentage: { $round: [{ $multiply: [{ $divide: ['$present', '$total'] }, 100] }, 1] },
          },
        },
        { $sort: { month: 1 } },
      ]),
      Attendance.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          },
        },
      ]),
      Marks.aggregate([
        {
          $group: {
            _id: '$subject',
            total: { $sum: 1 },
            passed: { $sum: { $cond: ['$isPass', 1, 0] } },
            avgPercentage: { $avg: '$percentage' },
          },
        },
        { $lookup: { from: 'subjects', localField: '_id', foreignField: '_id', as: 'subj' } },
        { $unwind: '$subj' },
        {
          $project: {
            subject: '$subj.code',
            passRate: { $round: [{ $multiply: [{ $divide: ['$passed', '$total'] }, 100] }, 1] },
            avgPercentage: { $round: ['$avgPercentage', 1] },
          },
        },
        { $limit: 8 },
      ]),
    ]);

    const attSum = attendanceTotals[0] || { total: 0, present: 0 };
    const overallAttendance = attSum.total > 0 ? Number(((attSum.present / attSum.total) * 100).toFixed(1)) : 0;

    return sendSuccess(res, {
      message: 'Admin dashboard loaded',
      data: {
        stats: { totalStudents, totalFaculty, totalDepartments, totalSubjects, overallAttendance },
        recentAdmissions,
        recentAnnouncements,
        deptDistribution,
        attendanceMonthly,
        examPerformance,
      },
    });
  }

  if (role === 'hod') {
    if (!req.user.department) throw new ApiError(403, 'HOD is not assigned to a department');
    const deptId = new mongoose.Types.ObjectId(req.user.department);

    const [
      deptStudents,
      deptFaculty,
      attTotals,
      studentAttStats,
      subjectPerformance,
      workloadRaw,
      pendingAttApprovals,
      pendingMarksApprovals,
    ] = await Promise.all([
      Student.countDocuments({ department: deptId, isActive: true }),
      Faculty.countDocuments({ department: deptId, isActive: true }),
      Attendance.aggregate([
        { $match: { department: deptId } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          },
        },
      ]),
      Attendance.aggregate([
        { $match: { department: deptId } },
        {
          $group: {
            _id: '$student',
            total: { $sum: 1 },
            present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          },
        },
        { $lookup: { from: 'students', localField: '_id', foreignField: '_id', as: 'stu' } },
        { $unwind: '$stu' },
        {
          $project: {
            rollNumber: '$stu.rollNumber',
            fullName: '$stu.fullName',
            percentage: { $round: [{ $multiply: [{ $divide: ['$present', '$total'] }, 100] }, 1] },
          },
        },
      ]),
      Marks.aggregate([
        { $match: { department: deptId } },
        {
          $group: {
            _id: '$subject',
            total: { $sum: 1 },
            passed: { $sum: { $cond: ['$isPass', 1, 0] } },
            avgPercentage: { $avg: '$percentage' },
          },
        },
        { $lookup: { from: 'subjects', localField: '_id', foreignField: '_id', as: 'subj' } },
        { $unwind: '$subj' },
        {
          $project: {
            subject: '$subj.code',
            passRate: { $round: [{ $multiply: [{ $divide: ['$passed', '$total'] }, 100] }, 1] },
            avgPercentage: { $round: ['$avgPercentage', 1] },
          },
        },
      ]),
      Faculty.find({ department: deptId, isActive: true }).lean(),
      Attendance.countDocuments({ department: deptId, 'correctionRequest.status': 'pending' }),
      Marks.countDocuments({ department: deptId, 'correctionRequest.status': 'pending' }),
    ]);

    const tas = await TeachingAssignment.find({
      faculty: { $in: workloadRaw.map((f) => f._id) },
      isActive: true,
    }).lean();
    const facultyWorkload = workloadRaw.map((f) => {
      const hours = tas
        .filter((t) => String(t.faculty) === String(f._id))
        .reduce((s, t) => s + (t.weeklyHours || 0), 0);
      return { name: f.fullName, hours };
    });

    const lowAttendanceStudents = studentAttStats.filter((s) => s.percentage < threshold);
    const attSum = attTotals[0] || { total: 0, present: 0 };
    const departmentAttendance = attSum.total > 0 ? Number(((attSum.present / attSum.total) * 100).toFixed(1)) : 0;

    return sendSuccess(res, {
      message: 'HOD dashboard loaded',
      data: {
        stats: {
          deptStudents,
          deptFaculty,
          departmentAttendance,
          lowAttendanceCount: lowAttendanceStudents.length,
          pendingApprovals: pendingAttApprovals + pendingMarksApprovals,
        },
        lowAttendanceStudents: lowAttendanceStudents.slice(0, 8),
        subjectPerformance,
        facultyWorkload,
      },
    });
  }

  if (role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac) throw new ApiError(404, 'Faculty profile not found');

    const [assignments, todaysTimetable, myAssignments, recentAnnouncements] = await Promise.all([
      TeachingAssignment.find({ faculty: fac._id, isActive: true })
        .populate('subject', 'name code')
        .populate('classRef', 'name semester section')
        .lean(),
      Timetable.find({ faculty: fac._id, dayOfWeek: getTodayName() })
        .populate('subject', 'name code')
        .populate('classRef', 'name')
        .sort({ period: 1 })
        .lean(),
      Assignment.find({ faculty: fac._id, isActive: true }).select('_id').lean(),
      Announcement.find({ isPublished: true }).sort({ isPinned: -1, createdAt: -1 }).limit(5).lean(),
    ]);

    const pendingEvaluations = await Submission.countDocuments({
      assignment: { $in: myAssignments.map((a) => a._id) },
      status: { $ne: 'graded' },
    });

    const uniqueSubjects = new Set(assignments.map((a) => String(a.subject?._id))).size;
    const uniqueClasses = new Set(assignments.map((a) => String(a.classRef?._id))).size;

    return sendSuccess(res, {
      message: 'Faculty dashboard loaded',
      data: {
        stats: {
          assignedSubjects: uniqueSubjects,
          assignedClasses: uniqueClasses,
          todaysClasses: todaysTimetable.length,
          pendingEvaluations,
        },
        assignments,
        todaysTimetable,
        recentAnnouncements,
      },
    });
  }

  // Student dashboard
  const stu = await Student.findOne({ user: req.user._id })
    .populate('department', 'name code')
    .populate('course', 'name code')
    .populate('classRef', 'name year semester section')
    .lean();
  if (!stu) throw new ApiError(404, 'Student profile not found');

  const [attendanceRecords, marksRecords, upcomingExams, assignments, submissions, todaysTimetable, recentAnnouncements] =
    await Promise.all([
      Attendance.find({ student: stu._id }).populate('subject', 'name code').lean(),
      Marks.find({ student: stu._id })
        .populate('examination', 'title examType isPublished')
        .populate('subject', 'name code')
        .sort({ createdAt: -1 })
        .lean(),
      Examination.find({
        department: stu.department?._id || stu.department,
        course: stu.course?._id || stu.course,
        semester: stu.semester,
        examDate: { $gte: new Date() },
      })
        .sort({ examDate: 1 })
        .limit(5)
        .lean(),
      stu.classRef ? Assignment.find({ classRef: stu.classRef._id, isActive: true }).populate('subject', 'code').lean() : [],
      Submission.find({ student: stu._id }).select('assignment').lean(),
      stu.classRef
        ? Timetable.find({ classRef: stu.classRef._id, dayOfWeek: getTodayName() })
            .populate('subject', 'name code')
            .populate('faculty', 'fullName')
            .sort({ period: 1 })
            .lean()
        : [],
      Announcement.find({ isPublished: true }).sort({ isPinned: -1, createdAt: -1 }).limit(5).lean(),
    ]);

  const totalAtt = attendanceRecords.length;
  const presentAtt = attendanceRecords.filter((a) => a.status === 'present').length;
  const overallAttendance = totalAtt > 0 ? Number(((presentAtt / totalAtt) * 100).toFixed(1)) : 0;

  const subjectMap = new Map();
  for (const r of attendanceRecords) {
    const code = r.subject?.code || 'SUB';
    if (!subjectMap.has(code)) subjectMap.set(code, { subject: code, total: 0, present: 0 });
    const entry = subjectMap.get(code);
    entry.total += 1;
    if (r.status === 'present') entry.present += 1;
  }
  const subjectAttendance = Array.from(subjectMap.values()).map((s) => ({
    subject: s.subject,
    percentage: s.total > 0 ? Number(((s.present / s.total) * 100).toFixed(1)) : 0,
  }));

  const submittedIds = new Set(submissions.map((s) => String(s.assignment)));
  const pendingAssignments = assignments.filter((a) => !submittedIds.has(String(a._id)));
  const recentMarks = marksRecords.filter((m) => m.examination?.isPublished).slice(0, 5);

  return sendSuccess(res, {
    message: 'Student dashboard loaded',
    data: {
      profile: stu,
      stats: {
        overallAttendance,
        pendingAssignments: pendingAssignments.length,
        upcomingExams: upcomingExams.length,
        publishedResults: recentMarks.length,
      },
      subjectAttendance,
      todaysTimetable,
      recentMarks,
      upcomingExams,
      pendingAssignmentsList: pendingAssignments.slice(0, 5),
      recentAnnouncements,
    },
  });
});
