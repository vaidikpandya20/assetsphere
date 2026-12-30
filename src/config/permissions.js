/**
 * Centralized Permissions Matrix
 * ---------------------------------------------------------------------------
 * Maps each RBAC role to explicit fine-grained permissions.
 *
 * IMPORTANT:
 * Always enforce equivalent checks server-side in Express middleware using
 * authenticated user claims + tenantId isolation on every PostgreSQL query.
 */

import { ROLES, normalizeRoleCode } from './roles';

export const PERMISSIONS = {
  PLATFORM_MANAGE: 'platform:manage',
  TENANTS_VIEW_ALL: 'tenants:view_all',
  ORG_MANAGE: 'org:manage',
  BRANCHES_MANAGE: 'branches:manage',
  USERS_INVITE: 'users:invite',
  ROLES_ASSIGN: 'roles:assign',
  PEOPLE_READ: 'people:read',
  PEOPLE_WRITE: 'people:write',
  LEAVES_APPROVE: 'leaves:approve',
  ASSETS_READ: 'assets:read',
  ASSETS_WRITE: 'assets:write',
  MAINTENANCE_MANAGE: 'maintenance:manage',
  INTELLIGENCE_READ: 'intelligence:read',
  AUTOMATION_MANAGE: 'automation:manage',
  REPORTS_READ: 'reports:read',
  AUDIT_READ: 'audit:read',
  SELF_SERVICE: 'self:service',
  SETTINGS_MANAGE: 'settings:manage',
};

export const ROLE_PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: [
    PERMISSIONS.PLATFORM_MANAGE,
    PERMISSIONS.TENANTS_VIEW_ALL,
    PERMISSIONS.ORG_MANAGE,
    PERMISSIONS.BRANCHES_MANAGE,
    PERMISSIONS.USERS_INVITE,
    PERMISSIONS.ROLES_ASSIGN,
    PERMISSIONS.PEOPLE_READ,
    PERMISSIONS.PEOPLE_WRITE,
    PERMISSIONS.LEAVES_APPROVE,
    PERMISSIONS.ASSETS_READ,
    PERMISSIONS.ASSETS_WRITE,
    PERMISSIONS.MAINTENANCE_MANAGE,
    PERMISSIONS.INTELLIGENCE_READ,
    PERMISSIONS.AUTOMATION_MANAGE,
    PERMISSIONS.REPORTS_READ,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.SETTINGS_MANAGE,
  ],
  [ROLES.ORG_OWNER]: [
    PERMISSIONS.ORG_MANAGE,
    PERMISSIONS.BRANCHES_MANAGE,
    PERMISSIONS.USERS_INVITE,
    PERMISSIONS.ROLES_ASSIGN,
    PERMISSIONS.PEOPLE_READ,
    PERMISSIONS.PEOPLE_WRITE,
    PERMISSIONS.LEAVES_APPROVE,
    PERMISSIONS.ASSETS_READ,
    PERMISSIONS.ASSETS_WRITE,
    PERMISSIONS.MAINTENANCE_MANAGE,
    PERMISSIONS.INTELLIGENCE_READ,
    PERMISSIONS.AUTOMATION_MANAGE,
    PERMISSIONS.REPORTS_READ,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.SETTINGS_MANAGE,
  ],
  [ROLES.ORG_ADMIN]: [
    PERMISSIONS.ORG_MANAGE,
    PERMISSIONS.BRANCHES_MANAGE,
    PERMISSIONS.USERS_INVITE,
    PERMISSIONS.ROLES_ASSIGN,
    PERMISSIONS.PEOPLE_READ,
    PERMISSIONS.PEOPLE_WRITE,
    PERMISSIONS.LEAVES_APPROVE,
    PERMISSIONS.ASSETS_READ,
    PERMISSIONS.ASSETS_WRITE,
    PERMISSIONS.MAINTENANCE_MANAGE,
    PERMISSIONS.INTELLIGENCE_READ,
    PERMISSIONS.AUTOMATION_MANAGE,
    PERMISSIONS.REPORTS_READ,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.SETTINGS_MANAGE,
  ],
  [ROLES.HR_MANAGER]: [
    PERMISSIONS.USERS_INVITE,
    PERMISSIONS.PEOPLE_READ,
    PERMISSIONS.PEOPLE_WRITE,
    PERMISSIONS.LEAVES_APPROVE,
    PERMISSIONS.INTELLIGENCE_READ,
    PERMISSIONS.REPORTS_READ,
    PERMISSIONS.SELF_SERVICE,
  ],
  [ROLES.IT_MANAGER]: [
    PERMISSIONS.ASSETS_READ,
    PERMISSIONS.ASSETS_WRITE,
    PERMISSIONS.MAINTENANCE_MANAGE,
    PERMISSIONS.INTELLIGENCE_READ,
    PERMISSIONS.AUTOMATION_MANAGE,
    PERMISSIONS.REPORTS_READ,
    PERMISSIONS.SELF_SERVICE,
  ],
  [ROLES.DEPT_MANAGER]: [
    PERMISSIONS.PEOPLE_READ,
    PERMISSIONS.LEAVES_APPROVE,
    PERMISSIONS.ASSETS_READ,
    PERMISSIONS.INTELLIGENCE_READ,
    PERMISSIONS.REPORTS_READ,
    PERMISSIONS.SELF_SERVICE,
  ],
  [ROLES.EMPLOYEE]: [
    PERMISSIONS.SELF_SERVICE,
  ],
  [ROLES.AUDITOR]: [
    PERMISSIONS.PEOPLE_READ,
    PERMISSIONS.ASSETS_READ,
    PERMISSIONS.INTELLIGENCE_READ,
    PERMISSIONS.REPORTS_READ,
    PERMISSIONS.AUDIT_READ,
  ],
};

export function hasPermission(roleId, permission) {
  if (!permission) return true;
  const normalized = normalizeRoleCode(roleId);
  if (normalized === ROLES.SUPER_ADMIN) return true;
  const granted = ROLE_PERMISSIONS[normalized] || [];
  return granted.includes(permission);
}

export function hasAnyPermission(roleId, permissions = []) {
  if (!permissions.length) return true;
  return permissions.some((perm) => hasPermission(roleId, perm));
}

export function isRoleAllowed(roleId, allowedRoles = []) {
  if (!allowedRoles.length) return true;
  const normalized = normalizeRoleCode(roleId);
  return allowedRoles.map(normalizeRoleCode).includes(normalized);
}
