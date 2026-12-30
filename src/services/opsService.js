import { apiRequest } from './apiClient';

function qs(params = {}) {
  const clean = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') clean[k] = String(v);
  }
  const s = new URLSearchParams(clean).toString();
  return s ? `?${s}` : '';
}

export const opsService = {
  getHealth: () => apiRequest('/health'),
  getSummary: (organizationId = '') => apiRequest(`/ops/summary${qs({ organizationId })}`),

  // Employees
  listEmployees: (params = {}) => apiRequest(`/ops/employees${qs(params)}`),
  createEmployee: (payload) => apiRequest('/ops/employees', { method: 'POST', body: payload }),
  updateEmployee: (id, payload) =>
    apiRequest(`/ops/employees/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  deleteEmployee: (id) =>
    apiRequest(`/ops/employees/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Assets
  listAssets: (params = {}) => apiRequest(`/ops/assets${qs(params)}`),
  createAsset: (payload) => apiRequest('/ops/assets', { method: 'POST', body: payload }),
  updateAsset: (id, payload) =>
    apiRequest(`/ops/assets/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  deleteAsset: (id) =>
    apiRequest(`/ops/assets/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Asset Allocations
  listAllocations: (params = {}) => apiRequest(`/ops/allocations${qs(params)}`),
  allocateAsset: (payload) => apiRequest('/ops/allocations', { method: 'POST', body: payload }),
  returnAsset: (id) =>
    apiRequest(`/ops/allocations/${encodeURIComponent(id)}/return`, { method: 'POST' }),

  // Attendance
  listAttendance: (params = {}) => apiRequest(`/ops/attendance${qs(params)}`),
  checkIn: (payload = {}) => apiRequest('/ops/attendance', { method: 'POST', body: payload }),
  checkOut: (id) =>
    apiRequest(`/ops/attendance/${encodeURIComponent(id)}/checkout`, { method: 'POST' }),

  // Leaves
  listLeaves: (params = {}) => apiRequest(`/ops/leaves${qs(params)}`),
  applyLeave: (payload) => apiRequest('/ops/leaves', { method: 'POST', body: payload }),
  decideLeave: (id, payload) =>
    apiRequest(`/ops/leaves/${encodeURIComponent(id)}/decision`, { method: 'PATCH', body: payload }),

  // Maintenance
  listMaintenance: (params = {}) => apiRequest(`/ops/maintenance${qs(params)}`),
  createMaintenance: (payload) => apiRequest('/ops/maintenance', { method: 'POST', body: payload }),
  updateMaintenance: (id, payload) =>
    apiRequest(`/ops/maintenance/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),

  // IT Support Tickets
  listTickets: (params = {}) => apiRequest(`/ops/support-tickets${qs(params)}`),
  createTicket: (payload) => apiRequest('/ops/support-tickets', { method: 'POST', body: payload }),
  updateTicket: (id, payload) =>
    apiRequest(`/ops/support-tickets/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),

  // Tasks
  listTasks: (params = {}) => apiRequest(`/ops/tasks${qs(params)}`),
  createTask: (payload) => apiRequest('/ops/tasks', { method: 'POST', body: payload }),
  updateTask: (id, payload) =>
    apiRequest(`/ops/tasks/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),

  // Notifications
  listNotifications: () => apiRequest('/ops/notifications'),
  markNotificationRead: (id) =>
    apiRequest(`/ops/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () =>
    apiRequest('/ops/notifications/read-all', { method: 'POST' }),

  // Subscriptions
  listSubscriptions: (organizationId = '') =>
    apiRequest(`/ops/subscriptions${qs({ organizationId })}`),
  updateSubscription: (organizationId, payload) =>
    apiRequest(`/ops/subscriptions/${encodeURIComponent(organizationId)}`, {
      method: 'PUT',
      body: payload,
    }),

  // Org structure (reuse existing endpoints)
  listLocations: () => apiRequest('/organizations/all/locations'),
  createLocation: (payload) =>
    apiRequest('/organizations/all/locations', { method: 'POST', body: payload }),
  deleteLocation: (id) =>
    apiRequest(`/organizations/all/locations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listDepartments: () => apiRequest('/organizations/all/departments'),
  createDepartment: (payload) =>
    apiRequest('/organizations/all/departments', { method: 'POST', body: payload }),
  deleteDepartment: (id) =>
    apiRequest(`/organizations/all/departments/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listUsers: () => apiRequest('/users'),
  listInvitations: () => apiRequest('/invitations'),
  createInvitation: (payload) => apiRequest('/invitations', { method: 'POST', body: payload }),
  revokeInvitation: (id) =>
    apiRequest(`/invitations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listAuditLogs: (params = {}) => apiRequest(`/super-admin/audit-logs${qs(params)}`),
};
