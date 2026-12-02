import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { setupTestDB, teardownTestDB, clearTestDB } from './helpers/testDb.js';
import { generateRandomToken, hashToken } from '../src/utils/tokens.js';

describe('Phase 2: Authentication, Cookies, CSRF & RBAC', () => {
  beforeAll(async () => {
    await setupTestDB();
  }, 60000);

  afterAll(async () => {
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  it('logs in with valid credentials, sets HttpOnly cookies, and rejects unauthenticated requests', async () => {
    await User.create({
      name: 'Admin User',
      email: 'admin@campus.edu',
      password: 'Password@123',
      role: 'admin',
    });

    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@campus.edu', password: 'Password@123' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.email).toBe('admin@campus.edu');
    expect(loginRes.body.data.user.password).toBeUndefined();
    expect(loginRes.body.data.csrfToken).toBeTruthy();

    const cookies = loginRes.headers['set-cookie'];
    expect(cookies.some((c) => c.includes('cc_access_token') && c.includes('HttpOnly'))).toBe(true);
    expect(cookies.some((c) => c.includes('cc_refresh_token') && c.includes('HttpOnly'))).toBe(true);

    const meRes = await request(app).get('/api/auth/me').set('Cookie', cookies);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.role).toBe('admin');
  });

  it('enforces CSRF on state-changing requests and invalidates tokens on logout', async () => {
    await User.create({
      name: 'Student One',
      email: 'student@campus.edu',
      password: 'Password@123',
      role: 'student',
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student@campus.edu', password: 'Password@123' });

    const cookies = loginRes.headers['set-cookie'];
    const csrfToken = loginRes.body.data.csrfToken;

    // Missing CSRF header -> 403
    const noCsrf = await request(app).post('/api/auth/logout').set('Cookie', cookies);
    expect(noCsrf.status).toBe(403);

    // Valid CSRF -> 200 and tokenVersion incremented
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrfToken);
    expect(logoutRes.status).toBe(200);

    // Reusing old cookies after logout fails because tokenVersion incremented
    const replayMe = await request(app).get('/api/auth/me').set('Cookie', cookies);
    expect(replayMe.status).toBe(401);
  });

  it('enforces RBAC on admin user management and blocks deactivated accounts', async () => {
    const admin = await User.create({
      name: 'Admin User',
      email: 'admin@campus.edu',
      password: 'Password@123',
      role: 'admin',
    });
    const student = await User.create({
      name: 'Student User',
      email: 'student@campus.edu',
      password: 'Password@123',
      role: 'student',
    });

    const studentLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student@campus.edu', password: 'Password@123' });

    const studentForbidden = await request(app)
      .get('/api/users')
      .set('Cookie', studentLogin.headers['set-cookie']);
    expect(studentForbidden.status).toBe(403);

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@campus.edu', password: 'Password@123' });

    const deactivate = await request(app)
      .patch(`/api/users/${student._id}/status`)
      .set('Cookie', adminLogin.headers['set-cookie'])
      .set('X-CSRF-Token', adminLogin.body.data.csrfToken)
      .send({ isActive: false });

    expect(deactivate.status).toBe(200);
    expect(deactivate.body.data.isActive).toBe(false);

    // Deactivated user's existing cookie is rejected and new login is blocked
    const studentMeAfter = await request(app)
      .get('/api/auth/me')
      .set('Cookie', studentLogin.headers['set-cookie']);
    expect(studentMeAfter.status).toBe(403);

    const blockedLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student@campus.edu', password: 'Password@123' });
    expect(blockedLogin.status).toBe(403);
    expect(admin._id).toBeTruthy();
  });

  it('supports change-password and reset-password flows and blocks NoSQL operator injection', async () => {
    const user = await User.create({
      name: 'Faculty User',
      email: 'faculty@campus.edu',
      password: 'Password@123',
      role: 'faculty',
    });

    // NoSQL operator injection attempt in login
    const injectionRes = await request(app)
      .post('/api/auth/login')
      .send({ email: { $ne: '' }, password: { $ne: '' } });
    expect(injectionRes.status).toBe(400);

    // Set a reset token manually and reset password
    const rawToken = generateRandomToken();
    user.passwordResetToken = hashToken(rawToken);
    user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, newPassword: 'NewPassword@456' });
    expect(resetRes.status).toBe(200);

    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'faculty@campus.edu', password: 'NewPassword@456' });
    expect(newLogin.status).toBe(200);

    const changeRes = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', newLogin.headers['set-cookie'])
      .set('X-CSRF-Token', newLogin.body.data.csrfToken)
      .send({ currentPassword: 'NewPassword@456', newPassword: 'FinalPassword@789' });
    expect(changeRes.status).toBe(200);
  });
});
