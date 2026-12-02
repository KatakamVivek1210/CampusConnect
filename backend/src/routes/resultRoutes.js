import { Router } from 'express';
import { getResultReports, getStudentResults } from '../controllers/examController.js';
import { authorize, protect } from '../middleware/auth.js';

const router = Router();
router.use(protect);

router.get('/reports', authorize('admin', 'hod'), getResultReports);
router.get('/student/:id', getStudentResults);

export default router;
