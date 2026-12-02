import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

export const bulkAttendanceSchema = z.object({
  classRef: objectId,
  subject: objectId,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Date must start with YYYY-MM-DD'),
  period: z.coerce.number().int().min(1).max(10),
  records: z
    .array(
      z.object({
        student: objectId,
        status: z.enum(['present', 'absent', 'on-leave']),
        remarks: z.string().trim().max(200).optional().default(''),
      })
    )
    .min(1, 'At least one student record is required'),
});

export const updateAttendanceSchema = z.object({
  status: z.enum(['present', 'absent', 'on-leave']),
  remarks: z.string().trim().max(200).optional(),
});

export const correctionRequestSchema = z.object({
  requestedStatus: z.enum(['present', 'absent', 'on-leave']),
  reason: z.string().trim().min(5, 'Reason must be at least 5 characters').max(500),
});

export const correctionReviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reviewNote: z.string().trim().max(500).optional().default(''),
});
