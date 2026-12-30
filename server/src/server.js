import app from './app.js';
import { env } from './config/env.js';
import { closeMongo, connectMongo, pingMongo } from './mongo/client.js';
import { ensureIndexes } from './mongo/seed.js';

let server = null;
let shuttingDown = false;

function formatMongoStartupError(err) {
  const msg = String(err?.message || err);
  if (msg.includes('ECONNREFUSED')) {
    return `MongoDB connection refused on configured host. Verify the Windows "MongoDB" service is running. (${msg})`;
  }
  if (msg.includes('Invalid scheme') || msg.includes('URI malformed')) {
    return `Invalid MONGODB_URI in server/.env. Check the URI format (credentials redacted).`;
  }
  if (msg.includes('Authentication failed') || err?.code === 18) {
    return `MongoDB authentication failed. Verify database username/password in server/.env.`;
  }
  return `MongoDB unavailable: ${msg}`;
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[AssetSphere API] Received ${signal}. Shutting down gracefully...`);

  if (server) {
    await new Promise((resolve) => server.close(resolve));
    console.log('[AssetSphere API] HTTP server closed.');
  }
  await closeMongo();
  console.log('[MongoDB] Connection pool closed cleanly.');
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

async function start() {
  try {
    const db = await connectMongo();
    await ensureIndexes(db);
    const info = await pingMongo();
    console.log(
      `[MongoDB] Connected to "${info.database}" (${info.latencyMs}ms latency)`
    );
  } catch (err) {
    console.error(`[MongoDB Error] ${formatMongoStartupError(err)}`);
    console.warn('[MongoDB] Backend will stay online to report 503 health and retry automatically.');
  }

  server = app.listen(env.PORT, () => {
    console.log(
      `[AssetSphere API] Listening on http://localhost:${env.PORT} (${env.NODE_ENV})`
    );
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[AssetSphere API Error] Port ${env.PORT} is already in use by another backend instance. Stop the existing process or change PORT in server/.env.`
      );
    } else {
      console.error(`[AssetSphere API Error] Server failed to start: ${err.message}`);
    }
    process.exit(1);
  });
}

start();
