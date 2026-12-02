import mongoose from 'mongoose';
import { ApiError } from '../middleware/errorHandler.js';

export const assertValidObjectId = (value, label = 'identifier') => {
  if (!value || !mongoose.Types.ObjectId.isValid(String(value))) {
    throw new ApiError(400, `Invalid ${label} format`);
  }
  return new mongoose.Types.ObjectId(String(value));
};
