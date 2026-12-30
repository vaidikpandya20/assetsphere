import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/constants.js';
import { COLLECTIONS, getDb, newId } from '../mongo/client.js';
import { requireAuth, requirePermission, requireSuperAdminOnly } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { logAudit } from '../utils/audit.js';
import { createNotification } from '../utils/notify.js';
import { hashPassword } from '../utils/crypto.js';

const router = Router();

async function countActiveSuperAdmins(db) {
  const superBindings = await db
    .collection(COLLECTIONS.USER_ROLES)
    .find({ roleCode: ROLES.SUPER_ADMIN })
    .toArray();
  const ids = superBindings.map((b) => b.userId);
  if (!ids.length) return 0;
  return db.collection(COLLECTIONS.USERS).countDocuments({ _id: { $in: ids }, status: 'active' });
}

router.get(
  '/',
  requireAuth,
  requirePermission('users:read'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const filter = req.auth.user.isSuperAdmin
      ? req.query.organizationId
        ? { organizationId: req.query.organizationId }
        : {}
      : { organizationId: req.auth.user.organizationId };

    const [users, orgs, bindings, roles] = await Promise.all([
      db.collection(COLLECTIONS.USERS).find(filter, { projection: { passwordHash: 0 } }).sort({ createdAt: -1 }).toArray(),
      db.collection(COLLECTIONS.ORGANIZATIONS).find({}, { projection: { name: 1 } }).toArray(),
      db.collection(COLLECTIONS.USER_ROLES).find({}).toArray(),
      db.collection(COLLECTIONS.ROLES).find({}).toArray(),
    ]);

    const orgById = Object.fromEntries(orgs.map((o) => [o._id, o.name]));
    const roleByCode = Object.fromEntries(roles.map((r) => [r.code, r]));

    return res.json({
      users: users.map((u) => {
        const userRoleCodes = bindings.filter((b) => b.userId === u._id).map((b) => b.roleCode);
        return {
          id: u._id,
          organizationId: u.organizationId,
          organizationName: u.organizationId ? orgById[u.organizationId] || '—' : 'Platform',
          adminId: u.adminId || null,
          email: u.email,
          fullName: u.fullName,
          phoneNumber: u.phoneNumber || null,
          status: u.status,
          emailVerified: Boolean(u.emailVerified),
          mustChangePassword: Boolean(u.mustChangePassword),
          lastLoginAt: u.lastLoginAt || null,
          createdAt: u.createdAt,
          roles: userRoleCodes.map((code) => ({ code, name: roleByCode[code]?.name || code })),
        };
      }),
    });
  })
);

router.post(
  '/',
  requireAuth,
  requirePermission('users:create'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      fullName: z.string().trim().min(2),
      email: z.string().trim().email(),
      adminId: z.string().trim().min(3).max(60).optional().nullable(),
      password: z.string().min(8),
      organizationId: z.string().optional().nullable(),
      roleCode: z.string().trim().min(2),
      status: z.enum(['active', 'suspended', 'pending', 'inactive']).optional().default('active'),
    });
    const data = schema.parse(req.body);
    if (data.roleCode === ROLES.SUPER_ADMIN && !req.auth.user.isSuperAdmin) {
      throw new HttpError(403, 'Only Super Admin can create another Super Admin.');
    }

    const db = getDb();
    const roleDoc = await db.collection(COLLECTIONS.ROLES).findOne({ code: data.roleCode });
    if (!roleDoc) throw new HttpError(400, `Role "${data.roleCode}" not found.`);

    const orgId =
      data.roleCode === ROLES.SUPER_ADMIN
        ? null
        : req.auth.user.isSuperAdmin
        ? data.organizationId || null
        : req.auth.user.organizationId;

    const now = new Date().toISOString();
    const userDoc = {
      _id: newId(),
      organizationId: orgId,
      ...(data.adminId ? { adminId: data.adminId.toLowerCase() } : {}),
      email: data.email.toLowerCase(),
      fullName: data.fullName,
      passwordHash: await hashPassword(data.password),
      status: data.status,
      emailVerified: true,
      mustChangePassword: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.USERS).insertOne(userDoc);
    await db.collection(COLLECTIONS.USER_ROLES).insertOne({
      _id: newId(),
      userId: userDoc._id,
      roleId: roleDoc._id,
      roleCode: roleDoc.code,
      organizationId: orgId,
      assignedBy: req.auth.user.id,
      assignedAt: now,
    });

    await logAudit({
      req,
      organizationId: orgId,
      action: 'USER_CREATED',
      entityType: 'user',
      entityId: userDoc._id,
      description: `Created user "${data.fullName}" with role ${roleDoc.code}.`,
    });

    return res.status(201).json({
      user: {
        id: userDoc._id,
        fullName: userDoc.fullName,
        email: userDoc.email,
        status: userDoc.status,
        roles: [{ code: roleDoc.code, name: roleDoc.name }],
      },
    });
  })
);

router.put(
  '/:userId',
  requireAuth,
  requirePermission('users:update'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const target = await db.collection(COLLECTIONS.USERS).findOne({ _id: req.params.userId });
    if (!target) throw new HttpError(404, 'User not found.');
    if (!req.auth.user.isSuperAdmin && target.organizationId !== req.auth.user.organizationId) {
      throw new HttpError(403, 'Cross-tenant access denied.');
    }

    const isSuper = Boolean(
      await db.collection(COLLECTIONS.USER_ROLES).findOne({ userId: target._id, roleCode: ROLES.SUPER_ADMIN })
    );
    const { fullName, email, organizationId, roleCode, status } = req.body || {};

    if (isSuper && ((roleCode && roleCode !== ROLES.SUPER_ADMIN) || (status && status !== 'active'))) {
      const activeCount = await countActiveSuperAdmins(db);
      if (activeCount <= 1) {
        throw new HttpError(409, 'Cannot demote or suspend the last active Super Admin account.');
      }
    }

    const patch = { updatedAt: new Date().toISOString() };
    if (fullName !== undefined) patch.fullName = String(fullName).trim();
    if (email !== undefined) patch.email = String(email).trim().toLowerCase();
    if (organizationId !== undefined) patch.organizationId = organizationId || null;
    if (status !== undefined) patch.status = status;

    await db.collection(COLLECTIONS.USERS).updateOne({ _id: target._id }, { $set: patch });

    if (status && status !== 'active') {
      await db.collection(COLLECTIONS.SESSIONS).updateMany(
        { userId: target._id, revokedAt: null },
        { $set: { revokedAt: new Date().toISOString() } }
      );
    }

    if (roleCode) {
      const roleDoc = await db.collection(COLLECTIONS.ROLES).findOne({ code: roleCode });
      if (!roleDoc) throw new HttpError(400, `Role "${roleCode}" not found.`);
      await db.collection(COLLECTIONS.USER_ROLES).deleteMany({ userId: target._id });
      await db.collection(COLLECTIONS.USER_ROLES).insertOne({
        _id: newId(),
        userId: target._id,
        roleId: roleDoc._id,
        roleCode: roleDoc.code,
        organizationId: roleDoc.code === ROLES.SUPER_ADMIN ? null : patch.organizationId ?? target.organizationId,
        assignedBy: req.auth.user.id,
        assignedAt: new Date().toISOString(),
      });
    }

    await logAudit({
      req,
      organizationId: target.organizationId,
      action: 'USER_UPDATED',
      entityType: 'user',
      entityId: target._id,
      severity: status === 'suspended' ? 'warning' : 'info',
      description: `Updated user "${target.fullName}".`,
    });

    return res.json({ message: 'User updated.' });
  })
);

router.delete(
  '/:userId',
  requireAuth,
  requirePermission('users:delete'),
  asyncHandler(async (req, res) => {
    if (req.params.userId === req.auth.user.id) {
      throw new HttpError(409, 'Cannot delete your own active account.');
    }
    const db = getDb();
    const target = await db.collection(COLLECTIONS.USERS).findOne({ _id: req.params.userId });
    if (!target) throw new HttpError(404, 'User not found.');
    if (!req.auth.user.isSuperAdmin && target.organizationId !== req.auth.user.organizationId) {
      throw new HttpError(403, 'Cross-tenant access denied.');
    }

    const isSuper = Boolean(
      await db.collection(COLLECTIONS.USER_ROLES).findOne({ userId: target._id, roleCode: ROLES.SUPER_ADMIN })
    );
    if (isSuper && (await countActiveSuperAdmins(db)) <= 1) {
      throw new HttpError(409, 'Cannot delete the last active Super Admin account.');
    }

    await Promise.all([
      db.collection(COLLECTIONS.USERS).deleteOne({ _id: target._id }),
      db.collection(COLLECTIONS.USER_ROLES).deleteMany({ userId: target._id }),
      db.collection(COLLECTIONS.SESSIONS).deleteMany({ userId: target._id }),
    ]);

    await logAudit({
      req,
      organizationId: target.organizationId,
      action: 'USER_DELETED',
      entityType: 'user',
      entityId: target._id,
      severity: 'warning',
      description: `Deleted user "${target.fullName}".`,
    });
    return res.json({ message: 'User deleted.' });
  })
);

// POST /api/v1/users/:userId/reset-password (Super Admin secure password reset)
router.post(
  '/:userId/reset-password',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      newPassword: z.string().min(8, 'Temporary password must be at least 8 characters.'),
      requireChange: z.boolean().optional().default(true),
    });
    const { newPassword, requireChange } = schema.parse(req.body);
    const db = getDb();
    const target = await db.collection(COLLECTIONS.USERS).findOne({ _id: req.params.userId });
    if (!target) throw new HttpError(404, 'User not found.');

    const now = new Date().toISOString();
    const passwordHash = await hashPassword(newPassword);
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: target._id },
      {
        $set: {
          passwordHash,
          mustChangePassword: requireChange,
          failedLoginAttempts: 0,
          lockedUntil: null,
          passwordChangedAt: now,
          updatedBy: req.auth.user.id,
          updatedAt: now,
        },
      }
    );

    // Revoke all active sessions for the user (except current if Super Admin resets self)
    await db.collection(COLLECTIONS.SESSIONS).updateMany(
      { userId: target._id, _id: { $ne: req.auth.sessionId }, revokedAt: null },
      { $set: { revokedAt: now } }
    );

    await createNotification({
      userId: target._id,
      organizationId: target.organizationId,
      title: 'Password Reset by Administrator',
      message: requireChange
        ? 'Your password was reset by a platform administrator. Please change it on your next sign-in.'
        : 'Your password was updated by a platform administrator.',
      type: 'warning',
      category: 'security',
      entityType: 'user',
      entityId: target._id,
      createdBy: req.auth.user.id,
    });

    await logAudit({
      req,
      organizationId: target.organizationId,
      action: 'PASSWORD_RESET_BY_ADMIN',
      entityType: 'user',
      entityId: target._id,
      severity: 'warning',
      description: `Super Admin reset password for "${target.fullName}" (requireChange=${requireChange}).`,
    });

    return res.json({
      message: `Password reset for ${target.fullName}. All other sessions were revoked.`,
      mustChangePassword: requireChange,
    });
  })
);

// GET /api/v1/users/:userId/activity (Real user activity from audit_logs)
router.get(
  '/:userId/activity',
  requireAuth,
  requirePermission('users:read'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const target = await db
      .collection(COLLECTIONS.USERS)
      .findOne({ _id: req.params.userId }, { projection: { passwordHash: 0 } });
    if (!target) throw new HttpError(404, 'User not found.');
    if (!req.auth.user.isSuperAdmin && target.organizationId !== req.auth.user.organizationId) {
      throw new HttpError(403, 'Cross-tenant access denied.');
    }

    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 40));
    const logs = await db
      .collection(COLLECTIONS.AUDIT_LOGS)
      .find({ $or: [{ actorUserId: target._id }, { entityId: target._id }] })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();

    return res.json({
      user: {
        id: target._id,
        fullName: target.fullName,
        email: target.email,
        status: target.status,
        lastLoginAt: target.lastLoginAt || null,
        createdAt: target.createdAt,
      },
      activity: logs.map((l) => ({
        id: l._id,
        action: l.action,
        entityType: l.entityType,
        severity: l.severity || 'info',
        description: l.description,
        ipAddress: l.ipAddress || null,
        createdAt: l.createdAt,
      })),
    });
  })
);

export default router;
