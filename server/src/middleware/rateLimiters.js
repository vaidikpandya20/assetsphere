import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export const loginLimiter = rateLimit({
  windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MIN * 60 * 1000,
  max: env.LOGIN_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'RATE_LIMITED',
    message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
  },
});

const HEALTH_AND_SESSION_PATHS = new Set([
  '/health',
  '/health/database',
  '/health/ready',
  '/auth/me',
]);

export const apiLimiter = rateLimit({
  windowMs: env.API_RATE_LIMIT_WINDOW_MIN * 60 * 1000,
  max: env.API_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => HEALTH_AND_SESSION_PATHS.has(req.path),
  message: {
    error: 'RATE_LIMITED',
    message: 'Rate limit exceeded. Please slow down and try again.',
  },
});
