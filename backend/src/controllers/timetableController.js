import Timetable from '../models/Timetable.js';
import Student from '../models/Student.js';
import Faculty from '../models/Faculty.js';
import ClassModel from '../models/Class.js';
import Subject from '../models/Subject.js';
import AcademicYear from '../models/AcademicYear.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { recordAuditLog } from '../utils/audit.js';

const checkConflicts = async ({ classRef, faculty, academicYear, dayOfWeek, period, classroom, excludeId = null }) => {
  const baseExclude = excludeId ? { _id: { $ne: excludeId } } : {};

  const [classConflict, facultyConflict, roomConflict] = await Promise.all([
    Timetable.findOne({ ...baseExclude, classRef, academicYear, dayOfWeek, period }).populate('subject', 'name'),
    Timetable.findOne({ ...baseExclude, faculty, academicYear, dayOfWeek, period }).populate('classRef', 'name'),
    Timetable.findOne({ ...baseExclude, classroom: classroom.toUpperCase(), academicYear, dayOfWeek, period }).populate('classRef', 'name'),
  ]);

  if (classConflict) {
    throw new ApiError(409, `Class already has ${classConflict.subject?.name || 'a lecture'} scheduled on ${dayOfWeek} Period ${period}`);
  }
  if (facultyConflict) {
    throw new ApiError(409, `Faculty scheduling conflict: already assigned to ${facultyConflict.classRef?.name || 'another class'} on ${dayOfWeek} Period ${period}`);
  }
  if (roomConflict) {
    throw new ApiError(409, `Classroom ${classroom.toUpperCase()} is already booked for ${roomConflict.classRef?.name || 'another class'} on ${dayOfWeek} Period ${period}`);
  }
};

export const listTimetables = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.classRef) filter.classRef = req.query.classRef;
  if (req.query.faculty) filter.faculty = req.query.faculty;
  if (req.query.academicYear) filter.academicYear = req.query.academicYear;
  if (req.query.dayOfWeek) filter.dayOfWeek = req.query.dayOfWeek;

  if (req.user.role === 'student') {
    const stu = await Student.findOne({ user: req.user._id }).lean();
    if (!stu) throw new ApiError(404, 'Student profile not found');
    if (!stu.classRef) return sendSuccess(res, { message: 'No class assigned', data: [] });
    filter.classRef = stu.classRef;
  } else if (req.user.role === 'faculty' && req.query.my === 'true') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac) throw new ApiError(404, 'Faculty profile not found');
    filter.faculty = fac._id;
  } else if (req.user.role === 'hod' && req.user.department) {
    const deptClasses = await ClassModel.find({ department: req.user.department }).distinct('_id');
    if (req.query.classRef && !deptClasses.some((id) => String(id) === String(req.query.classRef))) {
      throw new ApiError(403, 'Cannot view timetable outside your department');
    }
    filter.classRef = req.query.classRef || { $in: deptClasses };
  }

  const slots = await Timetable.find(filter)
    .populate('classRef', 'name year semester section')
    .populate('subject', 'name code type')
    .populate('faculty', 'fullName employeeId')
    .populate('academicYear', 'name')
    .sort({ dayOfWeek: 1, period: 1 });

  return sendSuccess(res, { message: 'Timetable retrieved', data: slots });
});

export const createTimetableSlot = asyncHandler(async (req, res) => {
  const { classRef, subject, faculty, academicYear, dayOfWeek, period, startTime, endTime, classroom } = req.body;

  const [cls, subj, fac, ay] = await Promise.all([
    ClassModel.findById(classRef),
    Subject.findById(subject),
    Faculty.findById(faculty),
    AcademicYear.findById(academicYear),
  ]);
  if (!cls || !subj || !fac || !ay) {
    throw new ApiError(400, 'Invalid class, subject, faculty, or academic year reference');
  }
  if (req.user.role === 'hod' && String(cls.department) !== String(req.user.department)) {
    throw new ApiError(403, 'HOD can only schedule classes in their own department');
  }
  if (String(subj.course) !== String(cls.course)) {
    throw new ApiError(400, 'Subject does not belong to the Class course');
  }

  await checkConflicts({ classRef, faculty, academicYear, dayOfWeek, period, classroom });

  const slot = await Timetable.create({
    classRef,
    subject,
    faculty,
    academicYear,
    dayOfWeek,
    period,
    startTime,
    endTime,
    classroom: classroom.toUpperCase(),
  });

  const populated = await Timetable.findById(slot._id)
    .populate('classRef', 'name year semester section')
    .populate('subject', 'name code type')
    .populate('faculty', 'fullName employeeId')
    .populate('academicYear', 'name');

  await recordAuditLog({
    req,
    action: 'TIMETABLE_CREATE',
    entityType: 'Timetable',
    entityId: slot._id,
  });

  return sendSuccess(res, { statusCode: 201, message: 'Timetable slot created', data: populated });
});

export const updateTimetableSlot = asyncHandler(async (req, res) => {
  const existing = await Timetable.findById(req.params.id).populate('classRef', 'department');
  if (!existing) throw new ApiError(404, 'Timetable slot not found');

  if (req.user.role === 'hod' && String(existing.classRef?.department) !== String(req.user.department)) {
    throw new ApiError(403, 'HOD can only update timetable slots in their own department');
  }

  const merged = {
    classRef: req.body.classRef || existing.classRef._id,
    subject: req.body.subject || existing.subject,
    faculty: req.body.faculty || existing.faculty,
    academicYear: req.body.academicYear || existing.academicYear,
    dayOfWeek: req.body.dayOfWeek || existing.dayOfWeek,
    period: req.body.period ?? existing.period,
    classroom: (req.body.classroom || existing.classroom).toUpperCase(),
  };

  if (req.user.role === 'hod' && req.body.classRef) {
    const targetCls = await ClassModel.findById(req.body.classRef).lean();
    if (!targetCls || String(targetCls.department) !== String(req.user.department)) {
      throw new ApiError(403, 'Target class is outside your department');
    }
  }

  await checkConflicts({ ...merged, excludeId: existing._id });

  Object.assign(existing, req.body, { classroom: merged.classroom });
  await existing.save();

  const populated = await Timetable.findById(existing._id)
    .populate('classRef', 'name year semester section')
    .populate('subject', 'name code type')
    .populate('faculty', 'fullName employeeId')
    .populate('academicYear', 'name');

  return sendSuccess(res, { message: 'Timetable slot updated', data: populated });
});

export const deleteTimetableSlot = asyncHandler(async (req, res) => {
  const slot = await Timetable.findById(req.params.id).populate('classRef', 'department');
  if (!slot) throw new ApiError(404, 'Timetable slot not found');
  if (req.user.role === 'hod' && String(slot.classRef?.department) !== String(req.user.department)) {
    throw new ApiError(403, 'HOD can only delete timetable slots in their own department');
  }
  await slot.deleteOne();
  return sendSuccess(res, { message: 'Timetable slot deleted' });
});
