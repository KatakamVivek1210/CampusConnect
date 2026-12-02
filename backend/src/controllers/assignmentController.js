import path from 'path';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import StudyMaterial from '../models/StudyMaterial.js';
import Faculty from '../models/Faculty.js';
import Student from '../models/Student.js';
import ClassModel from '../models/Class.js';
import TeachingAssignment from '../models/TeachingAssignment.js';
import Notification from '../models/Notification.js';
import { uploadFileBuffer } from '../config/cloudinary.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { buildPaginationMeta, getPaginationParams } from '../utils/pagination.js';

// ================= ASSIGNMENTS =================
export const listAssignments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPaginationParams(req.query);
  const filter = { isActive: true };

  if (req.user.role === 'student') {
    const stu = await Student.findOne({ user: req.user._id }).lean();
    if (!stu) throw new ApiError(404, 'Student profile not found');
    if (!stu.classRef) return sendSuccess(res, { message: 'Assignments retrieved', data: [] });
    filter.classRef = stu.classRef;
  } else if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac) throw new ApiError(403, 'Faculty profile not found');
    filter.faculty = fac._id;
  } else if (req.user.role === 'hod') {
    filter.department = req.user.department;
  }

  if (req.query.subject) filter.subject = req.query.subject;
  if (req.query.classRef && req.user.role !== 'student') filter.classRef = req.query.classRef;

  const [items, total] = await Promise.all([
    Assignment.find(filter)
      .populate('subject', 'name code')
      .populate('classRef', 'name')
      .populate('faculty', 'fullName employeeId')
      .sort({ dueDate: 1 })
      .skip(skip)
      .limit(limit),
    Assignment.countDocuments(filter),
  ]);

  let result = items.map((a) => a.toObject());
  if (req.user.role === 'student') {
    const stu = await Student.findOne({ user: req.user._id }).select('_id').lean();
    const mySubs = await Submission.find({
      student: stu._id,
      assignment: { $in: result.map((a) => a._id) },
    }).lean();
    const subByAssign = new Map(mySubs.map((s) => [String(s.assignment), s]));
    result = result.map((a) => ({
      ...a,
      mySubmission: subByAssign.get(String(a._id)) || null,
    }));
  }

  return sendSuccess(res, {
    message: 'Assignments retrieved',
    data: result,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const createAssignment = asyncHandler(async (req, res) => {
  const { title, description, subject, classRef, dueDate, maxMarks } = req.body;
  if (!title || !description || !subject || !classRef || !dueDate) {
    throw new ApiError(400, 'Title, description, subject, classRef, and dueDate are required');
  }

  const fac = await Faculty.findOne({ user: req.user._id });
  if (!fac) throw new ApiError(403, 'Faculty profile not found');

  const assigned = await TeachingAssignment.exists({
    faculty: fac._id,
    subject,
    classRef,
    isActive: true,
  });
  if (!assigned && req.user.role === 'faculty') {
    throw new ApiError(403, 'You can only create assignments for your assigned subjects and classes');
  }

  const cls = await ClassModel.findById(classRef).lean();
  if (!cls) throw new ApiError(404, 'Class not found');

  let instructionsUrl = '';
  let instructionsName = '';
  if (req.file) {
    const uploaded = await uploadFileBuffer(req.file, 'assignments');
    instructionsUrl = uploaded.url;
    instructionsName = uploaded.originalName;
  }

  const assignment = await Assignment.create({
    title,
    description,
    subject,
    classRef,
    department: cls.department,
    faculty: fac._id,
    dueDate: new Date(dueDate),
    maxMarks: Number(maxMarks) || 20,
    instructionsUrl,
    instructionsName,
  });

  const stus = await Student.find({ classRef, isActive: true }).select('user').lean();
  if (stus.length > 0) {
    await Notification.insertMany(
      stus.map((s) => ({
        recipient: s.user,
        title: `New Assignment: ${title}`,
        message: `Due on ${new Date(dueDate).toLocaleDateString()}.`,
        type: 'assignment',
        link: '/student/assignments',
      }))
    );
  }

  return sendSuccess(res, { statusCode: 201, message: 'Assignment created', data: assignment });
});

export const submitAssignment = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) throw new ApiError(404, 'Assignment not found');

  const stu = await Student.findOne({ user: req.user._id });
  if (!stu) throw new ApiError(404, 'Student profile not found');
  if (String(stu.classRef) !== String(assignment.classRef)) {
    throw new ApiError(403, 'This assignment does not belong to your class');
  }

  if (!req.file) throw new ApiError(400, 'Submission file is required');
  const uploaded = await uploadFileBuffer(req.file, 'submissions');
  const now = new Date();
  const isLate = now > assignment.dueDate;

  const submission = await Submission.findOneAndUpdate(
    { assignment: assignment._id, student: stu._id },
    {
      fileUrl: uploaded.url,
      fileName: uploaded.originalName,
      notes: req.body.notes || '',
      submittedAt: now,
      isLate,
      status: isLate ? 'late' : 'submitted',
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return sendSuccess(res, { statusCode: 201, message: 'Assignment submitted successfully', data: submission });
});

export const listSubmissions = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.assignment) filter.assignment = req.query.assignment;

  if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac) throw new ApiError(403, 'Faculty profile not found');
    const myAssignIds = await Assignment.find({ faculty: fac._id }).distinct('_id');
    filter.assignment = req.query.assignment
      ? myAssignIds.some((id) => String(id) === String(req.query.assignment))
        ? req.query.assignment
        : null
      : { $in: myAssignIds };
  } else if (req.user.role === 'hod') {
    const deptAssignIds = await Assignment.find({ department: req.user.department }).distinct('_id');
    filter.assignment = req.query.assignment
      ? deptAssignIds.some((id) => String(id) === String(req.query.assignment))
        ? req.query.assignment
        : null
      : { $in: deptAssignIds };
  }

  const items = await Submission.find(filter)
    .populate({
      path: 'assignment',
      select: 'title maxMarks dueDate subject classRef',
      populate: { path: 'subject', select: 'name code' },
    })
    .populate('student', 'rollNumber fullName')
    .sort({ submittedAt: -1 });

  return sendSuccess(res, { message: 'Submissions retrieved', data: items });
});

export const gradeSubmission = asyncHandler(async (req, res) => {
  const { marksObtained, feedback } = req.body;
  const sub = await Submission.findById(req.params.id)
    .populate('assignment')
    .populate('student', 'user');
  if (!sub) throw new ApiError(404, 'Submission not found');

  const fac = await Faculty.findOne({ user: req.user._id }).lean();
  if (!fac || String(sub.assignment.faculty) !== String(fac._id)) {
    throw new ApiError(403, 'You can only grade submissions for your own assignments');
  }

  if (Number(marksObtained) > sub.assignment.maxMarks) {
    throw new ApiError(400, `Marks cannot exceed max marks (${sub.assignment.maxMarks})`);
  }

  sub.marksObtained = Number(marksObtained);
  sub.feedback = feedback || '';
  sub.status = 'graded';
  sub.gradedBy = fac._id;
  sub.gradedAt = new Date();
  await sub.save();

  if (sub.student?.user) {
    await Notification.create({
      recipient: sub.student.user,
      title: `Assignment Graded: ${sub.assignment.title}`,
      message: `Score: ${sub.marksObtained}/${sub.assignment.maxMarks}`,
      type: 'assignment',
      link: '/student/assignments',
    });
  }

  return sendSuccess(res, { message: 'Submission graded', data: sub });
});

// ================= STUDY MATERIALS =================
const detectFileType = (filename = '') => {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.pdf') return 'pdf';
  if (['.ppt', '.pptx'].includes(ext)) return 'ppt';
  if (['.doc', '.docx', '.txt'].includes(ext)) return 'doc';
  return 'other';
};

export const listStudyMaterials = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.subject) filter.subject = req.query.subject;

  if (req.user.role === 'student') {
    const stu = await Student.findOne({ user: req.user._id }).lean();
    if (!stu) throw new ApiError(404, 'Student profile not found');
    filter.department = stu.department;
    if (stu.classRef) {
      filter.$or = [{ classRef: null }, { classRef: stu.classRef }];
    }
  } else if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac) throw new ApiError(403, 'Faculty profile not found');
    filter.faculty = fac._id;
  } else if (req.user.role === 'hod') {
    filter.department = req.user.department;
  }

  const items = await StudyMaterial.find(filter)
    .populate('subject', 'name code')
    .populate('classRef', 'name')
    .populate('faculty', 'fullName')
    .sort({ createdAt: -1 });

  return sendSuccess(res, { message: 'Study materials retrieved', data: items });
});

export const uploadStudyMaterial = asyncHandler(async (req, res) => {
  const { title, description, subject, classRef } = req.body;
  if (!title || !subject) throw new ApiError(400, 'Title and subject are required');
  if (!req.file) throw new ApiError(400, 'Study material file is required');

  const fac = await Faculty.findOne({ user: req.user._id });
  if (!fac) throw new ApiError(403, 'Faculty profile not found');

  if (req.user.role === 'faculty') {
    const taQuery = { faculty: fac._id, subject, isActive: true };
    if (classRef) taQuery.classRef = classRef;
    const assigned = await TeachingAssignment.exists(taQuery);
    if (!assigned) {
      throw new ApiError(403, 'You can only upload study materials for your assigned subjects/classes');
    }
  }

  const uploaded = await uploadFileBuffer(req.file, 'study-materials');
  const material = await StudyMaterial.create({
    title,
    description: description || '',
    subject,
    classRef: classRef || null,
    department: fac.department,
    faculty: fac._id,
    fileUrl: uploaded.url,
    fileName: uploaded.originalName,
    fileType: detectFileType(uploaded.originalName),
  });

  return sendSuccess(res, { statusCode: 201, message: 'Study material uploaded', data: material });
});

export const deleteStudyMaterial = asyncHandler(async (req, res) => {
  const mat = await StudyMaterial.findById(req.params.id);
  if (!mat) throw new ApiError(404, 'Study material not found');

  if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac || String(mat.faculty) !== String(fac._id)) {
      throw new ApiError(403, 'You can only delete your own study materials');
    }
  } else if (req.user.role === 'hod' && String(mat.department) !== String(req.user.department)) {
    throw new ApiError(403, 'Cannot delete study materials outside your department');
  }
  await mat.deleteOne();
  return sendSuccess(res, { message: 'Study material deleted' });
});
