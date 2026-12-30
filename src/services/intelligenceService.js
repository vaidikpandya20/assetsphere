import { apiRequest } from './apiClient';

export const intelligenceService = {
  getGraph: (organizationId = '') =>
    apiRequest(
      `/intelligence/graph${organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : ''}`
    ),
};
