import { Router } from 'express';
import {
  createExamination,
  listExaminations,
  publishExaminationResults,
} from '../controllers/examController.js';
import { authorize, protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createExamSchema } from '../validators/examValidator.js';

const router = Router();
router.use(protect);

router.get('/', listExaminations);
router.post('/', authorize('admin', 'hod'), validate({ body: createExamSchema }), createExamination);
router.patch('/:id/publish', authorize('admin', 'hod'), publishExaminationResults);

export default router;
