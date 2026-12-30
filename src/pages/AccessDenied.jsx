import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldOff, ArrowLeft, LogIn } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { useAuth } from '../context/AuthContext';
import { getRoleMeta } from '../config/roles';

export default function AccessDenied() {
  const { isAuthenticated, role, dashboardPath } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const roleMeta = role ? getRoleMeta(role) : null;
  const requiredRoles = location.state?.requiredRoles || [];
  const attemptedPath = location.state?.attemptedPath;

  return (
    <AuthLayout>
      <div className="text-center py-2">
        <div className="w-14 h-14 rounded-2xl bg-danger-50 text-danger-600 ring-1 ring-inset ring-danger-100 flex items-center justify-center mx-auto mb-4">
          <ShieldOff className="w-7 h-7" />
        </div>

        <Badge variant="rose" size="xs" dot className="mb-3">
          403 · Unauthorized
        </Badge>

        <h1 className="font-editorial text-[26px] font-semibold text-ink tracking-tight">
          Access denied
        </h1>
        <p className="text-sm text-ink-muted mt-2 leading-relaxed">
          Your current role does not have permission to view this workspace route. Contact your
          organization administrator if you need updated access.
        </p>

        {(roleMeta || attemptedPath) && (
          <div className="mt-5 rounded-2xl bg-surface-subtle border border-border p-4 text-left space-y-2 text-xs">
            {roleMeta && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">Signed-in Role</span>
                <Badge variant={roleMeta.badgeVariant} size="xs">
                  {roleMeta.label}
                </Badge>
              </div>
            )}
            {attemptedPath && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">Requested Route</span>
                <code className="text-[11px] font-mono text-ink bg-white px-2 py-0.5 rounded border border-border">
                  {attemptedPath}
                </code>
              </div>
            )}
            {requiredRoles.length > 0 && (
              <div className="pt-1.5 border-t border-border/70">
                <span className="text-ink-muted block mb-1">Allowed Roles</span>
                <div className="flex flex-wrap gap-1.5">
                  {requiredRoles.map((r) => (
                    <Badge key={r} variant="neutral" size="xs">
                      {getRoleMeta(r).shortLabel}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-col sm:flex-row gap-2.5 justify-center">
          {isAuthenticated ? (
            <Button onClick={() => navigate(dashboardPath)} className="w-full sm:w-auto">
              <ArrowLeft className="w-4 h-4" />
              Return to My Dashboard
            </Button>
          ) : (
            <Link to="/login" className="w-full sm:w-auto">
              <Button className="w-full">
                <LogIn className="w-4 h-4" />
                Sign In
              </Button>
            </Link>
          )}
          <Link
            to={requiredRoles.includes('SUPER_ADMIN') ? '/super-admin/login' : '/login'}
            className="w-full sm:w-auto"
          >
            <Button variant="secondary" className="w-full">
              {requiredRoles.includes('SUPER_ADMIN') ? 'Super Admin Login' : 'Switch Account'}
            </Button>
          </Link>
        </div>

        <p className="text-[11px] text-ink-muted mt-4 leading-relaxed">
          Note: Frontend route protection enhances UX. Production deployments enforce RBAC and
          tenant isolation on every Express + PostgreSQL API request.
        </p>
      </div>
    </AuthLayout>
  );
}
