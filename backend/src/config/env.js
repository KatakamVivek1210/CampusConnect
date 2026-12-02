import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  nodeEnv: (process.env.NODE_ENV || 'development').trim(),
  isProd: (process.env.NODE_ENV || '').trim() === 'production',
  isTest: (process.env.NODE_ENV || '').trim() === 'test',
  port: Number(process.env.PORT) || 5000,
  mongodbUri: (process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campusconnect').trim(),
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').trim(),
  jwtAccessSecret: (process.env.JWT_ACCESS_SECRET || 'campusconnect-dev-access-secret-change-in-prod').trim(),
  jwtRefreshSecret: (process.env.JWT_REFRESH_SECRET || 'campusconnect-dev-refresh-secret-change-in-prod').trim(),
  jwtAccessExpiresIn: (process.env.JWT_ACCESS_EXPIRES_IN || '15m').trim(),
  jwtRefreshExpiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d').trim(),
  cookieSecure: process.env.COOKIE_SECURE === 'true' || (process.env.NODE_ENV || '').trim() === 'production',
  cookieSameSite: (
    process.env.COOKIE_SAME_SITE || ((process.env.NODE_ENV || '').trim() === 'production' ? 'none' : 'lax')
  ).trim(),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'CampusConnect <noreply@campusconnect.edu>',
  },
};

export default env;
