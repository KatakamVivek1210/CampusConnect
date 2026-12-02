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
import Timetable from '../src/models/Timetable.js';
import StudyMaterial from '../src/models/StudyMaterial.js';
import { setupTestDB, teardownTestDB, clearTestDB } from './helpers/testDb.js';

const loginAs = async (email, password) => {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return { cookies: res.headers['set-cookie'], csrf: res.body.data.csrfToken };
};

describe('Security Audit & Cross-Department / IDOR Regression Tests', () => {
  let cseDept, eceDept, cseCourse, eceCourse, cseSubj, eceSubj, ay, cseCls, eceCls;
  let cseFac, eceFac, cseStu, cseTa, eceTa, eceSlot, eceMat;

  beforeAll(async () => {
    await setupTestDB();
  }, 60000);

  afterAll(async () => {
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    cseDept = await Department.create({ name: 'CSE', code: 'CSE' });
    eceDept = await Department.create({ name: 'ECE', code: 'ECE' });
    cseCourse = await Course.create({ name: 'B.Tech CSE', code: 'BTCSE', department: cseDept._id });
    eceCourse = await Course.create({ name: 'B.Tech ECE', code: 'BTECE', department: eceDept._id });
    cseSubj = await Subject.create({ name: 'Algorithms', code: 'CS101', department: cseDept._id, course: cseCourse._id, semester: 1 });
    eceSubj = await Subject.create({ name: 'Circuits', code: 'EC101', department: eceDept._id, course: eceCourse._id, semester: 1 });
    ay = await AcademicYear.create({ name: '2026-2027', startDate: new Date('2026-07-01'), endDate: new Date('2027-05-31'), isCurrent: true });
    cseCls = await ClassModel.create({ name: 'CSE-1A', department: cseDept._id, course: cseCourse._id, academicYear: ay._id, year: 1, semester: 1, section: 'A' });
    eceCls = await ClassModel.create({ name: 'ECE-1A', department: eceDept._id, course: eceCourse._id, academicYear: ay._id, year: 1, semester: 1, section: 'A' });

    await User.create({ name: 'Admin', email: 'admin@campus.edu', password: 'Password@123', role: 'admin' });
    const uHodCse = await User.create({ name: 'HOD CSE', email: 'hod.cse@campus.edu', password: 'Password@123', role: 'hod', department: cseDept._id });
    cseDept.hod = uHodCse._id;
    await cseDept.save();

    const uFacCse = await User.create({ name: 'Fac CSE', email: 'fac.cse@campus.edu', password: 'Password@123', role: 'faculty', department: cseDept._id });
    const uFacEce = await User.create({ name: 'Fac ECE', email: 'fac.ece@campus.edu', password: 'Password@123', role: 'faculty', department: eceDept._id });
    cseFac = await Faculty.create({ user: uFacCse._id, employeeId: 'EMPCSE1', fullName: 'Fac CSE', email: 'fac.cse@campus.edu', phone: '901', gender: 'male', department: cseDept._id });
    eceFac = await Faculty.create({ user: uFacEce._id, employeeId: 'EMPECE1', fullName: 'Fac ECE', email: 'fac.ece@campus.edu', phone: '902', gender: 'female', department: eceDept._id });

    cseTa = await TeachingAssignment.create({ faculty: cseFac._id, subject: cseSubj._id, classRef: cseCls._id, academicYear: ay._id });
    eceTa = await TeachingAssignment.create({ faculty: eceFac._id, subject: eceSubj._id, classRef: eceCls._id, academicYear: ay._id });

    const uStu = await User.create({ name: 'CSE Stu', email: 'stu.cse@campus.edu', password: 'Password@123', role: 'student', department: cseDept._id });
    cseStu = await Student.create({
      user: uStu._id, rollNumber: 'CC26CSE0001', fullName: 'CSE Stu', email: 'stu.cse@campus.edu', phone: '911',
      dateOfBirth: new Date('2006-01-01'), gender: 'male', department: cseDept._id, course: cseCourse._id, classRef: cseCls._id,
      year: 1, semester: 1, section: 'A', admissionYear: 2026,
    });

    eceSlot = await Timetable.create({
      classRef: eceCls._id, subject: eceSubj._id, faculty: eceFac._id, academicYear: ay._id,
      dayOfWeek: 'Monday', period: 1, startTime: '09:00', endTime: '09:50', classroom: 'EC-101',
    });

    eceMat = await StudyMaterial.create({
      title: 'Circuit Notes', subject: eceSubj._id, classRef: eceCls._id, department: eceDept._id,
      faculty: eceFac._id, fileUrl: '/uploads/test.pdf', fileName: 'test.pdf', fileType: 'pdf',
    });
  });

  it('blocks invalid ObjectId query params cleanly with 400 instead of 500', async () => {
    const admin = await loginAs('admin@campus.edu', 'Password@123');
    const attBad = await request(app).get('/api/attendance/reports?department=not-an-id').set('Cookie', admin.cookies);
    expect(attBad.status).toBe(400);

    const resBad = await request(app).get('/api/results/reports?examination=not-an-id').set('Cookie', admin.cookies);
    expect(resBad.status).toBe(400);
  });

  it('prevents faculty IDOR on photo upload, student attendance, student results & study materials', async () => {
    const facEceLogin = await loginAs('fac.ece@campus.edu', 'Password@123');

    const photoIdor = await request(app)
      .post(`/api/faculty/${cseFac._id}/photo`)
      .set('Cookie', facEceLogin.cookies)
      .set('X-CSRF-Token', facEceLogin.csrf)
      .attach('photo', Buffer.from('fake-png'), 'avatar.png');
    expect(photoIdor.status).toBe(403);

    const attIdor = await request(app)
      .get(`/api/attendance/student/${cseStu._id}`)
      .set('Cookie', facEceLogin.cookies);
    expect(attIdor.status).toBe(403);

    const resIdor = await request(app)
      .get(`/api/results/student/${cseStu._id}`)
      .set('Cookie', facEceLogin.cookies);
    expect(resIdor.status).toBe(403);

    const unauthMat = await request(app)
      .post('/api/study-materials')
      .set('Cookie', facEceLogin.cookies)
      .set('X-CSRF-Token', facEceLogin.csrf)
      .field('title', 'Unauthorized')
      .field('subject', String(cseSubj._id))
      .attach('file', Buffer.from('pdf'), 'notes.pdf');
    expect(unauthMat.status).toBe(403);
  });

  it('enforces HOD department isolation on teaching assignments, timetables, and study materials', async () => {
    const hodCse = await loginAs('hod.cse@campus.edu', 'Password@123');

    const delTa = await request(app)
      .delete(`/api/teaching-assignments/${eceTa._id}`)
      .set('Cookie', hodCse.cookies)
      .set('X-CSRF-Token', hodCse.csrf);
    expect(delTa.status).toBe(403);

    const createSlot = await request(app)
      .post('/api/timetables')
      .set('Cookie', hodCse.cookies)
      .set('X-CSRF-Token', hodCse.csrf)
      .send({
        classRef: eceCls._id, subject: eceSubj._id, faculty: eceFac._id, academicYear: ay._id,
        dayOfWeek: 'Tuesday', period: 2, startTime: '10:00', endTime: '10:50', classroom: 'EC-102',
      });
    expect(createSlot.status).toBe(403);

    const delSlot = await request(app)
      .delete(`/api/timetables/${eceSlot._id}`)
      .set('Cookie', hodCse.cookies)
      .set('X-CSRF-Token', hodCse.csrf);
    expect(delSlot.status).toBe(403);

    const delMat = await request(app)
      .delete(`/api/study-materials/${eceMat._id}`)
      .set('Cookie', hodCse.cookies)
      .set('X-CSRF-Token', hodCse.csrf);
    expect(delMat.status).toBe(403);
  });

  it('prevents deleting subjects or classes that have dependent records', async () => {
    const admin = await loginAs('admin@campus.edu', 'Password@123');

    const delSubj = await request(app)
      .delete(`/api/subjects/${cseSubj._id}`)
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf);
    expect(delSubj.status).toBe(400);

    const delCls = await request(app)
      .delete(`/api/classes/${cseCls._id}`)
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf);
    expect(delCls.status).toBe(400);
    expect(cseTa._id).toBeTruthy();
  });
});
