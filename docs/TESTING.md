# CampusConnect Testing & Security Verification

## Automated Test Suites

### Backend Integration & Security Suite (`backend/tests/`)
Uses **Vitest**, **Supertest**, and **MongoMemoryReplSet** (real MongoDB engine supporting multi-document transactions and compound unique indexes):

1. `tests/health.test.js`
   - `GET /api/health` returns 200 and JSON health metadata.
   - Unknown routes return consistent 404 JSON error.
2. `tests/auth.test.js`
   - Valid login issues HttpOnly `cc_access_token` and `cc_refresh_token` cookies without leaking passwords.
   - CSRF header enforcement (`X-CSRF-Token` required on state-changing requests).
   - Logout increments `tokenVersion` and immediately invalidates replayed cookies.
   - RBAC blocks students from `/api/users`; account deactivation immediately revokes active sessions and blocks new logins.
   - Forgot/reset password & change-password flows, plus NoSQL operator injection (`{ $ne: '' }`) rejection.
3. `tests/academic.test.js`
   - Department, Course, Subject, AcademicYear, and Class creation.
   - Referential validation blocks cross-department subject/course allocations and duplicate class sections.
4. `tests/people_allocations.test.js`
   - Transactional Student & Faculty creation with sequential Roll Number (`CC25CSE0001`) and Employee ID (`EMPME001`).
   - IDOR protection blocks Student A from accessing Student B's profile.
   - Department isolation blocks ME HOD from accessing CSE students.
   - Teaching assignments, CSV import, and CSV export.
5. `tests/attendance.test.js`
   - Only assigned faculty can mark attendance for a subject/class (403 for unassigned faculty).
   - Duplicate `(student, subject, dateKey, period)` attendance rejected with 409.
   - Attendance percentage formula & shortage detection verified.
   - Student correction request + HOD approval workflow updates attendance and recalculates percentage.
6. `tests/exams_marks.test.js`
   - Configurable grading rules evaluated dynamically.
   - Students cannot upload/modify marks (403) and cannot view unpublished results.
   - HOD/Admin result publication exposes grades; post-publication direct edits blocked; marks correction approval recalculates grade.
7. `tests/campus_modules.test.js`
   - Timetable conflict detection prevents faculty, classroom, and duplicate class overlaps (409).
   - Announcement scope RBAC, notification dispatch, assignment submission, grading, study materials upload, and all 4 role dashboard endpoints.
8. `tests/seed.test.js`
   - Full `seedDatabase()` execution verified against MongoDB schemas.

### Frontend Test Suite (`frontend/src/test/`)
Uses **Vitest**, **jsdom**, and **React Testing Library**:
- `src/test/app.test.jsx`: Verifies unauthenticated redirect to `/login` and cross-role redirect (e.g. Student blocked from `/admin` and redirected to `/student`).

## Running Tests
```bash
# Backend
cd backend && npm test

# Frontend
cd frontend && npm test && npm run build
```
