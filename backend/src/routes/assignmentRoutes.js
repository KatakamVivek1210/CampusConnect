import { Router } from 'express';
import {
  createAssignment,
  gradeSubmission,
  listAssignments,
  listSubmissions,
  submitAssignment,
} from '../controllers/assignmentController.js';
import { authorize, protect } from '../middleware/auth.js';
import { uploadDocument } from '../middleware/upload.js';

const router = Router();
router.use(protect);

router.get('/', listAssignments);
router.post('/', authorize('faculty', 'hod'), uploadDocument.single('instructions'), createAssignment);
router.post('/:id/submit', authorize('student'), uploadDocument.single('file'), submitAssignment);
router.get('/submissions', authorize('faculty', 'hod', 'admin'), listSubmissions);
router.patch('/submissions/:id/grade', authorize('faculty'), gradeSubmission);

export default router;
