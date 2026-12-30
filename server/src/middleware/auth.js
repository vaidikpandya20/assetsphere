import { env } from '../config/env.js';
import { ROLES } from '../config/constants.js';
import { COLLECTIONS, getDb } from '../mongo/client.js';
import { safeEqualHex, sha256 } from '../utils/crypto.js';
import { HttpError } from './errorHandler.js';

export function buildUserPayload(userDoc, roleDocs = [], permissions = []) {
  const sortedRoles = [...roleDocs].sort((a, b) => (b.rank || 0) - (a.rank || 0));
  const primaryRole = sortedRoles[0] || null;
  const initials = (userDoc.fullName || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return {
    id: userDoc._id,
    organizationId: userDoc.organizationId || null,
    organizationName: userDoc.organizationName || null,
    locationId: userDoc.locationId || null,
    departmentId: userDoc.departmentId || null,
    designationId: userDoc.designationId || null,
    adminId: userDoc.adminId || null,
    username: userDoc.username || null,
    accountType: userDoc.accountType || (userDoc.organizationId ? 'organization' : 'individual'),
    hasOrganization: Boolean(userDoc.organizationId),
    email: userDoc.email,
    fullName: userDoc.fullName,
    name: userDoc.fullName,
    phoneNumber: userDoc.phoneNumber || null,
    status: userDoc.status,
    emailVerified: Boolean(userDoc.emailVerified),
    mustChangePassword: Boolean(userDoc.mustChangePassword),
    lastLoginAt: userDoc.lastLoginAt || null,
    avatarInitials: initials || 'AS',
    roles: sortedRoles.map((r) => ({
      id: r._id,
      code: r.code,
      name: r.name,
      scope: r.scope,
      rank: r.rank,
      dashboardPath: r.dashboardPath,
    })),
    role: primaryRole?.code || null,
    title: primaryRole?.name || 'User',
    dashboardPath: primaryRole?.dashboardPath || '/employee/dashboard',
    permissions,
    isSuperAdmin: sortedRoles.some((r) => r.code === ROLES.SUPER_ADMIN),
    createdAt: userDoc.createdAt,
  };
}

export async function loadUserAuthContext(userId) {
  const db = getDb();
  const userDoc = await db.collection(COLLECTIONS.USERS).findOne({ _id: userId });
  if (!userDoc) return null;

  let organizationName = null;
  if (userDoc.organizationId) {
    const org = await db
      .collection(COLLECTIONS.ORGANIZATIONS)
      .findOne({ _id: userDoc.organizationId }, { projection: { name: 1 } });
    organizationName = org?.name || null;
  }

  const bindings = await db
    .collection(COLLECTIONS.USER_ROLES)
    .find({ userId })
    .toArray();
  const roleCodes = bindings.map((b) => b.roleCode);
  const roleDocs = roleCodes.length
    ? await db
        .collection(COLLECTIONS.ROLES)
        .find({ code: { $in: roleCodes } })
        .toArray()
    : [];

  const permSet = new Set();
  for (const r of roleDocs) {
    for (const p of r.permissions || []) {
      permSet.add(p);
    }
  }
  const permissions = Array.from(permSet).sort();

  const user = buildUserPayload({ ...userDoc, organizationName }, roleDocs, permissions);
  const sortedRoles = [...roleDocs].sort((a, b) => (b.rank || 0) - (a.rank || 0));

  return {
    user,
    roles: sortedRoles,
    primaryRole: sortedRoles[0] || null,
    permissions: permSet,
  };
}

export function setSessionCookies(res, sessionToken, csrfToken, ttlHours) {
  const maxAge = ttlHours * 60 * 60 * 1000;
  const sameSite = env.COOKIE_SAME_SITE || 'lax';
  const secure = sameSite === 'none' ? true : env.COOKIE_SECURE;
  res.cookie(env.SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    secure,
    sameSite,
    maxAge,
    path: '/',
  });
  res.cookie(env.CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure,
    sameSite,
    maxAge,
    path: '/',
  });
}

export function clearSessionCookies(res) {
  const sameSite = env.COOKIE_SAME_SITE || 'lax';
  const secure = sameSite === 'none' ? true : env.COOKIE_SECURE;
  const opts = { path: '/', sameSite, secure };
  res.clearCookie(env.SESSION_COOKIE_NAME, opts);
  res.clearCookie(env.CSRF_COOKIE_NAME, opts);
}

export async function requireAuth(req, _res, next) {
  try {
    const rawToken = req.cookies?.[env.SESSION_COOKIE_NAME];
    if (!rawToken) {
      throw new HttpError(401, 'Authentication required.', 'UNAUTHENTICATED');
    }

    const db = getDb();
    const tokenHash = sha256(rawToken);
    const session = await db.collection(COLLECTIONS.SESSIONS).findOne({ tokenHash });

    if (!session || session.revokedAt) {
      throw new HttpError(401, 'Session is invalid or revoked.', 'SESSION_INVALID');
    }

    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      await db
        .collection(COLLECTIONS.SESSIONS)
        .updateOne({ _id: session._id }, { $set: { revokedAt: new Date().toISOString() } });
      throw new HttpError(401, 'Session has expired. Please sign in again.', 'SESSION_EXPIRED');
    }

    const unsafeMethod = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
    if (unsafeMethod) {
      const headerCsrf = req.headers['x-csrf-token'];
      if (!headerCsrf || !safeEqualHex(sha256(headerCsrf), session.csrfTokenHash)) {
        throw new HttpError(403, 'Invalid or missing CSRF token.', 'CSRF_INVALID');
      }
    }

    const authCtx = await loadUserAuthContext(session.userId);
    if (!authCtx) {
      throw new HttpError(401, 'User account not found.', 'UNAUTHENTICATED');
    }
    if (authCtx.user.status !== 'active') {
      throw new HttpError(403, 'Account is suspended or inactive.', 'ACCOUNT_INACTIVE');
    }

    db.collection(COLLECTIONS.SESSIONS)
      .updateOne({ _id: session._id }, { $set: { lastActivityAt: new Date().toISOString() } })
      .catch(() => {});

    req.auth = {
      sessionId: session._id,
      portal: session.portal || 'tenant',
      organizationId: session.organizationId || authCtx.user.organizationId,
      ...authCtx,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.auth) {
      return next(new HttpError(401, 'Authentication required.', 'UNAUTHENTICATED'));
    }
    const userRoleCodes = req.auth.roles.map((r) => r.code);
    if (userRoleCodes.includes(ROLES.SUPER_ADMIN)) return next();
    if (!allowedRoles.some((role) => userRoleCodes.includes(role))) {
      return next(
        new HttpError(403, 'You do not have the required role for this resource.', 'FORBIDDEN')
      );
    }
    return next();
  };
}

export function requireSuperAdminOnly(req, _res, next) {
  if (!req.auth) {
    return next(new HttpError(401, 'Authentication required.', 'UNAUTHENTICATED'));
  }
  if (!req.auth.user.isSuperAdmin) {
    return next(
      new HttpError(
        403,
        'Super Admin authority is strictly required for this platform operation.',
        'SUPER_ADMIN_REQUIRED'
      )
    );
  }
  return next();
}

export function requirePermission(...requiredPermissions) {
  return (req, _res, next) => {
    if (!req.auth) {
      return next(new HttpError(401, 'Authentication required.', 'UNAUTHENTICATED'));
    }
    if (req.auth.user.isSuperAdmin) return next();
    if (!requiredPermissions.every((perm) => req.auth.permissions.has(perm))) {
      return next(
        new HttpError(403, 'You do not have permission to perform this action.', 'PERMISSION_DENIED')
      );
    }
    return next();
  };
}

export function requireTenantAccess(paramName = 'orgId') {
  return (req, _res, next) => {
    if (!req.auth) {
      return next(new HttpError(401, 'Authentication required.', 'UNAUTHENTICATED'));
    }
    if (req.auth.user.isSuperAdmin) return next();
    const requestedOrgId =
      req.params?.[paramName] || req.body?.organizationId || req.query?.organizationId;
    if (requestedOrgId && requestedOrgId !== req.auth.user.organizationId) {
      return next(
        new HttpError(403, 'Cross-tenant access denied.', 'TENANT_ACCESS_DENIED')
      );
    }
    return next();
  };
}
