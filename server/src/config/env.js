import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function toNumber(val, fallback) {
  const parsed = Number(val);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  PORT: toNumber(process.env.PORT, 5000),
  FRONTEND_ORIGIN: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',

  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017',
  MONGODB_DB_NAME: process.env.MONGODB_DB_NAME || 'assetsphere',

  SESSION_COOKIE_NAME: process.env.SESSION_COOKIE_NAME || 'assetsphere_sid',
  CSRF_COOKIE_NAME: process.env.CSRF_COOKIE_NAME || 'assetsphere_csrf',
  SESSION_TTL_HOURS: toNumber(process.env.SESSION_TTL_HOURS, 24),
  COOKIE_SECURE:
    process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  COOKIE_SAME_SITE: process.env.COOKIE_SAME_SITE || 'lax',

  LOGIN_RATE_LIMIT_MAX: toNumber(process.env.LOGIN_RATE_LIMIT_MAX, 15),
  LOGIN_RATE_LIMIT_WINDOW_MIN: toNumber(process.env.LOGIN_RATE_LIMIT_WINDOW_MIN, 15),
  API_RATE_LIMIT_MAX: toNumber(process.env.API_RATE_LIMIT_MAX, 1000),
  API_RATE_LIMIT_WINDOW_MIN: toNumber(process.env.API_RATE_LIMIT_WINDOW_MIN, 15),

  BACKUP_DIR: path.resolve(
    __dirname,
    '../../',
    process.env.BACKUP_DIR || 'backups'
  ),

  INITIAL_SUPER_ADMIN_NAME: process.env.INITIAL_SUPER_ADMIN_NAME || 'Vaidik Pandya',
  INITIAL_SUPER_ADMIN_ID: process.env.INITIAL_SUPER_ADMIN_ID || 'vaidikpandya',
  INITIAL_SUPER_ADMIN_EMAIL:
    process.env.INITIAL_SUPER_ADMIN_EMAIL || 'vaidik.pandya@assetsphere.local',
  INITIAL_SUPER_ADMIN_PASSWORD: process.env.INITIAL_SUPER_ADMIN_PASSWORD || '',
  INITIAL_SUPER_ADMIN_FORCE_CHANGE:
    process.env.INITIAL_SUPER_ADMIN_FORCE_CHANGE === 'true',
};
