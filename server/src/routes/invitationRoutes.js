import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/constants.js';
import { COLLECTIONS, getDb, newId } from '../mongo/client.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { logAudit } from '../utils/audit.js';
import { generateInviteCode, generateOpaqueToken, hashPassword, sha256 } from '../utils/crypto.js';

const router = Router();

router.get(
  '/',
  requireAuth,
  requirePermission('users:invite'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const filter = req.auth.user.isSuperAdmin
      ? req.query.organizationId
        ? { organizationId: req.query.organizationId }
        : {}
      : { organizationId: req.auth.user.organizationId };
    const [invs, orgs, roles] = await Promise.all([
      db.collection(COLLECTIONS.INVITATIONS).find(filter, { projection: { tokenHash: 0 } }).sort({ createdAt: -1 }).toArray(),
      db.collection(COLLECTIONS.ORGANIZATIONS).find({}, { projection: { name: 1 } }).toArray(),
      db.collection(COLLECTIONS.ROLES).find({}, { projection: { code: 1, name: 1 } }).toArray(),
    ]);
    const orgById = Object.fromEntries(orgs.map((o) => [o._id, o.name]));
    const roleByCode = Object.fromEntries(roles.map((r) => [r.code, r.name]));

    return res.json({
      invitations: invs.map((i) => ({
        id: i._id,
        organizationId: i.organizationId,
        organizationName: orgById[i.organizationId] || '—',
        email: i.email,
        fullName: i.fullName || '',
        roleCode: i.roleCode,
        roleName: roleByCode[i.roleCode] || i.roleCode,
        code: i.inviteCode,
        status: i.status,
        expiresAt: i.expiresAt,
        createdAt: i.createdAt,
      })),
    });
  })
);

router.post(
  '/',
  requireAuth,
  requirePermission('users:invite'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      organizationId: z.string().optional(),
      email: z.string().trim().email(),
      fullName: z.string().trim().optional().default(''),
      roleCode: z.string().trim().min(2),
    });
    const data = schema.parse(req.body);
    if ([ROLES.SUPER_ADMIN, ROLES.ORGANIZATION_OWNER].includes(data.roleCode) && !req.auth.user.isSuperAdmin) {
      throw new HttpError(403, 'Privileged roles cannot be assigned via invite.');
    }

    const db = getDb();
    const orgId = req.auth.user.isSuperAdmin ? data.organizationId : req.auth.user.organizationId;
    const org = await db.collection(COLLECTIONS.ORGANIZATIONS).findOne({ _id: orgId });
    if (!org) throw new HttpError(404, 'Organization not found.');
    const role = await db.collection(COLLECTIONS.ROLES).findOne({ code: data.roleCode });
    if (!role) throw new HttpError(400, 'Role not found.');

    const rawToken = generateOpaqueToken(24);
    const now = new Date();
    const doc = {
      _id: newId(),
      organizationId: org._id,
      email: data.email.toLowerCase(),
      fullName: data.fullName,
      roleId: role._id,
      roleCode: role.code,
      inviteCode: generateInviteCode(org.name),
      tokenHash: sha256(rawToken),
      status: 'pending',
      invitedBy: req.auth.user.id,
      expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    await db.collection(COLLECTIONS.INVITATIONS).insertOne(doc);
    await logAudit({
      req,
      organizationId: org._id,
      action: 'INVITATION_CREATED',
      entityType: 'invitation',
      entityId: doc._id,
      description: `Invited ${doc.email} as ${role.code}.`,
    });

    return res.status(201).json({
      invitation: {
        id: doc._id,
        organizationId: doc.organizationId,
        organizationName: org.name,
        email: doc.email,
        roleCode: doc.roleCode,
        roleName: role.name,
        code: doc.inviteCode,
        status: doc.status,
      },
      inviteToken: rawToken,
    });
  })
);

router.post(
  '/:id/resend',
  requireAuth,
  requirePermission('users:invite'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const inv = await db.collection(COLLECTIONS.INVITATIONS).findOne({ _id: req.params.id });
    if (!inv) throw new HttpError(404, 'Invitation not found.');
    if (!req.auth.user.isSuperAdmin && inv.organizationId !== req.auth.user.organizationId) {
      throw new HttpError(403, 'Cross-tenant access denied.');
    }
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await db.collection(COLLECTIONS.INVITATIONS).updateOne(
      { _id: inv._id },
      { $set: { expiresAt, updatedAt: new Date().toISOString() } }
    );
    await logAudit({
      req,
      organizationId: inv.organizationId,
      action: 'INVITATION_RESENT',
      entityType: 'invitation',
      entityId: inv._id,
      description: `Resent invitation to ${inv.email}.`,
    });
    return res.json({ message: 'Invitation resent.', expiresAt });
  })
);

router.delete(
  '/:id',
  requireAuth,
  requirePermission('users:invite'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const inv = await db.collection(COLLECTIONS.INVITATIONS).findOne({ _id: req.params.id });
    if (!inv) throw new HttpError(404, 'Invitation not found.');
    if (!req.auth.user.isSuperAdmin && inv.organizationId !== req.auth.user.organizationId) {
      throw new HttpError(403, 'Cross-tenant access denied.');
    }
    await db.collection(COLLECTIONS.INVITATIONS).updateOne(
      { _id: inv._id },
      { $set: { status: 'revoked', revokedAt: new Date().toISOString(), updatedAt: new Date().toISOString() } }
    );
    await logAudit({
      req,
      organizationId: inv.organizationId,
      action: 'INVITATION_REVOKED',
      entityType: 'invitation',
      entityId: inv._id,
      severity: 'warning',
      description: `Revoked invitation for ${inv.email}.`,
    });
    return res.json({ message: 'Invitation revoked.' });
  })
);

router.get(
  '/validate',
  asyncHandler(async (req, res) => {
    const code = String(req.query.code || '').trim().toUpperCase();
    const db = getDb();
    const inv = await db.collection(COLLECTIONS.INVITATIONS).findOne({ inviteCode: code });
    if (!inv) throw new HttpError(404, 'Invitation code not found.');
    if (inv.status !== 'pending') throw new HttpError(409, `This invitation has been ${inv.status}.`);
    const org = await db.collection(COLLECTIONS.ORGANIZATIONS).findOne({ _id: inv.organizationId });
    const role = await db.collection(COLLECTIONS.ROLES).findOne({ code: inv.roleCode });
    return res.json({
      valid: true,
      invitation: {
        id: inv._id,
        organizationId: inv.organizationId,
        organizationName: org?.name || 'Organization',
        email: inv.email,
        roleCode: inv.roleCode,
        roleName: role?.name || inv.roleCode,
        code: inv.inviteCode,
      },
    });
  })
);

router.post(
  '/accept',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      code: z.string().trim().min(4),
      fullName: z.string().trim().min(2),
      phoneNumber: z.string().trim().min(7),
      password: z.string().min(8),
    });
    const data = schema.parse(req.body);
    const db = getDb();
    const inv = await db.collection(COLLECTIONS.INVITATIONS).findOne({ inviteCode: data.code.toUpperCase() });
    if (!inv || inv.status !== 'pending') throw new HttpError(409, 'Invitation is invalid or no longer pending.');

    const now = new Date().toISOString();
    const userDoc = {
      _id: newId(),
      organizationId: inv.organizationId,
      email: inv.email,
      fullName: data.fullName,
      phoneNumber: data.phoneNumber,
      passwordHash: await hashPassword(data.password),
      status: 'active',
      emailVerified: true,
      mustChangePassword: false,
      failedLoginAttempts: 0,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.USERS).insertOne(userDoc);
    await db.collection(COLLECTIONS.USER_ROLES).insertOne({
      _id: newId(),
      userId: userDoc._id,
      roleId: inv.roleId,
      roleCode: inv.roleCode,
      organizationId: inv.organizationId,
      assignedBy: inv.invitedBy,
      assignedAt: now,
    });
    await db.collection(COLLECTIONS.INVITATIONS).updateOne(
      { _id: inv._id },
      { $set: { status: 'accepted', acceptedBy: userDoc._id, acceptedAt: now } }
    );
    return res.status(201).json({
      type: 'invitation_accepted',
      user: { id: userDoc._id, email: userDoc.email, fullName: userDoc.fullName, role: inv.roleCode },
    });
  })
);

export default router;
