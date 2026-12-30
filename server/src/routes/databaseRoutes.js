import { Router } from 'express';
import { z } from 'zod';
import { COLLECTIONS, getDb, getDbTelemetry, pingMongo, recordDbError, recordDbOperation } from '../mongo/client.js';
import { requireAuth, requireSuperAdminOnly } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { logAudit } from '../utils/audit.js';

const router = Router();

// Every Database Center endpoint is strictly restricted to SUPER_ADMIN
router.use(requireAuth, requireSuperAdminOnly);

const SENSITIVE_FIELDS = new Set(['passwordHash', 'tokenHash', 'csrfTokenHash', 'password']);
const PROTECTED_COLLECTIONS = new Set([
  COLLECTIONS.SESSIONS,
  COLLECTIONS.AUDIT_LOGS,
  COLLECTIONS.PERMISSION_HISTORY,
]);
const ALLOWED_COLLECTIONS = new Set(Object.values(COLLECTIONS));

function sanitizeDocument(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  const clean = {};
  for (const [k, v] of Object.entries(doc)) {
    if (SENSITIVE_FIELDS.has(k)) {
      clean[k] = '[REDACTED]';
    } else if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) {
      clean[k] = sanitizeDocument(v);
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

async function listCollectionMetadata(db) {
  const listed = await db.listCollections({}, { nameOnly: true }).toArray();
  const names = listed.map((c) => c.name).sort();
  const results = [];

  for (const name of names) {
    const col = db.collection(name);
    const [count, indexes] = await Promise.all([
      col.countDocuments({}),
      col.indexes().catch(() => []),
    ]);

    let size = null;
    let storageSize = null;
    let totalIndexSize = null;
    try {
      const stats = await db.command({ collStats: name });
      size = stats.size ?? null;
      storageSize = stats.storageSize ?? null;
      totalIndexSize = stats.totalIndexSize ?? null;
    } catch {
      // Fallback if collStats privilege is restricted
    }

    results.push({
      name,
      documentCount: count,
      indexCount: indexes.length,
      sizeBytes: size,
      storageSizeBytes: storageSize,
      indexSizeBytes: totalIndexSize,
      isProtected: PROTECTED_COLLECTIONS.has(name),
      indexes: indexes.map((idx) => ({
        name: idx.name,
        key: idx.key,
        unique: Boolean(idx.unique),
        sparse: Boolean(idx.sparse),
      })),
    });
  }

  return results;
}

// GET /api/v1/database/overview
router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const ping = await pingMongo();
    const dbStats = await db.stats();

    let serverInfo = { version: 'unknown', uptimeSeconds: null, host: null, connections: null };
    try {
      const buildInfo = await db.admin().command({ buildInfo: 1 });
      serverInfo.version = buildInfo.version;
    } catch {
      // Ignore if restricted
    }
    try {
      const status = await db.admin().command({ serverStatus: 1 });
      serverInfo.uptimeSeconds = status.uptime ?? null;
      serverInfo.host = status.host ?? null;
      serverInfo.connections = status.connections
        ? { current: status.connections.current, available: status.connections.available }
        : null;
      serverInfo.opcounters = status.opcounters || null;
      serverInfo.mem = status.mem ? { residentMB: status.mem.resident, virtualMB: status.mem.virtual } : null;
    } catch {
      // Least-privilege app user may not have serverStatus
    }

    const collections = await listCollectionMetadata(db);
    const totalDocuments = collections.reduce((s, c) => s + c.documentCount, 0);
    const totalIndexes = collections.reduce((s, c) => s + c.indexCount, 0);

    return res.json({
      health: {
        status: 'healthy',
        ...ping,
      },
      database: {
        name: db.databaseName,
        collectionsCount: collections.length,
        totalDocuments,
        totalIndexes,
        dataSizeBytes: dbStats.dataSize ?? 0,
        storageSizeBytes: dbStats.storageSize ?? 0,
        indexSizeBytes: dbStats.indexSize ?? 0,
        avgObjSizeBytes: Math.round(dbStats.avgObjSize ?? 0),
      },
      server: serverInfo,
      collections,
    });
  })
);

// GET /api/v1/database/collections
router.get(
  '/collections',
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const collections = await listCollectionMetadata(db);
    return res.json({ collections });
  })
);

// GET /api/v1/database/collections/:name/documents (Read-only paginated inspector)
router.get(
  '/collections/:name/documents',
  asyncHandler(async (req, res) => {
    const name = String(req.params.name);
    if (!ALLOWED_COLLECTIONS.has(name)) {
      throw new HttpError(404, `Collection "${name}" is not managed by AssetSphere.`);
    }

    const db = getDb();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
    const search = String(req.query.search || '').trim();
    const orgId = String(req.query.organizationId || '').trim();

    const filter = {};
    if (orgId) filter.organizationId = orgId;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { fullName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { action: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } },
        { inviteCode: { $regex: search, $options: 'i' } },
        { tenantCode: { $regex: search, $options: 'i' } },
        { status: { $regex: search, $options: 'i' } },
        { _id: { $regex: search, $options: 'i' } },
      ];
    }

    const col = db.collection(name);
    const [total, rawDocs] = await Promise.all([
      col.countDocuments(filter),
      col
        .find(filter)
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
    ]);

    return res.json({
      collection: name,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      isProtected: PROTECTED_COLLECTIONS.has(name),
      documents: rawDocs.map(sanitizeDocument),
    });
  })
);

// PUT /api/v1/database/collections/:name/documents/:docId (Controlled permitted edit)
router.put(
  '/collections/:name/documents/:docId',
  asyncHandler(async (req, res) => {
    const name = String(req.params.name);
    const docId = String(req.params.docId);
    if (!ALLOWED_COLLECTIONS.has(name)) {
      throw new HttpError(404, `Collection "${name}" is not managed by AssetSphere.`);
    }
    if (PROTECTED_COLLECTIONS.has(name)) {
      throw new HttpError(403, `Collection "${name}" is immutable/protected and cannot be edited directly.`);
    }
    const schema = z.object({
      patch: z.record(z.any()),
      confirm: z.boolean(),
    });
    const { patch, confirm } = schema.parse(req.body);
    if (!confirm) {
      throw new HttpError(400, 'Explicit confirmation is required to modify a database record.');
    }

    const sanitizedPatch = {};
    const immutableKeys = new Set(['_id', 'id', 'createdAt', 'createdBy', 'sequence', 'entryHash', 'prevHash']);
    for (const [k, v] of Object.entries(patch)) {
      if (immutableKeys.has(k) || SENSITIVE_FIELDS.has(k)) continue;
      if (v === '[REDACTED]') continue;
      sanitizedPatch[k] = v;
    }
    if (!Object.keys(sanitizedPatch).length) {
      throw new HttpError(400, 'No editable fields were provided.');
    }

    sanitizedPatch.updatedAt = new Date().toISOString();
    sanitizedPatch.updatedBy = req.auth.user.id;

    const db = getDb();
    const existing = await db.collection(name).findOne({ _id: docId });
    if (!existing) throw new HttpError(404, 'Document not found.');

    await db.collection(name).updateOne({ _id: docId }, { $set: sanitizedPatch });
    recordDbOperation();

    await logAudit({
      req,
      organizationId: existing.organizationId || null,
      action: 'DATABASE_RECORD_UPDATED',
      entityType: 'database',
      entityId: `${name}:${docId}`,
      severity: 'warning',
      description: `Super Admin updated document "${docId}" in "${name}" (${Object.keys(sanitizedPatch).filter((k) => !['updatedAt', 'updatedBy'].includes(k)).join(', ')}).`,
    });

    const updated = await db.collection(name).findOne({ _id: docId });
    return res.json({ message: 'Document updated.', document: sanitizeDocument(updated) });
  })
);

// DELETE /api/v1/database/collections/:name/documents/:docId (Controlled soft/hard delete)
router.delete(
  '/collections/:name/documents/:docId',
  asyncHandler(async (req, res) => {
    const name = String(req.params.name);
    const docId = String(req.params.docId);
    if (!ALLOWED_COLLECTIONS.has(name)) {
      throw new HttpError(404, `Collection "${name}" is not managed by AssetSphere.`);
    }
    if (PROTECTED_COLLECTIONS.has(name)) {
      throw new HttpError(403, `Collection "${name}" is protected and cannot be deleted from Database Center.`);
    }
    if (req.query.confirm !== 'true') {
      throw new HttpError(400, 'Pass ?confirm=true to confirm deletion.');
    }
    if (name === COLLECTIONS.USERS && docId === req.auth.user.id) {
      throw new HttpError(409, 'You cannot delete your own active Super Admin account.');
    }
    if (name === COLLECTIONS.ROLES) {
      const dbCheck = getDb();
      const roleDoc = await dbCheck.collection(name).findOne({ _id: docId });
      if (roleDoc?.isSystem) {
        throw new HttpError(403, 'System roles cannot be deleted from Database Center.');
      }
    }

    const db = getDb();
    const existing = await db.collection(name).findOne({ _id: docId });
    if (!existing) throw new HttpError(404, 'Document not found.');

    const softDeleteCollections = new Set([
      COLLECTIONS.EMPLOYEES,
      COLLECTIONS.ASSETS,
      COLLECTIONS.LEAVES,
      COLLECTIONS.MAINTENANCE,
      COLLECTIONS.SUPPORT_TICKETS,
      COLLECTIONS.TASKS,
      COLLECTIONS.NOTIFICATIONS,
    ]);

    const now = new Date().toISOString();
    let mode = 'deleted';
    if (softDeleteCollections.has(name)) {
      await db.collection(name).updateOne(
        { _id: docId },
        { $set: { isDeleted: true, status: 'deleted', deletedAt: now, deletedBy: req.auth.user.id, updatedAt: now, updatedBy: req.auth.user.id } }
      );
      mode = 'soft_deleted';
    } else {
      await db.collection(name).deleteOne({ _id: docId });
    }
    recordDbOperation();

    await logAudit({
      req,
      organizationId: existing.organizationId || null,
      action: 'DATABASE_RECORD_DELETED',
      entityType: 'database',
      entityId: `${name}:${docId}`,
      severity: 'critical',
      description: `Super Admin ${mode === 'soft_deleted' ? 'soft-deleted' : 'deleted'} document "${docId}" in "${name}".`,
    });

    return res.json({
      message: mode === 'soft_deleted' ? 'Record soft-deleted and archived in audit log.' : 'Record deleted and logged.',
      mode,
    });
  })
);

// GET /api/v1/database/monitoring
router.get(
  '/monitoring',
  asyncHandler(async (_req, res) => {
    const telemetry = getDbTelemetry();
    let ping = { connected: false, database: telemetry.databaseName, latencyMs: null };
    let opcounters = null;
    let connections = null;
    let mem = null;
    let uptimeSeconds = null;
    let version = 'unknown';

    try {
      const db = getDb();
      ping = await pingMongo();
      recordDbOperation();
      try {
        const build = await db.admin().command({ buildInfo: 1 });
        version = build.version;
      } catch {
        // Ignore restricted buildInfo
      }
      try {
        const status = await db.admin().command({ serverStatus: 1 });
        opcounters = status.opcounters || null;
        connections = status.connections || null;
        mem = status.mem || null;
        uptimeSeconds = status.uptime ?? null;
      } catch {
        // Restricted role fallback
      }

      const dbAudit = await db
        .collection(COLLECTIONS.AUDIT_LOGS)
        .find({
          $or: [
            { entityType: { $in: ['database', 'database_backup', 'database_index'] } },
            { action: { $regex: 'BACKUP|DATABASE|INDEX|IMPORT|EXPORT|RESTORE', $options: 'i' } },
          ],
        })
        .sort({ createdAt: -1 })
        .limit(25)
        .toArray();

      return res.json({
        connection: ping,
        telemetry,
        server: { version, uptimeSeconds, connections, opcounters, mem },
        recentDatabaseActivity: dbAudit.map((l) => ({
          id: l._id,
          action: l.action,
          actorName: l.actorName,
          severity: l.severity || 'info',
          description: l.description,
          createdAt: l.createdAt,
        })),
      });
    } catch (err) {
      recordDbError('monitoring', err);
      return res.status(503).json({
        connection: ping,
        telemetry: getDbTelemetry(),
        server: { version, uptimeSeconds, connections, opcounters, mem },
        recentDatabaseActivity: [],
      });
    }
  })
);

// POST /api/v1/database/maintenance/health-check
router.post(
  '/maintenance/health-check',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const ping = await pingMongo();
    const stats = await db.stats();
    const collections = await listCollectionMetadata(db);

    await logAudit({
      req,
      action: 'DATABASE_HEALTH_CHECK',
      entityType: 'database',
      entityId: db.databaseName,
      description: `Executed MongoDB health check (${ping.latencyMs}ms latency, ${collections.length} collections).`,
    });

    return res.json({
      status: 'healthy',
      checkedAt: new Date().toISOString(),
      latencyMs: ping.latencyMs,
      database: db.databaseName,
      collections: collections.length,
      dataSizeBytes: stats.dataSize ?? 0,
      indexSizeBytes: stats.indexSize ?? 0,
    });
  })
);

// POST /api/v1/database/maintenance/collections/:name/indexes (Controlled index creation)
router.post(
  '/maintenance/collections/:name/indexes',
  asyncHandler(async (req, res) => {
    const name = String(req.params.name);
    if (!ALLOWED_COLLECTIONS.has(name)) {
      throw new HttpError(404, 'Collection not allowed.');
    }
    const schema = z.object({
      field: z.string().trim().regex(/^[a-zA-Z_][a-zA-Z0-9_.]*$/, 'Invalid field name.'),
      direction: z.enum(['1', '-1']).or(z.number()).optional().default(1),
      unique: z.boolean().optional().default(false),
    });
    const { field, direction, unique } = schema.parse(req.body);
    const dir = Number(direction) === -1 ? -1 : 1;

    const db = getDb();
    const indexName = await db
      .collection(name)
      .createIndex({ [field]: dir }, { unique, background: true });

    await logAudit({
      req,
      action: 'DATABASE_INDEX_CREATED',
      entityType: 'database_index',
      entityId: `${name}.${indexName}`,
      severity: 'warning',
      description: `Created index "${indexName}" on ${name}.${field} (${dir === 1 ? 'ASC' : 'DESC'}${unique ? ', UNIQUE' : ''}).`,
    });

    return res.status(201).json({ indexName, collection: name, field, direction: dir, unique });
  })
);

// DELETE /api/v1/database/maintenance/collections/:name/indexes/:indexName
router.delete(
  '/maintenance/collections/:name/indexes/:indexName',
  asyncHandler(async (req, res) => {
    const name = String(req.params.name);
    const indexName = String(req.params.indexName);
    if (!ALLOWED_COLLECTIONS.has(name)) throw new HttpError(404, 'Collection not allowed.');
    if (indexName === '_id_') {
      throw new HttpError(400, 'The primary _id_ index cannot be dropped.');
    }
    const db = getDb();
    await db.collection(name).dropIndex(indexName);

    await logAudit({
      req,
      action: 'DATABASE_INDEX_DROPPED',
      entityType: 'database_index',
      entityId: `${name}.${indexName}`,
      severity: 'warning',
      description: `Dropped index "${indexName}" from collection "${name}".`,
    });

    return res.json({ message: `Index "${indexName}" dropped.` });
  })
);

// GET /api/v1/database/export (Validated JSON export, redacts secrets by default)
router.get(
  '/export',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const rawCols = String(req.query.collections || '').trim();
    const orgId = String(req.query.organizationId || '').trim();
    const selected = rawCols
      ? rawCols.split(',').map((c) => c.trim()).filter((c) => ALLOWED_COLLECTIONS.has(c))
      : Array.from(ALLOWED_COLLECTIONS).filter((c) => !PROTECTED_COLLECTIONS.has(c));

    if (!selected.length) {
      throw new HttpError(400, 'Select at least one valid collection to export.');
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      exportedBy: req.auth.user.fullName,
      database: db.databaseName,
      organizationFilter: orgId || null,
      redacted: true,
      collections: {},
    };

    let totalDocs = 0;
    for (const colName of selected) {
      const filter = orgId ? { organizationId: orgId } : {};
      const docs = await db.collection(colName).find(filter).toArray();
      payload.collections[colName] = docs.map(sanitizeDocument);
      totalDocs += docs.length;
    }

    await logAudit({
      req,
      organizationId: orgId || null,
      action: 'DATABASE_EXPORTED',
      entityType: 'database',
      entityId: db.databaseName,
      description: `Exported ${totalDocs} document(s) across ${selected.length} collection(s).`,
      metadata: { collections: selected, totalDocs },
    });

    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="assetsphere-export-${new Date().toISOString().slice(0, 10)}.json"`
    );
    return res.send(JSON.stringify(payload, null, 2));
  })
);

// POST /api/v1/database/import (Validated safe insert_only default)
router.post(
  '/import',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      data: z.object({
        collections: z.record(z.array(z.record(z.any()))),
      }),
      mode: z.enum(['insert_only', 'upsert']).optional().default('insert_only'),
    });
    const { data, mode } = schema.parse(req.body);
    const db = getDb();

    const summary = {};
    for (const [colName, docs] of Object.entries(data.collections)) {
      if (!ALLOWED_COLLECTIONS.has(colName) || PROTECTED_COLLECTIONS.has(colName)) {
        summary[colName] = { skipped: true, reason: 'Protected or unknown collection' };
        continue;
      }

      let inserted = 0;
      let skipped = 0;
      let updated = 0;

      for (const doc of docs) {
        if (!doc || typeof doc !== 'object') {
          skipped += 1;
          continue;
        }
        // Prevent importing redacted placeholders over real hashes
        if (doc.passwordHash === '[REDACTED]') {
          skipped += 1;
          continue;
        }
        if (mode === 'insert_only') {
          try {
            await db.collection(colName).insertOne(doc);
            inserted += 1;
          } catch {
            skipped += 1;
          }
        } else if (doc._id) {
          const resUp = await db
            .collection(colName)
            .replaceOne({ _id: doc._id }, doc, { upsert: true });
          if (resUp.upsertedCount > 0) inserted += 1;
          else updated += 1;
        } else {
          skipped += 1;
        }
      }
      summary[colName] = { inserted, updated, skipped };
    }

    await logAudit({
      req,
      action: 'DATABASE_IMPORTED',
      entityType: 'database',
      entityId: db.databaseName,
      severity: 'warning',
      description: `Validated import executed (mode: ${mode}).`,
      metadata: summary,
    });

    return res.json({ message: 'Import completed safely.', mode, summary });
  })
);

export default router;
