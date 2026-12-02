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

describe('Phases 9, 10, 11 & 12: Announcements, Timetable Conflicts, Assignments, Materials & Dashboards', () => {
  let dept, course, subj1, subj2, ay, cls1, cls2, fac1, stu1;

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
    subj1 = await Subject.create({ name: 'Networks', code: 'CS304', department: dept._id, course: course._id, semester: 3 });
    subj2 = await Subject.create({ name: 'Compilers', code: 'CS305', department: dept._id, course: course._id, semester: 3 });
    ay = await AcademicYear.create({ name: '2026-2027', startDate: new Date('2026-07-01'), endDate: new Date('2027-05-31'), isCurrent: true });
    cls1 = await ClassModel.create({ name: 'CSE-2A', department: dept._id, course: course._id, academicYear: ay._id, year: 2, semester: 3, section: 'A' });
    cls2 = await ClassModel.create({ name: 'CSE-2B', department: dept._id, course: course._id, academicYear: ay._id, year: 2, semester: 3, section: 'B' });

    await User.create({ name: 'Admin', email: 'admin@campus.edu', password: 'Password@123', role: 'admin' });
    const uHod = await User.create({ name: 'HOD', email: 'hod@campus.edu', password: 'Password@123', role: 'hod', department: dept._id });
    dept.hod = uHod._id;
    await dept.save();

    const uFac = await User.create({ name: 'Faculty', email: 'fac@campus.edu', password: 'Password@123', role: 'faculty', department: dept._id });
    fac1 = await Faculty.create({ user: uFac._id, employeeId: 'EMPCSE001', fullName: 'Faculty', email: 'fac@campus.edu', phone: '900', gender: 'male', department: dept._id });
    await TeachingAssignment.create({ faculty: fac1._id, subject: subj1._id, classRef: cls1._id, academicYear: ay._id });

    const uStu = await User.create({ name: 'Student 1', email: 's1@campus.edu', password: 'Password@123', role: 'student', department: dept._id });
    stu1 = await Student.create({
      user: uStu._id, rollNumber: 'CC25CSE0001', fullName: 'Student 1', email: 's1@campus.edu', phone: '911', dateOfBirth: new Date('2006-01-01'),
      gender: 'male', department: dept._id, course: course._id, classRef: cls1._id, year: 2, semester: 3, section: 'A', admissionYear: 2025,
    });
  });

  it('prevents faculty, classroom, and duplicate class timetable conflicts', async () => {
    const admin = await loginAs('admin@campus.edu', 'Password@123');

    const slot1 = await request(app)
      .post('/api/timetables')
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        classRef: cls1._id,
        subject: subj1._id,
        faculty: fac1._id,
        academicYear: ay._id,
        dayOfWeek: 'Monday',
        period: 1,
        startTime: '09:00',
        endTime: '09:50',
        classroom: 'LH-101',
      });
    expect(slot1.status).toBe(201);

    // Faculty conflict: same faculty at Monday Period 1 for cls2
    const facConflict = await request(app)
      .post('/api/timetables')
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        classRef: cls2._id,
        subject: subj2._id,
        faculty: fac1._id,
        academicYear: ay._id,
        dayOfWeek: 'Monday',
        period: 1,
        startTime: '09:00',
        endTime: '09:50',
        classroom: 'LH-102',
      });
    expect(facConflict.status).toBe(409);

    // Classroom conflict: different faculty, same classroom LH-101
    const uFac2 = await User.create({ name: 'Fac 2', email: 'fac2@campus.edu', password: 'Password@123', role: 'faculty', department: dept._id });
    const fac2 = await Faculty.create({ user: uFac2._id, employeeId: 'EMPCSE002', fullName: 'Fac 2', email: 'fac2@campus.edu', phone: '902', gender: 'female', department: dept._id });

    const roomConflict = await request(app)
      .post('/api/timetables')
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        classRef: cls2._id,
        subject: subj2._id,
        faculty: fac2._id,
        academicYear: ay._id,
        dayOfWeek: 'Monday',
        period: 1,
        startTime: '09:00',
        endTime: '09:50',
        classroom: 'LH-101',
      });
    expect(roomConflict.status).toBe(409);

    // Duplicate class conflict: cls1 Monday Period 1
    const clsConflict = await request(app)
      .post('/api/timetables')
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        classRef: cls1._id,
        subject: subj2._id,
        faculty: fac2._id,
        academicYear: ay._id,
        dayOfWeek: 'Monday',
        period: 1,
        startTime: '09:00',
        endTime: '09:50',
        classroom: 'LH-103',
      });
    expect(clsConflict.status).toBe(409);
  });

  it('supports announcements, assignments, late/on-time submissions, grading, study materials & all 4 dashboards', async () => {
    const admin = await loginAs('admin@campus.edu', 'Password@123');
    const hod = await loginAs('hod@campus.edu', 'Password@123');
    const fac = await loginAs('fac@campus.edu', 'Password@123');
    const stu = await loginAs('s1@campus.edu', 'Password@123');

    // Announcement: faculty cannot publish college-wide notice
    const facCollege = await request(app)
      .post('/api/announcements')
      .set('Cookie', fac.cookies)
      .set('X-CSRF-Token', fac.csrf)
      .send({ title: 'Unauthorized', content: 'Should fail', scope: 'college' });
    expect(facCollege.status).toBe(403);

    const adminNotice = await request(app)
      .post('/api/announcements')
      .set('Cookie', admin.cookies)
      .set('X-CSRF-Token', admin.csrf)
      .send({ title: 'Annual Convocation', content: 'Scheduled Dec 20', category: 'event', scope: 'college', isPinned: true });
    expect(adminNotice.status).toBe(201);

    // Student receives notification & reads announcement
    const notifs = await request(app).get('/api/notifications').set('Cookie', stu.cookies);
    expect(notifs.status).toBe(200);
    expect(notifs.body.data.length).toBeGreaterThanOrEqual(1);

    // Faculty creates assignment
    const assignRes = await request(app)
      .post('/api/assignments')
      .set('Cookie', fac.cookies)
      .set('X-CSRF-Token', fac.csrf)
      .send({
        title: 'TCP Socket Lab',
        description: 'Implement echo server',
        subject: subj1._id,
        classRef: cls1._id,
        dueDate: new Date(Date.now() + 86400000).toISOString(),
        maxMarks: 20,
      });
    expect(assignRes.status).toBe(201);
    const assignId = assignRes.body.data._id;

    // Student submits assignment file
    const subRes = await request(app)
      .post(`/api/assignments/${assignId}/submit`)
      .set('Cookie', stu.cookies)
      .set('X-CSRF-Token', stu.csrf)
      .attach('file', Buffer.from('Sample assignment PDF content'), 'lab1.pdf');
    expect(subRes.status).toBe(201);
    expect(subRes.body.data.isLate).toBe(false);

    // Faculty grades submission
    const gradeRes = await request(app)
      .patch(`/api/assignments/submissions/${subRes.body.data._id}/grade`)
      .set('Cookie', fac.cookies)
      .set('X-CSRF-Token', fac.csrf)
      .send({ marksObtained: 18, feedback: 'Clean implementation' });
    expect(gradeRes.status).toBe(200);
    expect(gradeRes.body.data.marksObtained).toBe(18);
    expect(gradeRes.body.data.status).toBe('graded');

    // Study material upload
    const matRes = await request(app)
      .post('/api/study-materials')
      .set('Cookie', fac.cookies)
      .set('X-CSRF-Token', fac.csrf)
      .field('title', 'OSI Model Slides')
      .field('subject', String(subj1._id))
      .field('classRef', String(cls1._id))
      .attach('file', Buffer.from('PPT bytes'), 'osi.pptx');
    expect(matRes.status).toBe(201);
    expect(matRes.body.data.fileType).toBe('ppt');

    // Verify all 4 role dashboards return 200
    for (const session of [admin, hod, fac, stu]) {
      const dash = await request(app).get('/api/dashboard/summary').set('Cookie', session.cookies);
      expect(dash.status).toBe(200);
      expect(dash.body.data.stats).toBeTruthy();
    }
  });
});
