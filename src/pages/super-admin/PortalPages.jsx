import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Pencil,
  Trash2,
  Ban,
  CheckCircle2,
  Save,
  Shield,
  ShieldCheck,
  KeyRound,
  AlertTriangle,
  RefreshCw,
  Building2,
  Users,
  History,
  CreditCard,
  Search,
} from 'lucide-react';
import {
  AuditLogsView,
  OverviewView,
  PlatformSettingsView,
  ProfileView,
  ReportsView,
} from './SuperAdminSecondaryViews';
import {
  SaBadge,
  SaButton,
  SaConfirmDialog,
  SaEmptyState,
  SaField,
  SaModal,
  SaPageHeader,
} from './saUi';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { superAdminService } from '../../services/superAdminService';

const EMPTY_STATS = {
  totalOrganizations: 0,
  activeOrganizations: 0,
  suspendedOrganizations: 0,
  totalUsers: 0,
  totalEmployees: 0,
  totalBranches: 0,
  totalDepartments: 0,
  totalAssets: 0,
  pendingInvitations: 0,
  totalAuditEvents: 0,
  activeSessions: 0,
};

export function PortalDashboardPage({ mode = 'dashboard' }) {
  const navigate = useNavigate();
  const { switchPortal } = useAuth();
  const { notify } = useToast();
  const [stats, setStats] = useState(EMPTY_STATS);
  const [charts, setCharts] = useState({ orgGrowth: [], roleBreakdown: [] });
  const [recentAudit, setRecentAudit] = useState([]);
  const [health, setHealth] = useState(null);
  const [security, setSecurity] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, hRes, sRes] = await Promise.all([
        superAdminService.getStats(),
        superAdminService.getHealth(),
        superAdminService.getSecurity(),
      ]);
      setStats(res.stats);
      setCharts(res.charts);
      setRecentAudit(res.recentAudit || []);
      setHealth(hRes);
      setSecurity(sRes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 25000);
    return () => clearInterval(timer);
  }, [load]);

  if (mode === 'analytics') {
    return <ReportsView stats={stats} charts={charts} health={health} />;
  }

  return (
    <div className="space-y-6">
      <OverviewView
        stats={stats}
        charts={charts}
        health={health}
        onNavigate={(section) => navigate(`/super-admin/${section}`)}
        onOpenUserPortal={async () => {
          try {
            const res = await switchPortal('user');
            notify({
              title: 'Opened User Portal',
              description: 'Same authenticated Super Admin session preserved.',
              variant: 'info',
            });
            navigate(res?.redirectPath || '/app/dashboard');
          } catch {
            navigate('/app/dashboard');
          }
        }}
        isOffline={loading}
      />

      {/* Security Activity & Recent Platform Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <section className="xl:col-span-4 sa-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#2B2B2F] pb-3">
            <h3 className="text-sm font-semibold text-[#F5F5F5]">Security Activity</h3>
            <button
              type="button"
              onClick={() => navigate('/super-admin/security')}
              className="text-xs font-medium text-[#E06C7A] hover:underline cursor-pointer"
            >
              Open center →
            </button>
          </div>
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-[#27272B] border border-[#343438] px-3.5 py-2.5">
              <span className="text-[#A5A5AA]">Active Sessions</span>
              <span className="font-display font-bold text-[#F5F5F5] tabular-nums">
                {security?.summary?.activeSessions ?? '—'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[#27272B] border border-[#343438] px-3.5 py-2.5">
              <span className="text-[#A5A5AA]">Failed Logins (24h)</span>
              <span className="font-display font-bold text-[#EFC378] tabular-nums">
                {security?.summary?.failedLogins24h ?? '—'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[#27272B] border border-[#343438] px-3.5 py-2.5">
              <span className="text-[#A5A5AA]">Blocked Portal Attempts</span>
              <span className="font-display font-bold text-[#F29BA1] tabular-nums">
                {security?.summary?.unauthorizedAttempts24h ?? '—'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[#171719] border border-[#343438] px-3.5 py-2.5">
              <span className="text-[#A5A5AA]">Audit Hash Chain</span>
              {security?.summary?.auditChain?.valid ? (
                <SaBadge variant="success" dot>
                  Verified ({security.summary.auditChain.checkedCount})
                </SaBadge>
              ) : (
                <SaBadge variant="neutral">Pending</SaBadge>
              )}
            </div>
          </div>
        </section>

        <section className="xl:col-span-8 sa-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#343438] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#F5F5F5]">Recent Platform Activity</h3>
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E06C7A] hover:underline cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" /> Refresh
            </button>
          </div>
          <ul className="divide-y divide-[#2B2B2F] text-xs">
            {recentAudit.length === 0 ? (
              <li className="py-8 text-center text-[#76767D]">No recent events recorded.</li>
            ) : (
              recentAudit.map((ev) => (
                <li
                  key={ev.id}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-[#27272B]/50 transition-colors"
                >
                  <div className="min-w-0">
                    <SaBadge
                      variant={
                        ev.severity === 'critical'
                          ? 'error'
                          : ev.severity === 'warning'
                          ? 'warning'
                          : 'crimson'
                      }
                    >
                      {ev.action}
                    </SaBadge>
                    <p className="text-[#D4D4D8] mt-1">{ev.description}</p>
                  </div>
                  <span className="text-[11px] text-[#76767D] tabular-nums whitespace-nowrap">
                    {ev.actorName || 'System'} · {new Date(ev.createdAt).toLocaleString()}
                  </span>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}

export function PortalOrganizationsPage() {
  const { notify } = useToast();
  const [orgs, setOrgs] = useState([]);
  const [subsByOrg, setSubsByOrg] = useState({});
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [subModal, setSubModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [res, sRes] = await Promise.all([
      superAdminService.listOrganizations(),
      superAdminService.listSubscriptions().catch(() => ({ subscriptions: [] })),
    ]);
    setOrgs(res.organizations || []);
    setSubsByOrg(
      Object.fromEntries((sRes.subscriptions || []).map((s) => [s.organizationId, s]))
    );
  }, []);

  const filteredOrgs = orgs.filter((o) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      o.name?.toLowerCase().includes(q) ||
      o.tenantCode?.toLowerCase().includes(q) ||
      o.email?.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    load();
    const timer = setInterval(load, 25000);
    return () => clearInterval(timer);
  }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(e.target).entries());
    setSaving(true);
    try {
      if (modal?.id) {
        await superAdminService.updateOrganization(modal.id, payload);
        notify({ title: 'Organization updated', variant: 'success' });
      } else {
        await superAdminService.createOrganization(payload);
        notify({ title: 'Organization created in MongoDB', variant: 'success' });
      }
      setModal(null);
      load();
    } catch (err) {
      notify({ title: 'Error', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SaPageHeader
        badge={<SaBadge variant="neutral">Tenant Registry</SaBadge>}
        title="Organizations"
        subtitle="Create, edit, activate, suspend, and safely remove isolated tenant organizations."
        actions={
          <SaButton size="sm" onClick={() => setModal({})}>
            <Plus className="w-4 h-4" /> Add Organization
          </SaButton>
        }
      />

      <div className="sa-card overflow-x-auto sa-scroll">
        <div className="p-4 border-b border-[#343438] flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#76767D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search organizations..."
              className="sa-input pl-8"
            />
          </div>
          <span className="text-xs text-[#A5A5AA] tabular-nums">{filteredOrgs.length} tenant(s)</span>
        </div>
        {filteredOrgs.length === 0 ? (
          <SaEmptyState
            icon={Building2}
            title="No organizations registered yet"
            description="Create the first independent tenant workspace to start provisioning owners, branches, and employees."
            action={
              <SaButton size="sm" onClick={() => setModal({})}>
                <Plus className="w-4 h-4" /> Add Organization
              </SaButton>
            }
          />
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-[#171719] border-b border-[#343438] text-[10.5px] uppercase tracking-wider text-[#A5A5AA]">
              <tr>
                <th className="py-3 px-4 font-semibold">Organization</th>
                <th className="py-3 px-4 font-semibold">Tenant Code</th>
                <th className="py-3 px-4 font-semibold">Plan</th>
                <th className="py-3 px-4 font-semibold">Counts</th>
                <th className="py-3 px-4 font-semibold">Created</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2B2B2F]">
              {filteredOrgs.map((o) => (
                <tr key={o.id} className="hover:bg-[#27272B]/55 transition-colors">
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-[#F5F5F5]">{o.name}</p>
                    <p className="text-[11px] text-[#76767D]">{o.email}</p>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[#E06C7A]">{o.tenantCode}</td>
                  <td className="py-3.5 px-4 capitalize text-[#D4D4D8]">
                    {subsByOrg[o.id]?.plan || o.plan}
                    {subsByOrg[o.id]?.seatLimit && (
                      <p className="text-[10.5px] text-[#76767D]">{subsByOrg[o.id].seatLimit} seats</p>
                    )}
                  </td>
                  <td className="py-3.5 px-4 tabular-nums text-[#A5A5AA]">
                    {o.userCount} users · {o.branchCount} branches · {o.departmentCount} depts · {o.assetCount || 0} assets
                  </td>
                  <td className="py-3.5 px-4 text-[11px] text-[#A5A5AA] whitespace-nowrap">
                    {o.createdAt ? new Date(o.createdAt).toLocaleDateString() : '—'}
                  </td>
                  <td className="py-3.5 px-4">
                    <SaBadge variant={o.status === 'active' ? 'success' : 'error'} dot>
                      {o.status}
                    </SaBadge>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setSubModal({
                          org: o,
                          sub: subsByOrg[o.id] || {
                            plan: o.plan || 'standard',
                            status: 'active',
                            seatLimit: 50,
                            assetLimit: 250,
                            storageQuotaMB: 1024,
                            billingCycle: 'monthly',
                          },
                        })
                      }
                      className="p-1.5 rounded-lg border border-[#343438] bg-[#27272B] hover:bg-[#313136] text-[#EFC378] cursor-pointer"
                      title="Manage Subscription"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setModal(o)}
                      className="p-1.5 rounded-lg border border-[#343438] bg-[#27272B] hover:bg-[#313136] text-[#D4D4D8] cursor-pointer"
                      title="Edit"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const nextStatus = o.status === 'active' ? 'suspended' : 'active';
                        await superAdminService.updateOrganization(o.id, { status: nextStatus });
                        notify({ title: `Organization ${nextStatus}`, description: o.name, variant: 'success' });
                        load();
                      }}
                      className="p-1.5 rounded-lg border border-[#343438] bg-[#27272B] hover:bg-[#313136] cursor-pointer"
                      title={o.status === 'active' ? 'Suspend' : 'Activate'}
                    >
                      {o.status === 'active' ? (
                        <Ban className="w-3.5 h-3.5 text-[#D69B42]" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#36966B]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirm({
                          title: `Delete "${o.name}"?`,
                          message: 'Organizations with linked users cannot be deleted until reassigned.',
                          action: () => superAdminService.deleteOrganization(o.id),
                        })
                      }
                      className="p-1.5 rounded-lg border border-[#D94B55]/35 bg-[#D94B55]/10 hover:bg-[#D94B55]/20 text-[#F29BA1] cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <SaModal open={Boolean(modal)} onClose={() => setModal(null)} title={modal?.id ? 'Edit Organization' : 'Add Organization'}>
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SaField label="Name"><input name="name" required defaultValue={modal?.name || ''} className="sa-input" /></SaField>
            <SaField label="Email"><input name="email" type="email" required defaultValue={modal?.email || ''} className="sa-input" /></SaField>
            <SaField label="Industry" optional><input name="industry" defaultValue={modal?.industry || ''} className="sa-input" /></SaField>
            <SaField label="Plan">
              <select name="plan" defaultValue={modal?.plan || 'standard'} className="sa-input">
                <option value="standard">Standard</option>
                <option value="growth">Growth</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </SaField>
            <SaField label="Country" optional><input name="country" defaultValue={modal?.country || 'India'} className="sa-input" /></SaField>
            <SaField label="City" optional><input name="city" defaultValue={modal?.city || ''} className="sa-input" /></SaField>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#2B2B2F]">
            <SaButton variant="secondary" size="sm" onClick={() => setModal(null)}>Cancel</SaButton>
            <SaButton type="submit" size="sm" loading={saving}>Save Organization</SaButton>
          </div>
        </form>
      </SaModal>

      <SaModal
        open={Boolean(subModal)}
        onClose={() => setSubModal(null)}
        title={`Subscription · ${subModal?.org?.name || ''}`}
      >
        {subModal && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const raw = Object.fromEntries(new FormData(e.target).entries());
              setSaving(true);
              try {
                await superAdminService.updateSubscription(subModal.org.id, {
                  plan: raw.plan,
                  status: raw.status,
                  seatLimit: Number(raw.seatLimit),
                  assetLimit: Number(raw.assetLimit),
                  storageQuotaMB: Number(raw.storageQuotaMB),
                  billingCycle: raw.billingCycle,
                });
                notify({ title: 'Subscription updated', variant: 'success' });
                setSubModal(null);
                load();
              } catch (err) {
                notify({ title: 'Error', description: err.message, variant: 'error' });
              } finally {
                setSaving(false);
              }
            }}
            className="space-y-3.5"
          >
            <div className="grid grid-cols-2 gap-3">
              <SaField label="Plan">
                <select name="plan" defaultValue={subModal.sub.plan} className="sa-input">
                  <option value="starter">Starter</option>
                  <option value="standard">Standard</option>
                  <option value="growth">Growth</option>
                  <option value="enterprise">Enterprise</option>
                </select>
              </SaField>
              <SaField label="Status">
                <select name="status" defaultValue={subModal.sub.status} className="sa-input">
                  <option value="active">Active</option>
                  <option value="trial">Trial</option>
                  <option value="past_due">Past Due</option>
                  <option value="suspended">Suspended</option>
                </select>
              </SaField>
              <SaField label="Seat Limit">
                <input name="seatLimit" type="number" min={1} defaultValue={subModal.sub.seatLimit} className="sa-input" />
              </SaField>
              <SaField label="Asset Limit">
                <input name="assetLimit" type="number" min={1} defaultValue={subModal.sub.assetLimit} className="sa-input" />
              </SaField>
              <SaField label="Storage Quota (MB)">
                <input name="storageQuotaMB" type="number" min={128} defaultValue={subModal.sub.storageQuotaMB} className="sa-input" />
              </SaField>
              <SaField label="Billing Cycle">
                <select name="billingCycle" defaultValue={subModal.sub.billingCycle || 'monthly'} className="sa-input">
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annual</option>
                </select>
              </SaField>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#2B2B2F]">
              <SaButton variant="secondary" size="sm" onClick={() => setSubModal(null)}>Cancel</SaButton>
              <SaButton type="submit" size="sm" loading={saving}>Save Subscription</SaButton>
            </div>
          </form>
        )}
      </SaModal>

      <SaConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={confirm?.title || ''}
        message={confirm?.message || ''}
        onConfirm={async () => {
          try {
            await confirm.action();
            notify({ title: 'Organization deleted', variant: 'warning' });
            setConfirm(null);
            load();
          } catch (err) {
            notify({ title: 'Blocked', description: err.message, variant: 'error' });
          }
        }}
      />
    </div>
  );
}

export function PortalUsersPage() {
  const { notify } = useToast();
  const [users, setUsers] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [roles, setRoles] = useState([]);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [resetPwModal, setResetPwModal] = useState(null);
  const [activityModal, setActivityModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [u, o, r] = await Promise.all([
      superAdminService.listUsers(),
      superAdminService.listOrganizations(),
      superAdminService.listRoles(),
    ]);
    setUsers(u.users || []);
    setOrgs(o.organizations || []);
    setRoles(r.roles || []);
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 25000);
    return () => clearInterval(timer);
  }, [load]);

  const filteredUsers = users.filter((u) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      u.fullName?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.adminId?.toLowerCase().includes(q) ||
      u.organizationName?.toLowerCase().includes(q)
    );
  });

  const handleSave = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    if (!raw.organizationId) delete raw.organizationId;
    if (!raw.adminId) delete raw.adminId;
    setSaving(true);
    try {
      if (modal?.id) {
        await superAdminService.updateUser(modal.id, raw);
        notify({ title: 'User updated', variant: 'success' });
      } else {
        await superAdminService.createUser(raw);
        notify({ title: 'User created in MongoDB', variant: 'success' });
      }
      setModal(null);
      load();
    } catch (err) {
      notify({ title: 'Error', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const openActivity = async (user) => {
    setActivityModal({ user, loading: true, activity: [] });
    try {
      const res = await superAdminService.getUserActivity(user.id, 40);
      setActivityModal({ user: res.user || user, loading: false, activity: res.activity || [] });
    } catch (err) {
      notify({ title: 'Activity load failed', description: err.message, variant: 'error' });
      setActivityModal(null);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SaPageHeader
        badge={<SaBadge variant="neutral">Identity Registry</SaBadge>}
        title="Users"
        subtitle="Manage platform and tenant users, assign roles, reset passwords, inspect activity history, and protect the last Super Admin."
        actions={
          <SaButton size="sm" onClick={() => setModal({})}>
            <Plus className="w-4 h-4" /> Add User
          </SaButton>
        }
      />

      <div className="sa-card overflow-x-auto sa-scroll">
        <div className="p-4 border-b border-[#343438] flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#76767D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users, email, org..."
              className="sa-input pl-8"
            />
          </div>
          <span className="text-xs text-[#A5A5AA] tabular-nums">{filteredUsers.length} user(s)</span>
        </div>

        {filteredUsers.length === 0 ? (
          <SaEmptyState icon={Users} title="No users found" description="Create users to populate the identity directory." />
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-[#171719] border-b border-[#343438] text-[10.5px] uppercase tracking-wider text-[#A5A5AA]">
              <tr>
                <th className="py-3 px-4 font-semibold">User</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Organization</th>
                <th className="py-3 px-4 font-semibold">Last Login</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2B2B2F]">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-[#27272B]/55 transition-colors">
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-[#F5F5F5]">
                      {u.fullName}{' '}
                      {u.adminId && (
                        <span className="font-mono text-[10.5px] text-[#E06C7A]">@{u.adminId}</span>
                      )}
                    </p>
                    <p className="text-[11px] text-[#76767D]">{u.email}</p>
                    <p className="text-[10px] text-[#66666E]">
                      Joined {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
                    </p>
                  </td>
                  <td className="py-3.5 px-4">
                    {(u.roles || []).map((r) => (
                      <SaBadge key={r.code} variant={r.code === 'SUPER_ADMIN' ? 'crimson' : 'neutral'}>
                        {r.name}
                      </SaBadge>
                    ))}
                  </td>
                  <td className="py-3.5 px-4 text-[#D4D4D8]">{u.organizationName}</td>
                  <td className="py-3.5 px-4 text-[11px] text-[#A5A5AA] whitespace-nowrap">
                    {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never'}
                  </td>
                  <td className="py-3.5 px-4">
                    <SaBadge variant={u.status === 'active' ? 'success' : 'error'} dot>
                      {u.status}
                    </SaBadge>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() => openActivity(u)}
                      className="p-1.5 rounded-lg border border-[#343438] bg-[#27272B] hover:bg-[#313136] text-[#A5A5AA] hover:text-[#F5F5F5] cursor-pointer"
                      title="Activity History"
                    >
                      <History className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setResetPwModal(u)}
                      className="p-1.5 rounded-lg border border-[#343438] bg-[#27272B] hover:bg-[#313136] text-[#EFC378] cursor-pointer"
                      title="Reset Password"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setModal(u)}
                      className="p-1.5 rounded-lg border border-[#343438] bg-[#27272B] hover:bg-[#313136] text-[#D4D4D8] cursor-pointer"
                      title="Edit User"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const nextStatus = u.status === 'active' ? 'suspended' : 'active';
                        try {
                          await superAdminService.updateUser(u.id, { status: nextStatus });
                          notify({ title: `User ${nextStatus}`, description: u.fullName, variant: 'success' });
                          load();
                        } catch (err) {
                          notify({ title: 'Blocked', description: err.message, variant: 'error' });
                        }
                      }}
                      className="p-1.5 rounded-lg border border-[#343438] bg-[#27272B] hover:bg-[#313136] cursor-pointer"
                      title={u.status === 'active' ? 'Suspend User' : 'Activate User'}
                    >
                      {u.status === 'active' ? (
                        <Ban className="w-3.5 h-3.5 text-[#D69B42]" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#36966B]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirm({
                          title: `Delete "${u.fullName}"?`,
                          message: 'Active sessions are revoked immediately. The last active Super Admin is protected.',
                          action: () => superAdminService.deleteUser(u.id),
                        })
                      }
                      className="p-1.5 rounded-lg border border-[#D94B55]/35 bg-[#D94B55]/10 hover:bg-[#D94B55]/20 text-[#F29BA1] cursor-pointer"
                      title="Delete User"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <SaModal open={Boolean(modal)} onClose={() => setModal(null)} title={modal?.id ? 'Edit User' : 'Add User'}>
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SaField label="Full Name"><input name="fullName" required defaultValue={modal?.fullName || ''} className="sa-input" /></SaField>
            <SaField label="Email"><input name="email" type="email" required defaultValue={modal?.email || ''} className="sa-input" /></SaField>
            <SaField label="Role">
              <select name="roleCode" defaultValue={modal?.roles?.[0]?.code || 'EMPLOYEE'} className="sa-input">
                {roles.map((r) => <option key={r.id} value={r.code}>{r.name}</option>)}
              </select>
            </SaField>
            <SaField label="Organization" optional>
              <select name="organizationId" defaultValue={modal?.organizationId || ''} className="sa-input">
                <option value="">Platform</option>
                {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </SaField>
            {!modal?.id && (
              <>
                <SaField label="Admin ID" optional><input name="adminId" className="sa-input" /></SaField>
                <SaField label="Initial Password"><input name="password" type="password" required minLength={8} className="sa-input" /></SaField>
              </>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#2B2B2F]">
            <SaButton variant="secondary" size="sm" onClick={() => setModal(null)}>Cancel</SaButton>
            <SaButton type="submit" size="sm" loading={saving}>Save User</SaButton>
          </div>
        </form>
      </SaModal>

      <SaModal
        open={Boolean(resetPwModal)}
        onClose={() => setResetPwModal(null)}
        title={`Reset Password · ${resetPwModal?.fullName || ''}`}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.target);
            setSaving(true);
            try {
              const res = await superAdminService.resetUserPassword(resetPwModal.id, {
                newPassword: String(form.get('newPassword')),
                requireChange: form.get('requireChange') === 'on',
              });
              notify({ title: 'Password reset', description: res.message, variant: 'success' });
              setResetPwModal(null);
            } catch (err) {
              notify({ title: 'Reset failed', description: err.message, variant: 'error' });
            } finally {
              setSaving(false);
            }
          }}
          className="space-y-3.5"
        >
          <p className="text-xs text-[#A5A5AA]">
            Sets a new Argon2id-hashed temporary password and immediately revokes all other active sessions for this user.
          </p>
          <SaField label="Temporary Password (8+ chars)">
            <input name="newPassword" type="password" required minLength={8} className="sa-input" />
          </SaField>
          <label className="inline-flex items-center gap-2 text-xs text-[#D4D4D8] cursor-pointer">
            <input name="requireChange" type="checkbox" defaultChecked className="accent-[#8F1D2C]" />
            Require password change on next sign-in
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#2B2B2F]">
            <SaButton variant="secondary" size="sm" onClick={() => setResetPwModal(null)}>Cancel</SaButton>
            <SaButton type="submit" size="sm" loading={saving}>Reset Password</SaButton>
          </div>
        </form>
      </SaModal>

      <SaModal
        open={Boolean(activityModal)}
        onClose={() => setActivityModal(null)}
        title={`Activity History · ${activityModal?.user?.fullName || ''}`}
      >
        {activityModal?.loading ? (
          <p className="text-xs text-[#A5A5AA] py-6 text-center">Loading activity from MongoDB...</p>
        ) : activityModal?.activity?.length === 0 ? (
          <p className="text-xs text-[#76767D] py-6 text-center">No audit events recorded for this user yet.</p>
        ) : (
          <ul className="divide-y divide-[#2B2B2F] max-h-80 overflow-y-auto sa-scroll text-xs">
            {(activityModal?.activity || []).map((ev) => (
              <li key={ev.id} className="py-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <SaBadge variant={ev.severity === 'critical' ? 'error' : ev.severity === 'warning' ? 'warning' : 'crimson'}>
                    {ev.action}
                  </SaBadge>
                  <span className="text-[10.5px] text-[#76767D] font-mono">
                    {new Date(ev.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-[#D4D4D8]">{ev.description}</p>
              </li>
            ))}
          </ul>
        )}
      </SaModal>

      <SaConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={confirm?.title || ''}
        message={confirm?.message || ''}
        onConfirm={async () => {
          try {
            await confirm.action();
            notify({ title: 'User deleted', variant: 'warning' });
            setConfirm(null);
            load();
          } catch (err) {
            notify({ title: 'Blocked', description: err.message, variant: 'error' });
          }
        }}
      />
    </div>
  );
}

export function PortalRolesPage() {
  const { notify } = useToast();
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [draftPerms, setDraftPerms] = useState([]);
  const [modal, setModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [r, p] = await Promise.all([
      superAdminService.listRoles(),
      superAdminService.listPermissions(),
    ]);
    setRoles(r.roles || []);
    setPermissions(p.permissions || []);
    if (r.roles?.length && !selectedRoleId) {
      setSelectedRoleId(r.roles[0].id);
      setDraftPerms(r.roles[0].permissions || []);
    }
  }, [selectedRoleId]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const found = roles.find((r) => r.id === selectedRoleId);
    if (found) setDraftPerms(found.permissions || []);
  }, [selectedRoleId, roles]);

  const byModule = permissions.reduce((acc, p) => {
    acc[p.module] = acc[p.module] || [];
    acc[p.module].push(p);
    return acc;
  }, {});

  return (
    <div className="space-y-6 animate-fade-in">
      <SaPageHeader
        badge={<SaBadge variant="neutral">RBAC Matrix</SaBadge>}
        title="Roles & Permissions"
        subtitle="Configure system and custom roles persisted directly in MongoDB."
        actions={
          <SaButton size="sm" onClick={() => setModal(true)}>
            <Plus className="w-4 h-4" /> Create Role
          </SaButton>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {roles.map((r) => {
          const active = selectedRoleId === r.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedRoleId(r.id)}
              className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                active
                  ? 'bg-[#8F1D2C]/18 border-[#B3263A]/60 ring-1 ring-[#B3263A]/25'
                  : 'bg-[#202124] border-[#343438] hover:border-[#494950]'
              }`}
            >
              <div className="flex items-center justify-between">
                <Shield className={`w-4 h-4 ${active ? 'text-[#E06C7A]' : 'text-[#A5A5AA]'}`} />
                <SaBadge variant={r.isSystem ? 'crimson' : 'neutral'}>
                  {r.isSystem ? 'System' : 'Custom'}
                </SaBadge>
              </div>
              <p className="font-semibold text-sm text-[#F5F5F5] mt-2.5">{r.name}</p>
              <p className="text-[11px] font-mono text-[#A5A5AA] mt-0.5 tabular-nums">
                {(r.permissions || []).length} perms · {r.userCount} users
              </p>
            </button>
          );
        })}
      </div>

      <div className="sa-card px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-medium text-[#A5A5AA]">
          Editing permissions for:{' '}
          <strong className="text-[#F5F5F5]">
            {roles.find((r) => r.id === selectedRoleId)?.name}
          </strong>
        </span>
        <SaButton
          size="sm"
          loading={saving}
          onClick={async () => {
            setSaving(true);
            try {
              await superAdminService.updateRole(selectedRoleId, { permissionKeys: draftPerms });
              notify({ title: 'Permissions saved to MongoDB', variant: 'success' });
              load();
            } finally {
              setSaving(false);
            }
          }}
        >
          <Save className="w-3.5 h-3.5" /> Save Changes
        </SaButton>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Object.entries(byModule).map(([module, list]) => (
          <div key={module} className="sa-card p-4 space-y-2.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#E06C7A] border-b border-[#2B2B2F] pb-2">
              {module}
            </h3>
            {list.map((p) => (
              <label key={p.key} className="flex items-start justify-between gap-3 py-1 text-xs cursor-pointer">
                <div>
                  <p className="font-mono font-semibold text-[#F5F5F5] text-[11px]">{p.key}</p>
                  <p className="text-[#76767D] text-[11px]">{p.description}</p>
                </div>
                <input
                  type="checkbox"
                  checked={draftPerms.includes(p.key)}
                  onChange={(e) =>
                    setDraftPerms((prev) =>
                      e.target.checked ? [...prev, p.key] : prev.filter((k) => k !== p.key)
                    )
                  }
                  className="w-4 h-4 mt-0.5 accent-[#8F1D2C] shrink-0 cursor-pointer"
                />
              </label>
            ))}
          </div>
        ))}
      </div>

      <SaModal open={modal} onClose={() => setModal(false)} title="Create Custom Role">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const raw = Object.fromEntries(new FormData(e.target).entries());
            try {
              await superAdminService.createRole(raw);
              notify({ title: 'Role created', variant: 'success' });
              setModal(false);
              load();
            } catch (err) {
              notify({ title: 'Error', description: err.message, variant: 'error' });
            }
          }}
          className="space-y-3.5"
        >
          <SaField label="Role Code"><input name="code" required placeholder="ASSET_AUDITOR" className="sa-input" /></SaField>
          <SaField label="Display Name"><input name="name" required className="sa-input" /></SaField>
          <SaField label="Description" optional><input name="description" className="sa-input" /></SaField>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#2B2B2F]">
            <SaButton variant="secondary" size="sm" onClick={() => setModal(false)}>Cancel</SaButton>
            <SaButton type="submit" size="sm">Create Role</SaButton>
          </div>
        </form>
      </SaModal>
    </div>
  );
}

export function PortalSecurityPage() {
  const { notify } = useToast();
  const [data, setData] = useState(null);

  const load = useCallback(async () => {
    const res = await superAdminService.getSecurity();
    setData(res);
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 25000);
    return () => clearInterval(timer);
  }, [load]);

  const chainOk = data?.summary?.auditChain?.valid;

  return (
    <div className="space-y-6 animate-fade-in">
      <SaPageHeader
        badge={<SaBadge variant="crimson">Zero-Trust Governance</SaBadge>}
        title="Security Center"
        subtitle="Live session monitoring, brute-force lockouts, audit hash-chain integrity, and Argon2id password controls."
      />

      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sa-card p-4">
            <p className="text-xs text-[#A5A5AA]">Active Sessions</p>
            <p className="font-display text-2xl font-bold text-[#F5F5F5] tabular-nums mt-1">
              {data.summary.activeSessions}
            </p>
          </div>
          <div className="sa-card p-4">
            <p className="text-xs text-[#A5A5AA]">Failed Logins (24h)</p>
            <p className="font-display text-2xl font-bold text-[#EFC378] tabular-nums mt-1">
              {data.summary.failedLogins24h}
            </p>
          </div>
          <div className="sa-card p-4">
            <p className="text-xs text-[#A5A5AA]">Blocked Portal Attempts</p>
            <p className="font-display text-2xl font-bold text-[#F29BA1] tabular-nums mt-1">
              {data.summary.unauthorizedAttempts24h}
            </p>
          </div>
          <div className="sa-card p-4">
            <p className="text-xs text-[#A5A5AA]">Audit Log Hash Chain</p>
            <div className="mt-1.5">
              {chainOk ? (
                <SaBadge variant="success" dot>
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified ({data.summary.auditChain.checkedCount})
                </SaBadge>
              ) : (
                <SaBadge variant="error" dot>
                  <AlertTriangle className="w-3.5 h-3.5" /> Tamper Alert
                </SaBadge>
              )}
            </div>
          </div>
        </div>
      )}

      {data && (
        <section className="sa-card overflow-x-auto sa-scroll">
          <div className="px-5 py-4 border-b border-[#343438] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#F5F5F5] inline-flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#E06C7A]" /> Active Authentication Sessions
            </h3>
            <SaButton variant="secondary" size="sm" onClick={load}>Refresh</SaButton>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-[#171719] border-b border-[#343438] text-[10.5px] uppercase tracking-wider text-[#A5A5AA]">
              <tr>
                <th className="py-3 px-4 font-semibold">User</th>
                <th className="py-3 px-4 font-semibold">Portal</th>
                <th className="py-3 px-4 font-semibold">IP</th>
                <th className="py-3 px-4 font-semibold">Last Active</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2B2B2F]">
              {data.sessions.map((s) => (
                <tr key={s.id} className="hover:bg-[#27272B]/50">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#F5F5F5]">{s.userName}</p>
                    <p className="text-[11px] text-[#76767D]">{s.userEmail}</p>
                  </td>
                  <td className="py-3 px-4">
                    <SaBadge variant={s.portal === 'super_admin' ? 'crimson' : 'neutral'}>
                      {s.portal}
                    </SaBadge>
                  </td>
                  <td className="py-3 px-4 font-mono text-[#A5A5AA]">{s.ipAddress || 'local'}</td>
                  <td className="py-3 px-4 text-[#A5A5AA] tabular-nums">
                    {new Date(s.lastActivityAt).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <SaButton
                      variant="danger"
                      size="sm"
                      onClick={async () => {
                        await superAdminService.revokeSession(s.id);
                        notify({ title: 'Session revoked', variant: 'warning' });
                        load();
                      }}
                    >
                      Revoke
                    </SaButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <ProfileView />
    </div>
  );
}

export function PortalAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const load = useCallback(async () => {
    const res = await superAdminService.getAuditLogs({ limit: 150 });
    setLogs(res.logs || []);
  }, []);
  useEffect(() => {
    load();
    const timer = setInterval(load, 25000);
    return () => clearInterval(timer);
  }, [load]);
  return <AuditLogsView logs={logs} onRefresh={load} />;
}

export function PortalSettingsPage() {
  return <PlatformSettingsView />;
}
