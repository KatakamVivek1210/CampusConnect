import { Router } from 'express';
import {
  createFaculty,
  getFacultyById,
  getFacultyWorkload,
  getMyFacultyProfile,
  listFaculty,
  toggleFacultyStatus,
  uploadFacultyPhoto,
  updateFaculty,
} from '../controllers/facultyController.js';
import { authorize, protect } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { createFacultySchema, updateFacultySchema } from '../validators/peopleValidator.js';

const router = Router();
router.use(protect);

router.get('/me', authorize('faculty', 'hod'), getMyFacultyProfile);
router.get('/workload', authorize('admin', 'hod'), getFacultyWorkload);
router.get('/', authorize('admin', 'hod'), listFaculty);
router.post('/', authorize('admin', 'hod'), validate({ body: createFacultySchema }), createFaculty);
router.get('/:id', authorize('admin', 'hod', 'faculty'), getFacultyById);
router.put('/:id', authorize('admin', 'hod'), validate({ body: updateFacultySchema }), updateFaculty);
router.patch('/:id/status', authorize('admin', 'hod'), toggleFacultyStatus);
router.post('/:id/photo', authorize('admin', 'hod', 'faculty'), uploadImage.single('photo'), uploadFacultyPhoto);

export default router;
