/**
 * Authentication Service (Real Express/MongoDB + Optional Sandbox Helper)
 * ---------------------------------------------------------------------------
 * Production authentication uses HTTP-only server-side session cookies backed
 * by MongoDB `authentication_sessions` + Argon2id password hashing + CSRF.
 *
 * Passwords are NEVER stored in localStorage or sessionStorage.
 */

import { DEMO_USER } from '../data/demoData';
import { ROLES, getRoleMeta, normalizeRoleCode } from '../config/roles';
import { apiRequest, setCsrfToken } from './apiClient';
import { acceptInvitationByCode } from './invitationService';

const STORAGE_KEY = 'assetsphere_sandbox_session';
const DEMO_MODE_ENABLED = import.meta.env.VITE_ENABLE_DEMO_AUTH !== 'false';

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isDemoAuthEnabled() {
  return DEMO_MODE_ENABLED;
}

export function getStoredSandboxSession() {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) || sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function persistSandboxSession(session, rememberMe = false) {
  clearStoredSession();
  const safeSession = { ...session };
  delete safeSession.password;
  delete safeSession.confirmPassword;
  const serialized = JSON.stringify(safeSession);
  if (rememberMe) {
    localStorage.setItem(STORAGE_KEY, serialized);
  } else {
    sessionStorage.setItem(STORAGE_KEY, serialized);
  }
}

export function clearStoredSession() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * REAL BACKEND AUTHENTICATION (Email OR Admin ID)
 */
export async function loginWithBackend({ identifier, password, rememberMe = true }) {
  const data = await apiRequest('/auth/login', {
    method: 'POST',
    body: { identifier, password, rememberMe },
  });
  if (data.csrfToken) {
    setCsrfToken(data.csrfToken);
  }
  clearStoredSession();
  return {
    user: {
      ...data.user,
      role: normalizeRoleCode(data.user.role),
    },
    authMode: 'backend',
    portal: data.portal || 'tenant',
    expiresAt: data.expiresAt,
  };
}

export async function loginSuperAdminWithBackend({ identifier, password, rememberMe = true }) {
  const data = await apiRequest('/auth/super-admin/login', {
    method: 'POST',
    body: { identifier, password, rememberMe },
  });
  if (data.csrfToken) {
    setCsrfToken(data.csrfToken);
  }
  clearStoredSession();
  return {
    user: {
      ...data.user,
      role: normalizeRoleCode(data.user.role),
    },
    authMode: 'backend',
    portal: 'super_admin',
    expiresAt: data.expiresAt,
  };
}

export async function fetchCurrentBackendSession() {
  const data = await apiRequest('/auth/me');
  if (data.csrfToken) {
    setCsrfToken(data.csrfToken);
  }
  return {
    user: {
      ...data.user,
      role: normalizeRoleCode(data.user.role),
    },
    authMode: 'backend',
  };
}

export async function changePasswordWithBackend({
  currentPassword,
  newPassword,
  confirmPassword,
}) {
  return apiRequest('/auth/change-password', {
    method: 'POST',
    body: { currentPassword, newPassword, confirmPassword },
  });
}

export async function registerOrganizationWithBackend(payload) {
  return apiRequest('/auth/register-organization', {
    method: 'POST',
    body: payload,
  });
}

export async function registerIndividualWithBackend(payload) {
  return apiRequest('/auth/register-individual', {
    method: 'POST',
    body: payload,
  });
}

export async function joinOrganizationWithBackend(inviteCode) {
  return apiRequest('/auth/join-organization', {
    method: 'POST',
    body: { inviteCode },
  });
}

export async function switchPortalWithBackend(targetPortal) {
  return apiRequest('/auth/portal-switch', {
    method: 'POST',
    body: { targetPortal },
  });
}

export async function signOutBackend() {
  try {
    await apiRequest('/auth/logout', { method: 'POST' });
  } catch {
    // Ignore network/expired errors during sign out
  } finally {
    setCsrfToken(null);
    clearStoredSession();
  }
}

/**
 * DEVELOPMENT SANDBOX SESSION (Clearly separated from production auth)
 */
export async function signInWithDemo({
  email,
  role = ROLES.ORG_OWNER,
  organizationId = 'org-meridian',
  rememberMe = true,
  mode = 'sandbox',
  name,
  department,
} = {}) {
  await delay(400);
  if (!DEMO_MODE_ENABLED) {
    throw new Error('Sandbox authentication is disabled.');
  }

  const normalizedRole = normalizeRoleCode(role);
  const roleMeta = getRoleMeta(normalizedRole);
  const normalizedEmail = email?.trim().toLowerCase() || DEMO_USER.email;
  const displayName = name?.trim() || DEMO_USER.name;
  const initials =
    displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'AM';

  const session = {
    user: {
      ...DEMO_USER,
      name: displayName,
      fullName: displayName,
      email: normalizedEmail,
      role: roleMeta.id,
      title: roleMeta.label,
      department: department || DEMO_USER.department,
      avatarInitials: initials,
      organizationId,
      isSuperAdmin: roleMeta.id === ROLES.SUPER_ADMIN,
      emailVerified: true,
      mustChangePassword: false,
    },
    authMode: 'sandbox',
    entryPoint: mode,
    issuedAt: new Date().toISOString(),
  };

  persistSandboxSession(session, rememberMe);
  return session;
}

export async function registerOrganizationDemo({ organization, owner }) {
  // Always persist through the real Express + MongoDB backend (never fabricate mock success)
  return registerOrganizationWithBackend({ organization, owner });
}

export async function joinOrganizationDemo({
  code,
  fullName,
  workEmail,
  phoneNumber,
}) {
  await delay(450);
  const accepted = acceptInvitationByCode({ code, fullName, email: workEmail });
  return {
    type: 'invitation_accepted',
    organization: {
      id: accepted.organizationId,
      name: accepted.organizationName,
    },
    user: {
      fullName: accepted.fullName,
      email: accepted.email,
      phoneNumber: phoneNumber?.trim() || '',
      role: normalizeRoleCode(accepted.role),
      department: accepted.department,
      branch: accepted.branch,
      designation: accepted.designation,
      emailVerified: true,
    },
  };
}
