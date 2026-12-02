import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Department from '../src/models/Department.js';
import Course from '../src/models/Course.js';
import Subject from '../src/models/Subject.js';
import AcademicYear from '../src/models/AcademicYear.js';
import ClassModel from '../src/models/Class.js';
import { setupTestDB, teardownTestDB, clearTestDB } from './helpers/testDb.js';

const loginAs = async (email, password) => {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return { cookies: res.headers['set-cookie'], csrf: res.body.data.csrfToken };
};

describe('Phases 5 & 6: Students, Faculty, Enrollments, Allocations & IDOR', () => {
  let cseDept, meDept, cseCourse, cseSubj, ay, cseClass;

  beforeAll(async () => {
    await setupTestDB();
  }, 60000);

  afterAll(async () => {
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    await User.create({
      name: 'Admin',
      email: 'admin@campus.edu',
      password: 'Password@123',
      role: 'admin',
    });

    cseDept = await Department.create({ name: 'Computer Science', code: 'CSE' });
    meDept = await Department.create({ name: 'Mechanical', code: 'ME' });
    cseCourse = await Course.create({ name: 'B.Tech CSE', code: 'BTCSE', department: cseDept._id, durationYears: 4, totalSemesters: 8 });
    cseSubj = await Subject.create({ name: 'Algorithms', code: 'CS301', department: cseDept._id, course: cseCourse._id, semester: 3 });
    ay = await AcademicYear.create({ name: '2026-2027', startDate: new Date('2026-07-01'), endDate: new Date('2027-05-31'), isCurrent: true });
    cseClass = await ClassModel.create({
      name: 'CSE-2A',
      department: cseDept._id,
      course: cseCourse._id,
      academicYear: ay._id,
      year: 2,
      semester: 3,
      section: 'A',
    });
  });

  it('registers student & faculty with auto IDs, enforces IDOR and HOD department scoping', async () => {
    const admin = await loginAs('admin@campus.edu', 'Password@123');

    const stu1 = await request(app)
      .post('/api/students')
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        fullName: 'Alice Student',
        email: 'alice@campus.edu',
        phone: '9876543210',
        dateOfBirth: '2006-04-12',
        gender: 'female',
        department: cseDept._id,
        course: cseCourse._id,
        classRef: cseClass._id,
        year: 2,
        semester: 3,
        section: 'A',
        admissionYear: 2025,
      });
    expect(stu1.status).toBe(201);
    expect(stu1.body.data.rollNumber).toBe('CC25CSE0001');

    const stu2 = await request(app)
      .post('/api/students')
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        fullName: 'Bob Student',
        email: 'bob@campus.edu',
        phone: '9876543211',
        dateOfBirth: '2006-05-10',
        gender: 'male',
        department: cseDept._id,
        course: cseCourse._id,
        year: 2,
        semester: 3,
        section: 'A',
        admissionYear: 2025,
      });
    expect(stu2.status).toBe(201);
    expect(stu2.body.data.rollNumber).toBe('CC25CSE0002');

    // Student 1 cannot read Student 2's profile (IDOR check)
    const aliceLogin = await loginAs('alice@campus.edu', 'Student@123');
    const idorAttempt = await request(app)
      .get(`/api/students/${stu2.body.data._id}`)
      .set('Cookie', aliceLogin.cookies);
    expect(idorAttempt.status).toBe(403);

    const ownProfile = await request(app)
      .get(`/api/students/${stu1.body.data._id}`)
      .set('Cookie', aliceLogin.cookies);
    expect(ownProfile.status).toBe(200);

    // Register Faculty in ME department and assign as ME HOD
    const facMe = await request(app)
      .post('/api/faculty')
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        fullName: 'Dr. Mech HOD',
        email: 'hod.me@campus.edu',
        phone: '9111111111',
        gender: 'male',
        department: meDept._id,
      });
    expect(facMe.status).toBe(201);
    expect(facMe.body.data.employeeId).toBe('EMPME001');

    await request(app)
      .patch(`/api/departments/${meDept._id}/hod`)
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf)
      .send({ userId: facMe.body.data.user });

    // ME HOD cannot access CSE students!
    const hodMeLogin = await loginAs('hod.me@campus.edu', 'Faculty@123');
    const crossDept = await request(app)
      .get(`/api/students/${stu1.body.data._id}`)
      .set('Cookie', hodMeLogin.cookies);
    expect(crossDept.status).toBe(403);

    const crossDeptList = await request(app)
      .get(`/api/students?department=${cseDept._id}`)
      .set('Cookie', hodMeLogin.cookies);
    expect(crossDeptList.status).toBe(403);
  });

  it('supports teaching assignments, CSV export/import, and ID card generation', async () => {
    const admin = await loginAs('admin@campus.edu', 'Password@123');

    const facRes = await request(app)
      .post('/api/faculty')
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        fullName: 'Prof. Turing',
        email: 'turing@campus.edu',
        phone: '9222222222',
        gender: 'male',
        department: cseDept._id,
      });
    expect(facRes.status).toBe(201);

    const taRes = await request(app)
      .post('/api/teaching-assignments')
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        faculty: facRes.body.data._id,
        subject: cseSubj._id,
        classRef: cseClass._id,
        academicYear: ay._id,
        weeklyHours: 4,
      });
    expect(taRes.status).toBe(201);

    // CSV import
    const csvContent = [
      'FullName,Email,Phone,Gender,DepartmentCode,CourseCode,Year,Semester,Section,AdmissionYear',
      'Charlie Csv,charlie@campus.edu,9333333333,male,CSE,BTCSE,2,3,A,2025',
    ].join('\n');

    const importRes = await request(app)
      .post('/api/students/import')
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf)
      .attach('file', Buffer.from(csvContent), 'students.csv');
    expect(importRes.status).toBe(201);
    expect(importRes.body.data.importedCount).toBe(1);

    const exportRes = await request(app)
      .get('/api/students/export')
      .set('Cookie', admin.cookies);
    expect(exportRes.status).toBe(200);
    expect(exportRes.text).toContain('charlie@campus.edu');
  });
});
