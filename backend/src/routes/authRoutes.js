import { Router } from 'express';
import {
  changePassword,
  forgotPassword,
  getCsrfToken,
  getMe,
  login,
  logout,
  refreshSession,
  resetPassword,
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
} from '../validators/authValidator.js';

const router = Router();

router.get('/csrf-token', getCsrfToken);
router.post('/login', authRateLimiter, validate({ body: loginSchema }), login);
router.post('/refresh', authRateLimiter, refreshSession);
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);
router.post('/change-password', protect, validate({ body: changePasswordSchema }), changePassword);
router.post('/forgot-password', authRateLimiter, validate({ body: forgotPasswordSchema }), forgotPassword);
router.post('/reset-password', authRateLimiter, validate({ body: resetPasswordSchema }), resetPassword);

export default router;
