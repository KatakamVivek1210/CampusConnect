import mongoose from 'mongoose';
import Department from '../models/Department.js';
import Course from '../models/Course.js';
import Subject from '../models/Subject.js';
import AcademicYear from '../models/AcademicYear.js';
import ClassModel from '../models/Class.js';
import User from '../models/User.js';
import { withTransaction } from '../config/db.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { buildPaginationMeta, getPaginationParams } from '../utils/pagination.js';
import { recordAuditLog } from '../utils/audit.js';

const escapeRegex = (val) => val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ================= DEPARTMENTS =================
export const listDepartments = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = getPaginationParams(req.query);
  const filter = {};
  if (req.query.search) {
    const r = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ name: r }, { code: r }];
  }
  if (req.query.isActive !== undefined && req.query.isActive !== '') {
    filter.isActive = req.query.isActive === 'true';
  }

  const [items, total] = await Promise.all([
    Department.find(filter).populate('hod', 'name email role').sort(sort).skip(skip).limit(limit),
    Department.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Departments retrieved',
    data: items,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const createDepartment = asyncHandler(async (req, res) => {
  const dept = await Department.create(req.body);
  await recordAuditLog({
    req,
    action: 'DEPARTMENT_CREATE',
    entityType: 'Department',
    entityId: dept._id,
    metadata: { code: dept.code },
  });
  return sendSuccess(res, { statusCode: 201, message: 'Department created', data: dept });
});

export const updateDepartment = asyncHandler(async (req, res) => {
  const dept = await Department.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  }).populate('hod', 'name email role');
  if (!dept) throw new ApiError(404, 'Department not found');

  await recordAuditLog({
    req,
    action: 'DEPARTMENT_UPDATE',
    entityType: 'Department',
    entityId: dept._id,
  });
  return sendSuccess(res, { message: 'Department updated', data: dept });
});

export const assignDepartmentHod = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  const updated = await withTransaction(async (session) => {
    const dept = await Department.findById(id).session(session);
    if (!dept) throw new ApiError(404, 'Department not found');

    if (dept.hod && String(dept.hod) !== String(userId)) {
      await User.findByIdAndUpdate(
        dept.hod,
        { role: 'faculty' },
        { session }
      );
    }

    if (!userId) {
      dept.hod = null;
      await dept.save({ session });
      return dept;
    }

    const candidate = await User.findById(userId).session(session);
    if (!candidate) throw new ApiError(404, 'Selected user not found');
    if (!['faculty', 'hod'].includes(candidate.role)) {
      throw new ApiError(400, 'Only faculty members can be assigned as HOD');
    }
    if (candidate.department && String(candidate.department) !== String(dept._id)) {
      throw new ApiError(400, 'Faculty member belongs to a different department');
    }

    candidate.role = 'hod';
    candidate.department = dept._id;
    await candidate.save({ session });

    if (mongoose.models.Faculty) {
      await mongoose.models.Faculty.findOneAndUpdate(
        { user: candidate._id },
        { department: dept._id },
        { session }
      );
    }

    dept.hod = candidate._id;
    await dept.save({ session });
    return dept;
  });

  const populated = await Department.findById(updated._id).populate('hod', 'name email role');
  await recordAuditLog({
    req,
    action: 'DEPARTMENT_ASSIGN_HOD',
    entityType: 'Department',
    entityId: updated._id,
    metadata: { hodId: userId },
  });

  return sendSuccess(res, { message: 'HOD assignment updated', data: populated });
});

export const deleteDepartment = asyncHandler(async (req, res) => {
  const hasCourses = await Course.exists({ department: req.params.id });
  if (hasCourses) {
    throw new ApiError(400, 'Cannot delete department that has active courses');
  }
  const dept = await Department.findByIdAndDelete(req.params.id);
  if (!dept) throw new ApiError(404, 'Department not found');
  await recordAuditLog({
    req,
    action: 'DEPARTMENT_DELETE',
    entityType: 'Department',
    entityId: dept._id,
  });
  return sendSuccess(res, { message: 'Department deleted' });
});

// ================= COURSES =================
export const listCourses = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = getPaginationParams(req.query);
  const filter = {};
  if (req.query.department) filter.department = req.query.department;
  if (req.query.search) {
    const r = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ name: r }, { code: r }];
  }

  const [items, total] = await Promise.all([
    Course.find(filter).populate('department', 'name code').sort(sort).skip(skip).limit(limit),
    Course.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Courses retrieved',
    data: items,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const createCourse = asyncHandler(async (req, res) => {
  const dept = await Department.findById(req.body.department);
  if (!dept) throw new ApiError(400, 'Referenced department does not exist');

  const course = await Course.create(req.body);
  const populated = await course.populate('department', 'name code');
  await recordAuditLog({
    req,
    action: 'COURSE_CREATE',
    entityType: 'Course',
    entityId: course._id,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Course created', data: populated });
});

export const updateCourse = asyncHandler(async (req, res) => {
  if (req.body.department) {
    const dept = await Department.findById(req.body.department);
    if (!dept) throw new ApiError(400, 'Referenced department does not exist');
  }
  const course = await Course.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  }).populate('department', 'name code');
  if (!course) throw new ApiError(404, 'Course not found');
  return sendSuccess(res, { message: 'Course updated', data: course });
});

export const deleteCourse = asyncHandler(async (req, res) => {
  const hasSubjects = await Subject.exists({ course: req.params.id });
  if (hasSubjects) {
    throw new ApiError(400, 'Cannot delete course with linked subjects');
  }
  const course = await Course.findByIdAndDelete(req.params.id);
  if (!course) throw new ApiError(404, 'Course not found');
  return sendSuccess(res, { message: 'Course deleted' });
});

// ================= SUBJECTS =================
export const listSubjects = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = getPaginationParams(req.query);
  const filter = {};
  if (req.query.department) filter.department = req.query.department;
  if (req.query.course) filter.course = req.query.course;
  if (req.query.semester) filter.semester = Number(req.query.semester);
  if (req.query.search) {
    const r = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ name: r }, { code: r }];
  }

  const [items, total] = await Promise.all([
    Subject.find(filter)
      .populate('department', 'name code')
      .populate('course', 'name code')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Subject.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Subjects retrieved',
    data: items,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const createSubject = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.body.course);
  if (!course) throw new ApiError(400, 'Referenced course does not exist');
  if (String(course.department) !== String(req.body.department)) {
    throw new ApiError(400, 'Invalid subject allocation: Course does not belong to the selected Department');
  }
  if (req.body.semester > course.totalSemesters) {
    throw new ApiError(400, `Semester cannot exceed course total semesters (${course.totalSemesters})`);
  }

  const subject = await Subject.create(req.body);
  const populated = await Subject.findById(subject._id)
    .populate('department', 'name code')
    .populate('course', 'name code');

  await recordAuditLog({
    req,
    action: 'SUBJECT_CREATE',
    entityType: 'Subject',
    entityId: subject._id,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Subject created', data: populated });
});

export const updateSubject = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.body.course);
  if (!course) throw new ApiError(400, 'Referenced course does not exist');
  if (String(course.department) !== String(req.body.department)) {
    throw new ApiError(400, 'Course does not belong to the selected Department');
  }
  if (req.body.semester > course.totalSemesters) {
    throw new ApiError(400, `Semester cannot exceed course total semesters (${course.totalSemesters})`);
  }

  const subject = await Subject.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  })
    .populate('department', 'name code')
    .populate('course', 'name code');
  if (!subject) throw new ApiError(404, 'Subject not found');
  return sendSuccess(res, { message: 'Subject updated', data: subject });
});

export const deleteSubject = asyncHandler(async (req, res) => {
  const hasRefs =
    (mongoose.models.TeachingAssignment &&
      (await mongoose.models.TeachingAssignment.exists({ subject: req.params.id }))) ||
    (mongoose.models.Attendance && (await mongoose.models.Attendance.exists({ subject: req.params.id }))) ||
    (mongoose.models.Marks && (await mongoose.models.Marks.exists({ subject: req.params.id })));

  if (hasRefs) {
    throw new ApiError(400, 'Cannot delete subject with linked teaching assignments, attendance, or marks');
  }

  const subject = await Subject.findByIdAndDelete(req.params.id);
  if (!subject) throw new ApiError(404, 'Subject not found');
  return sendSuccess(res, { message: 'Subject deleted' });
});

// ================= ACADEMIC YEARS =================
export const listAcademicYears = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPaginationParams(req.query);
  const [items, total] = await Promise.all([
    AcademicYear.find().sort({ startDate: -1 }).skip(skip).limit(limit),
    AcademicYear.countDocuments(),
  ]);
  return sendSuccess(res, {
    message: 'Academic years retrieved',
    data: items,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const createAcademicYear = asyncHandler(async (req, res) => {
  const { startDate, endDate, isCurrent } = req.body;
  if (new Date(endDate) <= new Date(startDate)) {
    throw new ApiError(400, 'End date must be after start date');
  }

  const created = await withTransaction(async (session) => {
    if (isCurrent) {
      await AcademicYear.updateMany({}, { isCurrent: false }, { session });
    }
    const [doc] = await AcademicYear.create([req.body], { session });
    return doc;
  });

  await recordAuditLog({
    req,
    action: 'ACADEMIC_YEAR_CREATE',
    entityType: 'AcademicYear',
    entityId: created._id,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Academic year created', data: created });
});

export const updateAcademicYear = asyncHandler(async (req, res) => {
  const { startDate, endDate, isCurrent } = req.body;
  if (new Date(endDate) <= new Date(startDate)) {
    throw new ApiError(400, 'End date must be after start date');
  }

  const updated = await withTransaction(async (session) => {
    if (isCurrent) {
      await AcademicYear.updateMany({ _id: { $ne: req.params.id } }, { isCurrent: false }, { session });
    }
    const doc = await AcademicYear.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
      session,
    });
    if (!doc) throw new ApiError(404, 'Academic year not found');
    return doc;
  });

  return sendSuccess(res, { message: 'Academic year updated', data: updated });
});

// ================= CLASSES =================
export const listClasses = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = getPaginationParams(req.query);
  const filter = {};
  if (req.query.department) filter.department = req.query.department;
  if (req.query.course) filter.course = req.query.course;
  if (req.query.academicYear) filter.academicYear = req.query.academicYear;
  if (req.query.semester) filter.semester = Number(req.query.semester);
  if (req.query.year) filter.year = Number(req.query.year);
  if (req.query.search) {
    filter.name = new RegExp(escapeRegex(req.query.search), 'i');
  }

  let q = ClassModel.find(filter)
    .populate('department', 'name code')
    .populate('course', 'name code')
    .populate('academicYear', 'name isCurrent')
    .sort(sort)
    .skip(skip)
    .limit(limit);

  if (mongoose.models.Faculty) {
    q = q.populate('classAdvisor', 'employeeId fullName');
  }

  const [items, total] = await Promise.all([q, ClassModel.countDocuments(filter)]);

  return sendSuccess(res, {
    message: 'Classes retrieved',
    data: items,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const createClass = asyncHandler(async (req, res) => {
  const [course, academicYear] = await Promise.all([
    Course.findById(req.body.course),
    AcademicYear.findById(req.body.academicYear),
  ]);

  if (!course) throw new ApiError(400, 'Referenced course does not exist');
  if (!academicYear) throw new ApiError(400, 'Referenced academic year does not exist');
  if (String(course.department) !== String(req.body.department)) {
    throw new ApiError(400, 'Invalid class allocation: Course does not belong to selected Department');
  }
  if (req.body.year > course.durationYears || req.body.semester > course.totalSemesters) {
    throw new ApiError(400, 'Year or semester exceeds the course duration');
  }

  const cls = await ClassModel.create(req.body);
  const populated = await ClassModel.findById(cls._id)
    .populate('department', 'name code')
    .populate('course', 'name code')
    .populate('academicYear', 'name isCurrent');

  await recordAuditLog({
    req,
    action: 'CLASS_CREATE',
    entityType: 'Class',
    entityId: cls._id,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Class created', data: populated });
});

export const updateClass = asyncHandler(async (req, res) => {
  const [course, academicYear] = await Promise.all([
    Course.findById(req.body.course),
    AcademicYear.findById(req.body.academicYear),
  ]);
  if (!course) throw new ApiError(400, 'Referenced course does not exist');
  if (!academicYear) throw new ApiError(400, 'Referenced academic year does not exist');
  if (String(course.department) !== String(req.body.department)) {
    throw new ApiError(400, 'Course does not belong to selected Department');
  }
  if (req.body.year > course.durationYears || req.body.semester > course.totalSemesters) {
    throw new ApiError(400, 'Year or semester exceeds the course duration');
  }

  const cls = await ClassModel.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  })
    .populate('department', 'name code')
    .populate('course', 'name code')
    .populate('academicYear', 'name isCurrent');
  if (!cls) throw new ApiError(404, 'Class not found');
  return sendSuccess(res, { message: 'Class updated', data: cls });
});

export const deleteClass = asyncHandler(async (req, res) => {
  const hasRefs =
    (mongoose.models.Student && (await mongoose.models.Student.exists({ classRef: req.params.id }))) ||
    (mongoose.models.Enrollment && (await mongoose.models.Enrollment.exists({ classRef: req.params.id }))) ||
    (mongoose.models.TeachingAssignment &&
      (await mongoose.models.TeachingAssignment.exists({ classRef: req.params.id })));

  if (hasRefs) {
    throw new ApiError(400, 'Cannot delete class with enrolled students or teaching assignments');
  }

  const cls = await ClassModel.findByIdAndDelete(req.params.id);
  if (!cls) throw new ApiError(404, 'Class not found');
  return sendSuccess(res, { message: 'Class deleted' });
});
