import app from './app.js';
import { env } from './config/env.js';
import { connectMongo, pingMongo } from './mongo/client.js';
import { ensureIndexes } from './mongo/seed.js';

async function start() {
  try {
    const db = await connectMongo();
    await ensureIndexes(db);
    const info = await pingMongo();
    console.log(
      `[MongoDB] Connected to "${info.database}" (${info.latencyMs}ms latency)`
    );
  } catch (err) {
    console.error(`[MongoDB Error] Could not connect: ${err.message}`);
  }

  app.listen(env.PORT, () => {
    console.log(
      `[AssetSphere API] Listening on http://localhost:${env.PORT} (${env.NODE_ENV})`
    );
  });
}

start();
