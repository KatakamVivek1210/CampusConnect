import { Router } from 'express';
import { createAcademicYear, listAcademicYears, updateAcademicYear } from '../controllers/academicController.js';
import { authorize, protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { academicYearSchema } from '../validators/academicValidator.js';

const router = Router();
router.use(protect);

router.get('/', listAcademicYears);
router.post('/', authorize('admin'), validate({ body: academicYearSchema }), createAcademicYear);
router.put('/:id', authorize('admin'), validate({ body: academicYearSchema }), updateAcademicYear);

export default router;
