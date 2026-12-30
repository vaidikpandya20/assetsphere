/**
 * Dashboard Data Service
 * ---------------------------------------------------------------------------
 * Abstracts data loading so components consume consistent shapes whether
 * powered by temporary demo fixtures today or PostgreSQL/Prisma APIs later.
 */

import {
  DEMO_NOTIFICATIONS,
  DEMO_ORGANIZATIONS,
  ORG_DASHBOARD_DATA,
  SEARCHABLE_SHORTCUTS,
} from '../data/demoData';

export function listOrganizations() {
  // Future: return apiRequest('/organizations');
  return DEMO_ORGANIZATIONS;
}

export function getDashboardSnapshot(organizationId) {
  // Future: return apiRequest(`/organizations/${organizationId}/dashboard`);
  return ORG_DASHBOARD_DATA[organizationId] || ORG_DASHBOARD_DATA['org-meridian'];
}

export function getNotifications() {
  // Future: return apiRequest('/notifications');
  return DEMO_NOTIFICATIONS;
}

export function searchWorkspace(query) {
  // Future: return apiRequest(`/search?q=${encodeURIComponent(query)}`);
  const q = query.trim().toLowerCase();
  if (!q) return SEARCHABLE_SHORTCUTS.slice(0, 6);
  return SEARCHABLE_SHORTCUTS.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.hint.toLowerCase().includes(q) ||
      item.type.toLowerCase().includes(q)
  );
}
