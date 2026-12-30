import { COLLECTIONS, getDb, isMongoConnected, newId } from '../mongo/client.js';

/**
 * Persists an in-app notification in MongoDB with server-generated UTC timestamp.
 * Never throws into caller flows if notification creation encounters a transient issue.
 */
export async function createNotification({
  userId,
  organizationId = null,
  title,
  message,
  type = 'info', // 'info' | 'success' | 'warning' | 'error'
  category = 'system',
  entityType = null,
  entityId = null,
  linkPath = null,
  createdBy = null,
}) {
  if (!userId || !isMongoConnected()) return null;
  try {
    const db = getDb();
    const now = new Date().toISOString();
    const doc = {
      _id: newId(),
      userId,
      organizationId,
      title: String(title || 'Notification').slice(0, 140),
      message: String(message || '').slice(0, 500),
      type,
      category,
      entityType,
      entityId: entityId ? String(entityId) : null,
      linkPath,
      read: false,
      readAt: null,
      status: 'active',
      isDeleted: false,
      createdBy,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne(doc);
    return doc;
  } catch (err) {
    console.error('[Notification Warning]', err.message);
    return null;
  }
}

/**
 * Sends a notification to all active users holding any of the target roles inside an organization.
 */
export async function notifyOrgRoles({
  organizationId,
  roleCodes = [],
  title,
  message,
  type = 'info',
  category = 'operations',
  entityType = null,
  entityId = null,
  linkPath = null,
  createdBy = null,
  excludeUserId = null,
}) {
  if (!organizationId || !roleCodes.length || !isMongoConnected()) return 0;
  try {
    const db = getDb();
    const bindings = await db
      .collection(COLLECTIONS.USER_ROLES)
      .find({ organizationId, roleCode: { $in: roleCodes } })
      .toArray();
    const userIds = Array.from(new Set(bindings.map((b) => b.userId))).filter(
      (id) => id && id !== excludeUserId
    );
    if (!userIds.length) return 0;

    const activeUsers = await db
      .collection(COLLECTIONS.USERS)
      .find({ _id: { $in: userIds }, status: 'active' }, { projection: { _id: 1 } })
      .toArray();

    let count = 0;
    for (const u of activeUsers) {
      await createNotification({
        userId: u._id,
        organizationId,
        title,
        message,
        type,
        category,
        entityType,
        entityId,
        linkPath,
        createdBy,
      });
      count += 1;
    }
    return count;
  } catch (err) {
    console.error('[NotifyOrgRoles Warning]', err.message);
    return 0;
  }
}
