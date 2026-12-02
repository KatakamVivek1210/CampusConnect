import { Router } from 'express';
import {
  assignDepartmentHod,
  createDepartment,
  deleteDepartment,
  listDepartments,
  updateDepartment,
} from '../controllers/academicController.js';
import { authorize, protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { assignHodSchema, departmentSchema } from '../validators/academicValidator.js';

const router = Router();
router.use(protect);

router.get('/', listDepartments);
router.post('/', authorize('admin'), validate({ body: departmentSchema }), createDepartment);
router.put('/:id', authorize('admin'), validate({ body: departmentSchema }), updateDepartment);
router.patch('/:id/hod', authorize('admin'), validate({ body: assignHodSchema }), assignDepartmentHod);
router.delete('/:id', authorize('admin'), deleteDepartment);

export default router;
