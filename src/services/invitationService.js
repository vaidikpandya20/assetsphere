/**
 * Employee Invitation Service (Sandbox + Backend-Ready Contract)
 * ---------------------------------------------------------------------------
 * Future backend endpoints (Node.js / Express + PostgreSQL / Prisma):
 *   GET    /api/v1/organizations/:orgId/invitations
 *   POST   /api/v1/organizations/:orgId/invitations
 *   POST   /api/v1/invitations/:id/resend
 *   DELETE /api/v1/invitations/:id
 *   GET    /api/v1/invitations/validate?code=...
 *   POST   /api/v1/invitations/accept
 *
 * SECURITY RULE:
 * - Invitations are strictly tenant-scoped by organizationId.
 * - Invitation recipients CANNOT modify their assigned role.
 * - No passwords are stored in localStorage or returned in invitation records.
 */

import { ROLES, getInvitableRoles } from '../config/roles';

const INVITATION_STORAGE_KEY = 'assetsphere_sandbox_invitations';

const SEED_INVITATIONS = [
  {
    id: 'inv-101',
    organizationId: 'org-meridian',
    organizationName: 'Meridian Tech Solutions',
    code: 'AS-MTS-HR27',
    token: 'tkn_mts_hr_9a2f4',
    email: 'ishaan.kapoor@meridiantech.io',
    fullName: 'Ishaan Kapoor',
    role: ROLES.HR_MANAGER,
    department: 'People & Finance',
    branch: 'Bengaluru HQ',
    designation: 'HR Business Partner',
    invitedBy: 'Aarav Mehta',
    status: 'pending',
    createdAt: '2026-12-22T09:30:00.000Z',
    expiresAt: '2026-12-29T09:30:00.000Z',
    lastSentAt: '2026-12-22T09:30:00.000Z',
  },
  {
    id: 'inv-102',
    organizationId: 'org-meridian',
    organizationName: 'Meridian Tech Solutions',
    code: 'AS-MTS-IT27',
    token: 'tkn_mts_it_4c1d8',
    email: 'tanya.menon@meridiantech.io',
    fullName: 'Tanya Menon',
    role: ROLES.IT_MANAGER,
    department: 'IT Support',
    branch: 'Pune Engineering Center',
    designation: 'Asset Lifecycle Coordinator',
    invitedBy: 'Aarav Mehta',
    status: 'pending',
    createdAt: '2026-12-21T14:15:00.000Z',
    expiresAt: '2026-12-28T14:15:00.000Z',
    lastSentAt: '2026-12-23T08:00:00.000Z',
  },
  {
    id: 'inv-103',
    organizationId: 'org-meridian',
    organizationName: 'Meridian Tech Solutions',
    code: 'AS-MTS-EMP27',
    token: 'tkn_mts_emp_7b5e2',
    email: 'kabir.sharma@meridiantech.io',
    fullName: 'Kabir Sharma',
    role: ROLES.EMPLOYEE,
    department: 'Engineering',
    branch: 'Bengaluru HQ',
    designation: 'Software Engineer',
    invitedBy: 'Priya Nair',
    status: 'pending',
    createdAt: '2026-12-20T11:00:00.000Z',
    expiresAt: '2026-12-27T11:00:00.000Z',
    lastSentAt: '2026-12-20T11:00:00.000Z',
  },
  {
    id: 'inv-104',
    organizationId: 'org-meridian',
    organizationName: 'Meridian Tech Solutions',
    code: 'AS-MTS-AUD26',
    token: 'tkn_mts_aud_2d8a1',
    email: 'rekha.bhat@meridiantech.io',
    fullName: 'Rekha Bhat',
    role: ROLES.AUDITOR,
    department: 'People & Finance',
    branch: 'Bengaluru HQ',
    designation: 'Compliance Auditor',
    invitedBy: 'Aarav Mehta',
    status: 'accepted',
    createdAt: '2026-12-10T10:00:00.000Z',
    expiresAt: '2026-12-17T10:00:00.000Z',
    lastSentAt: '2026-12-10T10:00:00.000Z',
    acceptedAt: '2026-12-11T15:20:00.000Z',
  },
  {
    id: 'inv-201',
    organizationId: 'org-northstar',
    organizationName: 'Northstar Logistics Group',
    code: 'AS-NLG-IT27',
    token: 'tkn_nlg_it_3f9b2',
    email: 'aditya.kulkarni@northstar.io',
    fullName: 'Aditya Kulkarni',
    role: ROLES.IT_MANAGER,
    department: 'IT Field',
    branch: 'Mumbai Central Hub',
    designation: 'Field IT Technician',
    invitedBy: 'Aarav Mehta',
    status: 'pending',
    createdAt: '2026-12-22T07:45:00.000Z',
    expiresAt: '2026-12-29T07:45:00.000Z',
    lastSentAt: '2026-12-22T07:45:00.000Z',
  },
  {
    id: 'inv-301',
    organizationId: 'org-veridian',
    organizationName: 'Veridian Healthcare Labs',
    code: 'AS-VHL-EMP27',
    token: 'tkn_vhl_emp_8e4c9',
    email: 'nina.rao@veridianlabs.io',
    fullName: 'Nina Rao',
    role: ROLES.EMPLOYEE,
    department: 'Diagnostics Labs',
    branch: 'Hyderabad Genome Campus',
    designation: 'Lab Operations Associate',
    invitedBy: 'Aarav Mehta',
    status: 'pending',
    createdAt: '2026-12-23T06:20:00.000Z',
    expiresAt: '2026-12-30T06:20:00.000Z',
    lastSentAt: '2026-12-23T06:20:00.000Z',
  },
];

function loadAllInvitations() {
  try {
    const raw = localStorage.getItem(INVITATION_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(INVITATION_STORAGE_KEY, JSON.stringify(SEED_INVITATIONS));
      return [...SEED_INVITATIONS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...SEED_INVITATIONS];
  } catch {
    return [...SEED_INVITATIONS];
  }
}

function saveAllInvitations(list) {
  try {
    localStorage.setItem(INVITATION_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

function generateCode(orgCode = 'ORG') {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `AS-${orgCode.toUpperCase().slice(0, 3)}-${suffix}`;
}

function generateToken() {
  return `tkn_${Math.random().toString(36).slice(2, 11)}`;
}

export function buildInvitationLink(invitation) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
  return `${origin}/accept-invitation?code=${encodeURIComponent(invitation.code)}&token=${encodeURIComponent(invitation.token)}`;
}

/**
 * Strictly tenant-scoped list of invitations.
 */
export function listInvitationsByOrg(organizationId) {
  return loadAllInvitations()
    .filter((inv) => inv.organizationId === organizationId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function createInvitation({
  organizationId,
  organizationName,
  orgCode,
  email,
  fullName,
  role,
  department,
  branch,
  designation,
  invitedBy,
  assignerRole,
}) {
  const allowedRoles = getInvitableRoles(assignerRole).map((r) => r.id);
  if (!allowedRoles.includes(role)) {
    throw new Error('You do not have permission to assign this role.');
  }

  const all = loadAllInvitations();
  const normalizedEmail = email.trim().toLowerCase();
  const duplicate = all.find(
    (inv) =>
      inv.organizationId === organizationId &&
      inv.email.toLowerCase() === normalizedEmail &&
      inv.status === 'pending'
  );
  if (duplicate) {
    throw new Error('A pending invitation already exists for this email in this organization.');
  }

  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const record = {
    id: `inv-${Date.now()}`,
    organizationId,
    organizationName,
    code: generateCode(orgCode),
    token: generateToken(),
    email: normalizedEmail,
    fullName: fullName?.trim() || '',
    role,
    department,
    branch,
    designation: designation || 'Team Member',
    invitedBy: invitedBy || 'Administrator',
    status: 'pending',
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    lastSentAt: now.toISOString(),
  };

  saveAllInvitations([record, ...all]);
  return record;
}

export function resendInvitation(invitationId, organizationId) {
  const all = loadAllInvitations();
  const updated = all.map((inv) => {
    if (inv.id === invitationId && inv.organizationId === organizationId && inv.status === 'pending') {
      const now = new Date();
      return {
        ...inv,
        lastSentAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      };
    }
    return inv;
  });
  saveAllInvitations(updated);
  return updated.find((inv) => inv.id === invitationId && inv.organizationId === organizationId);
}

export function revokeInvitation(invitationId, organizationId) {
  const all = loadAllInvitations();
  const updated = all.map((inv) => {
    if (inv.id === invitationId && inv.organizationId === organizationId && inv.status === 'pending') {
      return {
        ...inv,
        status: 'revoked',
        revokedAt: new Date().toISOString(),
      };
    }
    return inv;
  });
  saveAllInvitations(updated);
  return updated.find((inv) => inv.id === invitationId && inv.organizationId === organizationId);
}

export function validateInvitationCode(code, token = null) {
  const normalized = (code || '').trim().toUpperCase();
  if (!normalized) {
    return { valid: false, reason: 'Please enter an organization invitation code.' };
  }

  const all = loadAllInvitations();
  const found = all.find((inv) => inv.code.toUpperCase() === normalized);

  if (!found) {
    return {
      valid: false,
      reason: 'Invitation code not found. Check the code or ask your organization admin for a new invite.',
    };
  }

  if (token && found.token !== token) {
    return {
      valid: false,
      reason: 'This invitation link token does not match the code.',
    };
  }

  if (found.status === 'revoked') {
    return {
      valid: false,
      reason: 'This invitation has been revoked by an administrator.',
    };
  }

  if (found.status === 'accepted') {
    return {
      valid: false,
      reason: 'This invitation has already been accepted.',
    };
  }

  if (new Date(found.expiresAt).getTime() < Date.now()) {
    return {
      valid: false,
      reason: 'This invitation has expired. Ask your administrator to resend it.',
    };
  }

  return { valid: true, invitation: found };
}

export function acceptInvitationByCode({ code, fullName, email }) {
  const validation = validateInvitationCode(code);
  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  const inv = validation.invitation;
  const all = loadAllInvitations();
  const updated = all.map((item) =>
    item.id === inv.id
      ? {
          ...item,
          status: 'accepted',
          fullName: fullName?.trim() || item.fullName,
          acceptedEmail: email?.trim().toLowerCase() || item.email,
          acceptedAt: new Date().toISOString(),
        }
      : item
  );
  saveAllInvitations(updated);

  // Return non-sensitive accepted profile — role strictly locked to invite.role
  return {
    ...inv,
    fullName: fullName?.trim() || inv.fullName || 'New Member',
    email: email?.trim().toLowerCase() || inv.email,
    status: 'accepted',
  };
}

export function getSampleInvitationCodes() {
  return loadAllInvitations()
    .filter((inv) => inv.status === 'pending')
    .slice(0, 3)
    .map((inv) => ({
      code: inv.code,
      organizationName: inv.organizationName,
      role: inv.role,
    }));
}
