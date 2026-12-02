import { Router } from 'express';
import {
  deleteStudyMaterial,
  listStudyMaterials,
  uploadStudyMaterial,
} from '../controllers/assignmentController.js';
import { authorize, protect } from '../middleware/auth.js';
import { uploadDocument } from '../middleware/upload.js';

const router = Router();
router.use(protect);

router.get('/', listStudyMaterials);
router.post('/', authorize('faculty', 'hod'), uploadDocument.single('file'), uploadStudyMaterial);
router.delete('/:id', authorize('faculty', 'hod', 'admin'), deleteStudyMaterial);

export default router;
