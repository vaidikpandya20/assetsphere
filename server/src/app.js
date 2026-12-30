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

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not permitted by CORS policy.`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());
app.use('/api/v1', apiLimiter);

// Health check endpoint (never leaks credentials)
app.get('/api/v1/health', async (_req, res) => {
  try {
    const db = await pingMongo();
    return res.json({
      status: 'ok',
      service: 'assetsphere-api',
      engine: 'mongodb',
      database: {
        connected: true,
        name: db.database,
        latencyMs: db.latencyMs,
        telemetry: getDbTelemetry(),
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(503).json({
      status: 'degraded',
      service: 'assetsphere-api',
      engine: 'mongodb',
      database: {
        connected: false,
        error: 'MongoDB unreachable',
        telemetry: getDbTelemetry(),
      },
      timestamp: new Date().toISOString(),
    });
  }
});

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
