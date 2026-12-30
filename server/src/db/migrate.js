import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool, withTransaction } from './pool.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

export async function runMigrations() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(255) NOT NULL UNIQUE,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const { rows: appliedRows } = await pool.query(
    'SELECT filename FROM schema_migrations'
  );
  const applied = new Set(appliedRows.map((r) => r.filename));

  const newlyApplied = [];

  for (const filename of files) {
    if (applied.has(filename)) {
      console.log(`  [skip] ${filename} (already applied)`);
      continue;
    }

    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, filename), 'utf8');
    await withTransaction(async (client) => {
      await client.query(sql);
      await client.query(
        'INSERT INTO schema_migrations (filename) VALUES ($1)',
        [filename]
      );
    });
    newlyApplied.push(filename);
    console.log(`  [applied] ${filename}`);
  }

  return newlyApplied;
}

if (process.argv[1] === __filename) {
  console.log('Running AssetSphere PostgreSQL migrations...');
  runMigrations()
    .then((applied) => {
      console.log(
        `Migrations complete. ${applied.length} new migration(s) applied.`
      );
      return pool.end();
    })
    .catch((err) => {
      console.error('Migration failed:', err.message);
      pool.end().finally(() => process.exit(1));
    });
}
