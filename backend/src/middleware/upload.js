import multer from 'multer';
import path from 'path';
import { ApiError } from './errorHandler.js';

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const DOC_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
  'application/zip',
]);
const DOC_EXTS = new Set(['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.txt', '.csv', '.zip']);

const createUploader = ({ allowedTypes, allowedExts, maxSizeBytes }) =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxSizeBytes },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!allowedTypes.has(file.mimetype) || !allowedExts.has(ext)) {
        return cb(new ApiError(400, `Unsupported file type: ${file.originalname}`));
      }
      cb(null, true);
    },
  });

export const uploadImage = createUploader({
  allowedTypes: IMAGE_TYPES,
  allowedExts: IMAGE_EXTS,
  maxSizeBytes: 5 * 1024 * 1024,
});

export const uploadDocument = createUploader({
  allowedTypes: new Set([...DOC_TYPES, ...IMAGE_TYPES]),
  allowedExts: new Set([...DOC_EXTS, ...IMAGE_EXTS]),
  maxSizeBytes: 10 * 1024 * 1024,
});

export const uploadCsv = createUploader({
  allowedTypes: new Set(['text/csv', 'application/vnd.ms-excel', 'text/plain']),
  allowedExts: new Set(['.csv']),
  maxSizeBytes: 5 * 1024 * 1024,
});
