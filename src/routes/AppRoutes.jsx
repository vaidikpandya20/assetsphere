import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Login from '../pages/Login';
import Register from '../pages/Register';
import RegisterIndividual from '../pages/RegisterIndividual';
import ForgotPassword from '../pages/ForgotPassword';
import VerifyEmail from '../pages/VerifyEmail';
import AcceptInvitation from '../pages/AcceptInvitation';
import RegistrationSuccess from '../pages/RegistrationSuccess';
import AccessDenied from '../pages/AccessDenied';
import Invitations from '../pages/Invitations';
import NotificationsPage from '../pages/NotificationsPage';
import ComingSoon from '../pages/ComingSoon';
import IndividualOnboarding from '../pages/dashboards/IndividualOnboarding';
import OwnerDashboard from '../pages/dashboards/OwnerDashboard';
import OrgAdminDashboard from '../pages/dashboards/OrgAdminDashboard';
import HrDashboard from '../pages/dashboards/HrDashboard';
import ItAssetsDashboard from '../pages/dashboards/ItAssetsDashboard';
import DeptManagerDashboard from '../pages/dashboards/DeptManagerDashboard';
import EmployeeDashboard from '../pages/dashboards/EmployeeDashboard';
import AuditorDashboard from '../pages/dashboards/AuditorDashboard';
import AppShell from '../components/layout/AppShell';
import ProtectedRoute from './ProtectedRoute';
import SuperAdminProtectedRoute from './SuperAdminProtectedRoute';
import SuperAdminLogin from '../pages/super-admin/SuperAdminLogin';
import SuperAdminShell from '../pages/super-admin/SuperAdminShell';
import DatabaseCenterPage from '../pages/super-admin/DatabaseCenterPage';
import BackupsPage from '../pages/super-admin/BackupsPage';
import AccessControlPage from '../pages/super-admin/AccessControlPage';
import {
  PortalAuditLogsPage,
  PortalDashboardPage,
  PortalOrganizationsPage,
  PortalSecurityPage,
  PortalSettingsPage,
  PortalUsersPage,
} from '../pages/super-admin/PortalPages';
import { NAV_ITEMS } from './navConfig';
import { ROLES, getDashboardPathForRole } from '../config/roles';
import { PERMISSIONS } from '../config/permissions';
import { useAuth } from '../context/AuthContext';

const DigitalTwinPage = lazy(() => import('../pages/intelligence/DigitalTwinPage'));
const RelationshipGraphPage = lazy(() => import('../pages/intelligence/RelationshipGraphPage'));

const COMING_SOON_MODULES = NAV_ITEMS.filter(
  (item) => !item.available && !['notifications', 'digital-twin', 'graph'].includes(item.id)
);

function LazyFallback({ dark = false }) {
  return (
    <div className={`py-16 text-center text-xs ${dark ? 'text-[#A5A5AA]' : 'text-ink-muted'}`}>
      Loading 3D intelligence module...
    </div>
  );
}

function SmartDashboardRedirect() {
  const { isAuthenticated, role, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  // Inside the User Portal, NEVER bounce a Super Admin back to /super-admin/dashboard
  if (user?.isSuperAdmin) return <Navigate to="/app/dashboard" replace />;
  if (!user?.organizationId) {
    return <Navigate to="/individual/dashboard" replace />;
  }
  return <Navigate to={getDashboardPathForRole(role)} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public Common Auth Routes (All 8 roles sign in here) */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/register/organization" element={<Register />} />
      <Route path="/register/individual" element={<RegisterIndividual />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/accept-invitation" element={<AcceptInvitation />} />
      <Route path="/registration-success" element={<RegistrationSuccess />} />
      <Route path="/access-denied" element={<AccessDenied />} />

      {/* ================================================================
          SEPARATE SUPER ADMIN PORTAL (OBSIDIAN + CRIMSON THEME)
          ================================================================ */}
      <Route path="/super-admin/login" element={<SuperAdminLogin />} />
      <Route
        path="/super-admin"
        element={
          <SuperAdminProtectedRoute>
            <SuperAdminShell />
          </SuperAdminProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="dashboard" element={<PortalDashboardPage mode="dashboard" />} />
        <Route path="organizations" element={<PortalOrganizationsPage />} />
        <Route path="users" element={<PortalUsersPage />} />
        <Route path="roles" element={<AccessControlPage />} />
        <Route path="database" element={<DatabaseCenterPage />} />
        <Route path="backups" element={<BackupsPage />} />
        <Route path="analytics" element={<PortalDashboardPage mode="analytics" />} />
        <Route path="security" element={<PortalSecurityPage />} />
        <Route path="audit-logs" element={<PortalAuditLogsPage />} />
        <Route
          path="digital-twin"
          element={
            <Suspense fallback={<LazyFallback dark />}>
              <DigitalTwinPage theme="dark" />
            </Suspense>
          }
        />
        <Route path="settings" element={<PortalSettingsPage />} />
      </Route>

      {/* Smart role-based dashboard redirect */}
      <Route path="/dashboard" element={<SmartDashboardRedirect />} />

      {/* Backwards-compatible legacy aliases */}
      <Route path="/admin/dashboard" element={<Navigate to="/organization-admin/dashboard" replace />} />
      <Route path="/it/dashboard" element={<Navigate to="/it-assets/dashboard" replace />} />
      <Route path="/manager/dashboard" element={<Navigate to="/department-manager/dashboard" replace />} />

      {/* ================================================================
          SEVEN DISTINCT ORGANIZATION DASHBOARDS (BOTANICAL IVORY THEME)
          ================================================================ */}
      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route
          path="/owner/dashboard"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ORG_OWNER, ROLES.SUPER_ADMIN]}>
              <OwnerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/organization-admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ORG_ADMIN, ROLES.ORG_OWNER, ROLES.SUPER_ADMIN]}>
              <OrgAdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hr/dashboard"
          element={
            <ProtectedRoute allowedRoles={[ROLES.HR_MANAGER, ROLES.ORG_ADMIN, ROLES.ORG_OWNER, ROLES.SUPER_ADMIN]}>
              <HrDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/it-assets/dashboard"
          element={
            <ProtectedRoute allowedRoles={[ROLES.IT_MANAGER, ROLES.ORG_ADMIN, ROLES.ORG_OWNER, ROLES.SUPER_ADMIN]}>
              <ItAssetsDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/department-manager/dashboard"
          element={
            <ProtectedRoute allowedRoles={[ROLES.DEPT_MANAGER, ROLES.ORG_ADMIN, ROLES.ORG_OWNER, ROLES.SUPER_ADMIN]}>
              <DeptManagerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/employee/dashboard"
          element={
            <ProtectedRoute
              allowedRoles={[
                ROLES.EMPLOYEE,
                ROLES.DEPT_MANAGER,
                ROLES.HR_MANAGER,
                ROLES.IT_MANAGER,
                ROLES.ORG_ADMIN,
                ROLES.ORG_OWNER,
                ROLES.SUPER_ADMIN,
              ]}
            >
              <EmployeeDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/auditor/dashboard"
          element={
            <ProtectedRoute allowedRoles={[ROLES.AUDITOR, ROLES.ORG_OWNER, ROLES.SUPER_ADMIN]}>
              <AuditorDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/invitations"
          element={
            <ProtectedRoute requiredPermission={PERMISSIONS.USERS_INVITE}>
              <Invitations />
            </ProtectedRoute>
          }
        />
        <Route path="/individual/dashboard" element={<IndividualOnboarding />} />

        {/* Dedicated /app/* User Portal namespace (strictly separated from /super-admin/*) */}
        <Route path="/app" element={<Navigate to="/app/dashboard" replace />} />
        <Route
          path="/app/dashboard"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ORG_OWNER, ROLES.ORG_ADMIN, ROLES.SUPER_ADMIN]}>
              <OwnerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/organizations"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ORG_OWNER, ROLES.ORG_ADMIN, ROLES.SUPER_ADMIN]}>
              <OwnerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/branches"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ORG_OWNER, ROLES.ORG_ADMIN, ROLES.SUPER_ADMIN]}>
              <OrgAdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/departments"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ORG_OWNER, ROLES.ORG_ADMIN, ROLES.SUPER_ADMIN]}>
              <OrgAdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/employees"
          element={
            <ProtectedRoute allowedRoles={[ROLES.HR_MANAGER, ROLES.ORG_ADMIN, ROLES.ORG_OWNER, ROLES.SUPER_ADMIN]}>
              <HrDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/attendance"
          element={
            <ProtectedRoute allowedRoles={[ROLES.HR_MANAGER, ROLES.ORG_ADMIN, ROLES.ORG_OWNER, ROLES.SUPER_ADMIN]}>
              <HrDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/leaves"
          element={
            <ProtectedRoute allowedRoles={[ROLES.HR_MANAGER, ROLES.DEPT_MANAGER, ROLES.ORG_ADMIN, ROLES.ORG_OWNER, ROLES.SUPER_ADMIN]}>
              <HrDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/assets"
          element={
            <ProtectedRoute allowedRoles={[ROLES.IT_MANAGER, ROLES.ORG_ADMIN, ROLES.ORG_OWNER, ROLES.SUPER_ADMIN]}>
              <ItAssetsDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/maintenance"
          element={
            <ProtectedRoute allowedRoles={[ROLES.IT_MANAGER, ROLES.ORG_ADMIN, ROLES.ORG_OWNER, ROLES.SUPER_ADMIN]}>
              <ItAssetsDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/support"
          element={
            <ProtectedRoute allowedRoles={[ROLES.IT_MANAGER, ROLES.ORG_ADMIN, ROLES.ORG_OWNER, ROLES.SUPER_ADMIN]}>
              <ItAssetsDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/workplace"
          element={
            <ProtectedRoute allowedRoles={[ROLES.DEPT_MANAGER, ROLES.ORG_ADMIN, ROLES.ORG_OWNER, ROLES.SUPER_ADMIN]}>
              <DeptManagerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/reports"
          element={
            <ProtectedRoute allowedRoles={[ROLES.AUDITOR, ROLES.ORG_OWNER, ROLES.ORG_ADMIN, ROLES.SUPER_ADMIN]}>
              <AuditorDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/intelligence"
          element={
            <Suspense fallback={<LazyFallback />}>
              <DigitalTwinPage theme="botanical" />
            </Suspense>
          }
        />
        <Route
          path="/app/settings"
          element={
            <ComingSoon
              module={{
                label: 'Organization Settings',
                icon: 'Settings',
                description: 'Organization-level configuration and branding controls (platform settings remain separate under Super Admin).',
                plannedFeatures: [
                  'Organization profile & address settings',
                  'Notification routing preferences',
                  'Password & security policy controls',
                  'API webhooks & export defaults',
                ],
              }}
            />
          }
        />

        <Route
          path="/intelligence/digital-twin"
          element={
            <Suspense fallback={<LazyFallback />}>
              <DigitalTwinPage theme="botanical" />
            </Suspense>
          }
        />
        <Route
          path="/intelligence/graph"
          element={
            <Suspense fallback={<LazyFallback />}>
              <RelationshipGraphPage theme="botanical" />
            </Suspense>
          }
        />
        <Route path="/notifications" element={<NotificationsPage />} />
        {COMING_SOON_MODULES.map((mod) => (
          <Route
            key={mod.id}
            path={mod.path}
            element={
              <ProtectedRoute requiredPermission={mod.permission}>
                <ComingSoon module={mod} />
              </ProtectedRoute>
            }
          />
        ))}
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
