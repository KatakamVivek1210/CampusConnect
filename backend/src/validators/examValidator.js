import { z } from 'zod';
import { gradingRuleItemSchema } from './academicValidator.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

export const createExamSchema = z.object({
  title: z.string().trim().min(2).max(120),
  examType: z.enum(['internal', 'practical', 'semester']),
  academicYear: objectId,
  department: objectId,
  course: objectId,
  semester: z.coerce.number().int().min(1).max(12),
  examDate: z.string().min(4),
  maxMarks: z.coerce.number().min(1).max(1000).default(100),
  passingMarks: z.coerce.number().min(0).max(1000).default(40),
  gradingRules: z.array(gradingRuleItemSchema).min(1).optional(),
});

export const bulkMarksSchema = z.object({
  examination: objectId,
  subject: objectId,
  classRef: objectId,
  entries: z
    .array(
      z.object({
        student: objectId,
        marksObtained: z.coerce.number().min(0),
        remarks: z.string().trim().max(200).optional().default(''),
      })
    )
    .min(1),
});

export const updateMarksSchema = z.object({
  marksObtained: z.coerce.number().min(0),
  remarks: z.string().trim().max(200).optional(),
});

export const marksCorrectionRequestSchema = z.object({
  requestedMarks: z.coerce.number().min(0),
  reason: z.string().trim().min(5).max(500),
});

export const marksCorrectionReviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reviewNote: z.string().trim().max(500).optional().default(''),
});
