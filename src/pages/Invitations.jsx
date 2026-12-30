import { useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  Copy,
  RefreshCw,
  Ban,
  Mail,
  Lock,
  CheckCircle2,
  Clock,
  X,
  AlertCircle,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import FormField, { inputClassName } from '../components/auth/FormField';
import { useAuth } from '../context/AuthContext';
import { useOrganization } from '../context/OrganizationContext';
import { useToast } from '../context/ToastContext';
import { getInvitableRoles, getRoleMeta } from '../config/roles';
import {
  buildInvitationLink,
  createInvitation,
  listInvitationsByOrg,
  resendInvitation,
  revokeInvitation,
} from '../services/invitationService';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STATUS_META = {
  pending: { variant: 'amber', label: 'Pending' },
  accepted: { variant: 'emerald', label: 'Accepted' },
  revoked: { variant: 'rose', label: 'Revoked' },
  expired: { variant: 'neutral', label: 'Expired' },
};

export default function Invitations() {
  const { user, role } = useAuth();
  const { activeOrganization, activeStructure } = useOrganization();
  const { notify } = useToast();

  const invitableRoles = useMemo(() => getInvitableRoles(role), [role]);

  const [invitations, setInvitations] = useState([]);
  const [filter, setFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [assignedRole, setAssignedRole] = useState(invitableRoles[0]?.id || 'employee');
  const [department, setDepartment] = useState(activeStructure.departments[0]?.name || '');
  const [branch, setBranch] = useState(activeStructure.branches[0]?.name || '');
  const [designation, setDesignation] = useState(activeStructure.designations[0] || '');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setInvitations(listInvitationsByOrg(activeOrganization.id));
    setDepartment(activeStructure.departments[0]?.name || '');
    setBranch(activeStructure.branches[0]?.name || '');
    setDesignation(activeStructure.designations[0] || '');
  }, [activeOrganization.id, activeStructure]);

  useEffect(() => {
    if (invitableRoles.length && !invitableRoles.some((r) => r.id === assignedRole)) {
      setAssignedRole(invitableRoles[0].id);
    }
  }, [invitableRoles, assignedRole]);

  const visible = useMemo(() => {
    if (filter === 'all') return invitations;
    return invitations.filter((inv) => inv.status === filter);
  }, [invitations, filter]);

  const counts = useMemo(
    () => ({
      pending: invitations.filter((i) => i.status === 'pending').length,
      accepted: invitations.filter((i) => i.status === 'accepted').length,
      revoked: invitations.filter((i) => i.status === 'revoked').length,
    }),
    [invitations]
  );

  const handleCreate = (e) => {
    e.preventDefault();
    setFormError('');

    if (!email.trim() || !EMAIL_PATTERN.test(email.trim())) {
      setFormError('Enter a valid recipient email address.');
      return;
    }

    try {
      const created = createInvitation({
        organizationId: activeOrganization.id,
        organizationName: activeOrganization.name,
        orgCode: activeOrganization.code,
        email,
        fullName,
        role: assignedRole,
        department,
        branch,
        designation,
        invitedBy: user?.name,
        assignerRole: role,
      });
      setInvitations(listInvitationsByOrg(activeOrganization.id));
      setEmail('');
      setFullName('');
      setModalOpen(false);
      notify({
        title: 'Invitation created',
        description: `Code ${created.code} issued for ${created.email} (${getRoleMeta(created.role).label}).`,
        variant: 'success',
      });
    } catch (err) {
      setFormError(err?.message || 'Unable to create invitation.');
    }
  };

  const handleCopyLink = async (inv) => {
    const link = buildInvitationLink(inv);
    try {
      await navigator.clipboard.writeText(link);
      notify({
        title: 'Invitation link copied',
        description: `Shareable link copied for ${inv.email}.`,
        variant: 'info',
      });
    } catch {
      notify({
        title: 'Invitation code ready',
        description: `Code: ${inv.code}`,
        variant: 'info',
      });
    }
  };

  const handleResend = (inv) => {
    resendInvitation(inv.id, activeOrganization.id);
    setInvitations(listInvitationsByOrg(activeOrganization.id));
    notify({
      title: 'Invitation resent',
      description: `Expiry extended 7 days for ${inv.email}.`,
      variant: 'success',
    });
  };

  const handleRevoke = (inv) => {
    revokeInvitation(inv.id, activeOrganization.id);
    setInvitations(listInvitationsByOrg(activeOrganization.id));
    notify({
      title: 'Invitation revoked',
      description: `Code ${inv.code} can no longer be accepted.`,
      variant: 'warning',
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <Badge variant="green" size="xs" dot className="mb-1.5">
            {activeStructure.tenantCode} · Tenant-Scoped
          </Badge>
          <h1 className="font-editorial text-2xl sm:text-[30px] font-semibold text-ink tracking-tight">
            Employee Invitations
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Invite employees to <strong className="text-ink">{activeOrganization.name}</strong> with
            pre-assigned roles, departments, and branches. Recipients cannot elevate their role.
          </p>
        </div>

        <Button onClick={() => setModalOpen(true)}>
          <UserPlus className="w-4 h-4" />
          Invite Employee
        </Button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-border p-4 shadow-[var(--shadow-card)] flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-muted">Pending Invitations</p>
            <p className="font-display text-2xl font-bold text-ink tabular-nums mt-0.5">
              {counts.pending}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-warning-50 text-warning-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-border p-4 shadow-[var(--shadow-card)] flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-muted">Accepted</p>
            <p className="font-display text-2xl font-bold text-ink tabular-nums mt-0.5">
              {counts.accepted}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-success-50 text-success-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-border p-4 shadow-[var(--shadow-card)] flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-muted">Revoked</p>
            <p className="font-display text-2xl font-bold text-ink tabular-nums mt-0.5">
              {counts.revoked}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-danger-50 text-danger-600 flex items-center justify-center">
            <Ban className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Table Card */}
      <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Lock className="w-3.5 h-3.5 text-brand-600" />
            <span>Showing invitations strictly isolated to {activeOrganization.name}</span>
          </div>

          <div className="inline-flex items-center rounded-lg bg-surface-subtle p-0.5 border border-border">
            {['all', 'pending', 'accepted', 'revoked'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md capitalize transition-all cursor-pointer ${
                  filter === tab ? 'bg-white text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-subtle border-b border-border text-[11px] uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="py-3 px-5 font-semibold">Invitee</th>
                <th className="py-3 px-4 font-semibold">Assigned Role</th>
                <th className="py-3 px-4 font-semibold">Branch / Dept</th>
                <th className="py-3 px-4 font-semibold">Code</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-ink-muted">
                    No {filter === 'all' ? '' : filter} invitations found for this organization.
                  </td>
                </tr>
              ) : (
                visible.map((inv) => {
                  const st = STATUS_META[inv.status] || STATUS_META.pending;
                  const rMeta = getRoleMeta(inv.role);
                  return (
                    <tr key={inv.id} className="hover:bg-surface-subtle/60 transition-colors">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-ink">
                          {inv.fullName || 'Invited Member'}
                        </p>
                        <p className="text-ink-muted text-[11.5px]">{inv.email}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge variant={rMeta.badgeVariant} size="xs">
                          {rMeta.label}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-ink-secondary">{inv.branch}</p>
                        <p className="text-ink-muted text-[11px]">{inv.department}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11.5px] font-semibold text-brand-700">
                        {inv.code}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge variant={st.variant} size="xs" dot>
                          {st.label}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {inv.status === 'pending' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopyLink(inv)}
                              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-border bg-white hover:bg-surface-subtle text-ink-secondary hover:text-ink font-medium cursor-pointer"
                              title="Copy invitation link"
                            >
                              <Copy className="w-3 h-3" />
                              Link
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResend(inv)}
                              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-border bg-white hover:bg-brand-50 text-brand-700 font-medium cursor-pointer"
                              title="Resend invitation"
                            >
                              <RefreshCw className="w-3 h-3" />
                              Resend
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRevoke(inv)}
                              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-danger-100 bg-white hover:bg-danger-50 text-danger-600 font-medium cursor-pointer"
                              title="Revoke invitation"
                            >
                              <Ban className="w-3 h-3" />
                              Revoke
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-ink-muted">No actions</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Invite Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white border border-border shadow-[var(--shadow-popover)] overflow-hidden animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-border flex items-start justify-between gap-3">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-ink">
                  Invite employee
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Generates a locked-role invite code &amp; link for {activeOrganization.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4">
              {formError && (
                <div className="flex items-center gap-2 text-xs text-danger-700 bg-danger-50 border border-danger-100 rounded-xl px-3.5 py-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField id="inv-modal-name" label="Full Name" optional>
                  <input
                    id="inv-modal-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Priya Deshmukh"
                    className={inputClassName({ hasIcon: false })}
                  />
                </FormField>

                <FormField id="inv-modal-email" label="Work Email" icon={Mail}>
                  <input
                    id="inv-modal-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="employee@company.com"
                    className={inputClassName()}
                  />
                </FormField>

                <FormField id="inv-modal-role" label="Assigned Role">
                  <select
                    id="inv-modal-role"
                    value={assignedRole}
                    onChange={(e) => setAssignedRole(e.target.value)}
                    className={inputClassName({ hasIcon: false })}
                  >
                    {invitableRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField id="inv-modal-branch" label="Branch">
                  <select
                    id="inv-modal-branch"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className={inputClassName({ hasIcon: false })}
                  >
                    {activeStructure.branches.map((b) => (
                      <option key={b.id} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField id="inv-modal-dept" label="Department">
                  <select
                    id="inv-modal-dept"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className={inputClassName({ hasIcon: false })}
                  >
                    {activeStructure.departments.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField id="inv-modal-desig" label="Designation">
                  <select
                    id="inv-modal-desig"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className={inputClassName({ hasIcon: false })}
                  >
                    {activeStructure.designations.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
                <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  <UserPlus className="w-3.5 h-3.5" />
                  Generate Invite Link
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
