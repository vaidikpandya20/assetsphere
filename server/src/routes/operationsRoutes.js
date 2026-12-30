import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/constants.js';
import { COLLECTIONS, getDb, newId, recordDbOperation } from '../mongo/client.js';
import { requireAuth, requireSuperAdminOnly } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { logAudit } from '../utils/audit.js';
import { createNotification, notifyOrgRoles } from '../utils/notify.js';

const router = Router();

router.use(requireAuth);

const ACTIVE_FILTER = { isDeleted: { $ne: true } };

function getRoleCode(req) {
  return req.auth.primaryRole?.code || ROLES.EMPLOYEE;
}

function isAuditor(req) {
  return getRoleCode(req) === ROLES.AUDITOR;
}

function isEmployeeOnly(req) {
  return getRoleCode(req) === ROLES.EMPLOYEE && !req.auth.user.isSuperAdmin;
}

function assertNotAuditor(req) {
  if (isAuditor(req)) {
    throw new HttpError(403, 'Auditor accounts have read-only compliance access.', 'READ_ONLY_ROLE');
  }
}

function assertRoles(req, allowed) {
  if (req.auth.user.isSuperAdmin) return;
  const code = getRoleCode(req);
  if (!allowed.includes(code)) {
    throw new HttpError(403, 'Your role does not have permission for this operation.', 'FORBIDDEN');
  }
}

/**
 * Resolves the strict tenant organizationId filter.
 * Non-Super-Admin users can NEVER override their own organizationId.
 */
function resolveOrgId(req, explicitOrgId = null) {
  if (req.auth.user.isSuperAdmin) {
    return explicitOrgId || req.query.organizationId || req.body?.organizationId || null;
  }
  const userOrgId = req.auth.user.organizationId;
  if (!userOrgId) {
    throw new HttpError(403, 'Your account is not associated with an organization.', 'NO_TENANT');
  }
  if (explicitOrgId && explicitOrgId !== userOrgId) {
    throw new HttpError(403, 'Cross-tenant access denied.', 'TENANT_ACCESS_DENIED');
  }
  return userOrgId;
}

function orgScope(req, extra = {}) {
  const base = { ...ACTIVE_FILTER, ...extra };
  if (req.auth.user.isSuperAdmin) {
    if (req.query.organizationId) {
      base.organizationId = String(req.query.organizationId);
    }
    return base;
  }
  const userOrgId = req.auth.user.organizationId;
  if (!userOrgId) {
    throw new HttpError(403, 'Your account is not associated with an organization.', 'NO_TENANT');
  }
  base.organizationId = userOrgId;
  return base;
}

function assertDocTenant(req, doc) {
  if (!doc) throw new HttpError(404, 'Record not found.');
  if (!req.auth.user.isSuperAdmin && doc.organizationId !== req.auth.user.organizationId) {
    throw new HttpError(403, 'Cross-tenant access denied.', 'TENANT_ACCESS_DENIED');
  }
}

function mapDoc(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return { id: _id, ...rest };
}

function todayUtcDate() {
  return new Date().toISOString().slice(0, 10);
}

// =========================================================================
// GET /api/v1/ops/summary — Live MongoDB Dashboard Summary & Charts
// =========================================================================
router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const isSuper = req.auth.user.isSuperAdmin;
    const roleCode = getRoleCode(req);
    const orgId = isSuper ? req.query.organizationId || null : req.auth.user.organizationId;

    // Individual users without an organization membership see an honest onboarding summary
    if (!isSuper && !orgId) {
      return res.json({
        noOrganization: true,
        role: roleCode,
        organization: null,
        subscription: null,
        stats: {},
        myTodayAttendance: null,
        branches: [],
        departments: [],
        charts: { departmentDistribution: [], assetStatusBreakdown: [], attendanceTrend: [] },
        recentActivity: [],
        syncedAt: new Date().toISOString(),
      });
    }

    const tenantMatch = orgId ? { organizationId: orgId } : {};
    const activeMatch = { ...tenantMatch, ...ACTIVE_FILTER };

    const [
      organization,
      subscription,
      branches,
      departments,
      employees,
      assets,
      activeAllocations,
      leaves,
      maintenance,
      tickets,
      tasks,
      attendanceRows,
      pendingInvitations,
      recentAudit,
    ] = await Promise.all([
      orgId ? db.collection(COLLECTIONS.ORGANIZATIONS).findOne({ _id: orgId }) : Promise.resolve(null),
      orgId ? db.collection(COLLECTIONS.SUBSCRIPTIONS).findOne({ organizationId: orgId, ...ACTIVE_FILTER }) : Promise.resolve(null),
      db.collection(COLLECTIONS.LOCATIONS).find(tenantMatch).sort({ name: 1 }).toArray(),
      db.collection(COLLECTIONS.DEPARTMENTS).find(tenantMatch).sort({ name: 1 }).toArray(),
      db.collection(COLLECTIONS.EMPLOYEES).find(activeMatch).toArray(),
      db.collection(COLLECTIONS.ASSETS).find(activeMatch).toArray(),
      db.collection(COLLECTIONS.ASSET_ALLOCATIONS).find({ ...tenantMatch, status: 'active' }).toArray(),
      db.collection(COLLECTIONS.LEAVES).find(activeMatch).toArray(),
      db.collection(COLLECTIONS.MAINTENANCE).find(activeMatch).toArray(),
      db.collection(COLLECTIONS.SUPPORT_TICKETS).find(activeMatch).toArray(),
      db.collection(COLLECTIONS.TASKS).find(activeMatch).toArray(),
      db.collection(COLLECTIONS.ATTENDANCE).find(tenantMatch).sort({ date: -1 }).limit(500).toArray(),
      db.collection(COLLECTIONS.INVITATIONS).countDocuments({ ...tenantMatch, status: 'pending' }),
      db.collection(COLLECTIONS.AUDIT_LOGS).find(tenantMatch).sort({ createdAt: -1 }).limit(12).toArray(),
    ]);

    recordDbOperation();

    const deptById = Object.fromEntries(departments.map((d) => [d._id, d.name]));
    const deptCountsMap = {};
    for (const e of employees) {
      const name = e.departmentName || (e.departmentId ? deptById[e.departmentId] : null) || 'Unassigned';
      deptCountsMap[name] = (deptCountsMap[name] || 0) + 1;
    }
    const departmentDistribution = Object.entries(deptCountsMap).map(([name, value]) => ({ name, value }));

    const assetStatusMap = {};
    for (const a of assets) {
      const st = a.status || 'available';
      assetStatusMap[st] = (assetStatusMap[st] || 0) + 1;
    }
    const assetStatusBreakdown = Object.entries(assetStatusMap).map(([status, count]) => ({ status, count }));

    // Last 7 days attendance trend from real records
    const attendanceTrend = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const dayRows = attendanceRows.filter((r) => r.date === dateStr);
      attendanceTrend.push({
        date: dateStr,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        present: dayRows.filter((r) => r.status === 'present' || r.status === 'checked_out').length,
        late: dayRows.filter((r) => r.status === 'late').length,
      });
    }

    const userId = req.auth.user.id;
    const myTodayAttendance = attendanceRows.find((r) => r.userId === userId && r.date === todayUtcDate()) || null;
    const myAssetsCount = activeAllocations.filter((al) => al.assignedToUserId === userId || al.assignedToEmail === req.auth.user.email).length;
    const myPendingLeaves = leaves.filter((l) => l.userId === userId && l.status === 'pending').length;
    const myOpenTasks = tasks.filter((t) => t.assignedToUserId === userId && t.status !== 'completed').length;
    const myOpenTickets = tickets.filter((t) => t.createdBy === userId && t.status !== 'resolved' && t.status !== 'closed').length;

    const totalAssets = assets.length;
    const allocatedAssets = assets.filter((a) => a.status === 'allocated').length;
    const availableAssets = assets.filter((a) => a.status === 'available').length;
    const maintenanceAssets = assets.filter((a) => a.status === 'maintenance').length;
    const utilizationPct = totalAssets > 0 ? Math.round((allocatedAssets / totalAssets) * 100) : 0;

    return res.json({
      role: roleCode,
      organization: organization ? mapDoc(organization) : null,
      subscription: subscription ? mapDoc(subscription) : null,
      stats: {
        totalEmployees: employees.length,
        activeEmployees: employees.filter((e) => e.status === 'active').length,
        totalBranches: branches.length,
        totalDepartments: departments.length,
        totalAssets,
        allocatedAssets,
        availableAssets,
        maintenanceAssets,
        activeAllocations: activeAllocations.length,
        utilizationPct,
        pendingLeaves: leaves.filter((l) => l.status === 'pending').length,
        approvedLeaves: leaves.filter((l) => l.status === 'approved').length,
        openMaintenance: maintenance.filter((m) => m.status !== 'completed' && m.status !== 'closed').length,
        openTickets: tickets.filter((t) => t.status !== 'resolved' && t.status !== 'closed').length,
        openTasks: tasks.filter((t) => t.status !== 'completed').length,
        completedTasks: tasks.filter((t) => t.status === 'completed').length,
        todayPresent: attendanceRows.filter((r) => r.date === todayUtcDate()).length,
        pendingInvitations,
        // Employee personal counts
        myAssetsCount,
        myPendingLeaves,
        myOpenTasks,
        myOpenTickets,
      },
      myTodayAttendance: myTodayAttendance ? mapDoc(myTodayAttendance) : null,
      branches: branches.map(mapDoc),
      departments: departments.map(mapDoc),
      charts: {
        departmentDistribution,
        assetStatusBreakdown,
        attendanceTrend,
      },
      recentActivity: recentAudit.map((l) => ({
        id: l._id,
        action: l.action,
        actorName: l.actorName,
        actorRole: l.actorRole,
        entityType: l.entityType,
        severity: l.severity || 'info',
        description: l.description,
        createdAt: l.createdAt,
      })),
      syncedAt: new Date().toISOString(),
    });
  })
);

// =========================================================================
// EMPLOYEES CRUD (/api/v1/ops/employees)
// =========================================================================
router.get(
  '/employees',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const filter = orgScope(req);
    if (req.query.departmentId) filter.departmentId = String(req.query.departmentId);
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.search) {
      const q = String(req.query.search).trim();
      filter.$or = [
        { fullName: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
        { employeeCode: { $regex: q, $options: 'i' } },
        { designation: { $regex: q, $options: 'i' } },
      ];
    }
    const [rows, depts, branches] = await Promise.all([
      db.collection(COLLECTIONS.EMPLOYEES).find(filter).sort({ createdAt: -1 }).toArray(),
      db.collection(COLLECTIONS.DEPARTMENTS).find(orgIdFilterOnly(req), { projection: { name: 1 } }).toArray(),
      db.collection(COLLECTIONS.LOCATIONS).find(orgIdFilterOnly(req), { projection: { name: 1 } }).toArray(),
    ]);
    recordDbOperation();
    const deptById = Object.fromEntries(depts.map((d) => [d._id, d.name]));
    const branchById = Object.fromEntries(branches.map((b) => [b._id, b.name]));
    return res.json({
      employees: rows.map((e) => ({
        ...mapDoc(e),
        departmentName: e.departmentId ? deptById[e.departmentId] || e.departmentName || '—' : e.departmentName || '—',
        branchName: e.locationId ? branchById[e.locationId] || e.branchName || '—' : e.branchName || '—',
      })),
    });
  })
);

function orgIdFilterOnly(req) {
  if (req.auth.user.isSuperAdmin) {
    return req.query.organizationId ? { organizationId: String(req.query.organizationId) } : {};
  }
  return { organizationId: req.auth.user.organizationId };
}

router.post(
  '/employees',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    assertRoles(req, [ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.HR_MANAGER]);
    const schema = z.object({
      organizationId: z.string().optional().nullable(),
      fullName: z.string().trim().min(2),
      email: z.string().trim().email(),
      phoneNumber: z.string().trim().optional().default(''),
      employeeCode: z.string().trim().optional().default(''),
      designation: z.string().trim().optional().default(''),
      departmentId: z.string().optional().nullable(),
      locationId: z.string().optional().nullable(),
      employmentType: z.enum(['full_time', 'part_time', 'contract', 'intern']).optional().default('full_time'),
      joinDate: z.string().optional().default(() => todayUtcDate()),
      status: z.enum(['active', 'on_leave', 'inactive']).optional().default('active'),
      userId: z.string().optional().nullable(),
    });
    const data = schema.parse(req.body);
    const orgId = resolveOrgId(req, data.organizationId);
    if (!orgId) throw new HttpError(400, 'organizationId is required.');

    const db = getDb();
    const now = new Date().toISOString();
    const doc = {
      _id: newId(),
      organizationId: orgId,
      userId: data.userId || null,
      fullName: data.fullName,
      email: data.email.toLowerCase(),
      phoneNumber: data.phoneNumber || null,
      employeeCode: data.employeeCode || `EMP-${Date.now().toString(36).toUpperCase().slice(-5)}`,
      designation: data.designation || 'Staff Member',
      departmentId: data.departmentId || null,
      locationId: data.locationId || null,
      employmentType: data.employmentType,
      joinDate: data.joinDate,
      status: data.status,
      isDeleted: false,
      createdBy: req.auth.user.id,
      updatedBy: req.auth.user.id,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.EMPLOYEES).insertOne(doc);
    recordDbOperation();

    await logAudit({
      req,
      organizationId: orgId,
      action: 'EMPLOYEE_CREATED',
      entityType: 'employee',
      entityId: doc._id,
      description: `Added employee "${doc.fullName}" (${doc.employeeCode}).`,
    });
    await notifyOrgRoles({
      organizationId: orgId,
      roleCodes: [ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.HR_MANAGER],
      title: 'New Employee Added',
      message: `${doc.fullName} (${doc.designation}) joined the directory.`,
      type: 'success',
      category: 'people',
      entityType: 'employee',
      entityId: doc._id,
      createdBy: req.auth.user.id,
      excludeUserId: req.auth.user.id,
    });
    return res.status(201).json({ employee: mapDoc(doc) });
  })
);

router.put(
  '/employees/:id',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    assertRoles(req, [ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.HR_MANAGER]);
    const db = getDb();
    const existing = await db.collection(COLLECTIONS.EMPLOYEES).findOne({ _id: req.params.id, ...ACTIVE_FILTER });
    assertDocTenant(req, existing);

    const schema = z.object({
      fullName: z.string().trim().min(2).optional(),
      email: z.string().trim().email().optional(),
      phoneNumber: z.string().trim().optional().nullable(),
      employeeCode: z.string().trim().optional(),
      designation: z.string().trim().optional(),
      departmentId: z.string().optional().nullable(),
      locationId: z.string().optional().nullable(),
      employmentType: z.enum(['full_time', 'part_time', 'contract', 'intern']).optional(),
      status: z.enum(['active', 'on_leave', 'inactive']).optional(),
    });
    const data = schema.parse(req.body);
    const patch = { ...data, updatedBy: req.auth.user.id, updatedAt: new Date().toISOString() };
    if (patch.email) patch.email = patch.email.toLowerCase();

    const updated = await db
      .collection(COLLECTIONS.EMPLOYEES)
      .findOneAndUpdate({ _id: existing._id }, { $set: patch }, { returnDocument: 'after' });
    recordDbOperation();

    await logAudit({
      req,
      organizationId: existing.organizationId,
      action: 'EMPLOYEE_UPDATED',
      entityType: 'employee',
      entityId: existing._id,
      description: `Updated employee "${updated.fullName}".`,
    });
    return res.json({ employee: mapDoc(updated) });
  })
);

router.delete(
  '/employees/:id',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    assertRoles(req, [ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.HR_MANAGER]);
    const db = getDb();
    const existing = await db.collection(COLLECTIONS.EMPLOYEES).findOne({ _id: req.params.id, ...ACTIVE_FILTER });
    assertDocTenant(req, existing);
    const now = new Date().toISOString();
    await db.collection(COLLECTIONS.EMPLOYEES).updateOne(
      { _id: existing._id },
      { $set: { isDeleted: true, status: 'inactive', deletedAt: now, deletedBy: req.auth.user.id, updatedAt: now, updatedBy: req.auth.user.id } }
    );
    recordDbOperation();
    await logAudit({
      req,
      organizationId: existing.organizationId,
      action: 'EMPLOYEE_DELETED',
      entityType: 'employee',
      entityId: existing._id,
      severity: 'warning',
      description: `Soft-deleted employee "${existing.fullName}".`,
    });
    return res.json({ message: 'Employee removed and recorded in audit log.' });
  })
);

// =========================================================================
// ASSETS CRUD (/api/v1/ops/assets)
// =========================================================================
router.get(
  '/assets',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const filter = orgScope(req);
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.category) filter.category = String(req.query.category);
    if (req.query.search) {
      const q = String(req.query.search).trim();
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { assetTag: { $regex: q, $options: 'i' } },
        { serialNumber: { $regex: q, $options: 'i' } },
        { category: { $regex: q, $options: 'i' } },
      ];
    }
    const rows = await db.collection(COLLECTIONS.ASSETS).find(filter).sort({ createdAt: -1 }).toArray();
    recordDbOperation();
    return res.json({ assets: rows.map(mapDoc) });
  })
);

router.post(
  '/assets',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    assertRoles(req, [ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.IT_ASSET_MANAGER]);
    const schema = z.object({
      organizationId: z.string().optional().nullable(),
      name: z.string().trim().min(2),
      assetTag: z.string().trim().min(2).optional(),
      category: z.string().trim().min(2).default('Laptop'),
      brand: z.string().trim().optional().default(''),
      serialNumber: z.string().trim().optional().default(''),
      locationId: z.string().optional().nullable(),
      departmentId: z.string().optional().nullable(),
      purchaseDate: z.string().optional().nullable(),
      warrantyUntil: z.string().optional().nullable(),
      value: z.coerce.number().min(0).optional().default(0),
      status: z.enum(['available', 'allocated', 'maintenance', 'retired']).optional().default('available'),
    });
    const data = schema.parse(req.body);
    const orgId = resolveOrgId(req, data.organizationId);
    if (!orgId) throw new HttpError(400, 'organizationId is required.');

    const db = getDb();
    const now = new Date().toISOString();
    const doc = {
      _id: newId(),
      organizationId: orgId,
      name: data.name,
      assetTag: (data.assetTag || `AST-${Date.now().toString(36).toUpperCase().slice(-6)}`).toUpperCase(),
      category: data.category,
      brand: data.brand || null,
      serialNumber: data.serialNumber || null,
      locationId: data.locationId || null,
      departmentId: data.departmentId || null,
      purchaseDate: data.purchaseDate || null,
      warrantyUntil: data.warrantyUntil || null,
      value: data.value || 0,
      status: data.status,
      assignedToEmployeeId: null,
      assignedToUserId: null,
      assignedToName: null,
      isDeleted: false,
      createdBy: req.auth.user.id,
      updatedBy: req.auth.user.id,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.ASSETS).insertOne(doc);
    recordDbOperation();

    await logAudit({
      req,
      organizationId: orgId,
      action: 'ASSET_CREATED',
      entityType: 'asset',
      entityId: doc._id,
      description: `Registered asset "${doc.name}" (${doc.assetTag}).`,
    });
    return res.status(201).json({ asset: mapDoc(doc) });
  })
);

router.put(
  '/assets/:id',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    assertRoles(req, [ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.IT_ASSET_MANAGER]);
    const db = getDb();
    const existing = await db.collection(COLLECTIONS.ASSETS).findOne({ _id: req.params.id, ...ACTIVE_FILTER });
    assertDocTenant(req, existing);
    const schema = z.object({
      name: z.string().trim().min(2).optional(),
      category: z.string().trim().optional(),
      brand: z.string().trim().optional().nullable(),
      serialNumber: z.string().trim().optional().nullable(),
      warrantyUntil: z.string().optional().nullable(),
      value: z.coerce.number().min(0).optional(),
      status: z.enum(['available', 'allocated', 'maintenance', 'retired']).optional(),
    });
    const data = schema.parse(req.body);
    const updated = await db
      .collection(COLLECTIONS.ASSETS)
      .findOneAndUpdate(
        { _id: existing._id },
        { $set: { ...data, updatedBy: req.auth.user.id, updatedAt: new Date().toISOString() } },
        { returnDocument: 'after' }
      );
    recordDbOperation();
    await logAudit({
      req,
      organizationId: existing.organizationId,
      action: 'ASSET_UPDATED',
      entityType: 'asset',
      entityId: existing._id,
      description: `Updated asset "${updated.name}" (${updated.assetTag}).`,
    });
    return res.json({ asset: mapDoc(updated) });
  })
);

router.delete(
  '/assets/:id',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    assertRoles(req, [ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.IT_ASSET_MANAGER]);
    const db = getDb();
    const existing = await db.collection(COLLECTIONS.ASSETS).findOne({ _id: req.params.id, ...ACTIVE_FILTER });
    assertDocTenant(req, existing);
    const now = new Date().toISOString();
    await db.collection(COLLECTIONS.ASSETS).updateOne(
      { _id: existing._id },
      { $set: { isDeleted: true, status: 'retired', deletedAt: now, deletedBy: req.auth.user.id, updatedAt: now, updatedBy: req.auth.user.id } }
    );
    recordDbOperation();
    await logAudit({
      req,
      organizationId: existing.organizationId,
      action: 'ASSET_DELETED',
      entityType: 'asset',
      entityId: existing._id,
      severity: 'warning',
      description: `Soft-deleted asset "${existing.name}" (${existing.assetTag}).`,
    });
    return res.json({ message: 'Asset retired & archived.' });
  })
);

// =========================================================================
// ASSET ALLOCATIONS (/api/v1/ops/allocations)
// =========================================================================
router.get(
  '/allocations',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const filter = orgScope(req);
    if (isEmployeeOnly(req)) {
      filter.$or = [
        { assignedToUserId: req.auth.user.id },
        { assignedToEmail: req.auth.user.email },
      ];
    }
    const rows = await db.collection(COLLECTIONS.ASSET_ALLOCATIONS).find(filter).sort({ allocatedAt: -1 }).toArray();
    recordDbOperation();
    return res.json({ allocations: rows.map(mapDoc) });
  })
);

router.post(
  '/allocations',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    assertRoles(req, [ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.IT_ASSET_MANAGER]);
    const schema = z.object({
      assetId: z.string().min(1),
      employeeId: z.string().min(1),
      notes: z.string().trim().optional().default(''),
    });
    const { assetId, employeeId, notes } = schema.parse(req.body);
    const db = getDb();

    const asset = await db.collection(COLLECTIONS.ASSETS).findOne({ _id: assetId, ...ACTIVE_FILTER });
    assertDocTenant(req, asset);
    if (asset.status === 'allocated') {
      throw new HttpError(409, 'This asset is already allocated. Return it first.');
    }

    const employee = await db.collection(COLLECTIONS.EMPLOYEES).findOne({ _id: employeeId, ...ACTIVE_FILTER });
    assertDocTenant(req, employee);
    if (asset.organizationId !== employee.organizationId) {
      throw new HttpError(403, 'Asset and employee must belong to the same organization.');
    }

    const now = new Date().toISOString();
    // Atomic status check & update on asset
    const assetLock = await db.collection(COLLECTIONS.ASSETS).findOneAndUpdate(
      { _id: asset._id, status: { $ne: 'allocated' }, ...ACTIVE_FILTER },
      {
        $set: {
          status: 'allocated',
          assignedToEmployeeId: employee._id,
          assignedToUserId: employee.userId || null,
          assignedToName: employee.fullName,
          updatedBy: req.auth.user.id,
          updatedAt: now,
        },
      },
      { returnDocument: 'after' }
    );
    if (!assetLock) {
      throw new HttpError(409, 'Asset could not be allocated (already allocated or unavailable).');
    }

    const allocationDoc = {
      _id: newId(),
      organizationId: asset.organizationId,
      assetId: asset._id,
      assetName: asset.name,
      assetTag: asset.assetTag,
      employeeId: employee._id,
      assignedToUserId: employee.userId || null,
      assignedToName: employee.fullName,
      assignedToEmail: employee.email,
      notes: notes || null,
      allocatedAt: now,
      returnedAt: null,
      status: 'active',
      isDeleted: false,
      createdBy: req.auth.user.id,
      updatedBy: req.auth.user.id,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await db.collection(COLLECTIONS.ASSET_ALLOCATIONS).insertOne(allocationDoc);
    } catch (err) {
      // Compensating rollback if allocation insert fails
      await db.collection(COLLECTIONS.ASSETS).updateOne(
        { _id: asset._id },
        { $set: { status: 'available', assignedToEmployeeId: null, assignedToUserId: null, assignedToName: null } }
      );
      throw err;
    }

    recordDbOperation();
    await logAudit({
      req,
      organizationId: asset.organizationId,
      action: 'ASSET_ALLOCATED',
      entityType: 'assetAllocation',
      entityId: allocationDoc._id,
      description: `Allocated "${asset.name}" (${asset.assetTag}) to ${employee.fullName}.`,
    });

    // Notify linked user account if one exists (match by userId or email)
    const targetUser =
      (employee.userId && (await db.collection(COLLECTIONS.USERS).findOne({ _id: employee.userId }))) ||
      (await db.collection(COLLECTIONS.USERS).findOne({ email: employee.email, organizationId: asset.organizationId }));
    if (targetUser) {
      await db.collection(COLLECTIONS.ASSET_ALLOCATIONS).updateOne(
        { _id: allocationDoc._id },
        { $set: { assignedToUserId: targetUser._id } }
      );
      await createNotification({
        userId: targetUser._id,
        organizationId: asset.organizationId,
        title: 'Asset Assigned to You',
        message: `${asset.name} (${asset.assetTag}) has been assigned to you.`,
        type: 'info',
        category: 'assets',
        entityType: 'assetAllocation',
        entityId: allocationDoc._id,
        linkPath: '/employee/dashboard',
        createdBy: req.auth.user.id,
      });
    }

    return res.status(201).json({ allocation: mapDoc(allocationDoc), asset: mapDoc(assetLock) });
  })
);

router.post(
  '/allocations/:id/return',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    assertRoles(req, [ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.IT_ASSET_MANAGER]);
    const db = getDb();
    const alloc = await db.collection(COLLECTIONS.ASSET_ALLOCATIONS).findOne({ _id: req.params.id });
    assertDocTenant(req, alloc);
    if (alloc.status === 'returned') throw new HttpError(409, 'Asset is already marked returned.');

    const now = new Date().toISOString();
    await db.collection(COLLECTIONS.ASSET_ALLOCATIONS).updateOne(
      { _id: alloc._id },
      { $set: { status: 'returned', returnedAt: now, updatedBy: req.auth.user.id, updatedAt: now } }
    );
    await db.collection(COLLECTIONS.ASSETS).updateOne(
      { _id: alloc.assetId },
      {
        $set: {
          status: 'available',
          assignedToEmployeeId: null,
          assignedToUserId: null,
          assignedToName: null,
          updatedBy: req.auth.user.id,
          updatedAt: now,
        },
      }
    );
    recordDbOperation();

    await logAudit({
      req,
      organizationId: alloc.organizationId,
      action: 'ASSET_RETURNED',
      entityType: 'assetAllocation',
      entityId: alloc._id,
      description: `Marked "${alloc.assetName}" (${alloc.assetTag}) returned from ${alloc.assignedToName}.`,
    });
    return res.json({ message: 'Asset returned and marked available.' });
  })
);

// =========================================================================
// ATTENDANCE (/api/v1/ops/attendance)
// =========================================================================
router.get(
  '/attendance',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const filter = orgScope(req);
    if (isEmployeeOnly(req)) filter.userId = req.auth.user.id;
    if (req.query.date) filter.date = String(req.query.date);
    const rows = await db.collection(COLLECTIONS.ATTENDANCE).find(filter).sort({ date: -1, checkInAt: -1 }).limit(200).toArray();
    recordDbOperation();
    return res.json({ attendance: rows.map(mapDoc) });
  })
);

router.post(
  '/attendance',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    const orgId = resolveOrgId(req);
    const db = getDb();
    const date = req.body?.date || todayUtcDate();
    const now = new Date().toISOString();

    const existing = await db.collection(COLLECTIONS.ATTENDANCE).findOne({
      organizationId: orgId,
      userId: req.auth.user.id,
      date,
    });
    if (existing) {
      throw new HttpError(409, 'You have already checked in for today.');
    }

    const doc = {
      _id: newId(),
      organizationId: orgId,
      userId: req.auth.user.id,
      userName: req.auth.user.fullName,
      userEmail: req.auth.user.email,
      date,
      checkInAt: now,
      checkOutAt: null,
      notes: req.body?.notes ? String(req.body.notes).slice(0, 200) : null,
      status: 'present',
      isDeleted: false,
      createdBy: req.auth.user.id,
      updatedBy: req.auth.user.id,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.ATTENDANCE).insertOne(doc);
    recordDbOperation();

    await logAudit({
      req,
      organizationId: orgId,
      action: 'ATTENDANCE_CHECK_IN',
      entityType: 'attendance',
      entityId: doc._id,
      description: `${req.auth.user.fullName} checked in for ${date}.`,
    });
    return res.status(201).json({ record: mapDoc(doc) });
  })
);

router.post(
  '/attendance/:id/checkout',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    const db = getDb();
    const rec = await db.collection(COLLECTIONS.ATTENDANCE).findOne({ _id: req.params.id });
    assertDocTenant(req, rec);
    if (rec.userId !== req.auth.user.id && !req.auth.user.isSuperAdmin) {
      throw new HttpError(403, 'You can only check out your own attendance record.');
    }
    const now = new Date().toISOString();
    const updated = await db
      .collection(COLLECTIONS.ATTENDANCE)
      .findOneAndUpdate(
        { _id: rec._id },
        { $set: { checkOutAt: now, status: 'checked_out', updatedBy: req.auth.user.id, updatedAt: now } },
        { returnDocument: 'after' }
      );
    recordDbOperation();
    await logAudit({
      req,
      organizationId: rec.organizationId,
      action: 'ATTENDANCE_CHECK_OUT',
      entityType: 'attendance',
      entityId: rec._id,
      description: `${rec.userName} checked out for ${rec.date}.`,
    });
    return res.json({ record: mapDoc(updated) });
  })
);

// =========================================================================
// LEAVES (/api/v1/ops/leaves)
// =========================================================================
router.get(
  '/leaves',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const filter = orgScope(req);
    if (isEmployeeOnly(req)) filter.userId = req.auth.user.id;
    if (req.query.status) filter.status = String(req.query.status);
    const rows = await db.collection(COLLECTIONS.LEAVES).find(filter).sort({ createdAt: -1 }).toArray();
    recordDbOperation();
    return res.json({ leaves: rows.map(mapDoc) });
  })
);

router.post(
  '/leaves',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    const schema = z.object({
      leaveType: z.enum(['annual', 'sick', 'casual', 'unpaid', 'other']).default('annual'),
      startDate: z.string().min(8),
      endDate: z.string().min(8),
      reason: z.string().trim().min(3).max(500),
    });
    const data = schema.parse(req.body);
    const orgId = resolveOrgId(req);
    const db = getDb();
    const now = new Date().toISOString();

    const doc = {
      _id: newId(),
      organizationId: orgId,
      userId: req.auth.user.id,
      applicantName: req.auth.user.fullName,
      applicantEmail: req.auth.user.email,
      leaveType: data.leaveType,
      startDate: data.startDate,
      endDate: data.endDate,
      reason: data.reason,
      status: 'pending',
      decisionNote: null,
      decidedBy: null,
      decidedByName: null,
      decidedAt: null,
      isDeleted: false,
      createdBy: req.auth.user.id,
      updatedBy: req.auth.user.id,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.LEAVES).insertOne(doc);
    recordDbOperation();

    await logAudit({
      req,
      organizationId: orgId,
      action: 'LEAVE_APPLIED',
      entityType: 'leave',
      entityId: doc._id,
      description: `${req.auth.user.fullName} applied for ${data.leaveType} leave (${data.startDate} to ${data.endDate}).`,
    });
    await notifyOrgRoles({
      organizationId: orgId,
      roleCodes: [ROLES.HR_MANAGER, ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.DEPARTMENT_MANAGER],
      title: 'New Leave Request',
      message: `${req.auth.user.fullName} requested ${data.leaveType} leave (${data.startDate} → ${data.endDate}).`,
      type: 'warning',
      category: 'leaves',
      entityType: 'leave',
      entityId: doc._id,
      linkPath: '/hr/dashboard',
      createdBy: req.auth.user.id,
      excludeUserId: req.auth.user.id,
    });
    return res.status(201).json({ leave: mapDoc(doc) });
  })
);

router.patch(
  '/leaves/:id/decision',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    assertRoles(req, [ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.HR_MANAGER, ROLES.DEPARTMENT_MANAGER]);
    const schema = z.object({
      decision: z.enum(['approved', 'rejected']),
      note: z.string().trim().max(300).optional().default(''),
    });
    const { decision, note } = schema.parse(req.body);
    const db = getDb();
    const leave = await db.collection(COLLECTIONS.LEAVES).findOne({ _id: req.params.id, ...ACTIVE_FILTER });
    assertDocTenant(req, leave);
    const now = new Date().toISOString();

    const updated = await db
      .collection(COLLECTIONS.LEAVES)
      .findOneAndUpdate(
        { _id: leave._id },
        {
          $set: {
            status: decision,
            decisionNote: note || null,
            decidedBy: req.auth.user.id,
            decidedByName: req.auth.user.fullName,
            decidedAt: now,
            updatedBy: req.auth.user.id,
            updatedAt: now,
          },
        },
        { returnDocument: 'after' }
      );
    recordDbOperation();

    await logAudit({
      req,
      organizationId: leave.organizationId,
      action: decision === 'approved' ? 'LEAVE_APPROVED' : 'LEAVE_REJECTED',
      entityType: 'leave',
      entityId: leave._id,
      description: `${req.auth.user.fullName} ${decision} leave request from ${leave.applicantName}.`,
    });
    await createNotification({
      userId: leave.userId,
      organizationId: leave.organizationId,
      title: `Leave Request ${decision === 'approved' ? 'Approved' : 'Rejected'}`,
      message: `Your ${leave.leaveType} leave (${leave.startDate} → ${leave.endDate}) was ${decision} by ${req.auth.user.fullName}.`,
      type: decision === 'approved' ? 'success' : 'error',
      category: 'leaves',
      entityType: 'leave',
      entityId: leave._id,
      linkPath: '/employee/dashboard',
      createdBy: req.auth.user.id,
    });
    return res.json({ leave: mapDoc(updated) });
  })
);

// =========================================================================
// MAINTENANCE (/api/v1/ops/maintenance)
// =========================================================================
router.get(
  '/maintenance',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const filter = orgScope(req);
    if (req.query.status) filter.status = String(req.query.status);
    const rows = await db.collection(COLLECTIONS.MAINTENANCE).find(filter).sort({ createdAt: -1 }).toArray();
    recordDbOperation();
    return res.json({ maintenance: rows.map(mapDoc) });
  })
);

router.post(
  '/maintenance',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    const schema = z.object({
      title: z.string().trim().min(3),
      assetId: z.string().optional().nullable(),
      assetTag: z.string().trim().optional().nullable(),
      priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
      description: z.string().trim().max(500).optional().default(''),
    });
    const data = schema.parse(req.body);
    const orgId = resolveOrgId(req);
    const db = getDb();
    const now = new Date().toISOString();
    const doc = {
      _id: newId(),
      organizationId: orgId,
      title: data.title,
      assetId: data.assetId || null,
      assetTag: data.assetTag || null,
      priority: data.priority,
      description: data.description || null,
      reportedByName: req.auth.user.fullName,
      status: 'open',
      isDeleted: false,
      createdBy: req.auth.user.id,
      updatedBy: req.auth.user.id,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.MAINTENANCE).insertOne(doc);
    recordDbOperation();

    await logAudit({
      req,
      organizationId: orgId,
      action: 'MAINTENANCE_CREATED',
      entityType: 'maintenance',
      entityId: doc._id,
      description: `Created maintenance request "${doc.title}" (${doc.priority}).`,
    });
    await notifyOrgRoles({
      organizationId: orgId,
      roleCodes: [ROLES.IT_ASSET_MANAGER, ROLES.ORGANIZATION_ADMIN],
      title: 'New Maintenance Request',
      message: `${doc.title} (${doc.priority} priority) reported by ${req.auth.user.fullName}.`,
      type: doc.priority === 'critical' ? 'error' : 'warning',
      category: 'maintenance',
      entityType: 'maintenance',
      entityId: doc._id,
      linkPath: '/it-assets/dashboard',
      createdBy: req.auth.user.id,
      excludeUserId: req.auth.user.id,
    });
    return res.status(201).json({ maintenance: mapDoc(doc) });
  })
);

router.patch(
  '/maintenance/:id',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    assertRoles(req, [ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.IT_ASSET_MANAGER]);
    const db = getDb();
    const existing = await db.collection(COLLECTIONS.MAINTENANCE).findOne({ _id: req.params.id, ...ACTIVE_FILTER });
    assertDocTenant(req, existing);
    const schema = z.object({
      status: z.enum(['open', 'in_progress', 'completed', 'closed']).optional(),
      priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
      resolutionNote: z.string().trim().max(400).optional(),
    });
    const data = schema.parse(req.body);
    const updated = await db
      .collection(COLLECTIONS.MAINTENANCE)
      .findOneAndUpdate(
        { _id: existing._id },
        { $set: { ...data, updatedBy: req.auth.user.id, updatedAt: new Date().toISOString() } },
        { returnDocument: 'after' }
      );
    recordDbOperation();
    await logAudit({
      req,
      organizationId: existing.organizationId,
      action: 'MAINTENANCE_UPDATED',
      entityType: 'maintenance',
      entityId: existing._id,
      description: `Updated maintenance "${existing.title}" → ${updated.status}.`,
    });
    return res.json({ maintenance: mapDoc(updated) });
  })
);

// =========================================================================
// SUPPORT TICKETS (/api/v1/ops/support-tickets)
// =========================================================================
router.get(
  '/support-tickets',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const filter = orgScope(req);
    if (isEmployeeOnly(req)) filter.createdBy = req.auth.user.id;
    const rows = await db.collection(COLLECTIONS.SUPPORT_TICKETS).find(filter).sort({ createdAt: -1 }).toArray();
    recordDbOperation();
    return res.json({ tickets: rows.map(mapDoc) });
  })
);

router.post(
  '/support-tickets',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    const schema = z.object({
      subject: z.string().trim().min(3),
      category: z.string().trim().default('IT Support'),
      priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
      description: z.string().trim().max(800).optional().default(''),
    });
    const data = schema.parse(req.body);
    const orgId = resolveOrgId(req);
    const db = getDb();
    const now = new Date().toISOString();
    const doc = {
      _id: newId(),
      organizationId: orgId,
      ticketCode: `TKT-${Date.now().toString(36).toUpperCase().slice(-5)}`,
      subject: data.subject,
      category: data.category,
      priority: data.priority,
      description: data.description || null,
      requesterName: req.auth.user.fullName,
      requesterEmail: req.auth.user.email,
      status: 'open',
      isDeleted: false,
      createdBy: req.auth.user.id,
      updatedBy: req.auth.user.id,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.SUPPORT_TICKETS).insertOne(doc);
    recordDbOperation();

    await logAudit({
      req,
      organizationId: orgId,
      action: 'SUPPORT_TICKET_CREATED',
      entityType: 'supportTicket',
      entityId: doc._id,
      description: `Submitted support ticket ${doc.ticketCode}: "${doc.subject}".`,
    });
    await notifyOrgRoles({
      organizationId: orgId,
      roleCodes: [ROLES.IT_ASSET_MANAGER, ROLES.ORGANIZATION_ADMIN],
      title: `New Ticket ${doc.ticketCode}`,
      message: `${doc.subject} submitted by ${req.auth.user.fullName}.`,
      type: 'info',
      category: 'support',
      entityType: 'supportTicket',
      entityId: doc._id,
      linkPath: '/it-assets/dashboard',
      createdBy: req.auth.user.id,
      excludeUserId: req.auth.user.id,
    });
    return res.status(201).json({ ticket: mapDoc(doc) });
  })
);

router.patch(
  '/support-tickets/:id',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    assertRoles(req, [ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.IT_ASSET_MANAGER]);
    const db = getDb();
    const existing = await db.collection(COLLECTIONS.SUPPORT_TICKETS).findOne({ _id: req.params.id, ...ACTIVE_FILTER });
    assertDocTenant(req, existing);
    const schema = z.object({
      status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
      resolutionNote: z.string().trim().max(400).optional(),
    });
    const data = schema.parse(req.body);
    const updated = await db
      .collection(COLLECTIONS.SUPPORT_TICKETS)
      .findOneAndUpdate(
        { _id: existing._id },
        { $set: { ...data, updatedBy: req.auth.user.id, updatedAt: new Date().toISOString() } },
        { returnDocument: 'after' }
      );
    recordDbOperation();
    await createNotification({
      userId: existing.createdBy,
      organizationId: existing.organizationId,
      title: `Ticket ${existing.ticketCode} Updated`,
      message: `Status changed to ${updated.status.replace('_', ' ')}.`,
      type: updated.status === 'resolved' ? 'success' : 'info',
      category: 'support',
      entityType: 'supportTicket',
      entityId: existing._id,
      linkPath: '/employee/dashboard',
      createdBy: req.auth.user.id,
    });
    return res.json({ ticket: mapDoc(updated) });
  })
);

// =========================================================================
// TASKS (/api/v1/ops/tasks)
// =========================================================================
router.get(
  '/tasks',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const filter = orgScope(req);
    if (isEmployeeOnly(req)) filter.assignedToUserId = req.auth.user.id;
    const rows = await db.collection(COLLECTIONS.TASKS).find(filter).sort({ createdAt: -1 }).toArray();
    recordDbOperation();
    return res.json({ tasks: rows.map(mapDoc) });
  })
);

router.post(
  '/tasks',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    assertRoles(req, [ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.DEPARTMENT_MANAGER, ROLES.HR_MANAGER, ROLES.IT_ASSET_MANAGER]);
    const schema = z.object({
      title: z.string().trim().min(2),
      description: z.string().trim().max(500).optional().default(''),
      assignedToUserId: z.string().optional().nullable(),
      assignedToName: z.string().trim().optional().default(''),
      priority: z.enum(['low', 'medium', 'high']).default('medium'),
      dueDate: z.string().optional().nullable(),
    });
    const data = schema.parse(req.body);
    const orgId = resolveOrgId(req);
    const db = getDb();
    const now = new Date().toISOString();
    const doc = {
      _id: newId(),
      organizationId: orgId,
      title: data.title,
      description: data.description || null,
      assignedToUserId: data.assignedToUserId || null,
      assignedToName: data.assignedToName || 'Unassigned',
      priority: data.priority,
      dueDate: data.dueDate || null,
      status: 'pending',
      isDeleted: false,
      createdBy: req.auth.user.id,
      updatedBy: req.auth.user.id,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.TASKS).insertOne(doc);
    recordDbOperation();
    await logAudit({
      req,
      organizationId: orgId,
      action: 'TASK_CREATED',
      entityType: 'task',
      entityId: doc._id,
      description: `Created task "${doc.title}" assigned to ${doc.assignedToName}.`,
    });
    if (doc.assignedToUserId) {
      await createNotification({
        userId: doc.assignedToUserId,
        organizationId: orgId,
        title: 'New Task Assigned',
        message: `${doc.title} (${doc.priority} priority) was assigned to you by ${req.auth.user.fullName}.`,
        type: 'info',
        category: 'tasks',
        entityType: 'task',
        entityId: doc._id,
        linkPath: '/employee/dashboard',
        createdBy: req.auth.user.id,
      });
    }
    return res.status(201).json({ task: mapDoc(doc) });
  })
);

router.patch(
  '/tasks/:id',
  asyncHandler(async (req, res) => {
    assertNotAuditor(req);
    const db = getDb();
    const existing = await db.collection(COLLECTIONS.TASKS).findOne({ _id: req.params.id, ...ACTIVE_FILTER });
    assertDocTenant(req, existing);
    if (isEmployeeOnly(req) && existing.assignedToUserId !== req.auth.user.id) {
      throw new HttpError(403, 'You can only update your own assigned tasks.');
    }
    const schema = z.object({
      status: z.enum(['pending', 'in_progress', 'completed']).optional(),
      priority: z.enum(['low', 'medium', 'high']).optional(),
    });
    const data = schema.parse(req.body);
    const updated = await db
      .collection(COLLECTIONS.TASKS)
      .findOneAndUpdate(
        { _id: existing._id },
        { $set: { ...data, updatedBy: req.auth.user.id, updatedAt: new Date().toISOString() } },
        { returnDocument: 'after' }
      );
    recordDbOperation();
    return res.json({ task: mapDoc(updated) });
  })
);

// =========================================================================
// NOTIFICATIONS (/api/v1/ops/notifications)
// =========================================================================
router.get(
  '/notifications',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const rows = await db
      .collection(COLLECTIONS.NOTIFICATIONS)
      .find({ userId: req.auth.user.id, ...ACTIVE_FILTER })
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray();
    recordDbOperation();
    const unreadCount = rows.filter((n) => !n.read).length;
    return res.json({
      unreadCount,
      notifications: rows.map(mapDoc),
    });
  })
);

router.patch(
  '/notifications/:id/read',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const now = new Date().toISOString();
    await db.collection(COLLECTIONS.NOTIFICATIONS).updateOne(
      { _id: req.params.id, userId: req.auth.user.id },
      { $set: { read: true, readAt: now, updatedAt: now } }
    );
    recordDbOperation();
    return res.json({ message: 'Marked read.' });
  })
);

router.post(
  '/notifications/read-all',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const now = new Date().toISOString();
    await db.collection(COLLECTIONS.NOTIFICATIONS).updateMany(
      { userId: req.auth.user.id, read: false },
      { $set: { read: true, readAt: now, updatedAt: now } }
    );
    recordDbOperation();
    return res.json({ message: 'All notifications marked read.' });
  })
);

// =========================================================================
// SUBSCRIPTIONS (/api/v1/ops/subscriptions)
// =========================================================================
router.get(
  '/subscriptions',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const filter = req.auth.user.isSuperAdmin
      ? req.query.organizationId
        ? { organizationId: String(req.query.organizationId), ...ACTIVE_FILTER }
        : ACTIVE_FILTER
      : { organizationId: req.auth.user.organizationId, ...ACTIVE_FILTER };

    const [subs, orgs] = await Promise.all([
      db.collection(COLLECTIONS.SUBSCRIPTIONS).find(filter).sort({ updatedAt: -1 }).toArray(),
      db.collection(COLLECTIONS.ORGANIZATIONS).find({}, { projection: { name: 1, tenantCode: 1 } }).toArray(),
    ]);
    recordDbOperation();
    const orgById = Object.fromEntries(orgs.map((o) => [o._id, o]));
    return res.json({
      subscriptions: subs.map((s) => ({
        ...mapDoc(s),
        organizationName: orgById[s.organizationId]?.name || '—',
        tenantCode: orgById[s.organizationId]?.tenantCode || '—',
      })),
    });
  })
);

router.put(
  '/subscriptions/:organizationId',
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      plan: z.enum(['starter', 'standard', 'growth', 'enterprise']),
      status: z.enum(['active', 'trial', 'past_due', 'suspended']),
      seatLimit: z.coerce.number().int().min(1).max(100000),
      assetLimit: z.coerce.number().int().min(1).max(500000),
      storageQuotaMB: z.coerce.number().int().min(128).max(1000000),
      billingCycle: z.enum(['monthly', 'annual']).optional().default('monthly'),
    });
    const data = schema.parse(req.body);
    const orgId = req.params.organizationId;
    const db = getDb();
    const org = await db.collection(COLLECTIONS.ORGANIZATIONS).findOne({ _id: orgId });
    if (!org) throw new HttpError(404, 'Organization not found.');

    const now = new Date().toISOString();
    await db.collection(COLLECTIONS.SUBSCRIPTIONS).updateOne(
      { organizationId: orgId },
      {
        $set: { ...data, updatedBy: req.auth.user.id, updatedAt: now },
        $setOnInsert: { _id: newId(), organizationId: orgId, startedAt: now, createdBy: req.auth.user.id, createdAt: now, isDeleted: false },
      },
      { upsert: true }
    );
    await db.collection(COLLECTIONS.ORGANIZATIONS).updateOne(
      { _id: orgId },
      { $set: { plan: data.plan, updatedAt: now } }
    );
    recordDbOperation();

    await logAudit({
      req,
      organizationId: orgId,
      action: 'SUBSCRIPTION_UPDATED',
      entityType: 'subscription',
      entityId: orgId,
      description: `Updated subscription for "${org.name}" to ${data.plan} (${data.seatLimit} seats, ${data.status}).`,
    });
    const updated = await db.collection(COLLECTIONS.SUBSCRIPTIONS).findOne({ organizationId: orgId });
    return res.json({ subscription: mapDoc(updated) });
  })
);

export default router;
