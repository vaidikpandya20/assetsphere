import { createContext, useContext, useMemo, useState } from 'react';
import { listOrganizations } from '../services/dashboardService';
import { getTenantStructure } from '../config/tenantStructure';

const OrganizationContext = createContext(null);

export function OrganizationProvider({ children }) {
  const organizations = useMemo(() => listOrganizations(), []);
  const [activeOrgId, setActiveOrgId] = useState(organizations[0]?.id || 'org-meridian');

  const activeOrganization = useMemo(
    () => organizations.find((org) => org.id === activeOrgId) || organizations[0],
    [organizations, activeOrgId]
  );

  const activeStructure = useMemo(
    () => getTenantStructure(activeOrganization.id),
    [activeOrganization.id]
  );

  const value = useMemo(
    () => ({
      organizations,
      activeOrgId,
      activeOrganization,
      activeStructure,
      setActiveOrgId,
    }),
    [organizations, activeOrgId, activeOrganization, activeStructure]
  );

  return (
    <OrganizationContext.Provider value={value}>
      {children}
    </OrganizationContext.Provider>
  );
}

export function useOrganization() {
  const context = useContext(OrganizationContext);
  if (!context) {
    throw new Error('useOrganization must be used within an OrganizationProvider');
  }
  return context;
}
