/**
 * Centralized Role Definitions
 * ---------------------------------------------------------------------------
 * Mirrors backend PostgreSQL roles (`SUPER_ADMIN`, `ORGANIZATION_OWNER`, etc.)
 * while also normalizing legacy lowercase aliases seamlessly.
 */

export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ORG_OWNER: 'ORGANIZATION_OWNER',
  ORG_ADMIN: 'ORGANIZATION_ADMIN',
  HR_MANAGER: 'HR_MANAGER',
  IT_MANAGER: 'IT_ASSET_MANAGER',
  DEPT_MANAGER: 'DEPARTMENT_MANAGER',
  EMPLOYEE: 'EMPLOYEE',
  AUDITOR: 'AUDITOR',
};

const ALIAS_MAP = {
  super_admin: ROLES.SUPER_ADMIN,
  org_owner: ROLES.ORG_OWNER,
  organization_owner: ROLES.ORG_OWNER,
  org_admin: ROLES.ORG_ADMIN,
  organization_admin: ROLES.ORG_ADMIN,
  hr_manager: ROLES.HR_MANAGER,
  it_manager: ROLES.IT_MANAGER,
  it_asset_manager: ROLES.IT_MANAGER,
  dept_manager: ROLES.DEPT_MANAGER,
  department_manager: ROLES.DEPT_MANAGER,
  employee: ROLES.EMPLOYEE,
  auditor: ROLES.AUDITOR,
};

export function normalizeRoleCode(roleId) {
  if (!roleId) return null;
  const upper = String(roleId).toUpperCase();
  if (Object.values(ROLES).includes(upper)) return upper;
  return ALIAS_MAP[String(roleId).toLowerCase()] || upper;
}

export const ROLE_LIST = [
  {
    id: ROLES.SUPER_ADMIN,
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    dashboardPath: '/super-admin/dashboard',
    scope: 'platform',
    rank: 100,
    badgeVariant: 'dark',
    description: 'Platform-wide governance across all tenant organizations, plans, and security.',
  },
  {
    id: ROLES.ORG_OWNER,
    label: 'Organization Owner',
    shortLabel: 'Owner',
    dashboardPath: '/owner/dashboard',
    scope: 'tenant',
    rank: 90,
    badgeVariant: 'green',
    description: 'Full control over organization billing, branches, admins, policies, and all modules.',
  },
  {
    id: ROLES.ORG_ADMIN,
    label: 'Organization Admin',
    shortLabel: 'Org Admin',
    dashboardPath: '/organization-admin/dashboard',
    scope: 'tenant',
    rank: 80,
    badgeVariant: 'blue',
    description: 'Operational administration, team invitations, role assignment, and daily approvals.',
  },
  {
    id: ROLES.HR_MANAGER,
    label: 'HR Manager',
    shortLabel: 'HR Manager',
    dashboardPath: '/hr/dashboard',
    scope: 'tenant',
    rank: 70,
    badgeVariant: 'emerald',
    description: 'Employee lifecycle, attendance trends, leave approvals, and onboarding invitations.',
  },
  {
    id: ROLES.IT_MANAGER,
    label: 'IT / Asset Manager',
    shortLabel: 'IT Manager',
    dashboardPath: '/it-assets/dashboard',
    scope: 'tenant',
    rank: 70,
    badgeVariant: 'accent',
    description: 'IT asset registry, allocations, warranty lifecycles, and maintenance SLA queues.',
  },
  {
    id: ROLES.DEPT_MANAGER,
    label: 'Department Manager',
    shortLabel: 'Dept Manager',
    dashboardPath: '/department-manager/dashboard',
    scope: 'department',
    rank: 50,
    badgeVariant: 'amber',
    description: 'Team roster oversight, shift readiness, and first-level leave/resource approvals.',
  },
  {
    id: ROLES.EMPLOYEE,
    label: 'Employee',
    shortLabel: 'Employee',
    dashboardPath: '/employee/dashboard',
    scope: 'self',
    rank: 20,
    badgeVariant: 'neutral',
    description: 'Self-service workspace for attendance, assigned IT assets, leave, and support requests.',
  },
  {
    id: ROLES.AUDITOR,
    label: 'Auditor',
    shortLabel: 'Auditor',
    dashboardPath: '/auditor/dashboard',
    scope: 'readonly',
    rank: 40,
    badgeVariant: 'purple',
    description: 'Read-only access to compliance logs, custody trails, reports, and tenant governance.',
  },
];

export const ROLE_MAP = Object.fromEntries(ROLE_LIST.map((role) => [role.id, role]));

export function getRoleMeta(roleId) {
  const normalized = normalizeRoleCode(roleId);
  return ROLE_MAP[normalized] || ROLE_MAP[ROLES.EMPLOYEE];
}

export function getDashboardPathForRole(roleId) {
  return getRoleMeta(roleId).dashboardPath;
}

export function getInvitableRoles(assignerRoleId) {
  const normalized = normalizeRoleCode(assignerRoleId);
  const assigner = getRoleMeta(normalized);
  const blocked = [ROLES.SUPER_ADMIN, ROLES.ORG_OWNER];
  return ROLE_LIST.filter((role) => {
    if (blocked.includes(role.id)) return false;
    if (role.id === ROLES.ORG_ADMIN) {
      return [ROLES.SUPER_ADMIN, ROLES.ORG_OWNER].includes(normalized);
    }
    if (normalized === ROLES.HR_MANAGER) {
      return [ROLES.DEPT_MANAGER, ROLES.EMPLOYEE].includes(role.id);
    }
    return assigner.rank >= role.rank;
  });
}
