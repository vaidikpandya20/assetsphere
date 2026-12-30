import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../config/roles';
import ForcePasswordChange from '../components/auth/ForcePasswordChange';
import '../styles/superAdminTheme.css';

export default function SuperAdminProtectedRoute({ children }) {
  const { isAuthenticated, initializing, role, user, isBackendSession } = useAuth();
  const location = useLocation();

  if (initializing) {
    return (
      <div className="sa-theme min-h-screen flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[#B3263A]" />
        <p className="text-xs font-medium text-[#A5A5AA]">
          Verifying Platform Control Center clearance...
        </p>
      </div>
    );
  }

  if (!isAuthenticated || !isBackendSession) {
    return <Navigate to="/super-admin/login" state={{ from: location.pathname }} replace />;
  }

  if (role !== ROLES.SUPER_ADMIN) {
    return (
      <Navigate
        to="/access-denied"
        state={{
          attemptedPath: location.pathname,
          requiredRoles: [ROLES.SUPER_ADMIN],
        }}
        replace
      />
    );
  }

  if (user?.mustChangePassword) {
    return <ForcePasswordChange />;
  }

  return children;
}
