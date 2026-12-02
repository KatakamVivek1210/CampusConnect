# CampusConnect — Complete College Management System

CampusConnect is a production-quality MERN (MongoDB, Express.js, React, Node.js) College Management System built with a single-college, multi-department architecture and strict Role-Based Access Control (RBAC) across four portals: **Admin**, **HOD**, **Faculty**, and **Student**.

---

## Key Features
- **Authentication & Security**: `bcryptjs` password hashing, JWT access & refresh tokens in secure HTTP-only cookies, double-submit CSRF protection (`X-CSRF-Token`), `tokenVersion` session invalidation on logout/deactivation/password change, Helmet headers, CORS allowlisting, rate limiting, Zod validation, NoSQL operator sanitization, and `AuditLog` tracking.
- **Academic Structure**: Departments, HOD assignments, Courses, Subjects, Configurable Academic Years (grading scale & attendance thresholds), and Classes/Sections.
- **Student & Faculty Lifecycle**: Auto-generated Roll Numbers & Employee IDs, CSV import/export, Student ID Card generator, Profile photos (Cloudinary with local `/uploads` fallback), Enrollments, Teaching Allocations, and Faculty Workload reports.
- **Attendance**: Period-wise bulk marking by assigned faculty only, duplicate prevention (`student + subject + dateKey + period`), attendance percentage calculation, shortage alerts, monthly reports, and HOD/Admin correction request approval workflow.
- **Examinations & Results**: Internal/Practical/Semester exams, configurable grading rules, pre-publication marks entry, HOD/Admin publication approval, SGPA & subject-wise student result dashboard, and post-publication marks correction workflow.
- **Timetable, Assignments, Materials & Notices**: Conflict-free timetable scheduling (prevents class, faculty, and room overlaps), assignments with file uploads and late tracking, subject study materials (PDF/PPT/DOC), scoped announcements (college/department/class) with pinning/read tracking, and in-app notifications.

---

## Local Setup Instructions

### Prerequisites
- Node.js >= 20
- MongoDB >= 6 (Local MongoDB Community Server or MongoDB Atlas connection string)

### 1. Backend Setup
```bash
cd backend
cp .env.example .env
# Edit .env with your MONGODB_URI, JWT secrets, and optional Cloudinary/SMTP credentials
npm install
npm run seed
npm run dev
```
The API runs on `http://localhost:5000` (health check: `GET /api/health`).

### 2. Frontend Setup
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
The React SPA runs on `http://localhost:5173` and proxies `/api` and `/uploads` to `http://localhost:5000`.

---

## Seeded Sample Credentials
After running `npm run seed` in `backend/`:

| Role | Email | Default Password |
| :--- | :--- | :--- |
| **Admin** | `admin@campusconnect.edu` | `Admin@1234` |
| **HOD (CSE)** | `hod.cse@campusconnect.edu` | `Hod@12345` |
| **Faculty** | `faculty1@campusconnect.edu` | `Faculty@123` |
| **Student** | `student1@campusconnect.edu` | `Student@123` |

*(Passwords can be overridden via `SEED_ADMIN_PASSWORD`, `SEED_HOD_PASSWORD`, `SEED_FACULTY_PASSWORD`, `SEED_STUDENT_PASSWORD` environment variables.)*

---

## External Service Environment Variables (Optional in Dev, Recommended for Production)
- **Cloudinary** (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`): When omitted, files are saved locally under `backend/uploads/`.
- **Nodemailer SMTP** (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`): When omitted, password reset emails log to server console in non-test mode.

---

## Deployment Guide

### 1. MongoDB Atlas
1. Create a cluster in MongoDB Atlas (M0 or higher — Atlas runs a replica set, enabling full multi-document Mongoose transactions).
2. Create a database user and whitelist your Render outbound IPs (or `0.0.0.0/0` if required).
3. Copy the connection URI into `MONGODB_URI`.

### 2. Backend on Render
1. Push repository to GitHub and create a **Web Service** using `render.yaml` (root directory `backend`, build `npm install`, start `npm start`).
2. Set production environment variables:
   - `NODE_ENV=production`
   - `MONGODB_URI=<Atlas URI>`
   - `CLIENT_URL=https://<your-vercel-domain>.vercel.app`
   - `JWT_ACCESS_SECRET=<64+ char random secret>`
   - `JWT_REFRESH_SECRET=<64+ char random secret>`
   - `COOKIE_SECURE=true`
   - `COOKIE_SAME_SITE=none`
   - Configure `CLOUDINARY_*` and `SMTP_*` keys.
3. Run `npm run seed` once via Render Shell to initialize the institutional admin and starter data.

### 3. Frontend on Vercel
1. Import the repository into Vercel with **Root Directory** set to `frontend`.
2. Build Command: `npm run build`, Output Directory: `dist`.
3. `frontend/vercel.json` is already configured with SPA rewrites.
4. Set environment variable:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`

---

## Documentation
- [REST API Documentation](docs/API.md)
- [Testing & Security Verification](docs/TESTING.md)
