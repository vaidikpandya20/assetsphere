import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Building2, ShieldCheck, ArrowRight, MailCheck } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { getRoleMeta, getDashboardPathForRole } from '../config/roles';
import { useAuth } from '../context/AuthContext';

export default function RegistrationSuccess() {
  const location = useLocation();
  const navigate = useNavigate();
  const { loginDemo } = useAuth();

  const result = location.state?.result;
  const isOrgCreation = result?.type !== 'invitation_accepted';
  const roleMeta = getRoleMeta(result?.user?.role || 'org_owner');

  const handleOpenDashboard = async () => {
    const role = result?.user?.role || 'org_owner';
    await loginDemo({
      email: result?.user?.email,
      name: result?.user?.fullName,
      role,
      organizationId: result?.organization?.id?.startsWith('org-custom')
        ? 'org-meridian'
        : result?.organization?.id || 'org-meridian',
      mode: 'post-registration',
    });
    navigate(getDashboardPathForRole(role), { replace: true });
  };

  return (
    <AuthLayout>
      <div className="text-center">
        <div className="w-14 h-14 rounded-2xl bg-success-50 text-success-600 ring-1 ring-inset ring-success-100 flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-7 h-7" />
        </div>

        <Badge variant="green" size="xs" dot className="mb-3">
          {isOrgCreation ? 'Organization Submitted' : 'Invitation Accepted'}
        </Badge>

        <h1 className="font-editorial text-[26px] font-semibold text-ink tracking-tight">
          {isOrgCreation
            ? 'Your workspace is ready to verify'
            : 'Welcome to the organization'}
        </h1>
        <p className="text-sm text-ink-muted mt-2 leading-relaxed">
          {result
            ? isOrgCreation
              ? `${result.organization.name} has been registered in sandbox mode. Complete email verification before production sign-in.`
              : `You joined ${result.organization.name} with the role assigned by your organization administrator.`
            : 'Your registration request has been recorded. Verify your email or sign in to continue.'}
        </p>

        {result && (
          <div className="mt-5 rounded-2xl bg-surface-subtle border border-border p-4 text-left space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-ink-muted">
                <Building2 className="w-3.5 h-3.5" />
                Organization
              </span>
              <span className="font-semibold text-ink">{result.organization.name}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted">Account</span>
              <span className="font-medium text-ink truncate">{result.user.email}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-ink-muted">
                <ShieldCheck className="w-3.5 h-3.5" />
                Assigned Role
              </span>
              <Badge variant={roleMeta.badgeVariant} size="xs">
                {roleMeta.label}
              </Badge>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {isOrgCreation ? (
            <>
              <Button
                size="lg"
                className="w-full"
                onClick={() =>
                  navigate('/verify-email', {
                    state: { email: result?.user?.email },
                  })
                }
              >
                <MailCheck className="w-4 h-4" />
                Verify Email Address
              </Button>
              <Button variant="secondary" size="md" className="w-full" onClick={handleOpenDashboard}>
                Open Sandbox {roleMeta.shortLabel} Dashboard
                <ArrowRight className="w-4 h-4" />
              </Button>
            </>
          ) : (
            <Button size="lg" className="w-full" onClick={handleOpenDashboard}>
              Go to {roleMeta.label} Dashboard
              <ArrowRight className="w-4 h-4" />
            </Button>
          )}
        </div>

        <p className="text-[11px] text-ink-muted mt-4">
          Passwords were not persisted in browser storage. Production provisioning executes via
          Express + PostgreSQL.
        </p>

        <Link
          to="/login"
          className="inline-block mt-3 text-xs font-semibold text-brand-700 hover:underline"
        >
          Back to Sign In
        </Link>
      </div>
    </AuthLayout>
  );
}
