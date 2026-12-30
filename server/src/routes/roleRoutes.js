import { Router } from 'express';
import { z } from 'zod';
import {
  ACCESS_SCOPES,
  ACCESS_SCOPE_IDS,
  MATRIX_ACTIONS,
  MATRIX_MODULES,
  ROLES,
  buildAllMatrixKeys,
  isPlatformOnlyMatrixPermission,
  isSensitiveMatrixPermission,
  normalizeAccessScope,
} from '../config/constants.js';
import { COLLECTIONS, getDb, newId } from '../mongo/client.js';
import { requireAuth, requirePermission, requireSuperAdminOnly } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { logAudit } from '../utils/audit.js';
import {
  recordPermissionHistory,
  verifyPermissionHistoryChain,
} from '../utils/permissionHistory.js';

const router = Router();
const VALID_MATRIX_SET = new Set(buildAllMatrixKeys());

function validateMatrixKeysForScope(keys = [], accessScope, roleCode) {
  const unique = Array.from(new Set(keys)).filter((k) => VALID_MATRIX_SET.has(k));
  const isPlatformRole = roleCode === ROLES.SUPER_ADMIN || accessScope === 'platform';

  if (!isPlatformRole) {
    const forbidden = unique.filter((k) => {
      const [mod, act] = k.split('.');
      return isPlatformOnlyMatrixPermission(mod, act);
    });
    if (forbidden.length > 0) {
      throw new HttpError(
        403,
        `Organization-level roles cannot be granted platform-only permissions: ${forbidden.slice(0, 4).join(', ')}.`,
        'PRIVILEGE_ESCALATION_BLOCKED'
      );
    }
  }
  return unique;
}

function serializeRole(r, bindings = []) {
  return {
    id: r._id,
    code: r.code,
    name: r.name,
    description: r.description || '',
    scope: r.scope || 'tenant',
    accessScope: r.accessScope || normalizeAccessScope(r.scope),
    rank: r.rank ?? 30,
    dashboardPath: r.dashboardPath || '/employee/dashboard',
    isSystem: Boolean(r.isSystem),
    status: r.status || 'active',
    permissions: r.permissions || [],
    matrixPermissions: r.matrixPermissions || [],
    userCount: bindings.filter((b) => b.roleCode === r.code).length,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt || r.createdAt,
  };
}

// GET /api/v1/roles/catalog — Modules, Actions, Access Scopes & Sensitivity flags
router.get(
  '/catalog',
  requireAuth,
  requirePermission('roles:read'),
  asyncHandler(async (_req, res) => {
    const matrixMeta = {};
    for (const m of MATRIX_MODULES) {
      for (const a of MATRIX_ACTIONS) {
        const key = `${m.id}.${a.id}`;
        matrixMeta[key] = {
          key,
          module: m.id,
          action: a.id,
          sensitive: isSensitiveMatrixPermission(m.id, a.id),
          platformOnly: isPlatformOnlyMatrixPermission(m.id, a.id),
        };
      }
    }
    return res.json({
      modules: MATRIX_MODULES,
      actions: MATRIX_ACTIONS,
      accessScopes: ACCESS_SCOPES,
      matrixMeta,
    });
  })
);

// GET /api/v1/roles/permissions — Legacy granular permission catalog
router.get(
  '/permissions',
  requireAuth,
  requirePermission('roles:read'),
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const perms = await db
      .collection(COLLECTIONS.PERMISSIONS)
      .find({})
      .sort({ module: 1, key: 1 })
      .toArray();
    return res.json({
      permissions: perms.map((p) => ({
        id: p._id,
        key: p.key,
        module: p.module,
        description: p.description,
      })),
    });
  })
);

// GET /api/v1/roles/history — Immutable Permission Change History (SUPER_ADMIN only)
router.get(
  '/history',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const db = getDb();
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
    const filter = {};
    if (req.query.roleCode) filter.roleCode = String(req.query.roleCode).toUpperCase();
    if (req.query.q) {
      const rx = { $regex: String(req.query.q).trim(), $options: 'i' };
      filter.$or = [
        { roleName: rx },
        { roleCode: rx },
        { permission: rx },
        { changedByName: rx },
        { reason: rx },
      ];
    }

    const [rows, chain] = await Promise.all([
      db
        .collection(COLLECTIONS.PERMISSION_HISTORY)
        .find(filter)
        .sort({ sequence: -1 })
        .limit(limit)
        .toArray(),
      verifyPermissionHistoryChain(500),
    ]);

    return res.json({
      history: rows.map((h) => ({
        id: h._id,
        sequence: h.sequence,
        roleId: h.roleId,
        roleCode: h.roleCode,
        roleName: h.roleName,
        permission: h.permission,
        previousValue: h.previousValue,
        newValue: h.newValue,
        reason: h.reason,
        changedByName: h.changedByName,
        changedByRole: h.changedByRole,
        ipAddress: h.ipAddress,
        createdAt: h.createdAt,
      })),
      chain,
    });
  })
);

// GET /api/v1/roles/user-lookup?q=... — User Access Lookup (SUPER_ADMIN only)
router.get(
  '/user-lookup',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const db = getDb();
    const q = String(req.query.q || '').trim();
    const filter = q
      ? {
          $or: [
            { fullName: { $regex: q, $options: 'i' } },
            { email: { $regex: q, $options: 'i' } },
            { adminId: { $regex: q, $options: 'i' } },
          ],
        }
      : {};

    const [users, bindings, roles, orgs, locs, depts] = await Promise.all([
      db
        .collection(COLLECTIONS.USERS)
        .find(filter, { projection: { passwordHash: 0 } })
        .sort({ createdAt: -1 })
        .limit(25)
        .toArray(),
      db.collection(COLLECTIONS.USER_ROLES).find({}).toArray(),
      db.collection(COLLECTIONS.ROLES).find({}).toArray(),
      db.collection(COLLECTIONS.ORGANIZATIONS).find({}, { projection: { name: 1, tenantCode: 1 } }).toArray(),
      db.collection(COLLECTIONS.LOCATIONS).find({}, { projection: { name: 1 } }).toArray(),
      db.collection(COLLECTIONS.DEPARTMENTS).find({}, { projection: { name: 1 } }).toArray(),
    ]);

    const roleByCode = Object.fromEntries(roles.map((r) => [r.code, r]));
    const orgById = Object.fromEntries(orgs.map((o) => [o._id, o]));
    const locById = Object.fromEntries(locs.map((l) => [l._id, l.name]));
    const deptById = Object.fromEntries(depts.map((d) => [d._id, d.name]));

    const results = users.map((u) => {
      const userBindings = bindings.filter((b) => b.userId === u._id);
      const assignedRoles = userBindings
        .map((b) => roleByCode[b.roleCode])
        .filter(Boolean)
        .sort((a, b) => (b.rank || 0) - (a.rank || 0));

      const effectiveMatrix = new Set();
      const effectiveLegacy = new Set();
      for (const r of assignedRoles) {
        if ((r.status || 'active') !== 'active') continue;
        for (const k of r.matrixPermissions || []) effectiveMatrix.add(k);
        for (const k of r.permissions || []) effectiveLegacy.add(k);
      }

      const primary = assignedRoles[0];
      return {
        id: u._id,
        fullName: u.fullName,
        email: u.email,
        adminId: u.adminId || null,
        status: u.status,
        emailVerified: Boolean(u.emailVerified),
        organizationName: u.organizationId ? orgById[u.organizationId]?.name || '—' : 'Platform-wide',
        tenantCode: u.organizationId ? orgById[u.organizationId]?.tenantCode || null : 'PLATFORM',
        branchName: u.locationId ? locById[u.locationId] || '—' : 'All / Unassigned',
        departmentName: u.departmentId ? deptById[u.departmentId] || '—' : 'All / Unassigned',
        accessScope: primary?.accessScope || normalizeAccessScope(primary?.scope),
        roles: assignedRoles.map((r) => ({
          id: r._id,
          code: r.code,
          name: r.name,
          status: r.status || 'active',
          isSystem: Boolean(r.isSystem),
          accessScope: r.accessScope || normalizeAccessScope(r.scope),
        })),
        effectiveMatrixPermissions: Array.from(effectiveMatrix).sort(),
        effectivePermissions: Array.from(effectiveLegacy).sort(),
      };
    });

    return res.json({ users: results });
  })
);

// GET /api/v1/roles — List all roles with counts, status, scope & timestamps
router.get(
  '/',
  requireAuth,
  requirePermission('roles:read'),
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const [roles, bindings] = await Promise.all([
      db.collection(COLLECTIONS.ROLES).find({}).sort({ isSystem: -1, rank: -1, name: 1 }).toArray(),
      db.collection(COLLECTIONS.USER_ROLES).find({}).toArray(),
    ]);
    return res.json({
      roles: roles.map((r) => serializeRole(r, bindings)),
    });
  })
);

// GET /api/v1/roles/:roleId/users — View users assigned to a specific role
router.get(
  '/:roleId/users',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const db = getDb();
    const role = await db.collection(COLLECTIONS.ROLES).findOne({ _id: req.params.roleId });
    if (!role) throw new HttpError(404, 'Role not found.');

    const bindings = await db
      .collection(COLLECTIONS.USER_ROLES)
      .find({ roleCode: role.code })
      .toArray();
    const userIds = bindings.map((b) => b.userId);
    const [users, orgs] = await Promise.all([
      userIds.length
        ? db
            .collection(COLLECTIONS.USERS)
            .find({ _id: { $in: userIds } }, { projection: { passwordHash: 0 } })
            .toArray()
        : [],
      db.collection(COLLECTIONS.ORGANIZATIONS).find({}, { projection: { name: 1 } }).toArray(),
    ]);
    const orgById = Object.fromEntries(orgs.map((o) => [o._id, o.name]));

    return res.json({
      role: serializeRole(role, bindings),
      users: users.map((u) => ({
        id: u._id,
        fullName: u.fullName,
        email: u.email,
        adminId: u.adminId || null,
        status: u.status,
        organizationName: u.organizationId ? orgById[u.organizationId] || '—' : 'Platform',
        lastLoginAt: u.lastLoginAt || null,
      })),
    });
  })
);

// POST /api/v1/roles — Create custom role (NEVER allows SUPER_ADMIN)
router.post(
  '/',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      code: z
        .string()
        .trim()
        .min(2)
        .max(60)
        .transform((v) => v.toUpperCase().replace(/[^A-Z0-9_]/g, '_')),
      name: z.string().trim().min(2).max(120),
      description: z.string().trim().optional().default(''),
      accessScope: z.enum(ACCESS_SCOPE_IDS).optional().default('organization'),
      rank: z.coerce.number().int().min(1).max(95).optional().default(30),
      matrixPermissions: z.array(z.string()).optional().default([]),
      permissionKeys: z.array(z.string()).optional().default([]),
      reason: z.string().trim().optional().default('Custom role created'),
    });
    const data = schema.parse(req.body);
    if (data.code === ROLES.SUPER_ADMIN) {
      throw new HttpError(403, 'Creating a Super Admin role via API is forbidden.');
    }

    const db = getDb();
    const exists = await db.collection(COLLECTIONS.ROLES).findOne({ code: data.code });
    if (exists) throw new HttpError(409, `A role with code "${data.code}" already exists.`);

    // Prevent non-platform custom roles from receiving platform-only matrix permissions
    const safeScope = data.accessScope === 'platform' ? 'organization' : data.accessScope;
    const validMatrix = validateMatrixKeysForScope(data.matrixPermissions, safeScope, data.code);

    const now = new Date().toISOString();
    const doc = {
      _id: newId(),
      code: data.code,
      name: data.name,
      description: data.description,
      scope: safeScope,
      accessScope: safeScope,
      rank: data.rank,
      dashboardPath: '/employee/dashboard',
      isSystem: false,
      status: 'active',
      permissions: data.permissionKeys,
      matrixPermissions: validMatrix,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.ROLES).insertOne(doc);

    await recordPermissionHistory({
      req,
      roleId: doc._id,
      roleCode: doc.code,
      roleName: doc.name,
      permission: 'ROLE_CREATED',
      previousValue: 'none',
      newValue: `active (${validMatrix.length} permissions, scope: ${safeScope})`,
      reason: data.reason,
    });
    await logAudit({
      req,
      action: 'ROLE_CREATED',
      entityType: 'role',
      entityId: doc._id,
      description: `Created custom role "${doc.name}" (${doc.code}) with scope "${safeScope}".`,
    });

    return res.status(201).json({ role: serializeRole(doc, []) });
  })
);

// POST /api/v1/roles/:roleId/duplicate — Duplicate into a new Custom Role
router.post(
  '/:roleId/duplicate',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const db = getDb();
    const source = await db.collection(COLLECTIONS.ROLES).findOne({ _id: req.params.roleId });
    if (!source) throw new HttpError(404, 'Source role not found.');

    const baseCode = `${source.code}_COPY`.slice(0, 48);
    let finalCode = baseCode;
    let suffix = 2;
    while (await db.collection(COLLECTIONS.ROLES).findOne({ code: finalCode })) {
      finalCode = `${baseCode}_${suffix}`;
      suffix += 1;
    }

    const safeScope =
      source.accessScope === 'platform' || source.scope === 'platform'
        ? 'organization'
        : source.accessScope || normalizeAccessScope(source.scope);

    // Strip platform-only permissions when duplicating into an organization-scoped custom role
    const strippedMatrix = (source.matrixPermissions || []).filter((k) => {
      const [m, a] = k.split('.');
      return !isPlatformOnlyMatrixPermission(m, a);
    });

    const now = new Date().toISOString();
    const doc = {
      _id: newId(),
      code: finalCode,
      name: req.body?.name?.trim() || `${source.name} (Copy)`,
      description: source.description || '',
      scope: safeScope,
      accessScope: safeScope,
      rank: Math.min(85, source.rank || 30),
      dashboardPath: source.dashboardPath === '/super-admin/dashboard' ? '/admin/dashboard' : source.dashboardPath || '/employee/dashboard',
      isSystem: false,
      status: 'active',
      permissions: (source.permissions || []).filter(
        (k) => !['platform:manage', 'tenants:view_all', 'orgs:create', 'orgs:delete'].includes(k)
      ),
      matrixPermissions: strippedMatrix,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.ROLES).insertOne(doc);

    await recordPermissionHistory({
      req,
      roleId: doc._id,
      roleCode: doc.code,
      roleName: doc.name,
      permission: 'ROLE_DUPLICATED',
      previousValue: source.code,
      newValue: `${doc.code} (${strippedMatrix.length} permissions, scope: ${safeScope})`,
      reason: `Duplicated from ${source.name} (platform-only permissions stripped)`,
    });
    await logAudit({
      req,
      action: 'ROLE_DUPLICATED',
      entityType: 'role',
      entityId: doc._id,
      description: `Duplicated "${source.name}" into custom role "${doc.name}" (${doc.code}).`,
    });

    return res.status(201).json({ role: serializeRole(doc, []) });
  })
);

// PUT /api/v1/roles/:roleId — Update config & matrix permissions with full diff history
router.put(
  '/:roleId',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(120).optional(),
      description: z.string().trim().optional(),
      accessScope: z.enum(ACCESS_SCOPE_IDS).optional(),
      matrixPermissions: z.array(z.string()).optional(),
      permissionKeys: z.array(z.string()).optional(),
      reason: z.string().trim().max(300).optional().default(''),
    });
    const data = schema.parse(req.body || {});
    const db = getDb();
    const role = await db.collection(COLLECTIONS.ROLES).findOne({ _id: req.params.roleId });
    if (!role) throw new HttpError(404, 'Role not found.');

    // Never allow lowering SUPER_ADMIN scope from platform
    if (role.code === ROLES.SUPER_ADMIN && data.accessScope && data.accessScope !== 'platform') {
      throw new HttpError(403, 'Super Admin access scope must remain Platform-wide.');
    }

    const nextScope =
      role.code === ROLES.SUPER_ADMIN
        ? 'platform'
        : data.accessScope || role.accessScope || normalizeAccessScope(role.scope);

    // Block escalating non-Super-Admin roles to platform scope
    if (role.code !== ROLES.SUPER_ADMIN && nextScope === 'platform') {
      throw new HttpError(403, 'Only SUPER_ADMIN may hold Platform-wide scope.');
    }

    const patch = { updatedAt: new Date().toISOString() };
    if (data.name !== undefined) patch.name = data.name;
    if (data.description !== undefined) patch.description = data.description;
    if (data.accessScope !== undefined && role.code !== ROLES.SUPER_ADMIN) {
      patch.accessScope = nextScope;
      patch.scope = nextScope;
    }

    const prevMatrix = new Set(role.matrixPermissions || []);
    const historyEntries = [];

    if (data.accessScope && data.accessScope !== (role.accessScope || normalizeAccessScope(role.scope))) {
      historyEntries.push({
        permission: 'access_scope',
        previousValue: role.accessScope || normalizeAccessScope(role.scope),
        newValue: nextScope,
      });
    }

    if (Array.isArray(data.matrixPermissions)) {
      let nextKeys = validateMatrixKeysForScope(data.matrixPermissions, nextScope, role.code);
      if (role.code === ROLES.SUPER_ADMIN) {
        // Guarantee SUPER_ADMIN cannot accidentally lock itself out of core governance
        nextKeys = Array.from(
          new Set([
            ...nextKeys,
            'roles.view',
            'roles.manage',
            'database_center.view',
            'security.view',
            'audit_logs.view',
            'users.view',
            'organizations.view',
          ])
        );
      }
      const nextSet = new Set(nextKeys);
      patch.matrixPermissions = nextKeys;

      for (const added of nextSet) {
        if (!prevMatrix.has(added)) {
          historyEntries.push({ permission: added, previousValue: 'denied', newValue: 'granted' });
        }
      }
      for (const removed of prevMatrix) {
        if (!nextSet.has(removed)) {
          historyEntries.push({ permission: removed, previousValue: 'granted', newValue: 'denied' });
        }
      }
    }

    if (Array.isArray(data.permissionKeys)) {
      patch.permissions =
        role.code === ROLES.SUPER_ADMIN
          ? Array.from(
              new Set([
                ...data.permissionKeys,
                'platform:manage',
                'tenants:view_all',
                'roles:manage',
                'roles:read',
                'audit:read',
              ])
            )
          : data.permissionKeys;
    }

    await db.collection(COLLECTIONS.ROLES).updateOne({ _id: role._id }, { $set: patch });

    for (const h of historyEntries.slice(0, 60)) {
      await recordPermissionHistory({
        req,
        roleId: role._id,
        roleCode: role.code,
        roleName: patch.name || role.name,
        permission: h.permission,
        previousValue: h.previousValue,
        newValue: h.newValue,
        reason: data.reason || 'Updated via Access Control Center',
      });
    }

    await logAudit({
      req,
      action: 'ROLE_UPDATED',
      entityType: 'role',
      entityId: role._id,
      severity: historyEntries.some((h) => h.permission.startsWith('database_center') || h.permission.startsWith('security'))
        ? 'warning'
        : 'info',
      description: `Updated role "${role.name}" (${historyEntries.length} change(s) logged).`,
      metadata: { reason: data.reason, changeCount: historyEntries.length },
    });

    const bindings = await db.collection(COLLECTIONS.USER_ROLES).find({ roleCode: role.code }).toArray();
    const fresh = await db.collection(COLLECTIONS.ROLES).findOne({ _id: role._id });
    return res.json({
      message: 'Role permissions saved.',
      changesLogged: historyEntries.length,
      role: serializeRole(fresh, bindings),
    });
  })
);

// PATCH /api/v1/roles/:roleId/status — Activate / Deactivate role
router.patch(
  '/:roleId/status',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const { status, reason } = z
      .object({
        status: z.enum(['active', 'inactive']),
        reason: z.string().trim().optional().default('Status updated'),
      })
      .parse(req.body);

    const db = getDb();
    const role = await db.collection(COLLECTIONS.ROLES).findOne({ _id: req.params.roleId });
    if (!role) throw new HttpError(404, 'Role not found.');

    if (role.code === ROLES.SUPER_ADMIN && status !== 'active') {
      throw new HttpError(403, 'The SUPER_ADMIN role cannot be deactivated.');
    }

    if (status === 'inactive') {
      const assigned = await db.collection(COLLECTIONS.USER_ROLES).countDocuments({ roleCode: role.code });
      if (assigned > 0) {
        throw new HttpError(
          409,
          `Cannot deactivate "${role.name}" while ${assigned} user(s) are assigned to it.`
        );
      }
    }

    const prevStatus = role.status || 'active';
    await db
      .collection(COLLECTIONS.ROLES)
      .updateOne({ _id: role._id }, { $set: { status, updatedAt: new Date().toISOString() } });

    await recordPermissionHistory({
      req,
      roleId: role._id,
      roleCode: role.code,
      roleName: role.name,
      permission: 'role_status',
      previousValue: prevStatus,
      newValue: status,
      reason,
    });
    await logAudit({
      req,
      action: status === 'active' ? 'ROLE_ACTIVATED' : 'ROLE_DEACTIVATED',
      entityType: 'role',
      entityId: role._id,
      severity: status === 'inactive' ? 'warning' : 'info',
      description: `Role "${role.name}" set to ${status}.`,
    });

    return res.json({ message: `Role set to ${status}.`, status });
  })
);

// DELETE /api/v1/roles/:roleId — Safe delete for custom roles only
router.delete(
  '/:roleId',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const db = getDb();
    const role = await db.collection(COLLECTIONS.ROLES).findOne({ _id: req.params.roleId });
    if (!role) throw new HttpError(404, 'Role not found.');
    if (role.isSystem) {
      throw new HttpError(403, 'System roles cannot be deleted.');
    }
    const assigned = await db.collection(COLLECTIONS.USER_ROLES).countDocuments({ roleCode: role.code });
    if (assigned > 0) {
      throw new HttpError(409, `Cannot delete "${role.name}" while ${assigned} user(s) are assigned.`);
    }

    await db.collection(COLLECTIONS.ROLES).deleteOne({ _id: role._id });
    await recordPermissionHistory({
      req,
      roleId: role._id,
      roleCode: role.code,
      roleName: role.name,
      permission: 'ROLE_DELETED',
      previousValue: 'active',
      newValue: 'deleted',
      reason: 'Custom role deleted',
    });
    await logAudit({
      req,
      action: 'ROLE_DELETED',
      entityType: 'role',
      entityId: role._id,
      severity: 'warning',
      description: `Deleted custom role "${role.name}" (${role.code}).`,
    });

    return res.json({ message: `Role "${role.name}" deleted.` });
  })
);

export default router;
