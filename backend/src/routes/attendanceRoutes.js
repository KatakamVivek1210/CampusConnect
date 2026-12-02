import { Router } from 'express';
import {
  getAttendanceHistory,
  getAttendanceReports,
  getStudentAttendance,
  listCorrectionRequests,
  markBulkAttendance,
  requestAttendanceCorrection,
  reviewCorrectionRequest,
  updateAttendanceRecord,
} from '../controllers/attendanceController.js';
import { authorize, protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  bulkAttendanceSchema,
  correctionRequestSchema,
  correctionReviewSchema,
  updateAttendanceSchema,
} from '../validators/attendanceValidator.js';

const router = Router();
router.use(protect);

router.post('/bulk', authorize('faculty', 'hod', 'admin'), validate({ body: bulkAttendanceSchema }), markBulkAttendance);
router.post('/', authorize('faculty', 'hod', 'admin'), validate({ body: bulkAttendanceSchema }), markBulkAttendance);
router.get('/history', authorize('faculty', 'hod', 'admin'), getAttendanceHistory);
router.get('/reports', authorize('admin', 'hod'), getAttendanceReports);
router.get('/correction-requests', authorize('admin', 'hod'), listCorrectionRequests);
router.get('/student/:id', getStudentAttendance);
router.put('/:id', authorize('faculty', 'hod', 'admin'), validate({ body: updateAttendanceSchema }), updateAttendanceRecord);
router.post(
  '/:id/correction-request',
  authorize('student', 'faculty'),
  validate({ body: correctionRequestSchema }),
  requestAttendanceCorrection
);
router.patch(
  '/:id/correction-review',
  authorize('admin', 'hod'),
  validate({ body: correctionReviewSchema }),
  reviewCorrectionRequest
);

export default router;
