import { Router } from 'express';
import { z } from 'zod';
import {
  createTimetableSlot,
  deleteTimetableSlot,
  listTimetables,
  updateTimetableSlot,
} from '../controllers/timetableController.js';
import { authorize, protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID');
const slotSchema = z.object({
  classRef: objectId,
  subject: objectId,
  faculty: objectId,
  academicYear: objectId,
  dayOfWeek: z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']),
  period: z.coerce.number().int().min(1).max(8),
  startTime: z.string().trim().min(3),
  endTime: z.string().trim().min(3),
  classroom: z.string().trim().min(1).max(30),
});

const router = Router();
router.use(protect);

router.get('/', listTimetables);
router.post('/', authorize('admin', 'hod'), validate({ body: slotSchema }), createTimetableSlot);
router.put('/:id', authorize('admin', 'hod'), validate({ body: slotSchema.partial() }), updateTimetableSlot);
router.delete('/:id', authorize('admin', 'hod'), deleteTimetableSlot);

export default router;
