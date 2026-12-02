import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import env from './env.js';

const isCloudinaryConfigured = Boolean(
  env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
}

/**
 * Uploads a validated Multer file buffer to Cloudinary if configured,
 * or persists to local /uploads directory for development without credentials.
 */
export const uploadFileBuffer = async (file, folder = 'campusconnect') => {
  if (!file) return null;

  if (isCloudinaryConfigured) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'auto',
          use_filename: true,
          unique_filename: true,
        },
        (error, result) => {
          if (error) return reject(error);
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            originalName: file.originalname,
            mimeType: file.mimetype,
            size: file.size,
            storage: 'cloudinary',
          });
        }
      );
      stream.end(file.buffer);
    });
  }

  const uploadsRoot = path.resolve(process.cwd(), 'uploads', folder);
  await fs.mkdir(uploadsRoot, { recursive: true });
  const ext = path.extname(file.originalname).toLowerCase();
  const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const fullPath = path.join(uploadsRoot, safeName);
  await fs.writeFile(fullPath, file.buffer);

  return {
    url: `/uploads/${folder}/${safeName}`,
    publicId: `${folder}/${safeName}`,
    originalName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
    storage: 'local',
  };
};

export { isCloudinaryConfigured };
