import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/constants.js';
import { COLLECTIONS, getDb } from '../mongo/client.js';
import { requireAuth, requirePermission, requireSuperAdminOnly } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { logAudit, verifyAuditChain } from '../utils/audit.js';

const router = Router();

// GET /api/v1/super-admin/stats (REAL live MongoDB counts & aggregations)
router.get(
  '/stats',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const [
      totalOrganizations,
      activeOrganizations,
      suspendedOrganizations,
      totalUsers,
      totalEmployees,
      totalBranches,
      totalDepartments,
      totalAssets,
      pendingInvitations,
      totalAuditEvents,
      totalBackups,
      activeSessions,
      roles,
      userRoles,
      orgs,
    ] = await Promise.all([
      db.collection(COLLECTIONS.ORGANIZATIONS).countDocuments({}),
      db.collection(COLLECTIONS.ORGANIZATIONS).countDocuments({ status: 'active' }),
      db.collection(COLLECTIONS.ORGANIZATIONS).countDocuments({ status: 'suspended' }),
      db.collection(COLLECTIONS.USERS).countDocuments({}),
      db.collection(COLLECTIONS.EMPLOYEES).countDocuments({ isDeleted: { $ne: true } }),
      db.collection(COLLECTIONS.LOCATIONS).countDocuments({}),
      db.collection(COLLECTIONS.DEPARTMENTS).countDocuments({}),
      db.collection(COLLECTIONS.ASSETS).countDocuments({ isDeleted: { $ne: true } }),
      db.collection(COLLECTIONS.INVITATIONS).countDocuments({ status: 'pending' }),
      db.collection(COLLECTIONS.AUDIT_LOGS).countDocuments({}),
      db.collection(COLLECTIONS.BACKUPS).countDocuments({}),
      db.collection(COLLECTIONS.SESSIONS).countDocuments({
        revokedAt: null,
        expiresAt: { $gt: new Date().toISOString() },
      }),
      db.collection(COLLECTIONS.ROLES).find({}).sort({ rank: -1 }).toArray(),
      db.collection(COLLECTIONS.USER_ROLES).find({}).toArray(),
      db.collection(COLLECTIONS.ORGANIZATIONS).find({}, { projection: { createdAt: 1, status: 1 } }).toArray(),
    ]);

    const countByRole = {};
    for (const ur of userRoles) {
      countByRole[ur.roleCode] = (countByRole[ur.roleCode] || 0) + 1;
    }
    const roleBreakdown = roles.map((r) => ({
      code: r.code,
      name: r.name,
      count: countByRole[r.code] || 0,
    }));

    const growthMap = {};
    for (const o of orgs) {
      const d = new Date(o.createdAt);
      const label = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
      growthMap[label] = (growthMap[label] || 0) + 1;
    }
    const orgGrowth = Object.entries(growthMap).map(([label, organizations]) => ({
      label,
      organizations,
    }));

    const recentAudit = await db
      .collection(COLLECTIONS.AUDIT_LOGS)
      .find({})
      .sort({ createdAt: -1 })
      .limit(8)
      .toArray();

    return res.json({
      stats: {
        totalOrganizations,
        activeOrganizations,
        suspendedOrganizations,
        totalUsers,
        totalEmployees,
        totalBranches,
        totalDepartments,
        totalAssets,
        pendingInvitations,
        totalAuditEvents,
        totalBackups,
        activeSessions,
      },
      charts: {
        roleBreakdown,
        orgGrowth,
      },
      recentAudit: recentAudit.map((l) => ({
        id: l._id,
        action: l.action,
        actorName: l.actorName,
        actorRole: l.actorRole,
        severity: l.severity || 'info',
        description: l.description,
        createdAt: l.createdAt,
      })),
    });
  })
);

// GET /api/v1/super-admin/security
router.get(
  '/security',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const nowIso = new Date().toISOString();
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const [
      activeSessionsList,
      lockedUsers,
      mustChangePwCount,
      failedLogins24h,
      unauthorizedAttempts24h,
      chainCheck,
    ] = await Promise.all([
      db
        .collection(COLLECTIONS.SESSIONS)
        .find({ revokedAt: null, expiresAt: { $gt: nowIso } })
        .sort({ lastActivityAt: -1 })
        .limit(30)
        .toArray(),
      db
        .collection(COLLECTIONS.USERS)
        .find(
          { lockedUntil: { $gt: nowIso } },
          { projection: { passwordHash: 0 } }
        )
        .toArray(),
      db.collection(COLLECTIONS.USERS).countDocuments({ mustChangePassword: true }),
      db.collection(COLLECTIONS.AUDIT_LOGS).countDocuments({
        action: { $in: ['LOGIN_FAILED', 'SUPER_ADMIN_LOGIN_FAILED'] },
        createdAt: { $gte: since24h },
      }),
      db.collection(COLLECTIONS.AUDIT_LOGS).countDocuments({
        action: 'UNAUTHORIZED_SUPER_ADMIN_PORTAL_ATTEMPT',
        createdAt: { $gte: since24h },
      }),
      verifyAuditChain(500),
    ]);

    const userIds = Array.from(new Set(activeSessionsList.map((s) => s.userId)));
    const users = userIds.length
      ? await db
          .collection(COLLECTIONS.USERS)
          .find({ _id: { $in: userIds } }, { projection: { fullName: 1, email: 1, adminId: 1 } })
          .toArray()
      : [];
    const userById = Object.fromEntries(users.map((u) => [u._id, u]));

    return res.json({
      summary: {
        activeSessions: activeSessionsList.length,
        lockedAccounts: lockedUsers.length,
        mustChangePasswordCount: mustChangePwCount,
        failedLogins24h,
        unauthorizedAttempts24h,
        auditChain: chainCheck,
      },
      sessions: activeSessionsList.map((s) => ({
        id: s._id,
        userId: s.userId,
        userName: userById[s.userId]?.fullName || 'Unknown',
        userEmail: userById[s.userId]?.email || '',
        portal: s.portal || 'tenant',
        ipAddress: s.ipAddress,
        lastActivityAt: s.lastActivityAt,
        expiresAt: s.expiresAt,
      })),
      lockedUsers: lockedUsers.map((u) => ({
        id: u._id,
        fullName: u.fullName,
        email: u.email,
        lockedUntil: u.lockedUntil,
      })),
    });
  })
);

// POST /api/v1/super-admin/security/sessions/:sessionId/revoke
router.post(
  '/security/sessions/:sessionId/revoke',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const db = getDb();
    await db
      .collection(COLLECTIONS.SESSIONS)
      .updateOne(
        { _id: req.params.sessionId },
        { $set: { revokedAt: new Date().toISOString() } }
      );
    await logAudit({
      req,
      action: 'SESSION_REVOKED',
      entityType: 'authentication_session',
      entityId: req.params.sessionId,
      severity: 'warning',
      description: 'Super Admin revoked an active session.',
    });
    return res.json({ message: 'Session revoked.' });
  })
);

// GET /api/v1/super-admin/audit-logs
router.get(
  '/audit-logs',
  requireAuth,
  requirePermission('audit:read'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const limit = Math.min(Number(req.query.limit) || 100, 300);
    const filter = {};
    if (!req.auth.user.isSuperAdmin) {
      filter.organizationId = req.auth.user.organizationId;
    } else if (req.query.organizationId) {
      filter.organizationId = req.query.organizationId;
    }
    if (req.query.action) {
      filter.action = { $regex: String(req.query.action).trim(), $options: 'i' };
    }
    if (req.query.severity) {
      filter.severity = String(req.query.severity);
    }

    const logs = await db
      .collection(COLLECTIONS.AUDIT_LOGS)
      .find(filter)
      .sort({ sequence: -1, createdAt: -1 })
      .limit(limit)
      .toArray();

    const orgIds = Array.from(new Set(logs.map((l) => l.organizationId).filter(Boolean)));
    const orgs = orgIds.length
      ? await db
          .collection(COLLECTIONS.ORGANIZATIONS)
          .find({ _id: { $in: orgIds } }, { projection: { name: 1 } })
          .toArray()
      : [];
    const orgById = Object.fromEntries(orgs.map((o) => [o._id, o.name]));

    return res.json({
      logs: logs.map((l) => ({
        id: l._id,
        sequence: l.sequence,
        entryHash: l.entryHash,
        organizationId: l.organizationId,
        organizationName: l.organizationId ? orgById[l.organizationId] || '—' : 'Platform',
        actorUserId: l.actorUserId,
        actorName: l.actorName,
        actorRole: l.actorRole,
        action: l.action,
        entityType: l.entityType,
        entityId: l.entityId,
        severity: l.severity || 'info',
        description: l.description,
        ipAddress: l.ipAddress,
        createdAt: l.createdAt,
      })),
    });
  })
);

// GET /api/v1/super-admin/platform-settings
router.get(
  '/platform-settings',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const rows = await db
      .collection(COLLECTIONS.PLATFORM_SETTINGS)
      .find({})
      .sort({ key: 1 })
      .toArray();
    return res.json({
      settings: Object.fromEntries(rows.map((r) => [r.key, r.value])),
    });
  })
);

// PUT /api/v1/super-admin/platform-settings
router.put(
  '/platform-settings',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const { settings } = z.object({ settings: z.record(z.any()) }).parse(req.body);
    const db = getDb();
    const now = new Date().toISOString();
    for (const [key, value] of Object.entries(settings)) {
      await db.collection(COLLECTIONS.PLATFORM_SETTINGS).updateOne(
        { _id: key },
        { $set: { key, value, updatedBy: req.auth.user.id, updatedAt: now } },
        { upsert: true }
      );
    }
    await logAudit({
      req,
      action: 'PLATFORM_SETTINGS_UPDATED',
      entityType: 'platform_settings',
      description: `Updated platform settings: ${Object.keys(settings).join(', ')}.`,
    });
    return res.json({ message: 'Platform settings saved.', settings });
  })
);

export default router;
