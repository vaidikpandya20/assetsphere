import { useMemo } from 'react';
import { getDashboardSnapshot } from '../services/dashboardService';

export function useDashboardData(organizationId) {
  return useMemo(() => getDashboardSnapshot(organizationId), [organizationId]);
}
