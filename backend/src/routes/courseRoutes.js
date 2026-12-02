import { Router } from 'express';
import { createCourse, deleteCourse, listCourses, updateCourse } from '../controllers/academicController.js';
import { authorize, protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { courseSchema } from '../validators/academicValidator.js';

const router = Router();
router.use(protect);

router.get('/', listCourses);
router.post('/', authorize('admin'), validate({ body: courseSchema }), createCourse);
router.put('/:id', authorize('admin'), validate({ body: courseSchema }), updateCourse);
router.delete('/:id', authorize('admin'), deleteCourse);

export default router;
