import { apiRequest } from './apiClient';

export const superAdminService = {
  getHealth: () => apiRequest('/health'),
  getStats: () => apiRequest('/super-admin/stats'),
  getSecurity: () => apiRequest('/super-admin/security'),
  revokeSession: (sessionId) =>
    apiRequest(`/super-admin/security/sessions/${sessionId}/revoke`, { method: 'POST' }),
  getAuditLogs: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/super-admin/audit-logs${qs ? `?${qs}` : ''}`);
  },
  getPlatformSettings: () => apiRequest('/super-admin/platform-settings'),
  savePlatformSettings: (settings) =>
    apiRequest('/super-admin/platform-settings', { method: 'PUT', body: { settings } }),

  // Organizations
  listOrganizations: () => apiRequest('/organizations'),
  createOrganization: (payload) =>
    apiRequest('/organizations', { method: 'POST', body: payload }),
  updateOrganization: (id, payload) =>
    apiRequest(`/organizations/${id}`, { method: 'PUT', body: payload }),
  deleteOrganization: (id, force = false) =>
    apiRequest(`/organizations/${id}${force ? '?force=true' : ''}`, { method: 'DELETE' }),

  // Branches & Locations
  listLocations: (organizationId = '') =>
    apiRequest(`/organizations/all/locations${organizationId ? `?organizationId=${organizationId}` : ''}`),
  createLocation: (payload) =>
    apiRequest('/organizations/all/locations', { method: 'POST', body: payload }),
  updateLocation: (id, payload) =>
    apiRequest(`/organizations/all/locations/${id}`, { method: 'PUT', body: payload }),
  deleteLocation: (id) =>
    apiRequest(`/organizations/all/locations/${id}`, { method: 'DELETE' }),

  // Departments
  listDepartments: (organizationId = '') =>
    apiRequest(`/organizations/all/departments${organizationId ? `?organizationId=${organizationId}` : ''}`),
  createDepartment: (payload) =>
    apiRequest('/organizations/all/departments', { method: 'POST', body: payload }),
  updateDepartment: (id, payload) =>
    apiRequest(`/organizations/all/departments/${id}`, { method: 'PUT', body: payload }),
  deleteDepartment: (id) =>
    apiRequest(`/organizations/all/departments/${id}`, { method: 'DELETE' }),

  // Users
  listUsers: (organizationId = '') =>
    apiRequest(`/users${organizationId ? `?organizationId=${organizationId}` : ''}`),
  createUser: (payload) => apiRequest('/users', { method: 'POST', body: payload }),
  updateUser: (id, payload) =>
    apiRequest(`/users/${id}`, { method: 'PUT', body: payload }),
  deleteUser: (id) => apiRequest(`/users/${id}`, { method: 'DELETE' }),
  resetUserPassword: (id, payload) =>
    apiRequest(`/users/${encodeURIComponent(id)}/reset-password`, {
      method: 'POST',
      body: payload,
    }),
  getUserActivity: (id, limit = 40) =>
    apiRequest(`/users/${encodeURIComponent(id)}/activity?limit=${limit}`),

  // Subscriptions
  listSubscriptions: (organizationId = '') =>
    apiRequest(`/ops/subscriptions${organizationId ? `?organizationId=${organizationId}` : ''}`),
  updateSubscription: (organizationId, payload) =>
    apiRequest(`/ops/subscriptions/${encodeURIComponent(organizationId)}`, {
      method: 'PUT',
      body: payload,
    }),

  // Roles & Permissions (Platform Access Control Center)
  listRoles: () => apiRequest('/roles'),
  getAccessCatalog: () => apiRequest('/roles/catalog'),
  listPermissions: () => apiRequest('/roles/permissions'),
  getRoleUsers: (id) => apiRequest(`/roles/${encodeURIComponent(id)}/users`),
  createRole: (payload) => apiRequest('/roles', { method: 'POST', body: payload }),
  duplicateRole: (id, payload = {}) =>
    apiRequest(`/roles/${encodeURIComponent(id)}/duplicate`, { method: 'POST', body: payload }),
  updateRole: (id, payload) =>
    apiRequest(`/roles/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  setRoleStatus: (id, status, reason = '') =>
    apiRequest(`/roles/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: { status, reason },
    }),
  deleteRole: (id) => apiRequest(`/roles/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  lookupUserAccess: (q = '') =>
    apiRequest(`/roles/user-lookup${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  getPermissionHistory: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/roles/history${qs ? `?${qs}` : ''}`);
  },

  // Invitations
  listInvitations: (organizationId = '') =>
    apiRequest(`/invitations${organizationId ? `?organizationId=${organizationId}` : ''}`),
  createInvitation: (payload) =>
    apiRequest('/invitations', { method: 'POST', body: payload }),
  resendInvitation: (id) =>
    apiRequest(`/invitations/${id}/resend`, { method: 'POST' }),
  revokeInvitation: (id) => apiRequest(`/invitations/${id}`, { method: 'DELETE' }),

  // MongoDB Database Center (Strictly SUPER_ADMIN)
  getDatabaseOverview: () => apiRequest('/database/overview'),
  listCollections: () => apiRequest('/database/collections'),
  inspectCollection: (name, { page = 1, limit = 15, search = '', organizationId = '' } = {}) => {
    const qs = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      ...(search ? { search } : {}),
      ...(organizationId ? { organizationId } : {}),
    }).toString();
    return apiRequest(`/database/collections/${encodeURIComponent(name)}/documents?${qs}`);
  },
  getDatabaseMonitoring: () => apiRequest('/database/monitoring'),
  runHealthCheck: () =>
    apiRequest('/database/maintenance/health-check', { method: 'POST' }),
  createIndex: (collection, payload) =>
    apiRequest(`/database/maintenance/collections/${encodeURIComponent(collection)}/indexes`, {
      method: 'POST',
      body: payload,
    }),
  dropIndex: (collection, indexName) =>
    apiRequest(
      `/database/maintenance/collections/${encodeURIComponent(collection)}/indexes/${encodeURIComponent(indexName)}`,
      { method: 'DELETE' }
    ),
  importData: (payload) =>
    apiRequest('/database/import', { method: 'POST', body: payload }),
  updateDocument: (collection, docId, patch, confirm = true) =>
    apiRequest(
      `/database/collections/${encodeURIComponent(collection)}/documents/${encodeURIComponent(docId)}`,
      { method: 'PUT', body: { patch, confirm } }
    ),
  deleteDocument: (collection, docId, confirm = true) =>
    apiRequest(
      `/database/collections/${encodeURIComponent(collection)}/documents/${encodeURIComponent(docId)}?confirm=${confirm ? 'true' : 'false'}`,
      { method: 'DELETE' }
    ),

  // Backup Management (Strictly SUPER_ADMIN)
  listBackups: () => apiRequest('/backups'),
  createBackup: (payload) =>
    apiRequest('/backups', { method: 'POST', body: payload }),
  restoreBackup: (id, confirm) =>
    apiRequest(`/backups/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      body: { confirm },
    }),
  deleteBackup: (id) =>
    apiRequest(`/backups/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
