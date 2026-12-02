import { Router } from 'express';
import { createUser, listUsers, updateUserStatus } from '../controllers/userController.js';
import { authorize, protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createUserSchema, updateUserStatusSchema } from '../validators/authValidator.js';

const router = Router();

router.use(protect, authorize('admin'));

router.get('/', listUsers);
router.post('/', validate({ body: createUserSchema }), createUser);
router.patch('/:id/status', validate({ body: updateUserStatusSchema }), updateUserStatus);

export default router;
