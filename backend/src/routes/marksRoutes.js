import { Router } from 'express';
import {
  enterBulkMarks,
  listMarks,
  listMarksCorrectionRequests,
  requestMarksCorrection,
  reviewMarksCorrection,
  updateMarksRecord,
} from '../controllers/examController.js';
import { authorize, protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  bulkMarksSchema,
  marksCorrectionRequestSchema,
  marksCorrectionReviewSchema,
  updateMarksSchema,
} from '../validators/examValidator.js';

const router = Router();
router.use(protect);

router.get('/', authorize('admin', 'hod', 'faculty'), listMarks);
router.post('/bulk', authorize('faculty', 'hod', 'admin'), validate({ body: bulkMarksSchema }), enterBulkMarks);
router.post('/', authorize('faculty', 'hod', 'admin'), validate({ body: bulkMarksSchema }), enterBulkMarks);
router.get('/correction-requests', authorize('admin', 'hod'), listMarksCorrectionRequests);
router.put('/:id', authorize('faculty', 'hod', 'admin'), validate({ body: updateMarksSchema }), updateMarksRecord);
router.post(
  '/:id/correction-request',
  authorize('faculty'),
  validate({ body: marksCorrectionRequestSchema }),
  requestMarksCorrection
);
router.patch(
  '/:id/correction-review',
  authorize('admin', 'hod'),
  validate({ body: marksCorrectionReviewSchema }),
  reviewMarksCorrection
);

export default router;
