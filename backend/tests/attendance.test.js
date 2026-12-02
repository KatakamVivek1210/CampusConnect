import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Department from '../src/models/Department.js';
import Course from '../src/models/Course.js';
import Subject from '../src/models/Subject.js';
import AcademicYear from '../src/models/AcademicYear.js';
import ClassModel from '../src/models/Class.js';
import Student from '../src/models/Student.js';
import Faculty from '../src/models/Faculty.js';
import TeachingAssignment from '../src/models/TeachingAssignment.js';
import { setupTestDB, teardownTestDB, clearTestDB } from './helpers/testDb.js';

const loginAs = async (email, password) => {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return { cookies: res.headers['set-cookie'], csrf: res.body.data.csrfToken };
};

describe('Phase 7: Attendance Marking, Duplicate Guard, Shortage & Corrections', () => {
  let dept, course, subject, ay, cls, fac1, fac2, stu1, stu2, hodUser;

  beforeAll(async () => {
    await setupTestDB();
  }, 60000);

  afterAll(async () => {
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    dept = await Department.create({ name: 'Computer Science', code: 'CSE' });
    course = await Course.create({ name: 'B.Tech CSE', code: 'BTCSE', department: dept._id });
    subject = await Subject.create({ name: 'DBMS', code: 'CS302', department: dept._id, course: course._id, semester: 3 });
    ay = await AcademicYear.create({ name: '2026-2027', startDate: new Date('2026-07-01'), endDate: new Date('2027-05-31'), isCurrent: true, attendanceThreshold: 75 });
    cls = await ClassModel.create({ name: 'CSE-2A', department: dept._id, course: course._id, academicYear: ay._id, year: 2, semester: 3, section: 'A' });

    const uFac1 = await User.create({ name: 'Assigned Faculty', email: 'fac1@campus.edu', password: 'Password@123', role: 'faculty', department: dept._id });
    const uFac2 = await User.create({ name: 'Unassigned Faculty', email: 'fac2@campus.edu', password: 'Password@123', role: 'faculty', department: dept._id });
    hodUser = await User.create({ name: 'HOD CSE', email: 'hod@campus.edu', password: 'Password@123', role: 'hod', department: dept._id });
    dept.hod = hodUser._id;
    await dept.save();

    fac1 = await Faculty.create({ user: uFac1._id, employeeId: 'EMPCSE001', fullName: 'Assigned Faculty', email: 'fac1@campus.edu', phone: '9000000001', gender: 'male', department: dept._id });
    fac2 = await Faculty.create({ user: uFac2._id, employeeId: 'EMPCSE002', fullName: 'Unassigned Faculty', email: 'fac2@campus.edu', phone: '9000000002', gender: 'female', department: dept._id });

    await TeachingAssignment.create({ faculty: fac1._id, subject: subject._id, classRef: cls._id, academicYear: ay._id });

    const uStu1 = await User.create({ name: 'Stu 1', email: 's1@campus.edu', password: 'Password@123', role: 'student', department: dept._id });
    const uStu2 = await User.create({ name: 'Stu 2', email: 's2@campus.edu', password: 'Password@123', role: 'student', department: dept._id });

    stu1 = await Student.create({
      user: uStu1._id, rollNumber: 'CC25CSE0001', fullName: 'Stu 1', email: 's1@campus.edu', phone: '911', dateOfBirth: new Date('2006-01-01'),
      gender: 'male', department: dept._id, course: course._id, classRef: cls._id, year: 2, semester: 3, section: 'A', admissionYear: 2025,
    });
    stu2 = await Student.create({
      user: uStu2._id, rollNumber: 'CC25CSE0002', fullName: 'Stu 2', email: 's2@campus.edu', phone: '912', dateOfBirth: new Date('2006-01-02'),
      gender: 'female', department: dept._id, course: course._id, classRef: cls._id, year: 2, semester: 3, section: 'A', admissionYear: 2025,
    });
  });

  it('allows only assigned faculty to mark attendance, prevents duplicates, computes percentage & handles correction workflow', async () => {
    const f2 = await loginAs('fac2@campus.edu', 'Password@123');
    const unauthMark = await request(app)
      .post('/api/attendance/bulk')
      .set('Cookie', f2.cookies)
      .set('X-CSRF-Token', f2.csrf)
      .send({
        classRef: cls._id,
        subject: subject._id,
        date: '2026-11-10',
        period: 1,
        records: [{ student: stu1._id, status: 'present' }],
      });
    expect(unauthMark.status).toBe(403);

    const f1 = await loginAs('fac1@campus.edu', 'Password@123');
    const mark1 = await request(app)
      .post('/api/attendance/bulk')
      .set('Cookie', f1.cookies)
      .set('X-CSRF-Token', f1.csrf)
      .send({
        classRef: cls._id,
        subject: subject._id,
        date: '2026-11-10',
        period: 1,
        records: [
          { student: stu1._id, status: 'present' },
          { student: stu2._id, status: 'absent' },
        ],
      });
    expect(mark1.status).toBe(201);

    // Duplicate on same date & period rejected
    const dupMark = await request(app)
      .post('/api/attendance/bulk')
      .set('Cookie', f1.cookies)
      .set('X-CSRF-Token', f1.csrf)
      .send({
        classRef: cls._id,
        subject: subject._id,
        date: '2026-11-10',
        period: 1,
        records: [{ student: stu1._id, status: 'present' }],
      });
    expect(dupMark.status).toBe(409);

    // Mark second period: stu1 present (100%), stu2 absent (0% -> shortage)
    await request(app)
      .post('/api/attendance/bulk')
      .set('Cookie', f1.cookies)
      .set('X-CSRF-Token', f1.csrf)
      .send({
        classRef: cls._id,
        subject: subject._id,
        date: '2026-11-10',
        period: 2,
        records: [
          { student: stu1._id, status: 'present' },
          { student: stu2._id, status: 'absent' },
        ],
      });

    const s2 = await loginAs('s2@campus.edu', 'Password@123');
    const s2Attendance = await request(app)
      .get('/api/attendance/student/me')
      .set('Cookie', s2.cookies);
    expect(s2Attendance.status).toBe(200);
    expect(s2Attendance.body.data.overall.percentage).toBe(0);
    expect(s2Attendance.body.data.overall.isShortage).toBe(true);

    // Student 2 cannot read Student 1's attendance (IDOR)
    const idor = await request(app)
      .get(`/api/attendance/student/${stu1._id}`)
      .set('Cookie', s2.cookies);
    expect(idor.status).toBe(403);

    // Correction request on one of stu2's absent records -> HOD approves -> percentage becomes 50%
    const recordId = s2Attendance.body.data.recentRecords[0]._id;
    const reqCorr = await request(app)
      .post(`/api/attendance/${recordId}/correction-request`)
      .set('Cookie', s2.cookies)
      .set('X-CSRF-Token', s2.csrf)
      .send({ requestedStatus: 'present', reason: 'Was present in lab during verification' });
    expect(reqCorr.status).toBe(200);

    const hod = await loginAs('hod@campus.edu', 'Password@123');
    const revRes = await request(app)
      .patch(`/api/attendance/${recordId}/correction-review`)
      .set('Cookie', hod.cookies)
      .set('X-CSRF-Token', hod.csrf)
      .send({ decision: 'approved', reviewNote: 'Verified with lab log' });
    expect(revRes.status).toBe(200);

    const s2After = await request(app).get('/api/attendance/student/me').set('Cookie', s2.cookies);
    expect(s2After.body.data.overall.percentage).toBe(50);

    const reportRes = await request(app).get('/api/attendance/reports').set('Cookie', hod.cookies);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.shortageCount).toBe(1);
  });
});
