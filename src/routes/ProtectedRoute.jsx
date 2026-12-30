import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isRoleAllowed, hasPermission } from '../config/permissions';
import ForcePasswordChange from '../components/auth/ForcePasswordChange';

/**
 * Route Protection Guard (UX Layer)
 * ---------------------------------------------------------------------------
 * Every protected Express API route ALSO validates the signed HTTP-only
 * session cookie, CSRF token, organizationId (tenant scope), and RBAC.
 */
export default function ProtectedRoute({
  children,
  allowedRoles = [],
  requiredPermission = null,
}) {
  const { isAuthenticated, initializing, role, user, isBackendSession } = useAuth();
  const location = useLocation();

  if (initializing) {
    return (
      <div className="min-h-screen ivory-surface-bg flex flex-col items-center justify-center gap-3 text-ink-secondary">
        <Loader2 className="w-6 h-6 animate-spin text-brand-600" />
        <p className="text-xs font-medium">Verifying secure session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  // Enforce initial password change on real backend accounts flagged mustChangePassword
  if (isBackendSession && user?.mustChangePassword) {
    return <ForcePasswordChange />;
  }

  if (allowedRoles.length > 0 && !isRoleAllowed(role, allowedRoles)) {
    return (
      <Navigate
        to="/access-denied"
        state={{
          attemptedPath: location.pathname,
          requiredRoles: allowedRoles,
        }}
        replace
      />
    );
  }

  if (requiredPermission && !hasPermission(role, requiredPermission)) {
    return (
      <Navigate
        to="/access-denied"
        state={{
          attemptedPath: location.pathname,
          requiredPermission,
        }}
        replace
      />
    );
  }

  return children;
}
