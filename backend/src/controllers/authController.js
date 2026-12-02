import mongoose from 'mongoose';
import User from '../models/User.js';
import env from '../config/env.js';
import { sendEmail } from '../config/mailer.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { issueCsrfToken } from '../middleware/csrf.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { recordAuditLog } from '../utils/audit.js';
import {
  generateRandomToken,
  getCookieOptions,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';

const ACCESS_MAX_AGE_MS = 15 * 60 * 1000;
const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const setAuthCookies = (res, user) => {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  res.cookie('cc_access_token', accessToken, getCookieOptions(ACCESS_MAX_AGE_MS));
  res.cookie('cc_refresh_token', refreshToken, getCookieOptions(REFRESH_MAX_AGE_MS));
  const csrfToken = issueCsrfToken(res);
  return csrfToken;
};

const clearAuthCookies = (res) => {
  res.clearCookie('cc_access_token', getCookieOptions());
  res.clearCookie('cc_refresh_token', getCookieOptions());
  res.clearCookie('cc_csrf_token', {
    httpOnly: false,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
  });
};

const getLinkedProfileSummary = async (user) => {
  try {
    if (user.role === 'student' && mongoose.models.Student) {
      return await mongoose.models.Student.findOne({ user: user._id })
        .populate('department', 'name code')
        .populate('course', 'name code')
        .populate('classRef', 'name year semester section')
        .lean();
    }
    if ((user.role === 'faculty' || user.role === 'hod') && mongoose.models.Faculty) {
      return await mongoose.models.Faculty.findOne({ user: user._id })
        .populate('department', 'name code')
        .lean();
    }
  } catch {
    return null;
  }
  return null;
};

export const getCsrfToken = asyncHandler(async (_req, res) => {
  const csrfToken = issueCsrfToken(res);
  return sendSuccess(res, {
    message: 'CSRF token issued',
    data: { csrfToken },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  let query = User.findOne({ email }).select('+password');
  if (mongoose.models.Department) {
    query = query.populate('department', 'name code');
  }
  const user = await query;
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Account is deactivated. Please contact your administrator.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const csrfToken = setAuthCookies(res, user);
  const profile = await getLinkedProfileSummary(user);

  await recordAuditLog({
    req,
    actor: user._id,
    actorRole: user.role,
    action: 'AUTH_LOGIN',
    entityType: 'User',
    entityId: user._id,
  });

  return sendSuccess(res, {
    message: 'Logged in successfully',
    data: {
      user: user.toJSON(),
      profile,
      csrfToken,
    },
  });
});

export const refreshSession = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies?.cc_refresh_token;
  if (!refreshToken) {
    throw new ApiError(401, 'Refresh token missing');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  let userQuery = User.findById(decoded.sub);
  if (mongoose.models.Department) {
    userQuery = userQuery.populate('department', 'name code');
  }
  const user = await userQuery;
  if (!user || !user.isActive || decoded.tv !== user.tokenVersion) {
    clearAuthCookies(res);
    throw new ApiError(401, 'Session is no longer valid');
  }

  const accessToken = signAccessToken(user);
  res.cookie('cc_access_token', accessToken, getCookieOptions(ACCESS_MAX_AGE_MS));
  const csrfToken = issueCsrfToken(res);

  return sendSuccess(res, {
    message: 'Session refreshed',
    data: { csrfToken },
  });
});

export const logout = asyncHandler(async (req, res) => {
  if (req.user) {
    await User.findByIdAndUpdate(req.user._id, { $inc: { tokenVersion: 1 } });
    await recordAuditLog({
      req,
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'AUTH_LOGOUT',
      entityType: 'User',
      entityId: req.user._id,
    });
  }

  clearAuthCookies(res);
  return sendSuccess(res, {
    message: 'Logged out successfully',
  });
});

export const getMe = asyncHandler(async (req, res) => {
  let meQuery = User.findById(req.user._id);
  if (mongoose.models.Department) {
    meQuery = meQuery.populate('department', 'name code');
  }
  const user = await meQuery;
  const profile = await getLinkedProfileSummary(user);
  const csrfToken = req.cookies?.cc_csrf_token || issueCsrfToken(res);

  return sendSuccess(res, {
    message: 'Current user fetched',
    data: {
      user: user.toJSON(),
      profile,
      csrfToken,
    },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (currentPassword === newPassword) {
    throw new ApiError(400, 'New password must be different from current password');
  }

  const user = await User.findById(req.user._id).select('+password');
  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  user.password = newPassword;
  user.tokenVersion += 1;
  await user.save();

  const csrfToken = setAuthCookies(res, user);

  await recordAuditLog({
    req,
    actor: user._id,
    actorRole: user.role,
    action: 'AUTH_CHANGE_PASSWORD',
    entityType: 'User',
    entityId: user._id,
  });

  return sendSuccess(res, {
    message: 'Password changed successfully',
    data: { csrfToken },
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });

  if (user && user.isActive) {
    const rawToken = generateRandomToken();
    user.passwordResetToken = hashToken(rawToken);
    user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    const resetUrl = `${env.clientUrl}/reset-password?token=${rawToken}`;
    await sendEmail({
      to: user.email,
      subject: 'CampusConnect Password Reset Request',
      text: `You requested a password reset. Open this link within 30 minutes: ${resetUrl}`,
      html: `<p>Hello ${user.name},</p><p>You requested a password reset for your CampusConnect account.</p><p><a href="${resetUrl}">Reset Password</a> (valid for 30 minutes)</p>`,
    });

    await recordAuditLog({
      req,
      actor: user._id,
      actorRole: user.role,
      action: 'AUTH_FORGOT_PASSWORD',
      entityType: 'User',
      entityId: user._id,
    });
  }

  // Always return a generic message to avoid user enumeration
  return sendSuccess(res, {
    message: 'If an active account exists with that email, a password reset link has been sent.',
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  const hashed = hashToken(token);

  const user = await User.findOne({
    passwordResetToken: hashed,
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordResetToken +passwordResetExpires');

  if (!user) {
    throw new ApiError(400, 'Password reset token is invalid or has expired');
  }

  user.password = newPassword;
  user.passwordResetToken = null;
  user.passwordResetExpires = null;
  user.tokenVersion += 1;
  await user.save();

  clearAuthCookies(res);

  await recordAuditLog({
    req,
    actor: user._id,
    actorRole: user.role,
    action: 'AUTH_RESET_PASSWORD',
    entityType: 'User',
    entityId: user._id,
  });

  return sendSuccess(res, {
    message: 'Password has been reset successfully. Please log in with your new password.',
  });
});
