import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { apiLimiter } from './middleware/rateLimiters.js';
import { errorHandler } from './middleware/errorHandler.js';
import { getDbTelemetry, pingMongo } from './mongo/client.js';
import authRoutes from './routes/authRoutes.js';
import superAdminRoutes from './routes/superAdminRoutes.js';
import organizationRoutes from './routes/organizationRoutes.js';
import userRoutes from './routes/userRoutes.js';
import roleRoutes from './routes/roleRoutes.js';
import invitationRoutes from './routes/invitationRoutes.js';
import databaseRoutes from './routes/databaseRoutes.js';
import backupRoutes from './routes/backupRoutes.js';
import operationsRoutes from './routes/operationsRoutes.js';
import intelligenceRoutes from './routes/intelligenceRoutes.js';

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const allowedOrigins = env.FRONTEND_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  // In local development, allow any localhost / 127.0.0.1 Vite port (e.g. 5173–5179)
  if (!env.isProduction && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
    return true;
  }
  return false;
}

app.use(
  cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }
      const err = new Error(`Origin ${origin} not permitted by CORS policy.`);
      err.status = 403;
      err.code = 'CORS_BLOCKED';
      return callback(err);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());

// Shared live health-check handlers (exempt from rate limiting, never leak credentials)
async function handleSystemHealth(_req, res) {
  const uptimeSeconds = Math.floor(process.uptime());
  try {
    const db = await pingMongo();
    return res.json({
      status: 'ok',
      backend: 'connected',
      service: 'assetsphere-api',
      engine: 'mongodb',
      uptimeSeconds,
      database: {
        connected: true,
        status: 'connected',
        name: db.database,
        latencyMs: db.latencyMs,
        telemetry: getDbTelemetry(),
      },
      timestamp: new Date().toISOString(),
    });
  } catch {
    return res.status(503).json({
      status: 'degraded',
      backend: 'connected',
      service: 'assetsphere-api',
      engine: 'mongodb',
      uptimeSeconds,
      database: {
        connected: false,
        status: 'disconnected',
        error: 'MongoDB unreachable',
        telemetry: getDbTelemetry(),
      },
      timestamp: new Date().toISOString(),
    });
  }
}

async function handleDatabaseHealth(_req, res) {
  try {
    const db = await pingMongo();
    return res.json({
      connected: true,
      status: 'connected',
      database: db.database,
      latencyMs: db.latencyMs,
      telemetry: getDbTelemetry(),
      timestamp: new Date().toISOString(),
    });
  } catch {
    return res.status(503).json({
      connected: false,
      status: 'disconnected',
      error: 'MongoDB database is unavailable. Automatic reconnection is in progress.',
      telemetry: getDbTelemetry(),
      timestamp: new Date().toISOString(),
    });
  }
}

async function handleReadyHealth(_req, res) {
  try {
    const db = await pingMongo();
    return res.json({
      ready: true,
      backend: 'ok',
      database: 'connected',
      databaseName: db.database,
      latencyMs: db.latencyMs,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch {
    return res.status(503).json({
      ready: false,
      backend: 'ok',
      database: 'disconnected',
      error: 'Application is not ready because MongoDB is unreachable.',
      timestamp: new Date().toISOString(),
    });
  }
}

// Public health endpoints (mounted BEFORE rate limiter so status checks never false-disconnect)
app.get('/api/health', handleSystemHealth);
app.get('/api/health/database', handleDatabaseHealth);
app.get('/api/health/ready', handleReadyHealth);
app.get('/api/v1/health', handleSystemHealth);
app.get('/api/v1/health/database', handleDatabaseHealth);
app.get('/api/v1/health/ready', handleReadyHealth);

app.use('/api/v1', apiLimiter);

// Mount API v1 routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/super-admin', superAdminRoutes);
app.use('/api/v1/organizations', organizationRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/roles', roleRoutes);
app.use('/api/v1/invitations', invitationRoutes);
app.use('/api/v1/database', databaseRoutes);
app.use('/api/v1/backups', backupRoutes);
app.use('/api/v1/ops', operationsRoutes);
app.use('/api/v1/intelligence', intelligenceRoutes);

app.use((_req, res) => {
  res.status(404).json({
    error: 'NOT_FOUND',
    message: 'API endpoint not found.',
  });
});

app.use(errorHandler);

export default app;
