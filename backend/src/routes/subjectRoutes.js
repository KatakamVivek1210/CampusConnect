import { Router } from 'express';
import { createSubject, deleteSubject, listSubjects, updateSubject } from '../controllers/academicController.js';
import { authorize, protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { subjectSchema } from '../validators/academicValidator.js';

const router = Router();
router.use(protect);

router.get('/', listSubjects);
router.post('/', authorize('admin'), validate({ body: subjectSchema }), createSubject);
router.put('/:id', authorize('admin'), validate({ body: subjectSchema }), updateSubject);
router.delete('/:id', authorize('admin'), deleteSubject);

export default router;
