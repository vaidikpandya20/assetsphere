import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Building2,
  KeyRound,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
  Mail,
  Phone,
  AtSign,
} from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getDashboardPathForRole } from '../../config/roles';
import { orgInputClass, OrgField } from './orgUi';

export default function IndividualOnboarding() {
  const { user, joinOrganizationByInvite, isLoading } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');

  const handleJoin = async (e) => {
    e.preventDefault();
    setError('');
    if (inviteCode.trim().length < 4) {
      setError('Enter the organization invitation code sent to your email.');
      return;
    }
    try {
      const res = await joinOrganizationByInvite(inviteCode.trim());
      notify({
        title: `Joined ${res.organization.name}`,
        description: `Your role is now ${res.user.title}.`,
        variant: 'success',
      });
      navigate(getDashboardPathForRole(res.user.role), { replace: true });
    } catch (err) {
      setError(err?.message || 'Unable to join organization with this code.');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
      <div className="as-3d-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <Badge variant="amber" dot>
            Individual Account · No Organization Membership
          </Badge>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
            <ShieldCheck className="w-3.5 h-3.5 text-brand-600" /> Verified Personal Identity
          </span>
        </div>
        <h1 className="font-editorial text-[28px] font-semibold text-ink tracking-tight">
          Welcome, {user?.fullName || user?.name}
        </h1>
        <p className="text-sm text-ink-muted mt-1.5 max-w-2xl leading-relaxed">
          Your personal AssetSphere account is active and stored securely in MongoDB. You are not yet a member of any organization, so no organization data is displayed.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6 text-xs">
          <div className="rounded-xl bg-surface-subtle border border-border p-3.5">
            <p className="text-ink-muted inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> Email</p>
            <p className="font-semibold text-ink mt-1 truncate">{user?.email || '—'}</p>
          </div>
          <div className="rounded-xl bg-surface-subtle border border-border p-3.5">
            <p className="text-ink-muted inline-flex items-center gap-1.5"><AtSign className="w-3.5 h-3.5" /> Username</p>
            <p className="font-mono font-semibold text-brand-700 mt-1">{user?.username ? `@${user.username}` : 'Not set'}</p>
          </div>
          <div className="rounded-xl bg-surface-subtle border border-border p-3.5">
            <p className="text-ink-muted inline-flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> Mobile</p>
            <p className="font-semibold text-ink mt-1">{user?.phoneNumber || '—'}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <form onSubmit={handleJoin} className="as-3d-card as-3d-card-hover rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-ink">Join an Organization</h2>
              <p className="text-xs text-ink-muted">Use a valid administrator invitation code</p>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-xl bg-danger-50 border border-danger-100 px-3 py-2.5 flex items-start gap-2 text-xs text-danger-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}

          <OrgField label="Organization Invitation Code">
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="e.g. AS-ALPHA-4821"
              className={`${orgInputClass} font-mono uppercase`}
              required
            />
          </OrgField>

          <p className="text-[11px] text-ink-muted leading-relaxed">
            The invitation must match your email (<strong className="text-ink">{user?.email}</strong>). Your organization role is assigned strictly by the administrator.
          </p>

          <Button type="submit" className="w-full" loading={isLoading}>
            Join Organization <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        <div className="as-3d-card as-3d-card-hover rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-accent-50 text-accent-600 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-ink">Register a New Organization</h2>
                <p className="text-xs text-ink-muted">Set up an independent multi-tenant workspace</p>
              </div>
            </div>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Need a dedicated workspace for your company with branches, departments, HR, IT assets, and the Organizational Ripple Engine? Start organization onboarding here.
            </p>
          </div>
          <Link to="/register/organization" className="block">
            <Button variant="secondary" className="w-full">
              <User className="w-4 h-4" /> Create Organization Workspace
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
