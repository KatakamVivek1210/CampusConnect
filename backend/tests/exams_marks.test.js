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

describe('Phase 8: Examinations, Configurable Grading & Marks', () => {
  let dept, course, subject, ay, cls, fac, stu1, stu2;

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
    subject = await Subject.create({ name: 'Operating Systems', code: 'CS303', department: dept._id, course: course._id, semester: 3, credits: 4 });
    ay = await AcademicYear.create({ name: '2026-2027', startDate: new Date('2026-07-01'), endDate: new Date('2027-05-31'), isCurrent: true });
    cls = await ClassModel.create({ name: 'CSE-2A', department: dept._id, course: course._id, academicYear: ay._id, year: 2, semester: 3, section: 'A' });

    await User.create({ name: 'Admin', email: 'admin@campus.edu', password: 'Password@123', role: 'admin' });
    const uHod = await User.create({ name: 'HOD', email: 'hod@campus.edu', password: 'Password@123', role: 'hod', department: dept._id });
    dept.hod = uHod._id;
    await dept.save();

    const uFac = await User.create({ name: 'Faculty', email: 'fac@campus.edu', password: 'Password@123', role: 'faculty', department: dept._id });
    fac = await Faculty.create({ user: uFac._id, employeeId: 'EMPCSE001', fullName: 'Faculty', email: 'fac@campus.edu', phone: '900', gender: 'male', department: dept._id });
    await TeachingAssignment.create({ faculty: fac._id, subject: subject._id, classRef: cls._id, academicYear: ay._id });

    const uS1 = await User.create({ name: 'S1', email: 's1@campus.edu', password: 'Password@123', role: 'student', department: dept._id });
    const uS2 = await User.create({ name: 'S2', email: 's2@campus.edu', password: 'Password@123', role: 'student', department: dept._id });
    stu1 = await Student.create({
      user: uS1._id, rollNumber: 'CC25CSE0001', fullName: 'S1', email: 's1@campus.edu', phone: '911', dateOfBirth: new Date('2006-01-01'),
      gender: 'male', department: dept._id, course: course._id, classRef: cls._id, year: 2, semester: 3, section: 'A', admissionYear: 2025,
    });
    stu2 = await Student.create({
      user: uS2._id, rollNumber: 'CC25CSE0002', fullName: 'S2', email: 's2@campus.edu', phone: '912', dateOfBirth: new Date('2006-01-02'),
      gender: 'female', department: dept._id, course: course._id, classRef: cls._id, year: 2, semester: 3, section: 'A', admissionYear: 2025,
    });
  });

  it('uses configurable grading rules, hides unpublished marks from students, and supports marks correction approval', async () => {
    const admin = await loginAs('admin@campus.edu', 'Password@123');
    const facLogin = await loginAs('fac@campus.edu', 'Password@123');
    const hodLogin = await loginAs('hod@campus.edu', 'Password@123');
    const s1Login = await loginAs('s1@campus.edu', 'Password@123');

    // Create exam with custom grading rules
    const examRes = await request(app)
      .post('/api/examinations')
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        title: 'Mid-Term I',
        examType: 'internal',
        academicYear: ay._id,
        department: dept._id,
        course: course._id,
        semester: 3,
        examDate: '2026-10-15',
        maxMarks: 50,
        passingMarks: 20,
        gradingRules: [
          { grade: 'O', minPercentage: 85, maxPercentage: 100, gradePoint: 10, pass: true },
          { grade: 'A', minPercentage: 60, maxPercentage: 84.99, gradePoint: 8, pass: true },
          { grade: 'P', minPercentage: 40, maxPercentage: 59.99, gradePoint: 6, pass: true },
          { grade: 'F', minPercentage: 0, maxPercentage: 39.99, gradePoint: 0, pass: false },
        ],
      });
    expect(examRes.status).toBe(201);
    const examId = examRes.body.data._id;

    // Student cannot modify or upload marks
    const stuForbidden = await request(app)
      .post('/api/marks/bulk')
      .set('Cookie', s1Login.cookies)
      .set('X-CSRF-Token', s1Login.csrf)
      .send({ examination: examId, subject: subject._id, classRef: cls._id, entries: [{ student: stu1._id, marksObtained: 50 }] });
    expect(stuForbidden.status).toBe(403);

    // Faculty uploads marks
    const marksRes = await request(app)
      .post('/api/marks/bulk')
      .set('Cookie', facLogin.cookies)
      .set('X-CSRF-Token', facLogin.csrf)
      .send({
        examination: examId,
        subject: subject._id,
        classRef: cls._id,
        entries: [
          { student: stu1._id, marksObtained: 45 }, // 90% -> O
          { student: stu2._id, marksObtained: 15 }, // 30% -> F
        ],
      });
    expect(marksRes.status).toBe(201);

    // Unpublished results are hidden from student
    const unpubResults = await request(app).get('/api/results/student/me').set('Cookie', s1Login.cookies);
    expect(unpubResults.status).toBe(200);
    expect(unpubResults.body.data.records.length).toBe(0);

    // HOD publishes examination
    const pubRes = await request(app)
      .patch(`/api/examinations/${examId}/publish`)
      .set('Cookie', hodLogin.cookies)
      .set('X-CSRF-Token', hodLogin.csrf);
    expect(pubRes.status).toBe(200);

    const pubResults = await request(app).get('/api/results/student/me').set('Cookie', s1Login.cookies);
    expect(pubResults.body.data.records.length).toBe(1);
    expect(pubResults.body.data.records[0].grade).toBe('O');
    expect(pubResults.body.data.records[0].isPass).toBe(true);

    // Direct edit after publish is blocked; correction request + approval updates grade
    const facMarks = await request(app).get(`/api/marks?examination=${examId}`).set('Cookie', facLogin.cookies);
    const s2Mark = facMarks.body.data.find((m) => String(m.student._id) === String(stu2._id));
    expect(s2Mark.grade).toBe('F');

    const directEdit = await request(app)
      .put(`/api/marks/${s2Mark._id}`)
      .set('Cookie', facLogin.cookies)
      .set('X-CSRF-Token', facLogin.csrf)
      .send({ marksObtained: 35 });
    expect(directEdit.status).toBe(400);

    const corrReq = await request(app)
      .post(`/api/marks/${s2Mark._id}/correction-request`)
      .set('Cookie', facLogin.cookies)
      .set('X-CSRF-Token', facLogin.csrf)
      .send({ requestedMarks: 35, reason: 'Retotaling found missed 20-mark question' });
    expect(corrReq.status).toBe(200);

    const corrRev = await request(app)
      .patch(`/api/marks/${s2Mark._id}/correction-review`)
      .set('Cookie', hodLogin.cookies)
      .set('X-CSRF-Token', hodLogin.csrf)
      .send({ decision: 'approved', reviewNote: 'Verified answer sheet' });
    expect(corrRev.status).toBe(200);
    expect(corrRev.body.data.grade).toBe('A'); // 35/50 = 70% -> A
    expect(corrRev.body.data.isPass).toBe(true);
  });
});
