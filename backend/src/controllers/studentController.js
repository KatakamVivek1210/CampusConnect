import Student from '../models/Student.js';
import User from '../models/User.js';
import Department from '../models/Department.js';
import Course from '../models/Course.js';
import ClassModel from '../models/Class.js';
import Enrollment from '../models/Enrollment.js';
import TeachingAssignment from '../models/TeachingAssignment.js';
import Faculty from '../models/Faculty.js';
import { withTransaction } from '../config/db.js';
import { uploadFileBuffer } from '../config/cloudinary.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { buildPaginationMeta, getPaginationParams } from '../utils/pagination.js';
import { generateRollNumber } from '../utils/idGenerator.js';
import { parseCsv, toCsv } from '../utils/csv.js';
import { recordAuditLog } from '../utils/audit.js';

const escapeRegex = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildStudentFilter = async (req) => {
  const filter = {};
  const { search, department, course, year, semester, section, classRef, isActive } = req.query;

  if (req.user.role === 'hod') {
    if (!req.user.department) throw new ApiError(403, 'HOD is not assigned to any department');
    if (department && String(department) !== String(req.user.department)) {
      throw new ApiError(403, 'You cannot access students outside your department');
    }
    filter.department = req.user.department;
  } else if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac) throw new ApiError(403, 'Faculty profile not found');
    const assignments = await TeachingAssignment.find({ faculty: fac._id, isActive: true }).select('classRef').lean();
    const classIds = [...new Set(assignments.map((a) => String(a.classRef)))];
    if (classRef && !classIds.includes(String(classRef))) {
      throw new ApiError(403, 'You are not assigned to this class');
    }
    filter.classRef = classRef ? classRef : { $in: classIds };
  } else if (department) {
    filter.department = department;
  }

  if (course) filter.course = course;
  if (year) filter.year = Number(year);
  if (semester) filter.semester = Number(semester);
  if (section) filter.section = String(section).toUpperCase();
  if (classRef && req.user.role !== 'faculty') filter.classRef = classRef;
  if (isActive !== undefined && isActive !== '') filter.isActive = isActive === 'true';

  if (search) {
    const r = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ fullName: r }, { rollNumber: r }, { email: r }, { phone: r }];
  }

  return filter;
};

const ensureStudentAccess = async (req, student) => {
  if (req.user.role === 'admin') return;
  if (req.user.role === 'hod') {
    if (String(student.department?._id || student.department) !== String(req.user.department)) {
      throw new ApiError(403, 'Cannot access student outside your department');
    }
    return;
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
      throw new ApiError(403, 'You can only view students in your assigned classes');
    }
    return;
  }
  if (req.user.role === 'student') {
    if (String(student.user?._id || student.user) !== String(req.user._id)) {
      throw new ApiError(403, 'You can only access your own student record');
    }
    return;
  }
  throw new ApiError(403, 'Access denied');
};

export const listStudents = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = getPaginationParams(req.query);
  const filter = await buildStudentFilter(req);

  const [students, total] = await Promise.all([
    Student.find(filter)
      .populate('department', 'name code')
      .populate('course', 'name code')
      .populate('classRef', 'name year semester section')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Student.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Students retrieved',
    data: students,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const getMyStudentProfile = asyncHandler(async (req, res) => {
  const student = await Student.findOne({ user: req.user._id })
    .populate('department', 'name code')
    .populate('course', 'name code')
    .populate('classRef', 'name year semester section roomNumber');
  if (!student) throw new ApiError(404, 'Student profile not found');
  return sendSuccess(res, { message: 'Student profile retrieved', data: student });
});

export const getStudentById = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id)
    .populate('department', 'name code')
    .populate('course', 'name code')
    .populate('classRef', 'name year semester section roomNumber');
  if (!student) throw new ApiError(404, 'Student not found');

  await ensureStudentAccess(req, student);
  return sendSuccess(res, { message: 'Student retrieved', data: student });
});

export const createStudent = asyncHandler(async (req, res) => {
  const data = req.body;
  const [dept, course] = await Promise.all([
    Department.findById(data.department),
    Course.findById(data.course),
  ]);
  if (!dept) throw new ApiError(400, 'Referenced department not found');
  if (!course || String(course.department) !== String(dept._id)) {
    throw new ApiError(400, 'Selected course does not belong to the selected department');
  }

  let cls = null;
  if (data.classRef) {
    cls = await ClassModel.findById(data.classRef);
    if (!cls || String(cls.course) !== String(course._id)) {
      throw new ApiError(400, 'Selected class does not belong to the selected course');
    }
  }

  const rollNumber = data.rollNumber || (await generateRollNumber(dept.code, data.admissionYear));

  const created = await withTransaction(async (session) => {
    const existingUser = await User.findOne({ email: data.email }).session(session);
    if (existingUser) throw new ApiError(409, 'Email is already registered');

    const [user] = await User.create(
      [
        {
          name: data.fullName,
          email: data.email,
          password: data.password || 'Student@123',
          role: 'student',
          department: dept._id,
        },
      ],
      { session }
    );

    const [student] = await Student.create(
      [
        {
          user: user._id,
          rollNumber,
          fullName: data.fullName,
          email: data.email,
          phone: data.phone,
          dateOfBirth: data.dateOfBirth,
          gender: data.gender,
          address: data.address,
          parentDetails: data.parentDetails,
          department: dept._id,
          course: course._id,
          classRef: cls ? cls._id : null,
          year: data.year,
          semester: data.semester,
          section: data.section,
          admissionYear: data.admissionYear,
        },
      ],
      { session }
    );

    if (cls) {
      await Enrollment.create(
        [
          {
            student: student._id,
            classRef: cls._id,
            academicYear: cls.academicYear,
            semester: data.semester,
            status: 'active',
          },
        ],
        { session }
      );
    }

    return student;
  });

  const populated = await Student.findById(created._id)
    .populate('department', 'name code')
    .populate('course', 'name code')
    .populate('classRef', 'name year semester section');

  await recordAuditLog({
    req,
    action: 'STUDENT_CREATE',
    entityType: 'Student',
    entityId: created._id,
    metadata: { rollNumber: created.rollNumber },
  });

  return sendSuccess(res, { statusCode: 201, message: 'Student registered successfully', data: populated });
});

export const updateStudent = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) throw new ApiError(404, 'Student not found');

  const data = req.body;
  if (data.department && data.course) {
    const course = await Course.findById(data.course);
    if (!course || String(course.department) !== String(data.department)) {
      throw new ApiError(400, 'Selected course does not belong to selected department');
    }
  }

  const previousClassId = student.classRef ? String(student.classRef) : null;
  let newCls = null;
  if (data.classRef) {
    newCls = await ClassModel.findById(data.classRef);
    const targetCourse = data.course || student.course;
    if (!newCls || String(newCls.course) !== String(targetCourse)) {
      throw new ApiError(400, 'Selected class does not belong to the selected course');
    }
  }

  await withTransaction(async (session) => {
    Object.assign(student, data);
    await student.save({ session });

    if (newCls && String(newCls._id) !== previousClassId) {
      await Enrollment.updateOne(
        { student: student._id, classRef: newCls._id, academicYear: newCls.academicYear },
        {
          $setOnInsert: {
            semester: data.semester || newCls.semester,
            status: 'active',
          },
        },
        { upsert: true, session }
      );
    }

    const userUpdate = {};
    if (data.fullName) userUpdate.name = data.fullName;
    if (data.email) userUpdate.email = data.email;
    if (data.department) userUpdate.department = data.department;
    if (Object.keys(userUpdate).length > 0) {
      await User.findByIdAndUpdate(student.user, userUpdate, { session });
    }
  });

  const populated = await Student.findById(student._id)
    .populate('department', 'name code')
    .populate('course', 'name code')
    .populate('classRef', 'name year semester section');

  await recordAuditLog({
    req,
    action: 'STUDENT_UPDATE',
    entityType: 'Student',
    entityId: student._id,
  });

  return sendSuccess(res, { message: 'Student updated', data: populated });
});

export const deactivateStudent = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) throw new ApiError(404, 'Student not found');

  const nextActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : false;

  await withTransaction(async (session) => {
    student.isActive = nextActive;
    await student.save({ session });
    const update = { isActive: nextActive };
    if (!nextActive) update.$inc = { tokenVersion: 1 };
    await User.findByIdAndUpdate(student.user, update, { session });
  });

  await recordAuditLog({
    req,
    action: nextActive ? 'STUDENT_ACTIVATE' : 'STUDENT_DEACTIVATE',
    entityType: 'Student',
    entityId: student._id,
  });

  return sendSuccess(res, {
    message: `Student account ${nextActive ? 'activated' : 'deactivated'}`,
    data: student,
  });
});

export const uploadStudentPhoto = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) throw new ApiError(404, 'Student not found');

  if (req.user.role === 'student' && String(student.user) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only update your own profile photo');
  }

  if (!req.file) throw new ApiError(400, 'No image file uploaded');
  const uploaded = await uploadFileBuffer(req.file, 'students');
  student.profilePhotoUrl = uploaded.url;
  await student.save();

  return sendSuccess(res, { message: 'Profile photo updated', data: { profilePhotoUrl: student.profilePhotoUrl } });
});

export const getStudentIdCard = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id)
    .populate('department', 'name code')
    .populate('course', 'name code')
    .populate('classRef', 'name year semester section');
  if (!student) throw new ApiError(404, 'Student not found');

  await ensureStudentAccess(req, student);

  return sendSuccess(res, {
    message: 'Student ID card generated',
    data: {
      institution: 'CampusConnect Institute of Technology',
      rollNumber: student.rollNumber,
      fullName: student.fullName,
      department: student.department?.name,
      departmentCode: student.department?.code,
      course: student.course?.name,
      year: student.year,
      semester: student.semester,
      section: student.section,
      admissionYear: student.admissionYear,
      validThrough: `${student.admissionYear + 4}-06-30`,
      phone: student.phone,
      email: student.email,
      profilePhotoUrl: student.profilePhotoUrl,
      status: student.isActive ? 'ACTIVE' : 'INACTIVE',
    },
  });
});

export const exportStudentsCsv = asyncHandler(async (req, res) => {
  const filter = await buildStudentFilter(req);
  const students = await Student.find(filter)
    .populate('department', 'code name')
    .populate('course', 'code name')
    .sort({ rollNumber: 1 })
    .lean();

  const csv = toCsv(
    [
      { label: 'RollNumber', key: 'rollNumber' },
      { label: 'FullName', key: 'fullName' },
      { label: 'Email', key: 'email' },
      { label: 'Phone', key: 'phone' },
      { label: 'Gender', key: 'gender' },
      { label: 'DepartmentCode', get: (r) => r.department?.code || '' },
      { label: 'CourseCode', get: (r) => r.course?.code || '' },
      { label: 'Year', key: 'year' },
      { label: 'Semester', key: 'semester' },
      { label: 'Section', key: 'section' },
      { label: 'AdmissionYear', key: 'admissionYear' },
      { label: 'Status', get: (r) => (r.isActive ? 'Active' : 'Inactive') },
    ],
    students
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="campusconnect-students.csv"');
  return res.status(200).send(csv);
});

export const importStudentsCsv = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'CSV file is required');
  const rows = parseCsv(req.file.buffer.toString('utf8'));
  if (rows.length === 0) throw new ApiError(400, 'CSV file has no data rows');

  const [departments, courses] = await Promise.all([
    Department.find().lean(),
    Course.find().lean(),
  ]);
  const deptByCode = new Map(departments.map((d) => [d.code.toUpperCase(), d]));
  const courseByCode = new Map(courses.map((c) => [c.code.toUpperCase(), c]));

  const created = [];
  const errors = [];

  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    const rowNum = i + 2;
    try {
      const dept = deptByCode.get(String(r.DepartmentCode || '').toUpperCase());
      const course = courseByCode.get(String(r.CourseCode || '').toUpperCase());
      if (!dept || !course || String(course.department) !== String(dept._id)) {
        throw new Error('Invalid DepartmentCode or CourseCode');
      }
      const email = String(r.Email || '').trim().toLowerCase();
      if (!email || !r.FullName) {
        throw new Error('FullName and Email are required');
      }
      const existing = await User.exists({ email });
      if (existing) {
        throw new Error(`Duplicate email: ${email}`);
      }

      const admissionYear = Number(r.AdmissionYear) || new Date().getFullYear();
      const rollNumber = r.RollNumber ? r.RollNumber.toUpperCase() : await generateRollNumber(dept.code, admissionYear);

      const student = await withTransaction(async (session) => {
        const [user] = await User.create(
          [
            {
              name: r.FullName,
              email,
              password: r.Password || 'Student@123',
              role: 'student',
              department: dept._id,
            },
          ],
          { session }
        );
        const [stu] = await Student.create(
          [
            {
              user: user._id,
              rollNumber,
              fullName: r.FullName,
              email,
              phone: r.Phone || '0000000000',
              dateOfBirth: r.DateOfBirth || '2005-01-01',
              gender: ['male', 'female', 'other'].includes(String(r.Gender).toLowerCase())
                ? String(r.Gender).toLowerCase()
                : 'other',
              department: dept._id,
              course: course._id,
              year: Number(r.Year) || 1,
              semester: Number(r.Semester) || 1,
              section: (r.Section || 'A').toUpperCase(),
              admissionYear,
            },
          ],
          { session }
        );
        return stu;
      });
      created.push(student.rollNumber);
    } catch (err) {
      errors.push({ row: rowNum, message: err.message });
    }
  }

  await recordAuditLog({
    req,
    action: 'STUDENT_CSV_IMPORT',
    entityType: 'Student',
    metadata: { importedCount: created.length, errorCount: errors.length },
  });

  return sendSuccess(res, {
    statusCode: created.length > 0 ? 201 : 400,
    message: `Imported ${created.length} students${errors.length ? ` with ${errors.length} row error(s)` : ''}`,
    data: { importedCount: created.length, rollNumbers: created, errors },
  });
});
