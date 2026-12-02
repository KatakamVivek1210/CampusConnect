import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

export const createStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128).optional().default('Student@123'),
  rollNumber: z.string().trim().toUpperCase().optional(),
  phone: z.string().trim().min(7).max(20),
  dateOfBirth: z.string().min(4),
  gender: z.enum(['male', 'female', 'other']),
  address: z
    .object({
      line1: z.string().trim().optional().default(''),
      city: z.string().trim().optional().default(''),
      state: z.string().trim().optional().default(''),
      postalCode: z.string().trim().optional().default(''),
    })
    .optional()
    .default({}),
  parentDetails: z
    .object({
      fatherName: z.string().trim().optional().default(''),
      motherName: z.string().trim().optional().default(''),
      guardianName: z.string().trim().optional().default(''),
      guardianPhone: z.string().trim().optional().default(''),
      guardianEmail: z.string().trim().email().or(z.literal('')).optional().default(''),
    })
    .optional()
    .default({}),
  department: objectId,
  course: objectId,
  classRef: objectId.optional().nullable(),
  year: z.coerce.number().int().min(1).max(6),
  semester: z.coerce.number().int().min(1).max(12),
  section: z.string().trim().min(1).max(10).toUpperCase(),
  admissionYear: z.coerce.number().int().min(1990).max(2100),
});

export const updateStudentSchema = createStudentSchema.omit({ password: true }).partial();

export const createFacultySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128).optional().default('Faculty@123'),
  employeeId: z.string().trim().toUpperCase().optional(),
  phone: z.string().trim().min(7).max(20),
  gender: z.enum(['male', 'female', 'other']),
  designation: z.string().trim().min(2).max(80).default('Assistant Professor'),
  qualification: z.string().trim().max(120).optional().default(''),
  specialization: z.string().trim().max(120).optional().default(''),
  joiningDate: z.string().optional(),
  department: objectId,
});

export const updateFacultySchema = createFacultySchema.omit({ password: true }).partial();

export const enrollmentSchema = z.object({
  student: objectId,
  classRef: objectId,
  academicYear: objectId,
  semester: z.coerce.number().int().min(1).max(12),
  status: z.enum(['active', 'completed', 'dropped']).optional().default('active'),
});

export const teachingAssignmentSchema = z.object({
  faculty: objectId,
  subject: objectId,
  classRef: objectId,
  academicYear: objectId,
  weeklyHours: z.coerce.number().int().min(1).max(20).optional().default(4),
});
