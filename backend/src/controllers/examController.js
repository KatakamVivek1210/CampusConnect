import mongoose from 'mongoose';
import Examination from '../models/Examination.js';
import Marks from '../models/Marks.js';
import AcademicYear from '../models/AcademicYear.js';
import Course from '../models/Course.js';
import Subject from '../models/Subject.js';
import ClassModel from '../models/Class.js';
import Student from '../models/Student.js';
import Faculty from '../models/Faculty.js';
import TeachingAssignment from '../models/TeachingAssignment.js';
import Notification from '../models/Notification.js';
import { withTransaction } from '../config/db.js';
import { evaluateGrade } from '../utils/gradeCalculator.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { buildPaginationMeta, getPaginationParams } from '../utils/pagination.js';
import { recordAuditLog } from '../utils/audit.js';
import { assertValidObjectId } from '../utils/objectId.js';

// ================= EXAMINATIONS =================
export const listExaminations = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPaginationParams(req.query);
  const filter = {};

  if (['hod', 'faculty'].includes(req.user.role) && req.user.department) {
    filter.department = req.user.department;
  } else if (req.user.role === 'student') {
    const stu = await Student.findOne({ user: req.user._id }).lean();
    if (!stu) throw new ApiError(404, 'Student profile not found');
    filter.department = stu.department;
    filter.course = stu.course;
  } else if (req.query.department) {
    filter.department = req.query.department;
  }

  if (req.query.examType) filter.examType = req.query.examType;
  if (req.query.semester) filter.semester = Number(req.query.semester);
  if (req.query.isPublished !== undefined && req.query.isPublished !== '') {
    filter.isPublished = req.query.isPublished === 'true';
  }

  const [items, total] = await Promise.all([
    Examination.find(filter)
      .populate('academicYear', 'name')
      .populate('department', 'name code')
      .populate('course', 'name code')
      .sort({ examDate: -1 })
      .skip(skip)
      .limit(limit),
    Examination.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Examinations retrieved',
    data: items,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const createExamination = asyncHandler(async (req, res) => {
  const data = req.body;
  if (data.passingMarks > data.maxMarks) {
    throw new ApiError(400, 'Passing marks cannot exceed maximum marks');
  }

  const [ay, course] = await Promise.all([
    AcademicYear.findById(data.academicYear),
    Course.findById(data.course),
  ]);
  if (!ay) throw new ApiError(404, 'Academic year not found');
  if (!course || String(course.department) !== String(data.department)) {
    throw new ApiError(400, 'Course does not belong to selected department');
  }

  if (req.user.role === 'hod' && String(data.department) !== String(req.user.department)) {
    throw new ApiError(403, 'HOD can only create examinations for their department');
  }

  const exam = await Examination.create({
    ...data,
    gradingRules: data.gradingRules || ay.gradingRules,
  });

  const populated = await Examination.findById(exam._id)
    .populate('academicYear', 'name')
    .populate('department', 'name code')
    .populate('course', 'name code');

  await recordAuditLog({
    req,
    action: 'EXAMINATION_CREATE',
    entityType: 'Examination',
    entityId: exam._id,
  });

  return sendSuccess(res, { statusCode: 201, message: 'Examination created', data: populated });
});

export const publishExaminationResults = asyncHandler(async (req, res) => {
  const exam = await Examination.findById(req.params.id);
  if (!exam) throw new ApiError(404, 'Examination not found');

  if (req.user.role === 'hod' && String(exam.department) !== String(req.user.department)) {
    throw new ApiError(403, 'Cannot publish results outside your department');
  }

  await withTransaction(async (session) => {
    const allMarks = await Marks.find({ examination: exam._id }).populate('student', 'user').session(session);
    for (const m of allMarks) {
      const evaluated = evaluateGrade({
        marksObtained: m.marksObtained,
        maxMarks: exam.maxMarks,
        passingMarks: exam.passingMarks,
        gradingRules: exam.gradingRules,
      });
      m.percentage = evaluated.percentage;
      m.grade = evaluated.grade;
      m.gradePoint = evaluated.gradePoint;
      m.isPass = evaluated.isPass;
      await m.save({ session });
    }

    exam.isPublished = true;
    exam.publishedBy = req.user._id;
    exam.publishedAt = new Date();
    await exam.save({ session });

    const recipientIds = [...new Set(allMarks.map((m) => m.student?.user).filter(Boolean).map(String))];
    if (recipientIds.length > 0) {
      await Notification.insertMany(
        recipientIds.map((uid) => ({
          recipient: uid,
          title: `Results Published: ${exam.title}`,
          message: `Results for ${exam.title} (Semester ${exam.semester}) are now available.`,
          type: 'examination',
          link: '/student/results',
        })),
        { session }
      );
    }
  });

  await recordAuditLog({
    req,
    action: 'EXAMINATION_PUBLISH',
    entityType: 'Examination',
    entityId: exam._id,
  });

  return sendSuccess(res, { message: 'Examination results approved and published', data: exam });
});

// ================= MARKS ENTRY & CORRECTIONS =================
export const enterBulkMarks = asyncHandler(async (req, res) => {
  const { examination: examId, subject: subjId, classRef: classId, entries } = req.body;

  const [exam, subject, cls] = await Promise.all([
    Examination.findById(examId),
    Subject.findById(subjId),
    ClassModel.findById(classId),
  ]);

  if (!exam) throw new ApiError(404, 'Examination not found');
  if (!subject) throw new ApiError(404, 'Subject not found');
  if (!cls) throw new ApiError(404, 'Class not found');

  if (exam.isPublished) {
    throw new ApiError(400, 'Cannot enter or overwrite marks after examination results are published');
  }
  if (String(subject.department) !== String(exam.department) || String(cls.course) !== String(exam.course)) {
    throw new ApiError(400, 'Subject or Class does not match the Examination course/department');
  }

  let facultyProfile;
  if (req.user.role === 'faculty' || req.user.role === 'hod') {
    facultyProfile = await Faculty.findOne({ user: req.user._id });
    if (!facultyProfile) throw new ApiError(403, 'Faculty profile not found');
    const assigned = await TeachingAssignment.exists({
      faculty: facultyProfile._id,
      subject: subject._id,
      classRef: cls._id,
      isActive: true,
    });
    if (!assigned && req.user.role === 'faculty') {
      throw new ApiError(403, 'Only assigned faculty can upload marks for this subject and class');
    }
  } else {
    const ta = await TeachingAssignment.findOne({ subject: subject._id, classRef: cls._id, isActive: true });
    facultyProfile = ta ? await Faculty.findById(ta.faculty) : await Faculty.findOne({ department: exam.department });
    if (!facultyProfile) throw new ApiError(400, 'No faculty profile found to associate marks entry');
  }

  for (const e of entries) {
    if (e.marksObtained > exam.maxMarks) {
      throw new ApiError(400, `Marks (${e.marksObtained}) cannot exceed exam maximum (${exam.maxMarks})`);
    }
  }

  const studentIds = entries.map((e) => e.student);
  const validStudents = await Student.find({ _id: { $in: studentIds }, classRef: cls._id }).select('_id').lean();
  if (validStudents.length !== new Set(studentIds).size) {
    throw new ApiError(400, 'One or more students do not belong to the selected class');
  }

  const ops = entries.map((e) => {
    const evaluated = evaluateGrade({
      marksObtained: e.marksObtained,
      maxMarks: exam.maxMarks,
      passingMarks: exam.passingMarks,
      gradingRules: exam.gradingRules,
    });

    return {
      updateOne: {
        filter: { examination: exam._id, student: e.student, subject: subject._id },
        update: {
          $set: {
            classRef: cls._id,
            department: exam.department,
            enteredBy: facultyProfile._id,
            marksObtained: e.marksObtained,
            maxMarks: exam.maxMarks,
            percentage: evaluated.percentage,
            grade: evaluated.grade,
            gradePoint: evaluated.gradePoint,
            isPass: evaluated.isPass,
            remarks: e.remarks || '',
          },
        },
        upsert: true,
      },
    };
  });

  await Marks.bulkWrite(ops);

  await recordAuditLog({
    req,
    action: 'MARKS_BULK_UPSERT',
    entityType: 'Marks',
    entityId: `${exam._id}:${subject._id}`,
    metadata: { count: entries.length },
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `Marks saved for ${entries.length} students`,
    data: { count: entries.length },
  });
});

export const listMarks = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPaginationParams(req.query);
  const filter = {};
  if (req.query.examination) filter.examination = req.query.examination;
  if (req.query.subject) filter.subject = req.query.subject;
  if (req.query.classRef) filter.classRef = req.query.classRef;

  if (req.user.role === 'hod') {
    filter.department = req.user.department;
  } else if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac) throw new ApiError(403, 'Faculty profile not found');
    filter.enteredBy = fac._id;
  }

  const [items, total] = await Promise.all([
    Marks.find(filter)
      .populate('examination', 'title examType semester maxMarks passingMarks isPublished')
      .populate('student', 'rollNumber fullName')
      .populate('subject', 'name code credits')
      .populate('classRef', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Marks.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Marks retrieved',
    data: items,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const updateMarksRecord = asyncHandler(async (req, res) => {
  const mark = await Marks.findById(req.params.id).populate('examination');
  if (!mark) throw new ApiError(404, 'Marks record not found');

  if (mark.examination?.isPublished) {
    throw new ApiError(400, 'Cannot directly edit marks after publication. Submit a correction request instead.');
  }

  if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac || String(mark.enteredBy) !== String(fac._id)) {
      throw new ApiError(403, 'You can only edit marks you entered');
    }
  } else if (req.user.role === 'hod' && String(mark.department) !== String(req.user.department)) {
    throw new ApiError(403, 'Cannot edit marks outside your department');
  }

  if (req.body.marksObtained > mark.examination.maxMarks) {
    throw new ApiError(400, `Marks cannot exceed ${mark.examination.maxMarks}`);
  }

  const evaluated = evaluateGrade({
    marksObtained: req.body.marksObtained,
    maxMarks: mark.examination.maxMarks,
    passingMarks: mark.examination.passingMarks,
    gradingRules: mark.examination.gradingRules,
  });

  mark.marksObtained = req.body.marksObtained;
  mark.percentage = evaluated.percentage;
  mark.grade = evaluated.grade;
  mark.gradePoint = evaluated.gradePoint;
  mark.isPass = evaluated.isPass;
  if (req.body.remarks !== undefined) mark.remarks = req.body.remarks;
  await mark.save();

  return sendSuccess(res, { message: 'Marks updated', data: mark });
});

export const requestMarksCorrection = asyncHandler(async (req, res) => {
  const mark = await Marks.findById(req.params.id).populate('examination');
  if (!mark) throw new ApiError(404, 'Marks record not found');

  if (req.body.requestedMarks > mark.examination.maxMarks) {
    throw new ApiError(400, `Requested marks cannot exceed ${mark.examination.maxMarks}`);
  }

  if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac || String(mark.enteredBy) !== String(fac._id)) {
      throw new ApiError(403, 'You can only request correction for marks you entered');
    }
  }

  mark.correctionRequest = {
    status: 'pending',
    requestedMarks: req.body.requestedMarks,
    reason: req.body.reason,
    requestedBy: req.user._id,
    requestedAt: new Date(),
  };
  await mark.save();

  return sendSuccess(res, { message: 'Marks correction request submitted', data: mark });
});

export const listMarksCorrectionRequests = asyncHandler(async (req, res) => {
  const filter = { 'correctionRequest.status': req.query.status || 'pending' };
  if (req.user.role === 'hod') filter.department = req.user.department;

  const items = await Marks.find(filter)
    .populate('examination', 'title examType maxMarks')
    .populate('student', 'rollNumber fullName')
    .populate('subject', 'name code')
    .populate('correctionRequest.requestedBy', 'name role')
    .sort({ 'correctionRequest.requestedAt': -1 })
    .limit(100);

  return sendSuccess(res, { message: 'Marks correction requests retrieved', data: items });
});

export const reviewMarksCorrection = asyncHandler(async (req, res) => {
  const { decision, reviewNote } = req.body;
  const mark = await Marks.findById(req.params.id)
    .populate('examination')
    .populate('student', 'user');
  if (!mark) throw new ApiError(404, 'Marks record not found');

  if (req.user.role === 'hod' && String(mark.department) !== String(req.user.department)) {
    throw new ApiError(403, 'Cannot review correction requests outside your department');
  }
  if (mark.correctionRequest?.status !== 'pending') {
    throw new ApiError(400, 'No pending correction request on this marks record');
  }

  await withTransaction(async (session) => {
    mark.correctionRequest.status = decision;
    mark.correctionRequest.reviewedBy = req.user._id;
    mark.correctionRequest.reviewedAt = new Date();
    mark.correctionRequest.reviewNote = reviewNote || '';

    if (decision === 'approved' && mark.correctionRequest.requestedMarks !== null) {
      const evaluated = evaluateGrade({
        marksObtained: mark.correctionRequest.requestedMarks,
        maxMarks: mark.examination.maxMarks,
        passingMarks: mark.examination.passingMarks,
        gradingRules: mark.examination.gradingRules,
      });
      mark.marksObtained = mark.correctionRequest.requestedMarks;
      mark.percentage = evaluated.percentage;
      mark.grade = evaluated.grade;
      mark.gradePoint = evaluated.gradePoint;
      mark.isPass = evaluated.isPass;
    }

    await mark.save({ session });

    if (mark.student?.user) {
      await Notification.create(
        [
          {
            recipient: mark.student.user,
            title: `Marks Correction ${decision === 'approved' ? 'Approved' : 'Rejected'}`,
            message: `Your marks correction for ${mark.examination.title} was ${decision}.`,
            type: 'approval',
            link: '/student/results',
          },
        ],
        { session }
      );
    }
  });

  await recordAuditLog({
    req,
    action: `MARKS_CORRECTION_${decision.toUpperCase()}`,
    entityType: 'Marks',
    entityId: mark._id,
  });

  return sendSuccess(res, { message: `Marks correction ${decision}`, data: mark });
});

// ================= RESULTS & REPORTS =================
export const getStudentResults = asyncHandler(async (req, res) => {
  const targetStudentId =
    req.params.id === 'me'
      ? (await Student.findOne({ user: req.user._id }).select('_id').lean())?._id
      : req.params.id;
  if (!targetStudentId) throw new ApiError(404, 'Student profile not found');

  const student = await Student.findById(targetStudentId)
    .populate('department', 'name code')
    .populate('course', 'name code')
    .lean();
  if (!student) throw new ApiError(404, 'Student not found');

  if (req.user.role === 'student' && String(student.user) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only view your own results');
  }
  if (req.user.role === 'hod' && String(student.department?._id || student.department) !== String(req.user.department)) {
    throw new ApiError(403, 'Cannot view results outside your department');
  }
  if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac) throw new ApiError(403, 'Faculty profile not found');
    const assigned = await TeachingAssignment.exists({
      faculty: fac._id,
      classRef: student.classRef,
      isActive: true,
    });
    if (!assigned) {
      throw new ApiError(403, 'You can only view results for students in your assigned classes');
    }
  }

  const allMarks = await Marks.find({ student: student._id })
    .populate('examination', 'title examType semester examDate maxMarks passingMarks isPublished')
    .populate('subject', 'name code credits semester')
    .sort({ createdAt: -1 })
    .lean();

  // Students only see published results!
  const visibleMarks =
    req.user.role === 'student' ? allMarks.filter((m) => m.examination?.isPublished) : allMarks;

  const bySemester = new Map();
  for (const m of visibleMarks) {
    const sem = m.examination?.semester || m.subject?.semester || 1;
    if (!bySemester.has(sem)) {
      bySemester.set(sem, { semester: sem, records: [], totalCredits: 0, weightedPoints: 0, passedAll: true });
    }
    const bucket = bySemester.get(sem);
    bucket.records.push(m);
    const credits = m.subject?.credits || 1;
    bucket.totalCredits += credits;
    bucket.weightedPoints += credits * (m.gradePoint || 0);
    if (!m.isPass) bucket.passedAll = false;
  }

  const semesterResults = Array.from(bySemester.values())
    .sort((a, b) => a.semester - b.semester)
    .map((s) => ({
      semester: s.semester,
      sgpa: s.totalCredits > 0 ? Number((s.weightedPoints / s.totalCredits).toFixed(2)) : 0,
      status: s.passedAll ? 'PASS' : 'FAIL',
      records: s.records,
    }));

  return sendSuccess(res, {
    message: 'Student results retrieved',
    data: {
      student,
      semesterResults,
      records: visibleMarks,
    },
  });
});

export const getResultReports = asyncHandler(async (req, res) => {
  const match = {};
  if (req.user.role === 'hod') {
    match.department = assertValidObjectId(req.user.department, 'department');
  } else if (req.query.department) {
    match.department = assertValidObjectId(req.query.department, 'department');
  }
  if (req.query.examination) {
    match.examination = assertValidObjectId(req.query.examination, 'examination');
  }

  const subjectPerformance = await Marks.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$subject',
        totalStudents: { $sum: 1 },
        passed: { $sum: { $cond: ['$isPass', 1, 0] } },
        avgPercentage: { $avg: '$percentage' },
      },
    },
    {
      $lookup: {
        from: 'subjects',
        localField: '_id',
        foreignField: '_id',
        as: 'subjectInfo',
      },
    },
    { $unwind: '$subjectInfo' },
    {
      $project: {
        subjectId: '$_id',
        subjectName: '$subjectInfo.name',
        subjectCode: '$subjectInfo.code',
        totalStudents: 1,
        passed: 1,
        failed: { $subtract: ['$totalStudents', '$passed'] },
        passRate: { $round: [{ $multiply: [{ $divide: ['$passed', '$totalStudents'] }, 100] }, 2] },
        avgPercentage: { $round: ['$avgPercentage', 2] },
      },
    },
    { $sort: { subjectCode: 1 } },
  ]);

  return sendSuccess(res, {
    message: 'Result analytics retrieved',
    data: { subjectPerformance },
  });
});
