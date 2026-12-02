import crypto from 'crypto';
import { ApiError } from './errorHandler.js';
import { generateRandomToken, getCsrfCookieOptions } from '../utils/tokens.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_EXEMPT_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
]);

export const issueCsrfToken = (res) => {
  const token = generateRandomToken();
  res.cookie('cc_csrf_token', token, getCsrfCookieOptions());
  return token;
};

export const verifyCsrf = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const fullPath = req.originalUrl.split('?')[0];
  if (CSRF_EXEMPT_PATHS.has(fullPath)) {
    return next();
  }

  // Enforce CSRF check whenever cookie authentication is used (or always on state-changing routes)
  const cookieToken = req.cookies?.cc_csrf_token;
  const headerToken = req.get('x-csrf-token');

  if (!cookieToken || !headerToken) {
    return next(new ApiError(403, 'CSRF token missing'));
  }

  const cookieBuf = Buffer.from(String(cookieToken));
  const headerBuf = Buffer.from(String(headerToken));

  if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
    return next(new ApiError(403, 'Invalid CSRF token'));
  }

  return next();
};
