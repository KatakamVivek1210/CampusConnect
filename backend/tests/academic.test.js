import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { setupTestDB, teardownTestDB, clearTestDB } from './helpers/testDb.js';

const loginAs = async (email, password) => {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return { cookies: res.headers['set-cookie'], csrf: res.body.data.csrfToken };
};

describe('Phase 4: Departments, Courses, Subjects, Academic Years & Classes', () => {
  beforeAll(async () => {
    await setupTestDB();
  }, 60000);

  afterAll(async () => {
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  it('creates departments, courses, subjects, academic years, and classes with referential validation', async () => {
    await User.create({
      name: 'Admin User',
      email: 'admin@campus.edu',
      password: 'Password@123',
      role: 'admin',
    });

    const { cookies, csrf } = await loginAs('admin@campus.edu', 'Password@123');

    const dept1 = await request(app)
      .post('/api/departments')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({ name: 'Computer Science', code: 'CSE', description: 'CS Dept' });
    expect(dept1.status).toBe(201);

    const dept2 = await request(app)
      .post('/api/departments')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({ name: 'Mechanical Engg', code: 'ME', description: 'ME Dept' });
    expect(dept2.status).toBe(201);

    const course1 = await request(app)
      .post('/api/courses')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({
        name: 'B.Tech CSE',
        code: 'BTCSE',
        department: dept1.body.data._id,
        durationYears: 4,
        totalSemesters: 8,
      });
    expect(course1.status).toBe(201);

    // Prevent invalid subject allocation (course belongs to dept1, passing dept2)
    const invalidSubj = await request(app)
      .post('/api/subjects')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({
        name: 'Data Structures',
        code: 'CS201',
        department: dept2.body.data._id,
        course: course1.body.data._id,
        semester: 3,
      });
    expect(invalidSubj.status).toBe(400);

    const validSubj = await request(app)
      .post('/api/subjects')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({
        name: 'Data Structures',
        code: 'CS201',
        department: dept1.body.data._id,
        course: course1.body.data._id,
        semester: 3,
      });
    expect(validSubj.status).toBe(201);

    const ay = await request(app)
      .post('/api/academic-years')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({
        name: '2026-2027',
        startDate: '2026-07-01',
        endDate: '2027-05-31',
        isCurrent: true,
      });
    expect(ay.status).toBe(201);

    const cls = await request(app)
      .post('/api/classes')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({
        name: 'CSE-2A',
        department: dept1.body.data._id,
        course: course1.body.data._id,
        academicYear: ay.body.data._id,
        year: 2,
        semester: 3,
        section: 'A',
      });
    expect(cls.status).toBe(201);

    // Duplicate class section fails with 409
    const dupCls = await request(app)
      .post('/api/classes')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({
        name: 'CSE-2A-DUP',
        department: dept1.body.data._id,
        course: course1.body.data._id,
        academicYear: ay.body.data._id,
        year: 2,
        semester: 3,
        section: 'A',
      });
    expect(dupCls.status).toBe(409);
  });
});
