import Enrollment from '../models/Enrollment.js';
import TeachingAssignment from '../models/TeachingAssignment.js';
import Student from '../models/Student.js';
import Faculty from '../models/Faculty.js';
import Subject from '../models/Subject.js';
import ClassModel from '../models/Class.js';
import AcademicYear from '../models/AcademicYear.js';
import { withTransaction } from '../config/db.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { buildPaginationMeta, getPaginationParams } from '../utils/pagination.js';
import { recordAuditLog } from '../utils/audit.js';

// ================= ENROLLMENTS =================
export const listEnrollments = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = getPaginationParams(req.query);
  const filter = {};
  if (req.query.classRef) filter.classRef = req.query.classRef;
  if (req.query.student) filter.student = req.query.student;
  if (req.query.academicYear) filter.academicYear = req.query.academicYear;
  if (req.query.status) filter.status = req.query.status;

  const [items, total] = await Promise.all([
    Enrollment.find(filter)
      .populate('student', 'rollNumber fullName email year semester section')
      .populate('classRef', 'name year semester section department')
      .populate('academicYear', 'name isCurrent')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Enrollment.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Enrollments retrieved',
    data: items,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const createEnrollment = asyncHandler(async (req, res) => {
  const { student: studentId, classRef: classId, academicYear: ayId, semester, status } = req.body;

  const [student, cls, ay] = await Promise.all([
    Student.findById(studentId),
    ClassModel.findById(classId),
    AcademicYear.findById(ayId),
  ]);

  if (!student) throw new ApiError(404, 'Student not found');
  if (!cls) throw new ApiError(404, 'Class not found');
  if (!ay) throw new ApiError(404, 'Academic year not found');

  if (String(student.department) !== String(cls.department) || String(student.course) !== String(cls.course)) {
    throw new ApiError(400, 'Invalid enrollment: Student course/department does not match the selected Class');
  }

  const created = await withTransaction(async (session) => {
    const [enrollment] = await Enrollment.create(
      [{ student: student._id, classRef: cls._id, academicYear: ay._id, semester, status }],
      { session }
    );

    student.classRef = cls._id;
    student.year = cls.year;
    student.semester = cls.semester;
    student.section = cls.section;
    await student.save({ session });

    return enrollment;
  });

  const populated = await Enrollment.findById(created._id)
    .populate('student', 'rollNumber fullName email')
    .populate('classRef', 'name year semester section')
    .populate('academicYear', 'name');

  await recordAuditLog({
    req,
    action: 'ENROLLMENT_CREATE',
    entityType: 'Enrollment',
    entityId: created._id,
  });

  return sendSuccess(res, { statusCode: 201, message: 'Student enrolled in class', data: populated });
});

export const deleteEnrollment = asyncHandler(async (req, res) => {
  const item = await Enrollment.findByIdAndDelete(req.params.id);
  if (!item) throw new ApiError(404, 'Enrollment not found');
  return sendSuccess(res, { message: 'Enrollment removed' });
});

// ================= TEACHING ASSIGNMENTS =================
export const listTeachingAssignments = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = getPaginationParams(req.query);
  const filter = {};

  if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac) throw new ApiError(403, 'Faculty profile not found');
    filter.faculty = fac._id;
  } else if (req.query.faculty) {
    filter.faculty = req.query.faculty;
  }

  if (req.query.classRef) filter.classRef = req.query.classRef;
  if (req.query.subject) filter.subject = req.query.subject;
  if (req.query.academicYear) filter.academicYear = req.query.academicYear;

  let itemsQuery = TeachingAssignment.find(filter)
    .populate('faculty', 'employeeId fullName email designation department')
    .populate('subject', 'name code semester credits type department')
    .populate('classRef', 'name year semester section department roomNumber')
    .populate('academicYear', 'name isCurrent')
    .sort(sort)
    .skip(skip)
    .limit(limit);

  let items = await itemsQuery;
  if (req.user.role === 'hod' && req.user.department) {
    items = items.filter(
      (ta) => String(ta.classRef?.department) === String(req.user.department)
    );
  }

  const total = await TeachingAssignment.countDocuments(filter);

  return sendSuccess(res, {
    message: 'Teaching assignments retrieved',
    data: items,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const createTeachingAssignment = asyncHandler(async (req, res) => {
  const { faculty: facultyId, subject: subjectId, classRef: classId, academicYear: ayId, weeklyHours } = req.body;

  const [faculty, subject, cls, ay] = await Promise.all([
    Faculty.findById(facultyId),
    Subject.findById(subjectId),
    ClassModel.findById(classId),
    AcademicYear.findById(ayId),
  ]);

  if (!faculty) throw new ApiError(404, 'Faculty not found');
  if (!subject) throw new ApiError(404, 'Subject not found');
  if (!cls) throw new ApiError(404, 'Class not found');
  if (!ay) throw new ApiError(404, 'Academic year not found');

  if (req.user.role === 'hod' && String(cls.department) !== String(req.user.department)) {
    throw new ApiError(403, 'HOD can only assign teaching within their own department');
  }

  if (String(subject.course) !== String(cls.course) || String(subject.department) !== String(cls.department)) {
    throw new ApiError(400, 'Invalid allocation: Subject does not belong to the Class course/department');
  }

  if (subject.semester !== cls.semester) {
    throw new ApiError(400, `Invalid allocation: Subject is for Semester ${subject.semester}, Class is Semester ${cls.semester}`);
  }

  const ta = await TeachingAssignment.create({
    faculty: faculty._id,
    subject: subject._id,
    classRef: cls._id,
    academicYear: ay._id,
    weeklyHours,
  });

  const populated = await TeachingAssignment.findById(ta._id)
    .populate('faculty', 'employeeId fullName email')
    .populate('subject', 'name code semester credits')
    .populate('classRef', 'name year semester section')
    .populate('academicYear', 'name');

  await recordAuditLog({
    req,
    action: 'TEACHING_ASSIGNMENT_CREATE',
    entityType: 'TeachingAssignment',
    entityId: ta._id,
  });

  return sendSuccess(res, { statusCode: 201, message: 'Faculty assigned to subject and class', data: populated });
});

export const deleteTeachingAssignment = asyncHandler(async (req, res) => {
  const item = await TeachingAssignment.findById(req.params.id).populate('classRef', 'department');
  if (!item) throw new ApiError(404, 'Teaching assignment not found');
  if (
    req.user.role === 'hod' &&
    String(item.classRef?.department) !== String(req.user.department)
  ) {
    throw new ApiError(403, 'HOD can only remove teaching assignments within their own department');
  }
  await item.deleteOne();
  return sendSuccess(res, { message: 'Teaching assignment removed' });
});
