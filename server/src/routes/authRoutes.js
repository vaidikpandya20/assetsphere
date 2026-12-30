import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { ROLES } from '../config/constants.js';
import { COLLECTIONS, getDb, newId, recordDbOperation } from '../mongo/client.js';
import {
  clearSessionCookies,
  loadUserAuthContext,
  requireAuth,
  requireSuperAdminOnly,
  setSessionCookies,
} from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { loginLimiter } from '../middleware/rateLimiters.js';
import { logAudit } from '../utils/audit.js';
import { createNotification, notifyOrgRoles } from '../utils/notify.js';
import { generateOpaqueToken, hashPassword, sha256, verifyPassword } from '../utils/crypto.js';
import { generateTenantCode, slugify } from '../utils/slug.js';

const router = Router();

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Email or Admin ID is required.'),
  password: z.string().min(1, 'Password is required.'),
  rememberMe: z.boolean().optional().default(true),
});

async function handleLogin(req, res, { requireSuperAdmin = false, portal = 'tenant' } = {}) {
  const body = loginSchema.parse({
    identifier: req.body?.identifier || req.body?.email || req.body?.adminId || '',
    password: req.body?.password || '',
    rememberMe: req.body?.rememberMe ?? true,
  });

  const db = getDb();
  const normalized = body.identifier.toLowerCase();
  const userDoc = await db.collection(COLLECTIONS.USERS).findOne({
    $or: [
      { email: normalized },
      { adminId: normalized },
      { username: normalized },
    ],
  });

  if (!userDoc) {
    await logAudit({
      req,
      action: requireSuperAdmin ? 'SUPER_ADMIN_LOGIN_FAILED' : 'LOGIN_FAILED',
      entityType: 'auth',
      severity: 'warning',
      description: `Failed login for unknown identifier "${normalized}".`,
    });
    throw new HttpError(401, 'Invalid email/Admin ID or password.', 'INVALID_CREDENTIALS');
  }

  if (userDoc.lockedUntil && new Date(userDoc.lockedUntil).getTime() > Date.now()) {
    throw new HttpError(429, 'Account temporarily locked. Try again later.', 'ACCOUNT_LOCKED');
  }

  if (userDoc.status !== 'active') {
    throw new HttpError(403, `Account is ${userDoc.status}. Contact an administrator.`, 'ACCOUNT_INACTIVE');
  }

  const ok = await verifyPassword(userDoc.passwordHash, body.password);
  if (!ok) {
    const attempts = (userDoc.failedLoginAttempts || 0) + 1;
    const lockedUntil =
      attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: userDoc._id },
      { $set: { failedLoginAttempts: attempts, lockedUntil, updatedAt: new Date().toISOString() } }
    );
    await logAudit({
      req,
      organizationId: userDoc.organizationId,
      actorUserId: userDoc._id,
      actorName: userDoc.fullName,
      action: requireSuperAdmin ? 'SUPER_ADMIN_LOGIN_FAILED' : 'LOGIN_FAILED',
      entityType: 'auth',
      entityId: userDoc._id,
      severity: 'warning',
      description: `Invalid password attempt (${attempts}).`,
    });
    throw new HttpError(401, 'Invalid email/Admin ID or password.', 'INVALID_CREDENTIALS');
  }

  const authCtx = await loadUserAuthContext(userDoc._id);

  // Enforce maintenance mode for non-Super-Admin accounts
  if (!authCtx.user.isSuperAdmin) {
    const maint = await db
      .collection(COLLECTIONS.PLATFORM_SETTINGS)
      .findOne({ _id: 'maintenance_mode' });
    if (maint?.value?.enabled) {
      throw new HttpError(
        503,
        maint.value.message ||
          'AssetSphere is temporarily undergoing scheduled maintenance. Please try again later.',
        'MAINTENANCE_MODE'
      );
    }
  }

  // Enforce dedicated Super Admin portal boundary
  if (requireSuperAdmin && !authCtx.user.isSuperAdmin) {
    await logAudit({
      req,
      organizationId: userDoc.organizationId,
      actorUserId: userDoc._id,
      actorName: userDoc.fullName,
      actorRole: authCtx.primaryRole?.code || 'USER',
      action: 'UNAUTHORIZED_SUPER_ADMIN_PORTAL_ATTEMPT',
      entityType: 'auth',
      entityId: userDoc._id,
      severity: 'critical',
      description: `Non-Super-Admin (${authCtx.primaryRole?.code}) attempted login at Super Admin portal.`,
    });
    throw new HttpError(
      403,
      'Access restricted. Only authorized Super Admin accounts may sign in to this portal.',
      'SUPER_ADMIN_REQUIRED'
    );
  }

  const sessionToken = generateOpaqueToken(32);
  const csrfToken = generateOpaqueToken(24);
  const ttlHours = body.rememberMe ? env.SESSION_TTL_HOURS * 7 : env.SESSION_TTL_HOURS;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlHours * 60 * 60 * 1000);

  await db.collection(COLLECTIONS.SESSIONS).insertOne({
    _id: newId(),
    userId: userDoc._id,
    organizationId: userDoc.organizationId || null,
    portal,
    tokenHash: sha256(sessionToken),
    csrfTokenHash: sha256(csrfToken),
    ipAddress:
      req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || null,
    userAgent: req.headers['user-agent']?.slice(0, 400) || null,
    expiresAt: expiresAt.toISOString(),
    revokedAt: null,
    lastActivityAt: now.toISOString(),
    createdAt: now.toISOString(),
  });

  await db.collection(COLLECTIONS.USERS).updateOne(
    { _id: userDoc._id },
    {
      $set: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    }
  );

  setSessionCookies(res, sessionToken, csrfToken, ttlHours);
  recordDbOperation();

  await logAudit({
    req,
    organizationId: authCtx.user.organizationId,
    actorUserId: authCtx.user.id,
    actorName: authCtx.user.fullName,
    actorRole: authCtx.primaryRole?.code || 'USER',
    action: requireSuperAdmin ? 'SUPER_ADMIN_LOGIN_SUCCESS' : 'LOGIN_SUCCESS',
    entityType: 'auth',
    entityId: authCtx.user.id,
    description: `${authCtx.user.fullName} signed in via ${portal} portal.`,
  });

  return res.json({
    user: authCtx.user,
    csrfToken,
    portal,
    expiresAt: expiresAt.toISOString(),
  });
}

// POST /api/v1/auth/login
router.post('/login', loginLimiter, asyncHandler((req, res) => handleLogin(req, res, { requireSuperAdmin: false, portal: 'tenant' })));

// POST /api/v1/auth/super-admin/login (STRICTLY SUPER_ADMIN ONLY)
router.post('/super-admin/login', loginLimiter, asyncHandler((req, res) => handleLogin(req, res, { requireSuperAdmin: true, portal: 'super_admin' })));

// GET /api/v1/auth/me
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) =>
    res.json({
      user: req.auth.user,
      portal: req.auth.portal,
      csrfToken: req.cookies?.[env.CSRF_COOKIE_NAME] || null,
    })
  )
);

// POST /api/v1/auth/logout
router.post(
  '/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = getDb();
    await db
      .collection(COLLECTIONS.SESSIONS)
      .updateOne({ _id: req.auth.sessionId }, { $set: { revokedAt: new Date().toISOString() } });
    await logAudit({
      req,
      organizationId: req.auth.user.organizationId,
      action: 'LOGOUT',
      entityType: 'auth',
      entityId: req.auth.user.id,
      description: `${req.auth.user.fullName} signed out.`,
    });
    clearSessionCookies(res);
    return res.json({ message: 'Signed out successfully.' });
  })
);

// POST /api/v1/auth/portal-switch (STRICTLY SUPER_ADMIN ONLY — zero second password, same session)
router.post(
  '/portal-switch',
  requireAuth,
  requireSuperAdminOnly,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      targetPortal: z.enum(['user', 'super_admin']),
    });
    const { targetPortal } = schema.parse(req.body);
    const db = getDb();
    const now = new Date().toISOString();

    // Update the EXISTING session record — never creates a new account or drops Super Admin clearance
    await db.collection(COLLECTIONS.SESSIONS).updateOne(
      { _id: req.auth.sessionId },
      {
        $set: {
          activePortal: targetPortal,
          lastPortalSwitchAt: now,
          lastActivityAt: now,
        },
      }
    );
    recordDbOperation();

    await logAudit({
      req,
      organizationId: null,
      action:
        targetPortal === 'user'
          ? 'SUPER_ADMIN_OPENED_USER_PORTAL'
          : 'SUPER_ADMIN_RETURNED_TO_PORTAL',
      entityType: 'auth_portal_switch',
      entityId: req.auth.sessionId,
      description:
        targetPortal === 'user'
          ? `${req.auth.user.fullName} opened the User Portal from Super Admin Control Center (same session).`
          : `${req.auth.user.fullName} returned to Super Admin Control Center from User Portal (same session).`,
      metadata: { targetPortal },
    });

    return res.json({
      portal: targetPortal,
      redirectPath: targetPortal === 'user' ? '/app/dashboard' : '/super-admin/dashboard',
      sessionId: req.auth.sessionId,
      user: req.auth.user,
    });
  })
);

// POST /api/v1/auth/change-password
router.post(
  '/change-password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8, 'New password must be at least 8 characters.'),
      confirmPassword: z.string().optional(),
    });
    const body = schema.parse(req.body);
    if (body.confirmPassword && body.newPassword !== body.confirmPassword) {
      throw new HttpError(400, 'New passwords do not match.');
    }

    const db = getDb();
    const userDoc = await db.collection(COLLECTIONS.USERS).findOne({ _id: req.auth.user.id });
    if (!(await verifyPassword(userDoc.passwordHash, body.currentPassword))) {
      throw new HttpError(400, 'Current password is incorrect.');
    }

    const newHash = await hashPassword(body.newPassword);
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: userDoc._id },
      {
        $set: {
          passwordHash: newHash,
          mustChangePassword: false,
          passwordChangedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      }
    );

    await db.collection(COLLECTIONS.SESSIONS).updateMany(
      { userId: userDoc._id, _id: { $ne: req.auth.sessionId }, revokedAt: null },
      { $set: { revokedAt: new Date().toISOString() } }
    );

    await logAudit({
      req,
      organizationId: req.auth.user.organizationId,
      action: 'PASSWORD_CHANGED',
      entityType: 'user',
      entityId: userDoc._id,
      description: `${req.auth.user.fullName} changed password; other sessions revoked.`,
    });

    const refreshed = await loadUserAuthContext(userDoc._id);
    return res.json({ message: 'Password updated successfully.', user: refreshed.user });
  })
);

// POST /api/v1/auth/register-individual (Individual user, NO org created, NO privileged role)
router.post(
  '/register-individual',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
      email: z.string().trim().email('Please enter a valid email address.'),
      username: z
        .string()
        .trim()
        .regex(/^[a-zA-Z0-9._-]{3,30}$/, 'Username must be 3–30 chars (letters, numbers, . _ -).')
        .optional()
        .or(z.literal('')),
      phoneNumber: z.string().trim().min(7, 'Enter a valid mobile number.').max(24),
      password: z
        .string()
        .min(8, 'Password must be at least 8 characters.')
        .regex(/[a-z]/, 'Password must include a lowercase letter.')
        .regex(/[A-Z]/, 'Password must include an uppercase letter.')
        .regex(/[0-9]/, 'Password must include a number.'),
      confirmPassword: z.string().optional(),
      acceptTerms: z.literal(true, {
        errorMap: () => ({ message: 'You must accept the Terms & Privacy Policy.' }),
      }),
    });
    const body = schema.parse(req.body);
    if (body.confirmPassword !== undefined && body.password !== body.confirmPassword) {
      throw new HttpError(400, 'Passwords do not match.');
    }

    const db = getDb();
    const email = body.email.toLowerCase();
    const username = body.username ? body.username.toLowerCase() : null;

    const existingEmail = await db.collection(COLLECTIONS.USERS).findOne({ email });
    if (existingEmail) {
      throw new HttpError(409, 'An account with this email address already exists.', 'DUPLICATE_EMAIL');
    }
    if (username) {
      const existingUsername = await db.collection(COLLECTIONS.USERS).findOne({
        $or: [{ username }, { adminId: username }],
      });
      if (existingUsername) {
        throw new HttpError(409, 'This username is already taken.', 'DUPLICATE_USERNAME');
      }
    }

    const employeeRole = await db.collection(COLLECTIONS.ROLES).findOne({ code: ROLES.EMPLOYEE });
    if (!employeeRole) {
      throw new HttpError(500, 'Default EMPLOYEE role is not configured.');
    }

    const now = new Date().toISOString();
    const passwordHash = await hashPassword(body.password);
    const userDoc = {
      _id: newId(),
      organizationId: null,
      accountType: 'individual',
      ...(username ? { username } : {}),
      email,
      fullName: body.fullName,
      phoneNumber: body.phoneNumber,
      passwordHash,
      status: 'active',
      emailVerified: false,
      mustChangePassword: false,
      termsAcceptedAt: now,
      failedLoginAttempts: 0,
      lockedUntil: null,
      createdAt: now,
      updatedAt: now,
    };

    await db.collection(COLLECTIONS.USERS).insertOne(userDoc);
    await db.collection(COLLECTIONS.USER_ROLES).insertOne({
      _id: newId(),
      userId: userDoc._id,
      roleId: employeeRole._id,
      roleCode: ROLES.EMPLOYEE,
      organizationId: null,
      assignedBy: userDoc._id,
      assignedAt: now,
    });
    recordDbOperation();

    await createNotification({
      userId: userDoc._id,
      organizationId: null,
      title: 'Welcome to AssetSphere',
      message: 'Your individual account is active. Join an organization with an invitation code whenever you are ready.',
      type: 'success',
      category: 'onboarding',
      createdBy: userDoc._id,
    });

    await logAudit({
      req,
      organizationId: null,
      actorUserId: userDoc._id,
      actorName: userDoc.fullName,
      actorRole: ROLES.EMPLOYEE,
      action: 'INDIVIDUAL_REGISTERED',
      entityType: 'user',
      entityId: userDoc._id,
      description: `Individual user "${userDoc.fullName}" registered without an organization.`,
    });

    return res.status(201).json({
      type: 'individual_created',
      user: {
        id: userDoc._id,
        fullName: userDoc.fullName,
        email: userDoc.email,
        username: userDoc.username || null,
        accountType: 'individual',
        organizationId: null,
        role: ROLES.EMPLOYEE,
        emailVerified: false,
      },
    });
  })
);

// POST /api/v1/auth/join-organization (Authenticated individual user joins via invite code)
router.post(
  '/join-organization',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      inviteCode: z.string().trim().min(4, 'Invitation code is required.'),
    });
    const { inviteCode } = schema.parse(req.body);
    if (req.auth.user.isSuperAdmin) {
      throw new HttpError(400, 'Super Admin accounts cannot join a tenant organization.');
    }
    if (req.auth.user.organizationId) {
      throw new HttpError(409, 'Your account already belongs to an organization.');
    }

    const db = getDb();
    const inv = await db
      .collection(COLLECTIONS.INVITATIONS)
      .findOne({ inviteCode: inviteCode.toUpperCase() });
    if (!inv) throw new HttpError(404, 'Invitation code not found.');
    if (inv.status !== 'pending') {
      throw new HttpError(409, `This invitation is already ${inv.status}.`);
    }
    if (inv.expiresAt && new Date(inv.expiresAt).getTime() <= Date.now()) {
      throw new HttpError(410, 'This invitation code has expired.');
    }
    if (inv.email.toLowerCase() !== req.auth.user.email.toLowerCase()) {
      throw new HttpError(403, 'This invitation code was issued to a different email address.');
    }
    if ([ROLES.SUPER_ADMIN, ROLES.ORGANIZATION_OWNER].includes(inv.roleCode)) {
      throw new HttpError(403, 'Privileged roles cannot be accepted through an invitation code.');
    }

    const org = await db.collection(COLLECTIONS.ORGANIZATIONS).findOne({ _id: inv.organizationId });
    if (!org || org.status !== 'active') {
      throw new HttpError(409, 'The target organization is not active.');
    }

    const now = new Date().toISOString();
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: req.auth.user.id },
      {
        $set: {
          organizationId: org._id,
          accountType: 'organization',
          updatedBy: req.auth.user.id,
          updatedAt: now,
        },
      }
    );
    await db.collection(COLLECTIONS.USER_ROLES).deleteMany({ userId: req.auth.user.id });
    await db.collection(COLLECTIONS.USER_ROLES).insertOne({
      _id: newId(),
      userId: req.auth.user.id,
      roleId: inv.roleId,
      roleCode: inv.roleCode,
      organizationId: org._id,
      assignedBy: inv.invitedBy || req.auth.user.id,
      assignedAt: now,
    });
    await db.collection(COLLECTIONS.INVITATIONS).updateOne(
      { _id: inv._id },
      { $set: { status: 'accepted', acceptedBy: req.auth.user.id, acceptedAt: now, updatedAt: now } }
    );
    await db.collection(COLLECTIONS.SESSIONS).updateOne(
      { _id: req.auth.sessionId },
      { $set: { organizationId: org._id } }
    );
    recordDbOperation();

    await logAudit({
      req,
      organizationId: org._id,
      action: 'INDIVIDUAL_JOINED_ORGANIZATION',
      entityType: 'organization',
      entityId: org._id,
      description: `${req.auth.user.fullName} joined "${org.name}" as ${inv.roleCode} via invitation ${inv.inviteCode}.`,
    });
    await notifyOrgRoles({
      organizationId: org._id,
      roleCodes: [ROLES.ORGANIZATION_OWNER, ROLES.ORGANIZATION_ADMIN, ROLES.HR_MANAGER],
      title: 'Member Joined Organization',
      message: `${req.auth.user.fullName} accepted invitation ${inv.inviteCode}.`,
      type: 'success',
      category: 'onboarding',
      createdBy: req.auth.user.id,
      excludeUserId: req.auth.user.id,
    });

    const refreshed = await loadUserAuthContext(req.auth.user.id);
    return res.json({
      message: `Joined ${org.name} successfully.`,
      user: refreshed.user,
      organization: { id: org._id, name: org.name, tenantCode: org.tenantCode },
    });
  })
);

// POST /api/v1/auth/register-organization (NEVER allows SUPER_ADMIN)
router.post(
  '/register-organization',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      organization: z.object({
        name: z.string().trim().min(2),
        email: z.string().trim().email(),
        industry: z.string().trim().optional().default(''),
        companySize: z.string().trim().optional().default(''),
        country: z.string().trim().min(2),
        state: z.string().trim().min(2),
        city: z.string().trim().min(2),
        website: z.string().trim().optional().default(''),
        contactNumber: z.string().trim().min(7),
      }),
      owner: z.object({
        fullName: z.string().trim().min(2),
        workEmail: z.string().trim().email(),
        phoneNumber: z.string().trim().min(7),
        password: z.string().min(8),
      }),
    });
    const { organization, owner } = schema.parse(req.body);
    const db = getDb();

    const ownerEmail = owner.workEmail.toLowerCase();
    const exists = await db.collection(COLLECTIONS.USERS).findOne({ email: ownerEmail });
    if (exists) throw new HttpError(409, 'An account with this work email already exists.');

    const now = new Date().toISOString();
    const baseSlug = slugify(organization.name);
    const slugExists = await db.collection(COLLECTIONS.ORGANIZATIONS).findOne({ slug: baseSlug });
    const slug = slugExists ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const orgDoc = {
      _id: newId(),
      tenantCode: generateTenantCode(organization.name),
      name: organization.name,
      slug,
      email: organization.email.toLowerCase(),
      industry: organization.industry || null,
      companySize: organization.companySize || null,
      country: organization.country,
      state: organization.state,
      city: organization.city,
      website: organization.website || null,
      contactNumber: organization.contactNumber,
      plan: 'standard',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.ORGANIZATIONS).insertOne(orgDoc);

    // Automatically initialize organization subscription record
    const defaultSub = await db
      .collection(COLLECTIONS.PLATFORM_SETTINGS)
      .findOne({ _id: 'default_subscription_plan' });
    await db.collection(COLLECTIONS.SUBSCRIPTIONS).insertOne({
      _id: newId(),
      organizationId: orgDoc._id,
      plan: defaultSub?.value?.plan || 'standard',
      status: 'active',
      seatLimit: defaultSub?.value?.seatLimit ?? 50,
      assetLimit: defaultSub?.value?.assetLimit ?? 250,
      storageQuotaMB: defaultSub?.value?.storageQuotaMB ?? 1024,
      billingCycle: 'monthly',
      startedAt: now,
      createdBy: null,
      updatedBy: null,
      createdAt: now,
      updatedAt: now,
      isDeleted: false,
    });

    const hqDoc = {
      _id: newId(),
      organizationId: orgDoc._id,
      name: `${organization.city} HQ`,
      branchCode: 'HQ-01',
      locationType: 'headquarters',
      city: organization.city,
      state: organization.state,
      country: organization.country,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.LOCATIONS).insertOne(hqDoc);

    const ownerRole = await db
      .collection(COLLECTIONS.ROLES)
      .findOne({ code: ROLES.ORGANIZATION_OWNER });
    const passwordHash = await hashPassword(owner.password);
    const ownerDoc = {
      _id: newId(),
      organizationId: orgDoc._id,
      locationId: hqDoc._id,
      email: ownerEmail,
      fullName: owner.fullName,
      phoneNumber: owner.phoneNumber,
      passwordHash,
      status: 'active',
      emailVerified: false,
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockedUntil: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.USERS).insertOne(ownerDoc);
    await db.collection(COLLECTIONS.USER_ROLES).insertOne({
      _id: newId(),
      userId: ownerDoc._id,
      roleId: ownerRole._id,
      roleCode: ROLES.ORGANIZATION_OWNER,
      organizationId: orgDoc._id,
      assignedBy: ownerDoc._id,
      assignedAt: now,
    });

    await logAudit({
      req,
      organizationId: orgDoc._id,
      actorUserId: ownerDoc._id,
      actorName: ownerDoc.fullName,
      actorRole: ROLES.ORGANIZATION_OWNER,
      action: 'ORGANIZATION_REGISTERED',
      entityType: 'organization',
      entityId: orgDoc._id,
      description: `Organization "${orgDoc.name}" registered by ${ownerDoc.fullName}.`,
    });

    return res.status(201).json({
      type: 'organization_created',
      organization: {
        id: orgDoc._id,
        tenantCode: orgDoc.tenantCode,
        name: orgDoc.name,
        status: orgDoc.status,
      },
      user: {
        id: ownerDoc._id,
        fullName: ownerDoc.fullName,
        email: ownerDoc.email,
        role: ROLES.ORGANIZATION_OWNER,
        emailVerified: false,
      },
    });
  })
);

export default router;
