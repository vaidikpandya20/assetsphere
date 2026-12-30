import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { COLLECTIONS, getDb, newId } from '../mongo/client.js';
import { requireAuth, requireSuperAdminOnly } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { logAudit } from '../utils/audit.js';

const router = Router();
router.use(requireAuth, requireSuperAdminOnly);

const SKIP_BACKUP_COLLECTIONS = new Set([COLLECTIONS.SESSIONS]);
const ALLOWED_COLLECTIONS = new Set(Object.values(COLLECTIONS));

function ensureBackupDir() {
  if (!fs.existsSync(env.BACKUP_DIR)) {
    fs.mkdirSync(env.BACKUP_DIR, { recursive: true });
  }
}

function resolveSafeBackupPath(filename) {
  const safeName = path.basename(String(filename || ''));
  const resolved = path.resolve(env.BACKUP_DIR, safeName);
  if (!resolved.startsWith(path.resolve(env.BACKUP_DIR) + path.sep)) {
    throw new HttpError(400, 'Invalid backup file path.');
  }
  return resolved;
}

export async function createBackupArchive({ req = null, label = 'Manual Backup', type = 'manual', collections = null }) {
  ensureBackupDir();
  const db = getDb();
  const targetCols = (collections?.length ? collections : Array.from(ALLOWED_COLLECTIONS)).filter(
    (c) => ALLOWED_COLLECTIONS.has(c) && !SKIP_BACKUP_COLLECTIONS.has(c)
  );

  const archive = {
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    database: db.databaseName,
    type,
    label,
    collections: {},
  };

  let totalDocuments = 0;
  for (const name of targetCols) {
    const docs = await db.collection(name).find({}).toArray();
    archive.collections[name] = docs;
    totalDocuments += docs.length;
  }

  const serialized = JSON.stringify(archive);
  const checksum = crypto.createHash('sha256').update(serialized).digest('hex');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `assetsphere-${type}-${stamp}.json`;
  const filePath = resolveSafeBackupPath(filename);

  fs.writeFileSync(filePath, serialized, 'utf8');
  const sizeBytes = Buffer.byteLength(serialized, 'utf8');

  const meta = {
    _id: newId(),
    label,
    type,
    filename,
    database: db.databaseName,
    collections: targetCols,
    collectionCount: targetCols.length,
    documentCount: totalDocuments,
    sizeBytes,
    checksumSha256: checksum,
    status: 'completed',
    createdByUserId: req?.auth?.user?.id || null,
    createdByName: req?.auth?.user?.fullName || 'System',
    createdAt: new Date().toISOString(),
  };

  await db.collection(COLLECTIONS.BACKUPS).insertOne(meta);
  await logAudit({
    req,
    action: type === 'pre_restore' ? 'BACKUP_PRE_RESTORE_CREATED' : 'BACKUP_CREATED',
    entityType: 'database_backup',
    entityId: meta._id,
    description: `Created ${type} backup "${label}" (${totalDocuments} docs, ${sizeBytes} bytes).`,
    metadata: { filename, checksumSha256: checksum },
  });

  return meta;
}

// GET /api/v1/backups
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const list = await db
      .collection(COLLECTIONS.BACKUPS)
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    return res.json({
      backups: list.map((b) => ({
        id: b._id,
        label: b.label,
        type: b.type,
        filename: b.filename,
        collectionCount: b.collectionCount,
        documentCount: b.documentCount,
        sizeBytes: b.sizeBytes,
        checksumSha256: b.checksumSha256,
        status: b.status,
        createdByName: b.createdByName,
        createdAt: b.createdAt,
        fileExists: fs.existsSync(resolveSafeBackupPath(b.filename)),
      })),
    });
  })
);

// POST /api/v1/backups
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      label: z.string().trim().min(2).max(120).optional().default('Manual Platform Backup'),
      collections: z.array(z.string()).optional(),
    });
    const { label, collections } = schema.parse(req.body || {});
    const meta = await createBackupArchive({ req, label, type: 'manual', collections });
    return res.status(201).json({ backup: { id: meta._id, ...meta } });
  })
);

// GET /api/v1/backups/:id/download
router.get(
  '/:id/download',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const meta = await db.collection(COLLECTIONS.BACKUPS).findOne({ _id: req.params.id });
    if (!meta) throw new HttpError(404, 'Backup record not found.');

    const filePath = resolveSafeBackupPath(meta.filename);
    if (!fs.existsSync(filePath)) {
      throw new HttpError(404, 'Backup archive file no longer exists on server disk.');
    }

    await logAudit({
      req,
      action: 'BACKUP_DOWNLOADED',
      entityType: 'database_backup',
      entityId: meta._id,
      severity: 'warning',
      description: `Downloaded backup archive "${meta.filename}".`,
    });

    res.setHeader('X-Backup-Checksum-Sha256', meta.checksumSha256);
    return res.download(filePath, meta.filename);
  })
);

// POST /api/v1/backups/:id/restore (Requires explicit confirmation + auto pre-restore backup)
router.post(
  '/:id/restore',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      confirm: z.literal('RESTORE', {
        errorMap: () => ({ message: 'Type RESTORE to confirm restoring this backup.' }),
      }),
    });
    schema.parse(req.body);

    const db = getDb();
    const meta = await db.collection(COLLECTIONS.BACKUPS).findOne({ _id: req.params.id });
    if (!meta) throw new HttpError(404, 'Backup record not found.');

    const filePath = resolveSafeBackupPath(meta.filename);
    if (!fs.existsSync(filePath)) {
      throw new HttpError(404, 'Backup archive file is missing on server disk.');
    }

    const raw = fs.readFileSync(filePath, 'utf8');
    const actualChecksum = crypto.createHash('sha256').update(raw).digest('hex');
    if (actualChecksum !== meta.checksumSha256) {
      throw new HttpError(409, 'Backup integrity checksum mismatch. Restore aborted for safety.');
    }

    const parsed = JSON.parse(raw);
    if (!parsed?.collections || typeof parsed.collections !== 'object') {
      throw new HttpError(400, 'Invalid backup archive structure.');
    }

    // Automatic pre-restore safety backup to preserve recovery option
    const safetyBackup = await createBackupArchive({
      req,
      label: `Auto Safety Backup (before restoring ${meta.label})`,
      type: 'pre_restore',
    });

    const restoredSummary = {};
    for (const [colName, docs] of Object.entries(parsed.collections)) {
      // Never overwrite append-only audit logs or backup history during restore
      if (
        !ALLOWED_COLLECTIONS.has(colName) ||
        colName === COLLECTIONS.AUDIT_LOGS ||
        colName === COLLECTIONS.BACKUPS ||
        colName === COLLECTIONS.SESSIONS
      ) {
        continue;
      }
      if (!Array.isArray(docs)) continue;

      const col = db.collection(colName);
      await col.deleteMany({});
      if (docs.length > 0) {
        await col.insertMany(docs);
      }
      restoredSummary[colName] = docs.length;
    }

    await logAudit({
      req,
      action: 'BACKUP_RESTORED',
      entityType: 'database_backup',
      entityId: meta._id,
      severity: 'critical',
      description: `Restored backup "${meta.label}" with automatic safety backup "${safetyBackup.filename}".`,
      metadata: { safetyBackupId: safetyBackup._id, restoredSummary },
    });

    return res.json({
      message: 'Backup restored successfully. A pre-restore safety backup was preserved.',
      safetyBackupId: safetyBackup._id,
      restoredSummary,
    });
  })
);

// DELETE /api/v1/backups/:id
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const meta = await db.collection(COLLECTIONS.BACKUPS).findOne({ _id: req.params.id });
    if (!meta) throw new HttpError(404, 'Backup record not found.');

    const filePath = resolveSafeBackupPath(meta.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    await db.collection(COLLECTIONS.BACKUPS).deleteOne({ _id: meta._id });

    await logAudit({
      req,
      action: 'BACKUP_DELETED',
      entityType: 'database_backup',
      entityId: meta._id,
      severity: 'warning',
      description: `Deleted backup archive "${meta.filename}".`,
    });

    return res.json({ message: 'Backup deleted.' });
  })
);

export default router;
