/**
 * Canonical Backend Roles & Permissions
 * ---------------------------------------------------------------------------
 * Authoritative RBAC definitions seeded into PostgreSQL tables:
 *   roles, permissions, role_permissions
 */

export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ORGANIZATION_OWNER: 'ORGANIZATION_OWNER',
  ORGANIZATION_ADMIN: 'ORGANIZATION_ADMIN',
  HR_MANAGER: 'HR_MANAGER',
  IT_ASSET_MANAGER: 'IT_ASSET_MANAGER',
  DEPARTMENT_MANAGER: 'DEPARTMENT_MANAGER',
  EMPLOYEE: 'EMPLOYEE',
  AUDITOR: 'AUDITOR',
};

export const ROLE_DEFINITIONS = [
  {
    code: ROLES.SUPER_ADMIN,
    name: 'Super Admin',
    description: 'Complete platform-level governance across all tenants, users, roles, and security policies.',
    scope: 'platform',
    isSystem: true,
    rank: 100,
    dashboardPath: '/super-admin/dashboard',
  },
  {
    code: ROLES.ORGANIZATION_OWNER,
    name: 'Organization Owner',
    description: 'Full tenant authority over billing, admins, branches, departments, policies, and audits.',
    scope: 'tenant',
    isSystem: true,
    rank: 90,
    dashboardPath: '/owner/dashboard',
  },
  {
    code: ROLES.ORGANIZATION_ADMIN,
    name: 'Organization Admin',
    description: 'Organization operations, user invitations, role assignments, branches, and approvals.',
    scope: 'tenant',
    isSystem: true,
    rank: 80,
    dashboardPath: '/organization-admin/dashboard',
  },
  {
    code: ROLES.HR_MANAGER,
    name: 'HR Manager',
    description: 'Employee lifecycle, attendance, leave approvals, and onboarding invitations.',
    scope: 'tenant',
    isSystem: true,
    rank: 70,
    dashboardPath: '/hr/dashboard',
  },
  {
    code: ROLES.IT_ASSET_MANAGER,
    name: 'IT / Asset Manager',
    description: 'IT hardware/software registry, allocations, warranties, and maintenance tickets.',
    scope: 'tenant',
    isSystem: true,
    rank: 70,
    dashboardPath: '/it-assets/dashboard',
  },
  {
    code: ROLES.DEPARTMENT_MANAGER,
    name: 'Department Manager',
    description: 'Department team roster oversight, attendance health, and first-level approvals.',
    scope: 'department',
    isSystem: true,
    rank: 50,
    dashboardPath: '/department-manager/dashboard',
  },
  {
    code: ROLES.EMPLOYEE,
    name: 'Employee',
    description: 'Self-service access to attendance, assigned IT assets, leave, and support requests.',
    scope: 'self',
    isSystem: true,
    rank: 20,
    dashboardPath: '/employee/dashboard',
  },
  {
    code: ROLES.AUDITOR,
    name: 'Auditor',
    description: 'Read-only access to audit trails, compliance reports, and tenant governance.',
    scope: 'readonly',
    isSystem: true,
    rank: 40,
    dashboardPath: '/auditor/dashboard',
  },
];

export const PERMISSION_DEFINITIONS = [
  // Platform & Super Admin
  { key: 'platform:manage', module: 'Platform', description: 'Manage global platform configuration & settings' },
  { key: 'tenants:view_all', module: 'Organizations', description: 'View all tenant organizations across the platform' },
  { key: 'orgs:create', module: 'Organizations', description: 'Create new tenant organizations' },
  { key: 'orgs:read', module: 'Organizations', description: 'View organization profile & details' },
  { key: 'orgs:update', module: 'Organizations', description: 'Edit organization details & status' },
  { key: 'orgs:delete', module: 'Organizations', description: 'Delete organizations with safeguards' },

  // Locations, Departments, Designations
  { key: 'locations:read', module: 'Branches & Locations', description: 'View organization branches & office locations' },
  { key: 'locations:manage', module: 'Branches & Locations', description: 'Create, edit, and delete branches & office locations' },
  { key: 'departments:read', module: 'Departments', description: 'View departments & designations' },
  { key: 'departments:manage', module: 'Departments', description: 'Create, edit, and delete departments & designations' },

  // Users & Invitations
  { key: 'users:read', module: 'Users', description: 'View users within authorized scope' },
  { key: 'users:create', module: 'Users', description: 'Create user accounts' },
  { key: 'users:update', module: 'Users', description: 'Edit users and suspend/reactivate accounts' },
  { key: 'users:delete', module: 'Users', description: 'Delete user accounts with safeguards' },
  { key: 'users:invite', module: 'Invitations', description: 'Send, resend, and revoke employee invitations' },

  // Roles & Permissions
  { key: 'roles:read', module: 'Roles & Permissions', description: 'View roles and permission assignments' },
  { key: 'roles:manage', module: 'Roles & Permissions', description: 'Create, edit roles and configure permissions' },
  { key: 'roles:assign', module: 'Roles & Permissions', description: 'Assign roles to users within allowed authority' },

  // Operations Modules (Ready for Phase 2)
  { key: 'people:read', module: 'People Intelligence', description: 'View employee directory & attendance' },
  { key: 'people:write', module: 'People Intelligence', description: 'Manage employee profiles & attendance' },
  { key: 'leaves:approve', module: 'People Intelligence', description: 'Approve or decline leave requests' },
  { key: 'assets:read', module: 'Resource Intelligence', description: 'View IT assets & allocations' },
  { key: 'assets:write', module: 'Resource Intelligence', description: 'Manage IT asset inventory & allocations' },
  { key: 'maintenance:manage', module: 'Workplace Operations', description: 'Manage maintenance requests & SLAs' },

  // Reporting, Intelligence & Audit
  { key: 'intelligence:read', module: 'Organization Intelligence', description: 'View rule-based readiness scores & bottlenecks' },
  { key: 'reports:read', module: 'Reports & Analytics', description: 'View and export operational reports' },
  { key: 'audit:read', module: 'Audit Logs', description: 'Inspect immutable security and change audit logs' },
  { key: 'settings:manage', module: 'Settings', description: 'Manage workspace & security settings' },
  { key: 'self:service', module: 'Self Service', description: 'Access personal profile, assets, and leave requests' },
];

export const ACCESS_SCOPES = [
  { id: 'platform', label: 'Platform-wide', description: 'Unrestricted governance across all tenant organizations.' },
  { id: 'organization', label: 'Own organization', description: 'Scoped strictly to the user’s assigned tenant organization.' },
  { id: 'branches', label: 'Assigned branches', description: 'Scoped to explicitly assigned office branches/locations.' },
  { id: 'department', label: 'Assigned department', description: 'Scoped to the user’s assigned department team.' },
  { id: 'own', label: 'Own records', description: 'Self-service access to the user’s personal records only.' },
];

export const ACCESS_SCOPE_IDS = ACCESS_SCOPES.map((s) => s.id);

export const MATRIX_ACTIONS = [
  { id: 'view', label: 'View' },
  { id: 'create', label: 'Create' },
  { id: 'edit', label: 'Edit' },
  { id: 'delete', label: 'Delete' },
  { id: 'approve', label: 'Approve' },
  { id: 'export', label: 'Export' },
  { id: 'manage', label: 'Manage' },
];

export const MATRIX_MODULES = [
  { id: 'organizations', label: 'Organizations', platformOnly: false },
  { id: 'branches', label: 'Branches', platformOnly: false },
  { id: 'departments', label: 'Departments', platformOnly: false },
  { id: 'employees', label: 'Employees', platformOnly: false },
  { id: 'attendance', label: 'Attendance', platformOnly: false },
  { id: 'leave', label: 'Leave', platformOnly: false },
  { id: 'assets', label: 'Assets', platformOnly: false },
  { id: 'it_support', label: 'IT Support', platformOnly: false },
  { id: 'workplace', label: 'Workplace', platformOnly: false },
  { id: 'reports', label: 'Reports', platformOnly: false },
  { id: 'users', label: 'Users', platformOnly: false },
  { id: 'roles', label: 'Roles', platformOnly: false },
  { id: 'database_center', label: 'Database Center', platformOnly: true },
  { id: 'security', label: 'Security', platformOnly: true },
  { id: 'audit_logs', label: 'Audit Logs', platformOnly: false },
  { id: 'settings', label: 'Settings', platformOnly: false },
];

export function isSensitiveMatrixPermission(moduleId, actionId) {
  if (moduleId === 'database_center' || moduleId === 'security') return true;
  if (moduleId === 'roles' && ['create', 'edit', 'delete', 'manage'].includes(actionId)) return true;
  if (moduleId === 'organizations' && ['delete', 'manage'].includes(actionId)) return true;
  if (moduleId === 'users' && ['delete', 'manage'].includes(actionId)) return true;
  if (moduleId === 'audit_logs' && ['create', 'edit', 'delete', 'manage'].includes(actionId)) return true;
  if (actionId === 'delete' || actionId === 'manage') return true;
  return false;
}

export function isPlatformOnlyMatrixPermission(moduleId, actionId) {
  if (moduleId === 'database_center') return true;
  if (moduleId === 'security' && ['create', 'edit', 'delete', 'manage', 'approve'].includes(actionId)) return true;
  if (moduleId === 'organizations' && ['create', 'delete'].includes(actionId)) return true;
  if (moduleId === 'roles' && actionId === 'delete') return true;
  return false;
}

export function buildAllMatrixKeys() {
  const keys = [];
  for (const m of MATRIX_MODULES) {
    for (const a of MATRIX_ACTIONS) {
      keys.push(`${m.id}.${a.id}`);
    }
  }
  return keys;
}

export function normalizeAccessScope(scope) {
  const s = String(scope || '').toLowerCase();
  if (s === 'platform') return 'platform';
  if (s === 'tenant' || s === 'organization' || s === 'readonly') return 'organization';
  if (s === 'branches' || s === 'branch') return 'branches';
  if (s === 'department') return 'department';
  return 'own';
}

const ALL_MATRIX = buildAllMatrixKeys();
const pick = (mods, acts) =>
  mods.flatMap((m) => acts.map((a) => `${m}.${a}`));

export const DEFAULT_MATRIX_PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: ALL_MATRIX,
  [ROLES.ORGANIZATION_OWNER]: [
    ...pick(['organizations'], ['view', 'edit', 'manage']),
    ...pick(['branches', 'departments', 'employees', 'assets', 'it_support', 'workplace', 'users'], ['view', 'create', 'edit', 'delete', 'approve', 'export', 'manage']),
    ...pick(['attendance', 'leave'], ['view', 'create', 'edit', 'approve', 'export', 'manage']),
    ...pick(['reports', 'audit_logs'], ['view', 'export']),
    ...pick(['roles'], ['view', 'create', 'edit']),
    ...pick(['settings'], ['view', 'edit', 'manage']),
  ],
  [ROLES.ORGANIZATION_ADMIN]: [
    ...pick(['organizations'], ['view', 'edit']),
    ...pick(['branches', 'departments', 'employees', 'assets', 'it_support', 'workplace', 'users'], ['view', 'create', 'edit', 'approve', 'export', 'manage']),
    ...pick(['attendance', 'leave'], ['view', 'create', 'edit', 'approve', 'export']),
    ...pick(['reports', 'audit_logs'], ['view', 'export']),
    ...pick(['roles'], ['view']),
    ...pick(['settings'], ['view', 'edit']),
  ],
  [ROLES.HR_MANAGER]: [
    ...pick(['organizations', 'branches', 'departments'], ['view']),
    ...pick(['employees'], ['view', 'create', 'edit', 'export']),
    ...pick(['attendance', 'leave'], ['view', 'create', 'edit', 'approve', 'export']),
    ...pick(['users'], ['view', 'create']),
    ...pick(['reports'], ['view', 'export']),
  ],
  [ROLES.IT_ASSET_MANAGER]: [
    ...pick(['organizations', 'branches', 'departments'], ['view']),
    ...pick(['assets', 'it_support'], ['view', 'create', 'edit', 'approve', 'export', 'manage']),
    ...pick(['workplace'], ['view', 'create', 'edit']),
    ...pick(['reports'], ['view', 'export']),
  ],
  [ROLES.DEPARTMENT_MANAGER]: [
    ...pick(['departments', 'employees'], ['view']),
    ...pick(['attendance', 'leave'], ['view', 'approve', 'export']),
    ...pick(['assets', 'it_support'], ['view', 'create']),
    ...pick(['reports'], ['view']),
  ],
  [ROLES.EMPLOYEE]: [
    ...pick(['attendance', 'leave'], ['view', 'create']),
    ...pick(['assets', 'it_support'], ['view', 'create']),
  ],
  [ROLES.AUDITOR]: [
    ...pick(
      ['organizations', 'branches', 'departments', 'employees', 'attendance', 'leave', 'assets', 'it_support', 'workplace', 'reports', 'users', 'roles', 'audit_logs'],
      ['view', 'export']
    ),
  ],
};

export const DEFAULT_ROLE_PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: PERMISSION_DEFINITIONS.map((p) => p.key),
  [ROLES.ORGANIZATION_OWNER]: [
    'orgs:read', 'orgs:update',
    'locations:read', 'locations:manage',
    'departments:read', 'departments:manage',
    'users:read', 'users:create', 'users:update', 'users:delete', 'users:invite',
    'roles:read', 'roles:assign',
    'people:read', 'people:write', 'leaves:approve',
    'assets:read', 'assets:write', 'maintenance:manage',
    'intelligence:read', 'reports:read', 'audit:read', 'settings:manage',
  ],
  [ROLES.ORGANIZATION_ADMIN]: [
    'orgs:read', 'orgs:update',
    'locations:read', 'locations:manage',
    'departments:read', 'departments:manage',
    'users:read', 'users:create', 'users:update', 'users:invite',
    'roles:read', 'roles:assign',
    'people:read', 'people:write', 'leaves:approve',
    'assets:read', 'assets:write', 'maintenance:manage',
    'intelligence:read', 'reports:read', 'audit:read', 'settings:manage',
  ],
  [ROLES.HR_MANAGER]: [
    'orgs:read', 'locations:read', 'departments:read',
    'users:read', 'users:invite',
    'people:read', 'people:write', 'leaves:approve',
    'intelligence:read', 'reports:read', 'self:service',
  ],
  [ROLES.IT_ASSET_MANAGER]: [
    'orgs:read', 'locations:read', 'departments:read',
    'assets:read', 'assets:write', 'maintenance:manage',
    'intelligence:read', 'reports:read', 'self:service',
  ],
  [ROLES.DEPARTMENT_MANAGER]: [
    'orgs:read', 'locations:read', 'departments:read',
    'people:read', 'leaves:approve', 'assets:read',
    'intelligence:read', 'reports:read', 'self:service',
  ],
  [ROLES.EMPLOYEE]: ['orgs:read', 'self:service'],
  [ROLES.AUDITOR]: [
    'orgs:read', 'locations:read', 'departments:read',
    'users:read', 'roles:read', 'people:read', 'assets:read',
    'intelligence:read', 'reports:read', 'audit:read',
  ],
};
