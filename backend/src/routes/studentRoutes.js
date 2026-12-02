import { Router } from 'express';
import {
  createStudent,
  deactivateStudent,
  exportStudentsCsv,
  getMyStudentProfile,
  getStudentById,
  getStudentIdCard,
  importStudentsCsv,
  listStudents,
  updateStudent,
  uploadStudentPhoto,
} from '../controllers/studentController.js';
import { authorize, protect } from '../middleware/auth.js';
import { uploadCsv, uploadImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { createStudentSchema, updateStudentSchema } from '../validators/peopleValidator.js';

const router = Router();
router.use(protect);

router.get('/me', authorize('student'), getMyStudentProfile);
router.get('/export', authorize('admin', 'hod'), exportStudentsCsv);
router.post('/import', authorize('admin'), uploadCsv.single('file'), importStudentsCsv);

router.get('/', authorize('admin', 'hod', 'faculty'), listStudents);
router.post('/', authorize('admin'), validate({ body: createStudentSchema }), createStudent);
router.get('/:id', getStudentById);
router.put('/:id', authorize('admin'), validate({ body: updateStudentSchema }), updateStudent);
router.delete('/:id', authorize('admin'), deactivateStudent);
router.patch('/:id/status', authorize('admin'), deactivateStudent);
router.post('/:id/photo', authorize('admin', 'student'), uploadImage.single('photo'), uploadStudentPhoto);
router.get('/:id/id-card', authorize('admin', 'hod', 'student'), getStudentIdCard);

export default router;
