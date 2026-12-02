# CampusConnect REST API Reference

Base URL: `/api`
Response Envelope:
```json
{
  "success": true,
  "message": "...",
  "data": {},
  "meta": { "page": 1, "limit": 10, "total": 100, "totalPages": 10 }
}
```
State-changing authenticated requests (`POST`, `PUT`, `PATCH`, `DELETE`) require the `X-CSRF-Token` header matching the `cc_csrf_token` cookie.

## Health
- `GET /api/health` — Service health status.

## Authentication (`/api/auth`)
- `GET /api/auth/csrf-token` — Issue CSRF token cookie & value.
- `POST /api/auth/login` — Authenticate with `{ email, password }`; sets HTTP-only `cc_access_token` & `cc_refresh_token`.
- `POST /api/auth/refresh` — Refresh access token using refresh cookie.
- `POST /api/auth/logout` — Increment `tokenVersion` and clear auth cookies.
- `GET /api/auth/me` — Fetch authenticated user + linked profile.
- `POST /api/auth/change-password` — Update password (invalidates old sessions).
- `POST /api/auth/forgot-password` — Request reset link via email.
- `POST /api/auth/reset-password` — Reset password using token.

## User Accounts (`/api/users`) — Admin only
- `GET /api/users` — Paginated list with `?search=&role=&isActive=&department=`.
- `POST /api/users` — Create admin/user account.
- `PATCH /api/users/:id/status` — Activate or deactivate account.

## Academic Structure
- **Departments (`/api/departments`)**: `GET /`, `POST /` (Admin), `PUT /:id` (Admin), `PATCH /:id/hod` (Admin), `DELETE /:id` (Admin).
- **Courses (`/api/courses`)**: `GET /`, `POST /` (Admin), `PUT /:id` (Admin), `DELETE /:id` (Admin).
- **Subjects (`/api/subjects`)**: `GET /`, `POST /` (Admin), `PUT /:id` (Admin), `DELETE /:id` (Admin).
- **Academic Years (`/api/academic-years`)**: `GET /`, `POST /` (Admin), `PUT /:id` (Admin).
- **Classes (`/api/classes`)**: `GET /`, `POST /` (Admin), `PUT /:id` (Admin), `DELETE /:id` (Admin).

## Students (`/api/students`)
- `GET /api/students` — Search & filter by department, course, year, semester, section, classRef (Admin, HOD [dept-scoped], Faculty [assigned classes]).
- `GET /api/students/me` — Student self-profile.
- `GET /api/students/:id` — Student details (IDOR & department-scoped).
- `POST /api/students` — Register student & User account transactionally (Admin).
- `PUT /api/students/:id` — Update student & sync User (Admin).
- `PATCH /api/students/:id/status` / `DELETE /api/students/:id` — Activate/deactivate student & User (Admin).
- `POST /api/students/:id/photo` — Upload profile photo (Admin/Student self).
- `GET /api/students/:id/id-card` — Generate student ID card data.
- `GET /api/students/export` — Export filtered students CSV (Admin/HOD).
- `POST /api/students/import` — Bulk import students CSV (Admin).

## Faculty (`/api/faculty`)
- `GET /api/faculty` — List faculty (Admin, HOD [dept-scoped]).
- `GET /api/faculty/me` — Faculty/HOD own profile & assignments.
- `GET /api/faculty/workload` — Faculty workload report (Admin/HOD).
- `GET /api/faculty/:id` — Faculty detail.
- `POST /api/faculty` — Register faculty & User (Admin/HOD).
- `PUT /api/faculty/:id` — Update faculty (Admin/HOD).
- `PATCH /api/faculty/:id/status` — Toggle active status (Admin/HOD).
- `POST /api/faculty/:id/photo` — Upload profile photo.

## Enrollments & Teaching Assignments
- `GET /api/enrollments`, `POST /api/enrollments` (Admin), `DELETE /api/enrollments/:id` (Admin).
- `GET /api/teaching-assignments`, `POST /api/teaching-assignments` (Admin/HOD), `DELETE /api/teaching-assignments/:id` (Admin/HOD).

## Attendance (`/api/attendance`)
- `POST /api/attendance/bulk` — Mark period attendance (assigned Faculty/HOD/Admin); blocks duplicates.
- `GET /api/attendance/history` — Attendance history log.
- `GET /api/attendance/student/:id` — Student subject-wise percentage & shortage alerts (`:id` or `me`).
- `GET /api/attendance/reports` — Monthly & shortage reports (Admin/HOD).
- `PUT /api/attendance/:id` — Authorized attendance edit.
- `POST /api/attendance/:id/correction-request` — Request correction (Student/Faculty).
- `GET /api/attendance/correction-requests` — Pending queue (Admin/HOD).
- `PATCH /api/attendance/:id/correction-review` — Approve/reject correction (Admin/HOD).

## Examinations, Marks & Results
- `GET /api/examinations`, `POST /api/examinations` (Admin/HOD), `PATCH /api/examinations/:id/publish` (Admin/HOD).
- `GET /api/marks`, `POST /api/marks/bulk`, `PUT /api/marks/:id`.
- `POST /api/marks/:id/correction-request` (Faculty), `GET /api/marks/correction-requests`, `PATCH /api/marks/:id/correction-review` (Admin/HOD).
- `GET /api/results/student/:id` — Published student results & SGPA (`:id` or `me`).
- `GET /api/results/reports` — Subject-wise pass/fail analytics (Admin/HOD).

## Timetables (`/api/timetables`)
- `GET /api/timetables` — Weekly slots (class, faculty, or student view).
- `POST /api/timetables` — Create slot with class, faculty & classroom conflict checks (Admin/HOD).
- `PUT /api/timetables/:id`, `DELETE /api/timetables/:id`.

## Announcements, Notifications, Assignments & Study Materials
- `GET /api/announcements`, `POST /api/announcements`, `PATCH /api/announcements/:id`, `POST /api/announcements/:id/read`, `DELETE /api/announcements/:id`.
- `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`.
- `GET /api/assignments`, `POST /api/assignments`, `POST /api/assignments/:id/submit`, `GET /api/assignments/submissions`, `PATCH /api/assignments/submissions/:id/grade`.
- `GET /api/study-materials`, `POST /api/study-materials`, `DELETE /api/study-materials/:id`.

## Dashboards (`/api/dashboard`)
- `GET /api/dashboard/summary` — Role-specific KPIs and chart datasets.
