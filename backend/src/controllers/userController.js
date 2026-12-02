import mongoose from 'mongoose';
import User from '../models/User.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { buildPaginationMeta, getPaginationParams } from '../utils/pagination.js';
import { recordAuditLog } from '../utils/audit.js';
import { assertValidObjectId } from '../utils/objectId.js';

export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = getPaginationParams(req.query);
  const { search, role, isActive, department } = req.query;

  const filter = {};
  if (role) filter.role = role;
  if (isActive !== undefined && isActive !== '') {
    filter.isActive = isActive === 'true';
  }
  if (department) filter.department = department;
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  let listQuery = User.find(filter).sort(sort).skip(skip).limit(limit);
  if (mongoose.models.Department) {
    listQuery = listQuery.populate('department', 'name code');
  }
  const [users, total] = await Promise.all([listQuery, User.countDocuments(filter)]);

  return sendSuccess(res, {
    message: 'Users retrieved',
    data: users,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, department } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'A user with this email already exists');
  }

  if (department) {
    assertValidObjectId(department, 'department');
    if (mongoose.models.Department) {
      const exists = await mongoose.models.Department.exists({ _id: department });
      if (!exists) throw new ApiError(400, 'Referenced department not found');
    }
  }

  const user = await User.create({
    name,
    email,
    password,
    role,
    department: department || null,
  });

  await recordAuditLog({
    req,
    action: 'USER_CREATE',
    entityType: 'User',
    entityId: user._id,
    metadata: { role: user.role, email: user.email },
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'User account created',
    data: user.toJSON(),
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive } = req.body;

  if (String(id) === String(req.user._id) && !isActive) {
    throw new ApiError(400, 'You cannot deactivate your own admin account');
  }

  const user = await User.findById(id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  user.isActive = isActive;
  if (!isActive) {
    user.tokenVersion += 1;
  }
  await user.save();

  await recordAuditLog({
    req,
    action: isActive ? 'USER_ACTIVATE' : 'USER_DEACTIVATE',
    entityType: 'User',
    entityId: user._id,
    metadata: { email: user.email },
  });

  return sendSuccess(res, {
    message: `User account ${isActive ? 'activated' : 'deactivated'}`,
    data: user.toJSON(),
  });
});
