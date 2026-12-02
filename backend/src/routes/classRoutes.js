import { Router } from 'express';
import { createClass, deleteClass, listClasses, updateClass } from '../controllers/academicController.js';
import { authorize, protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { classSchema } from '../validators/academicValidator.js';

const router = Router();
router.use(protect);

router.get('/', listClasses);
router.post('/', authorize('admin'), validate({ body: classSchema }), createClass);
router.put('/:id', authorize('admin'), validate({ body: classSchema }), updateClass);
router.delete('/:id', authorize('admin'), deleteClass);

export default router;
