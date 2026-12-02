import dotenv from 'dotenv';
import dns from 'node:dns';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Department from '../models/Department.js';
import Course from '../models/Course.js';
import Subject from '../models/Subject.js';
import AcademicYear from '../models/AcademicYear.js';
import ClassModel from '../models/Class.js';
import Student from '../models/Student.js';
import Faculty from '../models/Faculty.js';
import Enrollment from '../models/Enrollment.js';
import TeachingAssignment from '../models/TeachingAssignment.js';
import Attendance from '../models/Attendance.js';
import Examination from '../models/Examination.js';
import Marks from '../models/Marks.js';
import Timetable from '../models/Timetable.js';
import Announcement from '../models/Announcement.js';
import Assignment from '../models/Assignment.js';
import Notification from '../models/Notification.js';
import AuditLog from '../models/AuditLog.js';
import { evaluateGrade } from '../utils/gradeCalculator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const seedDatabase = async () => {
  await Promise.all([
    User.deleteMany({}),
    Department.deleteMany({}),
    Course.deleteMany({}),
    Subject.deleteMany({}),
    AcademicYear.deleteMany({}),
    ClassModel.deleteMany({}),
    Student.deleteMany({}),
    Faculty.deleteMany({}),
    Enrollment.deleteMany({}),
    TeachingAssignment.deleteMany({}),
    Attendance.deleteMany({}),
    Examination.deleteMany({}),
    Marks.deleteMany({}),
    Timetable.deleteMany({}),
    Announcement.deleteMany({}),
    Assignment.deleteMany({}),
    Notification.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);

  const admin = await User.create({
    name: 'Dr. Vikram Rao (Admin)',
    email: 'admin@campusconnect.edu',
    password: process.env.SEED_ADMIN_PASSWORD || 'Admin@1234',
    role: 'admin',
  });

  const ay = await AcademicYear.create({
    name: '2026-2027',
    startDate: new Date('2026-07-01'),
    endDate: new Date('2027-05-31'),
    isCurrent: true,
    attendanceThreshold: 75,
  });

  const [cse, ece] = await Department.create([
    { name: 'Computer Science & Engineering', code: 'CSE', description: 'Computing, AI & Systems' },
    { name: 'Electronics & Communication', code: 'ECE', description: 'VLSI, Embedded & Signal Processing' },
  ]);

  const [btechCse, btechEce] = await Course.create([
    { name: 'B.Tech Computer Science', code: 'BTCSE', department: cse._id, durationYears: 4, totalSemesters: 8 },
    { name: 'B.Tech Electronics', code: 'BTECE', department: ece._id, durationYears: 4, totalSemesters: 8 },
  ]);

  const [dsSubj, dbmsSubj, osSubj, dspSubj] = await Subject.create([
    { name: 'Data Structures & Algorithms', code: 'CS301', department: cse._id, course: btechCse._id, semester: 3, credits: 4, type: 'theory' },
    { name: 'Database Management Systems', code: 'CS302', department: cse._id, course: btechCse._id, semester: 3, credits: 4, type: 'theory' },
    { name: 'Operating Systems Lab', code: 'CS303', department: cse._id, course: btechCse._id, semester: 3, credits: 2, type: 'practical' },
    { name: 'Digital Signal Processing', code: 'EC301', department: ece._id, course: btechEce._id, semester: 3, credits: 4, type: 'theory' },
  ]);

  const [cse3A, ece3A] = await ClassModel.create([
    { name: 'CSE-2A', department: cse._id, course: btechCse._id, academicYear: ay._id, year: 2, semester: 3, section: 'A', roomNumber: 'LH-201' },
    { name: 'ECE-2A', department: ece._id, course: btechEce._id, academicYear: ay._id, year: 2, semester: 3, section: 'A', roomNumber: 'LH-301' },
  ]);

  // HOD & Faculty
  const hodCseUser = await User.create({ name: 'Dr. Meera Iyer', email: 'hod.cse@campusconnect.edu', password: process.env.SEED_HOD_PASSWORD || 'Hod@12345', role: 'hod', department: cse._id });
  const fac1User = await User.create({ name: 'Prof. Arjun Nair', email: 'faculty1@campusconnect.edu', password: process.env.SEED_FACULTY_PASSWORD || 'Faculty@123', role: 'faculty', department: cse._id });
  const fac2User = await User.create({ name: 'Prof. Kavita Sharma', email: 'faculty2@campusconnect.edu', password: process.env.SEED_FACULTY_PASSWORD || 'Faculty@123', role: 'faculty', department: ece._id });

  cse.hod = hodCseUser._id;
  await cse.save();

  const [hodCseFac, fac1, fac2] = await Faculty.create([
    { user: hodCseUser._id, employeeId: 'EMPCSE001', fullName: 'Dr. Meera Iyer', email: 'hod.cse@campusconnect.edu', phone: '9800000001', gender: 'female', designation: 'Professor & HOD', qualification: 'Ph.D. Computer Science', department: cse._id },
    { user: fac1User._id, employeeId: 'EMPCSE002', fullName: 'Prof. Arjun Nair', email: 'faculty1@campusconnect.edu', phone: '9800000002', gender: 'male', designation: 'Associate Professor', qualification: 'M.Tech CSE', specialization: 'Algorithms & DBMS', department: cse._id },
    { user: fac2User._id, employeeId: 'EMPECE001', fullName: 'Prof. Kavita Sharma', email: 'faculty2@campusconnect.edu', phone: '9800000003', gender: 'female', designation: 'Assistant Professor', qualification: 'M.Tech VLSI', department: ece._id },
  ]);

  await TeachingAssignment.create([
    { faculty: fac1._id, subject: dsSubj._id, classRef: cse3A._id, academicYear: ay._id, weeklyHours: 4 },
    { faculty: fac1._id, subject: dbmsSubj._id, classRef: cse3A._id, academicYear: ay._id, weeklyHours: 4 },
    { faculty: hodCseFac._id, subject: osSubj._id, classRef: cse3A._id, academicYear: ay._id, weeklyHours: 3 },
    { faculty: fac2._id, subject: dspSubj._id, classRef: ece3A._id, academicYear: ay._id, weeklyHours: 4 },
  ]);

  // Students
  const studentProfiles = [
    { name: 'Aarav Patel', email: 'student1@campusconnect.edu', roll: 'CC25CSE0001', gender: 'male', dept: cse._id, course: btechCse._id, cls: cse3A._id },
    { name: 'Diya Menon', email: 'student2@campusconnect.edu', roll: 'CC25CSE0002', gender: 'female', dept: cse._id, course: btechCse._id, cls: cse3A._id },
    { name: 'Rohan Verma', email: 'student3@campusconnect.edu', roll: 'CC25CSE0003', gender: 'male', dept: cse._id, course: btechCse._id, cls: cse3A._id },
    { name: 'Sneha Reddy', email: 'student4@campusconnect.edu', roll: 'CC25ECE0001', gender: 'female', dept: ece._id, course: btechEce._id, cls: ece3A._id },
  ];

  const createdStudents = [];
  for (const sp of studentProfiles) {
    const u = await User.create({
      name: sp.name,
      email: sp.email,
      password: process.env.SEED_STUDENT_PASSWORD || 'Student@123',
      role: 'student',
      department: sp.dept,
    });
    const stu = await Student.create({
      user: u._id,
      rollNumber: sp.roll,
      fullName: sp.name,
      email: sp.email,
      phone: '9811111111',
      dateOfBirth: new Date('2006-03-15'),
      gender: sp.gender,
      department: sp.dept,
      course: sp.course,
      classRef: sp.cls,
      year: 2,
      semester: 3,
      section: 'A',
      admissionYear: 2025,
      parentDetails: { fatherName: 'Parent Guardian', guardianPhone: '9822222222' },
    });
    await Enrollment.create({ student: stu._id, classRef: sp.cls, academicYear: ay._id, semester: 3 });
    createdStudents.push(stu);
  }

  // Timetable
  await Timetable.create([
    { classRef: cse3A._id, subject: dsSubj._id, faculty: fac1._id, academicYear: ay._id, dayOfWeek: 'Monday', period: 1, startTime: '09:00', endTime: '09:50', classroom: 'LH-201' },
    { classRef: cse3A._id, subject: dbmsSubj._id, faculty: fac1._id, academicYear: ay._id, dayOfWeek: 'Tuesday', period: 2, startTime: '10:00', endTime: '10:50', classroom: 'LH-201' },
    { classRef: cse3A._id, subject: osSubj._id, faculty: hodCseFac._id, academicYear: ay._id, dayOfWeek: 'Wednesday', period: 3, startTime: '11:00', endTime: '11:50', classroom: 'LAB-01' },
  ]);

  // Attendance
  const cseStudents = createdStudents.slice(0, 3);
  const attDocs = [];
  ['2026-11-10', '2026-11-11', '2026-11-12'].forEach((dk, idx) => {
    cseStudents.forEach((stu, sIdx) => {
      attDocs.push({
        student: stu._id,
        classRef: cse3A._id,
        subject: dsSubj._id,
        department: cse._id,
        faculty: fac1._id,
        date: new Date(`${dk}T00:00:00.000Z`),
        dateKey: dk,
        period: idx + 1,
        status: sIdx === 2 && idx > 0 ? 'absent' : 'present',
      });
    });
  });
  await Attendance.insertMany(attDocs);

  // Examination & Marks
  const exam = await Examination.create({
    title: 'Mid-Semester Assessment I',
    examType: 'internal',
    academicYear: ay._id,
    department: cse._id,
    course: btechCse._id,
    semester: 3,
    examDate: new Date('2026-10-20'),
    maxMarks: 50,
    passingMarks: 20,
    gradingRules: ay.gradingRules,
    isPublished: true,
    publishedBy: hodCseUser._id,
    publishedAt: new Date(),
  });

  const sampleScores = [46, 39, 18];
  for (let i = 0; i < cseStudents.length; i += 1) {
    const ev = evaluateGrade({
      marksObtained: sampleScores[i],
      maxMarks: exam.maxMarks,
      passingMarks: exam.passingMarks,
      gradingRules: exam.gradingRules,
    });
    await Marks.create({
      examination: exam._id,
      student: cseStudents[i]._id,
      subject: dsSubj._id,
      classRef: cse3A._id,
      department: cse._id,
      enteredBy: fac1._id,
      marksObtained: sampleScores[i],
      maxMarks: exam.maxMarks,
      ...ev,
    });
  }

  // Announcements & Assignments
  await Announcement.create([
    {
      title: 'Odd Semester End-Term Schedule Released',
      content: 'All departments must finalize internal assessments before November 30.',
      category: 'examination',
      scope: 'college',
      isPinned: true,
      isPublished: true,
      createdBy: admin._id,
    },
    {
      title: 'CSE Tech Symposium Registration Open',
      content: 'Submit project abstracts to the CSE department coordinator.',
      category: 'event',
      scope: 'department',
      department: cse._id,
      isPublished: true,
      createdBy: hodCseUser._id,
    },
  ]);

  await Assignment.create({
    title: 'Balanced Binary Search Trees Implementation',
    description: 'Implement AVL tree insertion and rotation operations with unit tests.',
    subject: dsSubj._id,
    classRef: cse3A._id,
    department: cse._id,
    faculty: fac1._id,
    dueDate: new Date(Date.now() + 7 * 86400000),
    maxMarks: 20,
  });

  await Notification.create({
    recipient: createdStudents[0].user,
    title: 'Welcome to CampusConnect',
    message: 'Your Fall 2026 academic portal is active.',
    type: 'system',
  });

  await AuditLog.create({
    actor: admin._id,
    actorRole: 'admin',
    action: 'SYSTEM_SEED',
    entityType: 'System',
  });

  console.info('CampusConnect seed data created successfully.');
};

const connectWithDnsFallback = async () => {
  try {
    return await connectDB();
  } catch (err) {
    if (err?.code === 'ECONNREFUSED' && err?.syscall === 'querySrv') {
      console.warn('DNS SRV lookup refused by local resolver; retrying with public DNS (8.8.8.8, 1.1.1.1)...');
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      return connectDB();
    }
    throw err;
  }
};

export const seedIfEmpty = async () => {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) {
    return { seeded: false, existingUsers };
  }
  await seedDatabase();
  return { seeded: true, existingUsers: 0 };
};

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  connectWithDnsFallback()
    .then(() => seedDatabase())
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
