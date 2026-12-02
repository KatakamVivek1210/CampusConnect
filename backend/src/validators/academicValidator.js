import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

export const departmentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(20).toUpperCase(),
  description: z.string().trim().max(500).optional().default(''),
  isActive: z.boolean().optional(),
});

export const assignHodSchema = z.object({
  userId: objectId.nullable(),
});

export const courseSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(24).toUpperCase(),
  department: objectId,
  durationYears: z.coerce.number().int().min(1).max(6).default(4),
  totalSemesters: z.coerce.number().int().min(1).max(12).default(8),
  isActive: z.boolean().optional(),
});

export const subjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(24).toUpperCase(),
  department: objectId,
  course: objectId,
  semester: z.coerce.number().int().min(1).max(12),
  credits: z.coerce.number().min(1).max(10).default(4),
  type: z.enum(['theory', 'practical', 'elective']).default('theory'),
  isActive: z.boolean().optional(),
});

export const gradingRuleItemSchema = z.object({
  grade: z.string().trim().min(1).max(10),
  minPercentage: z.coerce.number().min(0).max(100),
  maxPercentage: z.coerce.number().min(0).max(100),
  gradePoint: z.coerce.number().min(0).max(10),
  pass: z.boolean().default(true),
});

export const academicYearSchema = z.object({
  name: z.string().trim().min(4).max(30),
  startDate: z.string().min(4),
  endDate: z.string().min(4),
  isCurrent: z.boolean().optional().default(false),
  attendanceThreshold: z.coerce.number().min(0).max(100).optional().default(75),
  gradingRules: z.array(gradingRuleItemSchema).min(1).optional(),
});

export const classSchema = z.object({
  name: z.string().trim().min(2).max(80),
  department: objectId,
  course: objectId,
  academicYear: objectId,
  year: z.coerce.number().int().min(1).max(6),
  semester: z.coerce.number().int().min(1).max(12),
  section: z.string().trim().min(1).max(10).toUpperCase(),
  roomNumber: z.string().trim().max(30).optional().default(''),
  classAdvisor: objectId.optional().nullable(),
  isActive: z.boolean().optional(),
});
