import { Link } from 'react-router-dom';
import {
  Building2,
  MapPin,
  Users,
  Laptop,
  ShieldCheck,
  UserPlus,
  ClipboardCheck,
  Eye,
  ArrowRight,
  Layers,
} from 'lucide-react';
import Dashboard from './Dashboard';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { useOrganization } from '../context/OrganizationContext';
import { useAuth } from '../context/AuthContext';
import { ROLES, getRoleMeta } from '../config/roles';
import { ROLE_PERMISSIONS } from '../config/permissions';
import { listInvitationsByOrg } from '../services/invitationService';

const ROLE_HIGHLIGHTS = {
  [ROLES.SUPER_ADMIN]: {
    eyebrow: 'Platform Governance',
    summary: 'Cross-tenant platform oversight across all registered organizations, plans, and security posture.',
    icon: Layers,
  },
  [ROLES.ORG_OWNER]: {
    eyebrow: 'Executive Ownership',
    summary: 'Complete tenant authority over branches, organization administrators, assets, policies, and audits.',
    icon: ShieldCheck,
  },
  [ROLES.ORG_ADMIN]: {
    eyebrow: 'Workspace Administration',
    summary: 'Manage employees, branch locations, locked-role invitations, IT resources, and daily approvals.',
    icon: Building2,
  },
  [ROLES.HR_MANAGER]: {
    eyebrow: 'People Operations',
    summary: 'Oversee employee onboarding, attendance trends, shift readiness, and leave approval queues.',
    icon: Users,
  },
  [ROLES.IT_MANAGER]: {
    eyebrow: 'IT & Asset Lifecycle',
    summary: 'Track hardware allocations, warranty lifecycles, spare buffers, and maintenance SLA adherence.',
    icon: Laptop,
  },
  [ROLES.DEPT_MANAGER]: {
    eyebrow: 'Department Leadership',
    summary: 'Monitor your department headcount, attendance health, asset readiness, and pending approvals.',
    icon: ClipboardCheck,
  },
  [ROLES.EMPLOYEE]: {
    eyebrow: 'Self-Service Portal',
    summary: 'View your assigned IT assets, submit leave requests, log maintenance tickets, and track status.',
    icon: Users,
  },
  [ROLES.AUDITOR]: {
    eyebrow: 'Read-Only Compliance View',
    summary: 'Inspect tenant governance, asset custody trails, permission matrices, and audit reports (no write access).',
    icon: Eye,
  },
};

export default function RoleDashboard({ expectedRole }) {
  const { user, can } = useAuth();
  const { organizations, activeOrganization, activeStructure } = useOrganization();

  const meta = getRoleMeta(expectedRole);
  const highlight = ROLE_HIGHLIGHTS[expectedRole] || ROLE_HIGHLIGHTS[ROLES.ORG_OWNER];
  const HighlightIcon = highlight.icon;
  const permissionCount = (ROLE_PERMISSIONS[expectedRole] || []).length;
  const pendingInvites = listInvitationsByOrg(activeOrganization.id).filter(
    (i) => i.status === 'pending'
  ).length;

  // Compact role-focused self-service view for Employees
  if (expectedRole === ROLES.EMPLOYEE) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] p-6">
          <Badge variant="neutral" size="xs" dot className="mb-2">
            {highlight.eyebrow}
          </Badge>
          <h1 className="font-editorial text-2xl sm:text-[30px] font-semibold text-ink tracking-tight">
            Welcome, {user?.name?.split(' ')[0] || 'Team Member'}
          </h1>
          <p className="text-sm text-ink-muted mt-1 max-w-2xl">{highlight.summary}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] p-5">
            <Laptop className="w-5 h-5 text-brand-600 mb-3" />
            <p className="text-xs font-medium text-ink-muted">Assigned IT Assets</p>
            <p className="font-display text-2xl font-bold text-ink tabular-nums mt-1">3</p>
            <p className="text-xs text-ink-muted mt-1">MacBook Pro 14&quot;, Dell 27&quot;, YubiKey 5</p>
          </div>
          <div className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] p-5">
            <ClipboardCheck className="w-5 h-5 text-success-600 mb-3" />
            <p className="text-xs font-medium text-ink-muted">Leave Balance</p>
            <p className="font-display text-2xl font-bold text-ink tabular-nums mt-1">11 days</p>
            <p className="text-xs text-ink-muted mt-1">8 annual · 3 wellness remaining</p>
          </div>
          <div className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] p-5">
            <Building2 className="w-5 h-5 text-accent-500 mb-3" />
            <p className="text-xs font-medium text-ink-muted">Home Branch</p>
            <p className="font-display text-lg font-bold text-ink mt-1">
              {activeStructure.branches[0]?.name}
            </p>
            <p className="text-xs text-ink-muted mt-1">{activeStructure.locations[0]?.name}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] p-5">
          <h2 className="text-sm font-semibold text-ink mb-3">My Organization Profile</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-surface-subtle border border-border p-3">
              <span className="text-ink-muted">Organization</span>
              <p className="font-semibold text-ink mt-0.5">{activeOrganization.name}</p>
            </div>
            <div className="rounded-xl bg-surface-subtle border border-border p-3">
              <span className="text-ink-muted">Department</span>
              <p className="font-semibold text-ink mt-0.5">{user?.department || 'Engineering'}</p>
            </div>
            <div className="rounded-xl bg-surface-subtle border border-border p-3">
              <span className="text-ink-muted">Role</span>
              <p className="font-semibold text-ink mt-0.5">{meta.label}</p>
            </div>
            <div className="rounded-xl bg-surface-subtle border border-border p-3">
              <span className="text-ink-muted">Permissions</span>
              <p className="font-semibold text-ink mt-0.5">Self-service only</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Role Context & Multi-Tenant Identity Strip */}
      <div className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200 flex items-center justify-center shrink-0">
            <HighlightIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={meta.badgeVariant} size="xs" dot>
                {meta.label}
              </Badge>
              <span className="text-[11px] font-mono text-ink-muted">
                {activeStructure.tenantCode}
              </span>
              <span className="text-[11px] text-ink-muted">
                · {permissionCount} granted permissions
              </span>
            </div>
            <p className="text-xs sm:text-[13px] text-ink-secondary mt-1 leading-relaxed">
              {highlight.summary}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {expectedRole === ROLES.SUPER_ADMIN && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary bg-surface-subtle border border-border rounded-xl px-3 py-1.5">
              <Building2 className="w-3.5 h-3.5 text-brand-600" />
              {organizations.length} active tenants
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary bg-surface-subtle border border-border rounded-xl px-3 py-1.5">
            <MapPin className="w-3.5 h-3.5 text-accent-500" />
            {activeStructure.branches.length} branches · {activeStructure.departments.length} depts
          </span>
          {can('users:invite') && (
            <Link to="/invitations">
              <Button variant="subtle" size="sm">
                <UserPlus className="w-3.5 h-3.5" />
                Invitations ({pendingInvites})
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Super Admin Multi-Tenant Directory Strip */}
      {expectedRole === ROLES.SUPER_ADMIN && (
        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] p-5">
          <div className="flex items-center justify-between mb-3.5">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">
                Tenant Organizations Overview
              </h2>
              <p className="text-xs text-ink-muted">
                Independent tenant identities with isolated branches, users, and records
              </p>
            </div>
            <Badge variant="dark" size="xs">
              Platform Scope
            </Badge>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {organizations.map((org) => (
              <div
                key={org.id}
                className={`rounded-xl border p-3.5 ${
                  org.id === activeOrganization.id
                    ? 'bg-brand-50/70 border-brand-300'
                    : 'bg-surface-subtle/60 border-border'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-ink truncate">{org.name}</span>
                  <Badge variant={org.plan === 'Enterprise' ? 'green' : 'accent'} size="xs">
                    {org.plan}
                  </Badge>
                </div>
                <p className="text-[11.5px] text-ink-muted mt-1">
                  {org.region} · {org.employees} employees
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Flagship Executive Operations Dashboard */}
      <Dashboard />
    </div>
  );
}
