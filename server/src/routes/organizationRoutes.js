import { Router } from 'express';
import { z } from 'zod';
import { COLLECTIONS, getDb, newId } from '../mongo/client.js';
import {
  requireAuth,
  requirePermission,
  requireSuperAdminOnly,
  requireTenantAccess,
} from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { logAudit } from '../utils/audit.js';
import { generateTenantCode, slugify } from '../utils/slug.js';

const router = Router();

const orgSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  industry: z.string().trim().optional().nullable(),
  companySize: z.string().trim().optional().nullable(),
  country: z.string().trim().optional().nullable(),
  state: z.string().trim().optional().nullable(),
  city: z.string().trim().optional().nullable(),
  website: z.string().trim().optional().nullable(),
  contactNumber: z.string().trim().optional().nullable(),
  plan: z.string().trim().optional().default('standard'),
  status: z.enum(['active', 'suspended', 'inactive']).optional().default('active'),
});

// ORGANIZATIONS
router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = getDb();
    const filter = req.auth.user.isSuperAdmin
      ? {}
      : { _id: req.auth.user.organizationId };
    if (req.auth.user.isSuperAdmin && req.query.status) {
      filter.status = String(req.query.status);
    }

    const orgs = await db
      .collection(COLLECTIONS.ORGANIZATIONS)
      .find(filter)
      .sort({ createdAt: -1 })
      .toArray();

    const enriched = await Promise.all(
      orgs.map(async (o) => {
        const [userCount, branchCount, departmentCount, assetCount] = await Promise.all([
          db.collection(COLLECTIONS.USERS).countDocuments({ organizationId: o._id }),
          db.collection(COLLECTIONS.LOCATIONS).countDocuments({ organizationId: o._id }),
          db.collection(COLLECTIONS.DEPARTMENTS).countDocuments({ organizationId: o._id }),
          db.collection(COLLECTIONS.ASSETS).countDocuments({ organizationId: o._id }),
        ]);
        return {
          id: o._id,
          tenantCode: o.tenantCode,
          name: o.name,
          slug: o.slug,
          email: o.email,
          industry: o.industry,
          companySize: o.companySize,
          country: o.country,
          state: o.state,
          city: o.city,
          website: o.website,
          contactNumber: o.contactNumber,
          plan: o.plan,
          status: o.status,
          userCount,
          branchCount,
          departmentCount,
          assetCount,
          createdAt: o.createdAt,
          updatedAt: o.updatedAt,
        };
      })
    );
    return res.json({ organizations: enriched });
  })
);

router.post(
  '/',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const data = orgSchema.parse(req.body);
    const db = getDb();
    const baseSlug = slugify(data.name);
    const exists = await db.collection(COLLECTIONS.ORGANIZATIONS).findOne({ slug: baseSlug });
    const now = new Date().toISOString();
    const doc = {
      _id: newId(),
      tenantCode: generateTenantCode(data.name),
      name: data.name,
      slug: exists ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug,
      email: data.email.toLowerCase(),
      industry: data.industry || null,
      companySize: data.companySize || null,
      country: data.country || null,
      state: data.state || null,
      city: data.city || null,
      website: data.website || null,
      contactNumber: data.contactNumber || null,
      plan: data.plan,
      status: data.status,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.ORGANIZATIONS).insertOne(doc);

    // Initialize default subscription doc for the organization
    await db.collection(COLLECTIONS.SUBSCRIPTIONS).updateOne(
      { organizationId: doc._id },
      {
        $setOnInsert: {
          _id: newId(),
          organizationId: doc._id,
          plan: doc.plan || 'standard',
          status: 'active',
          seatLimit: doc.plan === 'enterprise' ? 500 : doc.plan === 'growth' ? 150 : 50,
          assetLimit: doc.plan === 'enterprise' ? 2000 : doc.plan === 'growth' ? 600 : 250,
          storageQuotaMB: doc.plan === 'enterprise' ? 10240 : doc.plan === 'growth' ? 4096 : 1024,
          billingCycle: 'monthly',
          startedAt: now,
          createdBy: req.auth.user.id,
          updatedBy: req.auth.user.id,
          createdAt: now,
          updatedAt: now,
          isDeleted: false,
        },
      },
      { upsert: true }
    );

    await logAudit({
      req,
      organizationId: doc._id,
      action: 'ORGANIZATION_CREATED',
      entityType: 'organization',
      entityId: doc._id,
      description: `Created organization "${doc.name}" (${doc.tenantCode}).`,
    });
    return res.status(201).json({ organization: { id: doc._id, ...doc } });
  })
);

router.put(
  '/:orgId',
  requireAuth,
  requireTenantAccess('orgId'),
  requirePermission('orgs:update'),
  asyncHandler(async (req, res) => {
    const data = orgSchema.partial().parse(req.body);
    const db = getDb();
    const patch = { ...data, updatedAt: new Date().toISOString() };
    if (patch.email) patch.email = patch.email.toLowerCase();

    const result = await db
      .collection(COLLECTIONS.ORGANIZATIONS)
      .findOneAndUpdate(
        { _id: req.params.orgId },
        { $set: patch },
        { returnDocument: 'after' }
      );
    if (!result) throw new HttpError(404, 'Organization not found.');

    await logAudit({
      req,
      organizationId: result._id,
      action:
        data.status === 'suspended'
          ? 'ORGANIZATION_SUSPENDED'
          : data.status === 'active'
          ? 'ORGANIZATION_ACTIVATED'
          : 'ORGANIZATION_UPDATED',
      entityType: 'organization',
      entityId: result._id,
      severity: data.status === 'suspended' ? 'warning' : 'info',
      description: `Updated organization "${result.name}".`,
    });
    return res.json({ organization: { id: result._id, ...result } });
  })
);

router.delete(
  '/:orgId',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const db = getDb();
    const userCount = await db
      .collection(COLLECTIONS.USERS)
      .countDocuments({ organizationId: req.params.orgId });
    if (userCount > 0 && req.query.force !== 'true') {
      throw new HttpError(
        409,
        `Cannot delete organization with ${userCount} linked user(s). Suspend it instead or reassign users first.`
      );
    }
    const org = await db.collection(COLLECTIONS.ORGANIZATIONS).findOne({ _id: req.params.orgId });
    if (!org) throw new HttpError(404, 'Organization not found.');

    await Promise.all([
      db.collection(COLLECTIONS.ORGANIZATIONS).deleteOne({ _id: req.params.orgId }),
      db.collection(COLLECTIONS.LOCATIONS).deleteMany({ organizationId: req.params.orgId }),
      db.collection(COLLECTIONS.DEPARTMENTS).deleteMany({ organizationId: req.params.orgId }),
      db.collection(COLLECTIONS.DESIGNATIONS).deleteMany({ organizationId: req.params.orgId }),
    ]);

    await logAudit({
      req,
      action: 'ORGANIZATION_DELETED',
      entityType: 'organization',
      entityId: org._id,
      severity: 'warning',
      description: `Deleted organization "${org.name}".`,
    });
    return res.json({ message: `Organization "${org.name}" deleted.` });
  })
);

// BRANCHES / LOCATIONS
router.get(
  '/all/locations',
  requireAuth,
  requirePermission('locations:read'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const filter = req.auth.user.isSuperAdmin
      ? req.query.organizationId
        ? { organizationId: req.query.organizationId }
        : {}
      : { organizationId: req.auth.user.organizationId };
    const [locs, orgs] = await Promise.all([
      db.collection(COLLECTIONS.LOCATIONS).find(filter).sort({ name: 1 }).toArray(),
      db.collection(COLLECTIONS.ORGANIZATIONS).find({}, { projection: { name: 1 } }).toArray(),
    ]);
    const orgById = Object.fromEntries(orgs.map((o) => [o._id, o.name]));
    return res.json({
      locations: locs.map((l) => ({
        id: l._id,
        ...l,
        organizationName: orgById[l.organizationId] || '—',
      })),
    });
  })
);

router.post(
  '/all/locations',
  requireAuth,
  requirePermission('locations:manage'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      organizationId: z.string().optional(),
      name: z.string().trim().min(2),
      branchCode: z.string().trim().optional().nullable(),
      locationType: z.string().optional().default('branch'),
      city: z.string().trim().optional().nullable(),
      country: z.string().trim().optional().nullable(),
      capacity: z.coerce.number().int().min(0).optional().nullable(),
    });
    const data = schema.parse(req.body);
    const orgId = req.auth.user.isSuperAdmin ? data.organizationId : req.auth.user.organizationId;
    if (!orgId) throw new HttpError(400, 'organizationId is required.');

    const db = getDb();
    const now = new Date().toISOString();
    const doc = {
      _id: newId(),
      organizationId: orgId,
      name: data.name,
      branchCode: data.branchCode || null,
      locationType: data.locationType,
      city: data.city || null,
      country: data.country || null,
      capacity: data.capacity ?? null,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.LOCATIONS).insertOne(doc);
    await logAudit({
      req,
      organizationId: orgId,
      action: 'LOCATION_CREATED',
      entityType: 'organization_location',
      entityId: doc._id,
      description: `Created branch "${doc.name}".`,
    });
    return res.status(201).json({ location: { id: doc._id, ...doc } });
  })
);

router.put(
  '/all/locations/:locationId',
  requireAuth,
  requirePermission('locations:manage'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const loc = await db.collection(COLLECTIONS.LOCATIONS).findOne({ _id: req.params.locationId });
    if (!loc) throw new HttpError(404, 'Branch not found.');
    if (!req.auth.user.isSuperAdmin && loc.organizationId !== req.auth.user.organizationId) {
      throw new HttpError(403, 'Cross-tenant access denied.');
    }
    const patch = { ...req.body, updatedAt: new Date().toISOString() };
    delete patch._id;
    delete patch.organizationId;
    const updated = await db
      .collection(COLLECTIONS.LOCATIONS)
      .findOneAndUpdate({ _id: loc._id }, { $set: patch }, { returnDocument: 'after' });
    return res.json({ location: { id: updated._id, ...updated } });
  })
);

router.delete(
  '/all/locations/:locationId',
  requireAuth,
  requirePermission('locations:manage'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const loc = await db.collection(COLLECTIONS.LOCATIONS).findOne({ _id: req.params.locationId });
    if (!loc) throw new HttpError(404, 'Branch not found.');
    if (!req.auth.user.isSuperAdmin && loc.organizationId !== req.auth.user.organizationId) {
      throw new HttpError(403, 'Cross-tenant access denied.');
    }
    const count = await db.collection(COLLECTIONS.USERS).countDocuments({ locationId: loc._id });
    if (count > 0) throw new HttpError(409, `Cannot delete branch with ${count} assigned user(s).`);
    await db.collection(COLLECTIONS.LOCATIONS).deleteOne({ _id: loc._id });
    await logAudit({
      req,
      organizationId: loc.organizationId,
      action: 'LOCATION_DELETED',
      entityType: 'organization_location',
      entityId: loc._id,
      description: `Deleted branch "${loc.name}".`,
    });
    return res.json({ message: 'Branch deleted.' });
  })
);

// DEPARTMENTS
router.get(
  '/all/departments',
  requireAuth,
  requirePermission('departments:read'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const filter = req.auth.user.isSuperAdmin
      ? req.query.organizationId
        ? { organizationId: req.query.organizationId }
        : {}
      : { organizationId: req.auth.user.organizationId };
    const [depts, orgs, locs] = await Promise.all([
      db.collection(COLLECTIONS.DEPARTMENTS).find(filter).sort({ name: 1 }).toArray(),
      db.collection(COLLECTIONS.ORGANIZATIONS).find({}, { projection: { name: 1 } }).toArray(),
      db.collection(COLLECTIONS.LOCATIONS).find({}, { projection: { name: 1 } }).toArray(),
    ]);
    const orgById = Object.fromEntries(orgs.map((o) => [o._id, o.name]));
    const locById = Object.fromEntries(locs.map((l) => [l._id, l.name]));
    const enriched = await Promise.all(
      depts.map(async (d) => ({
        id: d._id,
        ...d,
        organizationName: orgById[d.organizationId] || '—',
        locationName: d.locationId ? locById[d.locationId] || '—' : null,
        memberCount: await db.collection(COLLECTIONS.USERS).countDocuments({ departmentId: d._id }),
      }))
    );
    return res.json({ departments: enriched });
  })
);

router.post(
  '/all/departments',
  requireAuth,
  requirePermission('departments:manage'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      organizationId: z.string().optional(),
      locationId: z.string().optional().nullable(),
      name: z.string().trim().min(2),
      code: z.string().trim().optional().nullable(),
      description: z.string().trim().optional().nullable(),
    });
    const data = schema.parse(req.body);
    const orgId = req.auth.user.isSuperAdmin ? data.organizationId : req.auth.user.organizationId;
    if (!orgId) throw new HttpError(400, 'organizationId is required.');
    const db = getDb();
    const now = new Date().toISOString();
    const doc = {
      _id: newId(),
      organizationId: orgId,
      locationId: data.locationId || null,
      name: data.name,
      code: data.code || null,
      description: data.description || null,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.DEPARTMENTS).insertOne(doc);
    await logAudit({
      req,
      organizationId: orgId,
      action: 'DEPARTMENT_CREATED',
      entityType: 'department',
      entityId: doc._id,
      description: `Created department "${doc.name}".`,
    });
    return res.status(201).json({ department: { id: doc._id, ...doc } });
  })
);

router.put(
  '/all/departments/:deptId',
  requireAuth,
  requirePermission('departments:manage'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const dept = await db.collection(COLLECTIONS.DEPARTMENTS).findOne({ _id: req.params.deptId });
    if (!dept) throw new HttpError(404, 'Department not found.');
    if (!req.auth.user.isSuperAdmin && dept.organizationId !== req.auth.user.organizationId) {
      throw new HttpError(403, 'Cross-tenant access denied.');
    }
    const patch = { ...req.body, updatedAt: new Date().toISOString() };
    delete patch._id;
    delete patch.organizationId;
    const updated = await db
      .collection(COLLECTIONS.DEPARTMENTS)
      .findOneAndUpdate({ _id: dept._id }, { $set: patch }, { returnDocument: 'after' });
    return res.json({ department: { id: updated._id, ...updated } });
  })
);

router.delete(
  '/all/departments/:deptId',
  requireAuth,
  requirePermission('departments:manage'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const dept = await db.collection(COLLECTIONS.DEPARTMENTS).findOne({ _id: req.params.deptId });
    if (!dept) throw new HttpError(404, 'Department not found.');
    if (!req.auth.user.isSuperAdmin && dept.organizationId !== req.auth.user.organizationId) {
      throw new HttpError(403, 'Cross-tenant access denied.');
    }
    const count = await db.collection(COLLECTIONS.USERS).countDocuments({ departmentId: dept._id });
    if (count > 0) throw new HttpError(409, `Cannot delete department with ${count} assigned member(s).`);
    await db.collection(COLLECTIONS.DEPARTMENTS).deleteOne({ _id: dept._id });
    await logAudit({
      req,
      organizationId: dept.organizationId,
      action: 'DEPARTMENT_DELETED',
      entityType: 'department',
      entityId: dept._id,
      description: `Deleted department "${dept.name}".`,
    });
    return res.json({ message: 'Department deleted.' });
  })
);

export default router;
