import crypto from 'crypto';
import { COLLECTIONS, getDb } from '../mongo/client.js';

function computeHistoryHash({ prevHash, roleId, roleCode, permission, previousValue, newValue, changedById, createdAt }) {
  return crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        prevHash: prevHash || 'GENESIS',
        roleId,
        roleCode,
        permission,
        previousValue,
        newValue,
        changedById,
        createdAt,
      })
    )
    .digest('hex');
}

/**
 * Append-only tamper-resistant permission history logger.
 * No update or delete endpoint is exposed for this collection.
 */
export async function recordPermissionHistory({
  req = null,
  roleId,
  roleCode,
  roleName,
  permission,
  previousValue,
  newValue,
  reason = '',
}) {
  const db = getDb();
  const col = db.collection(COLLECTIONS.PERMISSION_HISTORY);
  const last = await col
    .find({}, { projection: { entryHash: 1, sequence: 1 } })
    .sort({ sequence: -1 })
    .limit(1)
    .toArray();

  const prevHash = last[0]?.entryHash || 'GENESIS';
  const sequence = (last[0]?.sequence ?? 0) + 1;
  const createdAt = new Date().toISOString();
  const changedById = req?.auth?.user?.id || null;
  const changedByName = req?.auth?.user?.fullName || 'System';
  const changedByRole = req?.auth?.primaryRole?.code || 'SYSTEM';

  const entryHash = computeHistoryHash({
    prevHash,
    roleId,
    roleCode,
    permission,
    previousValue,
    newValue,
    changedById,
    createdAt,
  });

  const doc = {
    _id: crypto.randomUUID(),
    sequence,
    prevHash,
    entryHash,
    roleId,
    roleCode,
    roleName,
    permission,
    previousValue,
    newValue,
    reason: String(reason || '').trim() || 'Administrative update',
    changedById,
    changedByName,
    changedByRole,
    ipAddress:
      req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
      req?.socket?.remoteAddress ||
      null,
    createdAt,
  };

  await col.insertOne(doc);
  return doc;
}

export async function verifyPermissionHistoryChain(limit = 500) {
  const db = getDb();
  const entries = await db
    .collection(COLLECTIONS.PERMISSION_HISTORY)
    .find({})
    .sort({ sequence: 1 })
    .limit(limit)
    .toArray();

  let prevHash = 'GENESIS';
  for (const e of entries) {
    const expected = computeHistoryHash({
      prevHash: e.prevHash,
      roleId: e.roleId,
      roleCode: e.roleCode,
      permission: e.permission,
      previousValue: e.previousValue,
      newValue: e.newValue,
      changedById: e.changedById,
      createdAt: e.createdAt,
    });
    if (e.prevHash !== prevHash || e.entryHash !== expected) {
      return { valid: false, checkedCount: entries.length, brokenAtSequence: e.sequence };
    }
    prevHash = e.entryHash;
  }

  return { valid: true, checkedCount: entries.length, latestHash: prevHash };
}
