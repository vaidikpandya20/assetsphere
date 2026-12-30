import crypto from 'crypto';
import { connectMongo, COLLECTIONS, getDb, isMongoConnected } from '../mongo/client.js';

function computeEntryHash({ prevHash, action, entityType, entityId, actorUserId, description, createdAt }) {
  const payload = JSON.stringify({
    prevHash: prevHash || 'GENESIS',
    action,
    entityType,
    entityId: entityId || null,
    actorUserId: actorUserId || null,
    description: description || '',
    createdAt,
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

/**
 * Append-only tamper-resistant audit log with SHA-256 hash chain.
 * Never throws into caller flows if logging encounters a transient issue.
 */
export async function logAudit({
  req = null,
  organizationId = null,
  actorUserId = null,
  actorName = null,
  actorRole = null,
  action,
  entityType,
  entityId = null,
  description = '',
  metadata = {},
  severity = 'info',
}) {
  if (!isMongoConnected()) return null;
  try {
    const db = getDb();
    const col = db.collection(COLLECTIONS.AUDIT_LOGS);

    const last = await col
      .find({}, { projection: { entryHash: 1, sequence: 1 } })
      .sort({ sequence: -1 })
      .limit(1)
      .toArray();
    const prevHash = last[0]?.entryHash || 'GENESIS';
    const sequence = (last[0]?.sequence ?? 0) + 1;

    const resolvedActorId = actorUserId || req?.auth?.user?.id || null;
    const resolvedActorName = actorName || req?.auth?.user?.fullName || null;
    const resolvedActorRole = actorRole || req?.auth?.primaryRole?.code || null;
    const createdAt = new Date().toISOString();

    const ipAddress =
      req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
      req?.socket?.remoteAddress ||
      null;
    const userAgent = req?.headers?.['user-agent']?.slice(0, 400) || null;

    const entryHash = computeEntryHash({
      prevHash,
      action,
      entityType,
      entityId: entityId ? String(entityId) : null,
      actorUserId: resolvedActorId,
      description,
      createdAt,
    });

    const doc = {
      _id: crypto.randomUUID(),
      sequence,
      prevHash,
      entryHash,
      organizationId,
      actorUserId: resolvedActorId,
      actorName: resolvedActorName,
      actorRole: resolvedActorRole,
      action,
      entityType,
      entityId: entityId ? String(entityId) : null,
      severity,
      description,
      metadata: metadata || {},
      ipAddress,
      userAgent,
      createdAt,
    };

    await col.insertOne(doc);
    return doc;
  } catch (err) {
    console.error('[Audit Log Warning]', err.message);
    return null;
  }
}

export async function verifyAuditChain(limit = 500) {
  await connectMongo();
  const db = getDb();
  const logs = await db
    .collection(COLLECTIONS.AUDIT_LOGS)
    .find({})
    .sort({ sequence: 1 })
    .limit(limit)
    .toArray();

  let prevHash = 'GENESIS';
  for (const entry of logs) {
    if (!entry.entryHash) continue;
    const expected = computeEntryHash({
      prevHash: entry.prevHash,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      actorUserId: entry.actorUserId,
      description: entry.description,
      createdAt: entry.createdAt,
    });
    if (entry.prevHash !== prevHash || entry.entryHash !== expected) {
      return {
        valid: false,
        checkedCount: logs.length,
        brokenAtSequence: entry.sequence,
        brokenEntryId: entry._id,
      };
    }
    prevHash = entry.entryHash;
  }

  return {
    valid: true,
    checkedCount: logs.length,
    latestHash: prevHash,
  };
}
