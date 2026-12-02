import { Router } from 'express';
import {
  createTeachingAssignment,
  deleteTeachingAssignment,
  listTeachingAssignments,
} from '../controllers/allocationController.js';
import { authorize, protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { teachingAssignmentSchema } from '../validators/peopleValidator.js';

const router = Router();
router.use(protect);

router.get('/', authorize('admin', 'hod', 'faculty'), listTeachingAssignments);
router.post('/', authorize('admin', 'hod'), validate({ body: teachingAssignmentSchema }), createTeachingAssignment);
router.delete('/:id', authorize('admin', 'hod'), deleteTeachingAssignment);

export default router;
