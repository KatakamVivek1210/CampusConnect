import { Router } from 'express';
import { createEnrollment, deleteEnrollment, listEnrollments } from '../controllers/allocationController.js';
import { authorize, protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { enrollmentSchema } from '../validators/peopleValidator.js';

const router = Router();
router.use(protect);

router.get('/', authorize('admin', 'hod', 'faculty'), listEnrollments);
router.post('/', authorize('admin'), validate({ body: enrollmentSchema }), createEnrollment);
router.delete('/:id', authorize('admin'), deleteEnrollment);

export default router;
