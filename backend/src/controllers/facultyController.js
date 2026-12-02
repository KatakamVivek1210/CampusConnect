import Faculty from '../models/Faculty.js';
import User from '../models/User.js';
import Department from '../models/Department.js';
import TeachingAssignment from '../models/TeachingAssignment.js';
import { withTransaction } from '../config/db.js';
import { uploadFileBuffer } from '../config/cloudinary.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { buildPaginationMeta, getPaginationParams } from '../utils/pagination.js';
import { generateEmployeeId } from '../utils/idGenerator.js';
import { recordAuditLog } from '../utils/audit.js';

const escapeRegex = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const listFaculty = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = getPaginationParams(req.query);
  const filter = {};

  if (req.user.role === 'hod') {
    if (!req.user.department) throw new ApiError(403, 'HOD has no assigned department');
    if (req.query.department && String(req.query.department) !== String(req.user.department)) {
      throw new ApiError(403, 'Cannot access faculty outside your department');
    }
    filter.department = req.user.department;
  } else if (req.query.department) {
    filter.department = req.query.department;
  }

  if (req.query.isActive !== undefined && req.query.isActive !== '') {
    filter.isActive = req.query.isActive === 'true';
  }
  if (req.query.search) {
    const r = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ fullName: r }, { employeeId: r }, { email: r }, { designation: r }];
  }

  const [items, total] = await Promise.all([
    Faculty.find(filter)
      .populate('department', 'name code')
      .populate('user', 'role isActive')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Faculty.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Faculty retrieved',
    data: items,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const getMyFacultyProfile = asyncHandler(async (req, res) => {
  const faculty = await Faculty.findOne({ user: req.user._id }).populate('department', 'name code');
  if (!faculty) throw new ApiError(404, 'Faculty profile not found');

  const assignments = await TeachingAssignment.find({ faculty: faculty._id, isActive: true })
    .populate('subject', 'name code semester credits type')
    .populate('classRef', 'name year semester section')
    .populate('academicYear', 'name isCurrent');

  return sendSuccess(res, {
    message: 'Faculty profile retrieved',
    data: { faculty, teachingAssignments: assignments },
  });
});

export const getFacultyById = asyncHandler(async (req, res) => {
  const faculty = await Faculty.findById(req.params.id)
    .populate('department', 'name code')
    .populate('user', 'role isActive');
  if (!faculty) throw new ApiError(404, 'Faculty member not found');

  if (
    req.user.role === 'hod' &&
    String(faculty.department?._id || faculty.department) !== String(req.user.department)
  ) {
    throw new ApiError(403, 'Cannot access faculty outside your department');
  }
  if (req.user.role === 'faculty' && String(faculty.user?._id || faculty.user) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only access your own faculty profile');
  }

  const assignments = await TeachingAssignment.find({ faculty: faculty._id, isActive: true })
    .populate('subject', 'name code semester credits')
    .populate('classRef', 'name year semester section')
    .populate('academicYear', 'name');

  return sendSuccess(res, {
    message: 'Faculty retrieved',
    data: { ...faculty.toObject(), teachingAssignments: assignments },
  });
});

export const createFaculty = asyncHandler(async (req, res) => {
  const data = req.body;
  const dept = await Department.findById(data.department);
  if (!dept) throw new ApiError(400, 'Referenced department not found');

  if (req.user.role === 'hod' && String(dept._id) !== String(req.user.department)) {
    throw new ApiError(403, 'HOD can only register faculty in their own department');
  }

  const employeeId = data.employeeId || (await generateEmployeeId(dept.code));

  const created = await withTransaction(async (session) => {
    const existing = await User.findOne({ email: data.email }).session(session);
    if (existing) throw new ApiError(409, 'Email is already registered');

    const [user] = await User.create(
      [
        {
          name: data.fullName,
          email: data.email,
          password: data.password || 'Faculty@123',
          role: 'faculty',
          department: dept._id,
        },
      ],
      { session }
    );

    const [faculty] = await Faculty.create(
      [
        {
          user: user._id,
          employeeId,
          fullName: data.fullName,
          email: data.email,
          phone: data.phone,
          gender: data.gender,
          designation: data.designation,
          qualification: data.qualification,
          specialization: data.specialization,
          joiningDate: data.joiningDate || new Date(),
          department: dept._id,
        },
      ],
      { session }
    );

    return faculty;
  });

  const populated = await Faculty.findById(created._id).populate('department', 'name code');
  await recordAuditLog({
    req,
    action: 'FACULTY_CREATE',
    entityType: 'Faculty',
    entityId: created._id,
    metadata: { employeeId: created.employeeId },
  });

  return sendSuccess(res, { statusCode: 201, message: 'Faculty registered', data: populated });
});

export const updateFaculty = asyncHandler(async (req, res) => {
  const faculty = await Faculty.findById(req.params.id);
  if (!faculty) throw new ApiError(404, 'Faculty member not found');

  if (req.user.role === 'hod' && String(faculty.department) !== String(req.user.department)) {
    throw new ApiError(403, 'HOD can only edit faculty in their own department');
  }

  const data = req.body;
  if (req.user.role === 'hod' && data.department && String(data.department) !== String(req.user.department)) {
    throw new ApiError(403, 'HOD cannot transfer faculty to another department');
  }

  await withTransaction(async (session) => {
    Object.assign(faculty, data);
    await faculty.save({ session });

    const userUpdate = {};
    if (data.fullName) userUpdate.name = data.fullName;
    if (data.email) userUpdate.email = data.email;
    if (data.department) userUpdate.department = data.department;
    if (Object.keys(userUpdate).length > 0) {
      await User.findByIdAndUpdate(faculty.user, userUpdate, { session });
    }
  });

  const populated = await Faculty.findById(faculty._id).populate('department', 'name code');
  await recordAuditLog({
    req,
    action: 'FACULTY_UPDATE',
    entityType: 'Faculty',
    entityId: faculty._id,
  });

  return sendSuccess(res, { message: 'Faculty updated', data: populated });
});

export const toggleFacultyStatus = asyncHandler(async (req, res) => {
  const faculty = await Faculty.findById(req.params.id);
  if (!faculty) throw new ApiError(404, 'Faculty member not found');

  if (req.user.role === 'hod' && String(faculty.department) !== String(req.user.department)) {
    throw new ApiError(403, 'Cannot modify faculty outside your department');
  }

  const nextActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : !faculty.isActive;

  await withTransaction(async (session) => {
    faculty.isActive = nextActive;
    await faculty.save({ session });
    const update = { isActive: nextActive };
    if (!nextActive) update.$inc = { tokenVersion: 1 };
    await User.findByIdAndUpdate(faculty.user, update, { session });
  });

  await recordAuditLog({
    req,
    action: nextActive ? 'FACULTY_ACTIVATE' : 'FACULTY_DEACTIVATE',
    entityType: 'Faculty',
    entityId: faculty._id,
  });

  return sendSuccess(res, {
    message: `Faculty account ${nextActive ? 'activated' : 'deactivated'}`,
    data: faculty,
  });
});

export const uploadFacultyPhoto = asyncHandler(async (req, res) => {
  const faculty = await Faculty.findById(req.params.id);
  if (!faculty) throw new ApiError(404, 'Faculty not found');

  if (req.user.role === 'faculty' && String(faculty.user) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only update your own profile photo');
  }
  if (req.user.role === 'hod' && String(faculty.department) !== String(req.user.department)) {
    throw new ApiError(403, 'Cannot update faculty photo outside your department');
  }

  if (!req.file) throw new ApiError(400, 'Image file required');

  const uploaded = await uploadFileBuffer(req.file, 'faculty');
  faculty.profilePhotoUrl = uploaded.url;
  await faculty.save();
  return sendSuccess(res, { message: 'Photo updated', data: { profilePhotoUrl: faculty.profilePhotoUrl } });
});

export const getFacultyWorkload = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (req.user.role === 'hod') {
    if (!req.user.department) throw new ApiError(403, 'HOD has no assigned department');
    filter.department = req.user.department;
  } else if (req.query.department) {
    filter.department = req.query.department;
  }

  const facultyList = await Faculty.find(filter).populate('department', 'name code').lean();
  const assignments = await TeachingAssignment.find({
    faculty: { $in: facultyList.map((f) => f._id) },
    isActive: true,
  })
    .populate('subject', 'name code credits')
    .populate('classRef', 'name semester section')
    .lean();

  const report = facultyList.map((f) => {
    const facAssignments = assignments.filter((a) => String(a.faculty) === String(f._id));
    const totalWeeklyHours = facAssignments.reduce((sum, a) => sum + (a.weeklyHours || 0), 0);
    return {
      _id: f._id,
      employeeId: f.employeeId,
      fullName: f.fullName,
      designation: f.designation,
      department: f.department,
      subjectCount: facAssignments.length,
      totalWeeklyHours,
      assignments: facAssignments,
    };
  });

  return sendSuccess(res, { message: 'Faculty workload report retrieved', data: report });
});
