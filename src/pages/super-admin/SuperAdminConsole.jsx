import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Ban,
  CheckCircle2,
  Database,
  Copy,
  RefreshCw,
  Save,
  Shield,
} from 'lucide-react';
import SuperAdminLayout from './SuperAdminLayout';
import {
  AuditLogsView,
  OverviewView,
  PlatformSettingsView,
  ProfileView,
  ReportsView,
} from './SuperAdminSecondaryViews';
import { ConfirmDialog, Field, Modal, saInputCls } from './SuperAdminUi';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { useToast } from '../../context/ToastContext';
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
};

export default function SuperAdminConsole() {
  const { notify } = useToast();
  const [section, setSection] = useState('overview');
  const [offlineMsg, setOfflineMsg] = useState('');
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState(EMPTY_STATS);
  const [charts, setCharts] = useState({ orgGrowth: [], roleBreakdown: [] });
  const [orgs, setOrgs] = useState([]);
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [locations, setLocations] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  // Modal & Confirm States
  const [orgModal, setOrgModal] = useState(null);
  const [userModal, setUserModal] = useState(null);
  const [roleModal, setRoleModal] = useState(null);
  const [locModal, setLocModal] = useState(null);
  const [deptModal, setDeptModal] = useState(null);
  const [invModal, setInvModal] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [saving, setSaving] = useState(false);

  // Permission matrix editing
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [draftPerms, setDraftPerms] = useState([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setOfflineMsg('');
    try {
      const [sRes, oRes, uRes, rRes, pRes, lRes, dRes, iRes, aRes] = await Promise.all([
        superAdminService.getStats(),
        superAdminService.listOrganizations(),
        superAdminService.listUsers(),
        superAdminService.listRoles(),
        superAdminService.listPermissions(),
        superAdminService.listLocations(),
        superAdminService.listDepartments(),
        superAdminService.listInvitations(),
        superAdminService.getAuditLogs({ limit: 80 }),
      ]);
      setStats(sRes.stats);
      setCharts(sRes.charts);
      setOrgs(oRes.organizations);
      setUsers(uRes.users);
      setRoles(rRes.roles);
      setPermissions(pRes.permissions);
      setLocations(lRes.locations);
      setDepartments(dRes.departments);
      setInvitations(iRes.invitations);
      setAuditLogs(aRes.logs);

      if (rRes.roles.length && !selectedRoleId) {
        setSelectedRoleId(rRes.roles[0].id);
        setDraftPerms(rRes.roles[0].permissions || []);
      }
    } catch (err) {
      setOfflineMsg(
        err.status === 401
          ? 'Sign in with a verified PostgreSQL Super Admin account to load live platform data.'
          : err.message || 'Backend API or PostgreSQL database is unreachable.'
      );
    } finally {
      setLoading(false);
    }
  }, [selectedRoleId]);

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const found = roles.find((r) => r.id === selectedRoleId);
    if (found) setDraftPerms(found.permissions || []);
  }, [selectedRoleId, roles]);

  const handleSaveOrg = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const payload = Object.fromEntries(form.entries());
    setSaving(true);
    try {
      if (orgModal?.id) {
        await superAdminService.updateOrganization(orgModal.id, payload);
        notify({ title: 'Organization updated', variant: 'success' });
      } else {
        await superAdminService.createOrganization(payload);
        notify({ title: 'Organization created', variant: 'success' });
      }
      setOrgModal(null);
      loadAll();
    } catch (err) {
      notify({ title: 'Error', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleOrgStatus = async (org) => {
    const nextStatus = org.status === 'active' ? 'suspended' : 'active';
    try {
      await superAdminService.updateOrganization(org.id, { status: nextStatus });
      notify({ title: `Organization ${nextStatus}`, description: org.name, variant: 'success' });
      loadAll();
    } catch (err) {
      notify({ title: 'Error', description: err.message, variant: 'error' });
    }
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    if (!raw.organizationId) delete raw.organizationId;
    if (!raw.locationId) delete raw.locationId;
    if (!raw.departmentId) delete raw.departmentId;
    if (!raw.password) delete raw.password;
    if (!raw.adminId) delete raw.adminId;
    setSaving(true);
    try {
      if (userModal?.id) {
        await superAdminService.updateUser(userModal.id, raw);
        notify({ title: 'User updated', variant: 'success' });
      } else {
        await superAdminService.createUser(raw);
        notify({ title: 'User created', variant: 'success' });
      }
      setUserModal(null);
      loadAll();
    } catch (err) {
      notify({ title: 'Error', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRole = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    setSaving(true);
    try {
      if (roleModal?.id) {
        await superAdminService.updateRole(roleModal.id, raw);
        notify({ title: 'Role updated', variant: 'success' });
      } else {
        await superAdminService.createRole(raw);
        notify({ title: 'Role created', variant: 'success' });
      }
      setRoleModal(null);
      loadAll();
    } catch (err) {
      notify({ title: 'Error', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleSavePermissions = async () => {
    if (!selectedRoleId) return;
    setSaving(true);
    try {
      await superAdminService.updateRole(selectedRoleId, { permissionKeys: draftPerms });
      notify({
        title: 'Permissions saved',
        description: 'Role permission matrix updated in PostgreSQL.',
        variant: 'success',
      });
      loadAll();
    } catch (err) {
      notify({ title: 'Save failed', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLocation = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    setSaving(true);
    try {
      if (locModal?.id) {
        await superAdminService.updateLocation(locModal.id, raw);
        notify({ title: 'Branch updated', variant: 'success' });
      } else {
        await superAdminService.createLocation(raw);
        notify({ title: 'Branch created', variant: 'success' });
      }
      setLocModal(null);
      loadAll();
    } catch (err) {
      notify({ title: 'Error', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDept = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    if (!raw.locationId) delete raw.locationId;
    setSaving(true);
    try {
      if (deptModal?.id) {
        await superAdminService.updateDepartment(deptModal.id, raw);
        notify({ title: 'Department updated', variant: 'success' });
      } else {
        await superAdminService.createDepartment(raw);
        notify({ title: 'Department created', variant: 'success' });
      }
      setDeptModal(null);
      loadAll();
    } catch (err) {
      notify({ title: 'Error', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateInvite = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    if (!raw.locationId) delete raw.locationId;
    if (!raw.departmentId) delete raw.departmentId;
    setSaving(true);
    try {
      const res = await superAdminService.createInvitation(raw);
      const link = `${window.location.origin}/accept-invitation?code=${res.invitation.code}&token=${res.inviteToken}`;
      navigator.clipboard?.writeText(link).catch(() => {});
      notify({
        title: 'Invitation created & link copied',
        description: `Code: ${res.invitation.code}`,
        variant: 'success',
      });
      setInvModal(false);
      loadAll();
    } catch (err) {
      notify({ title: 'Error', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const runConfirmDelete = async () => {
    if (!confirmState) return;
    setSaving(true);
    try {
      await confirmState.action();
      notify({ title: 'Deleted', description: confirmState.successMsg, variant: 'warning' });
      setConfirmState(null);
      loadAll();
    } catch (err) {
      notify({ title: 'Cannot delete', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // Group permissions by module for matrix view
  const permsByModule = permissions.reduce((acc, p) => {
    acc[p.module] = acc[p.module] || [];
    acc[p.module].push(p);
    return acc;
  }, {});

  return (
    <SuperAdminLayout activeSection={section} onSelectSection={setSection}>
      {offlineMsg && section !== 'profile' && (
        <div className="mb-5 rounded-2xl bg-warning-50 border border-warning-100 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-ink-secondary">
          <div className="flex items-start gap-2.5">
            <Database className="w-4 h-4 text-warning-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-warning-700">PostgreSQL Backend Required</p>
              <p className="mt-0.5 leading-relaxed">{offlineMsg}</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={loadAll}>
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </Button>
        </div>
      )}

      {section === 'overview' && (
        <OverviewView
          stats={stats}
          charts={charts}
          onNavigate={setSection}
          isOffline={Boolean(offlineMsg) && !loading}
        />
      )}

      {section === 'organizations' && (
        <div className="space-y-5 animate-fade-in">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-editorial text-2xl sm:text-[28px] font-semibold text-ink">
                Organizations
              </h1>
              <p className="text-sm text-ink-muted mt-1">
                Create, configure, activate/suspend, or remove tenant organizations.
              </p>
            </div>
            <Button size="sm" onClick={() => setOrgModal({})}>
              <Plus className="w-4 h-4" /> Add Organization
            </Button>
          </div>
          <div className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-subtle border-b border-border text-[11px] uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="py-3 px-4 font-semibold">Organization</th>
                  <th className="py-3 px-4 font-semibold">Tenant Code</th>
                  <th className="py-3 px-4 font-semibold">Plan</th>
                  <th className="py-3 px-4 font-semibold">Users / Branches / Depts</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {orgs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-ink-muted">
                      No organizations yet. Click &ldquo;Add Organization&rdquo; to create the first tenant.
                    </td>
                  </tr>
                ) : (
                  orgs.map((o) => (
                    <tr key={o.id} className="hover:bg-surface-subtle/50">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-ink">{o.name}</p>
                        <p className="text-[11px] text-ink-muted">{o.email}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-brand-700">{o.tenantCode}</td>
                      <td className="py-3.5 px-4 capitalize">{o.plan}</td>
                      <td className="py-3.5 px-4 tabular-nums text-ink-secondary">
                        {o.userCount} users · {o.branchCount} branches · {o.departmentCount} depts
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge
                          variant={o.status === 'active' ? 'emerald' : 'rose'}
                          size="xs"
                          dot
                        >
                          {o.status}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => setOrgModal(o)}
                          className="p-1.5 rounded-lg border border-border hover:bg-surface-subtle cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleOrgStatus(o)}
                          className="p-1.5 rounded-lg border border-border hover:bg-warning-50 cursor-pointer"
                          title={o.status === 'active' ? 'Suspend' : 'Activate'}
                        >
                          {o.status === 'active' ? (
                            <Ban className="w-3.5 h-3.5 text-warning-600" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 text-success-600" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              title: `Delete "${o.name}"?`,
                              message:
                                'Deleting removes the tenant and its branches/departments. Organizations with linked users are blocked unless reassigned.',
                              action: () => superAdminService.deleteOrganization(o.id),
                              successMsg: `${o.name} removed.`,
                            })
                          }
                          className="p-1.5 rounded-lg border border-danger-100 hover:bg-danger-50 text-danger-600 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'users' && (
        <div className="space-y-5 animate-fade-in">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-editorial text-2xl sm:text-[28px] font-semibold text-ink">
                Users
              </h1>
              <p className="text-sm text-ink-muted mt-1">
                Manage accounts, role assignments, and suspensions (last active Super Admin is safeguarded).
              </p>
            </div>
            <Button size="sm" onClick={() => setUserModal({})}>
              <Plus className="w-4 h-4" /> Add User
            </Button>
          </div>
          <div className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-subtle border-b border-border text-[11px] uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="py-3 px-4 font-semibold">User</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                  <th className="py-3 px-4 font-semibold">Organization</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-subtle/50">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-ink">
                        {u.fullName}{' '}
                        {u.adminId && (
                          <span className="font-mono text-[10.5px] text-brand-700">
                            @{u.adminId}
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-ink-muted">{u.email}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1">
                        {(u.roles || []).map((r) => (
                          <Badge
                            key={r.code}
                            variant={r.code === 'SUPER_ADMIN' ? 'dark' : 'green'}
                            size="xs"
                          >
                            {r.name}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-ink-secondary">
                      {u.organizationName || 'Platform'}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={u.status === 'active' ? 'emerald' : 'rose'} size="xs" dot>
                        {u.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => setUserModal(u)}
                        className="p-1.5 rounded-lg border border-border hover:bg-surface-subtle cursor-pointer"
                        title="Edit user / role"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const nextStatus = u.status === 'active' ? 'suspended' : 'active';
                            await superAdminService.updateUser(u.id, { status: nextStatus });
                            notify({ title: `User ${nextStatus}`, description: u.fullName, variant: 'success' });
                            loadAll();
                          } catch (err) {
                            notify({ title: 'Blocked', description: err.message, variant: 'error' });
                          }
                        }}
                        className="p-1.5 rounded-lg border border-border hover:bg-warning-50 cursor-pointer"
                        title={u.status === 'active' ? 'Suspend' : 'Reactivate'}
                      >
                        <Ban className="w-3.5 h-3.5 text-warning-600" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: `Delete "${u.fullName}"?`,
                            message:
                              'Deleting this user revokes all sessions immediately. The last active Super Admin cannot be deleted.',
                            action: () => superAdminService.deleteUser(u.id),
                            successMsg: `${u.fullName} removed.`,
                          })
                        }
                        className="p-1.5 rounded-lg border border-danger-100 hover:bg-danger-50 text-danger-600 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'roles' && (
        <div className="space-y-5 animate-fade-in">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-editorial text-2xl sm:text-[28px] font-semibold text-ink">
                Role Management
              </h1>
              <p className="text-sm text-ink-muted mt-1">
                Centralized system and custom organization roles persisted in PostgreSQL.
              </p>
            </div>
            <Button size="sm" onClick={() => setRoleModal({})}>
              <Plus className="w-4 h-4" /> Create Role
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {roles.map((r) => (
              <div
                key={r.id}
                className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] p-5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center">
                      <Shield className="w-4 h-4" />
                    </div>
                    <Badge variant={r.isSystem ? 'dark' : 'accent'} size="xs">
                      {r.isSystem ? 'System' : 'Custom'}
                    </Badge>
                  </div>
                  <h3 className="font-semibold text-sm text-ink mt-3">{r.name}</h3>
                  <p className="text-[11px] font-mono text-brand-700">{r.code}</p>
                  <p className="text-xs text-ink-muted mt-1.5 leading-relaxed">
                    {r.description || 'Custom workspace role.'}
                  </p>
                </div>
                <div className="pt-3 border-t border-border/80 flex items-center justify-between text-xs">
                  <span className="text-ink-muted tabular-nums">
                    {(r.permissions || []).length} perms · {r.userCount} users
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRoleId(r.id);
                      setSection('permissions');
                    }}
                    className="font-semibold text-brand-700 hover:underline cursor-pointer"
                  >
                    Permissions
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === 'permissions' && (
        <div className="space-y-5 animate-fade-in">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-editorial text-2xl sm:text-[28px] font-semibold text-ink">
                Permission Management
              </h1>
              <p className="text-sm text-ink-muted mt-1">
                Configure granular permissions per role (validated on every protected Express API).
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <select
                value={selectedRoleId}
                onChange={(e) => setSelectedRoleId(e.target.value)}
                className={`${saInputCls} w-56`}
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.code})
                  </option>
                ))}
              </select>
              <Button size="sm" onClick={handleSavePermissions} loading={saving}>
                <Save className="w-3.5 h-3.5" /> Save Matrix
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(permsByModule).map(([module, perms]) => (
              <div
                key={module}
                className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] p-4 space-y-2.5"
              >
                <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-700 border-b border-border pb-2">
                  {module}
                </h3>
                {perms.map((p) => {
                  const checked = draftPerms.includes(p.key);
                  return (
                    <label
                      key={p.key}
                      className="flex items-start justify-between gap-3 py-1 cursor-pointer text-xs"
                    >
                      <div>
                        <p className="font-mono font-semibold text-ink text-[11.5px]">{p.key}</p>
                        <p className="text-ink-muted text-[11px]">{p.description}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setDraftPerms((prev) =>
                            e.target.checked
                              ? [...prev, p.key]
                              : prev.filter((k) => k !== p.key)
                          )
                        }
                        className="w-4 h-4 mt-0.5 accent-brand-600 cursor-pointer shrink-0"
                      />
                    </label>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {section === 'locations' && (
        <div className="space-y-5 animate-fade-in">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-editorial text-2xl sm:text-[28px] font-semibold text-ink">
                Branches &amp; Locations
              </h1>
              <p className="text-sm text-ink-muted mt-1">
                Multi-branch physical offices and hubs across tenant organizations.
              </p>
            </div>
            <Button size="sm" onClick={() => setLocModal({})}>
              <Plus className="w-4 h-4" /> Add Branch
            </Button>
          </div>
          <div className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-subtle border-b border-border text-[11px] uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="py-3 px-4 font-semibold">Branch Name</th>
                  <th className="py-3 px-4 font-semibold">Organization</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">City / Country</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {locations.map((l) => (
                  <tr key={l.id} className="hover:bg-surface-subtle/50">
                    <td className="py-3.5 px-4 font-semibold text-ink">{l.name}</td>
                    <td className="py-3.5 px-4 text-ink-secondary">{l.organizationName}</td>
                    <td className="py-3.5 px-4 capitalize">{l.locationType}</td>
                    <td className="py-3.5 px-4 text-ink-muted">
                      {[l.city, l.country].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => setLocModal(l)}
                        className="p-1.5 rounded-lg border border-border hover:bg-surface-subtle cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: `Delete "${l.name}"?`,
                            message: 'Branches with assigned users cannot be deleted.',
                            action: () => superAdminService.deleteLocation(l.id),
                            successMsg: `${l.name} deleted.`,
                          })
                        }
                        className="p-1.5 rounded-lg border border-danger-100 hover:bg-danger-50 text-danger-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'departments' && (
        <div className="space-y-5 animate-fade-in">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-editorial text-2xl sm:text-[28px] font-semibold text-ink">
                Departments
              </h1>
              <p className="text-sm text-ink-muted mt-1">
                Organize teams and designations inside each tenant workspace.
              </p>
            </div>
            <Button size="sm" onClick={() => setDeptModal({})}>
              <Plus className="w-4 h-4" /> Add Department
            </Button>
          </div>
          <div className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-subtle border-b border-border text-[11px] uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="py-3 px-4 font-semibold">Department</th>
                  <th className="py-3 px-4 font-semibold">Organization</th>
                  <th className="py-3 px-4 font-semibold">Branch</th>
                  <th className="py-3 px-4 font-semibold">Members</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {departments.map((d) => (
                  <tr key={d.id} className="hover:bg-surface-subtle/50">
                    <td className="py-3.5 px-4 font-semibold text-ink">{d.name}</td>
                    <td className="py-3.5 px-4 text-ink-secondary">{d.organizationName}</td>
                    <td className="py-3.5 px-4 text-ink-muted">{d.locationName || 'All'}</td>
                    <td className="py-3.5 px-4 tabular-nums">{d.memberCount}</td>
                    <td className="py-3.5 px-4 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => setDeptModal(d)}
                        className="p-1.5 rounded-lg border border-border hover:bg-surface-subtle cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: `Delete "${d.name}"?`,
                            message: 'Departments with assigned members cannot be deleted.',
                            action: () => superAdminService.deleteDepartment(d.id),
                            successMsg: `${d.name} deleted.`,
                          })
                        }
                        className="p-1.5 rounded-lg border border-danger-100 hover:bg-danger-50 text-danger-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'invitations' && (
        <div className="space-y-5 animate-fade-in">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-editorial text-2xl sm:text-[28px] font-semibold text-ink">
                Invitations
              </h1>
              <p className="text-sm text-ink-muted mt-1">
                Issue, resend, and revoke locked-role invitations stored in PostgreSQL.
              </p>
            </div>
            <Button size="sm" onClick={() => setInvModal(true)}>
              <Plus className="w-4 h-4" /> Send Invitation
            </Button>
          </div>
          <div className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-subtle border-b border-border text-[11px] uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 font-semibold">Organization</th>
                  <th className="py-3 px-4 font-semibold">Assigned Role</th>
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {invitations.map((inv) => (
                  <tr key={inv.id} className="hover:bg-surface-subtle/50">
                    <td className="py-3.5 px-4 font-semibold text-ink">{inv.email}</td>
                    <td className="py-3.5 px-4 text-ink-secondary">{inv.organizationName}</td>
                    <td className="py-3.5 px-4">
                      <Badge variant="green" size="xs">
                        {inv.roleName}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-brand-700">{inv.code}</td>
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          inv.status === 'pending'
                            ? 'amber'
                            : inv.status === 'accepted'
                            ? 'emerald'
                            : 'rose'
                        }
                        size="xs"
                        dot
                      >
                        {inv.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                      {inv.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(inv.code).catch(() => {});
                              notify({ title: 'Code copied', description: inv.code, variant: 'info' });
                            }}
                            className="p-1.5 rounded-lg border border-border hover:bg-surface-subtle cursor-pointer"
                            title="Copy code"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await superAdminService.resendInvitation(inv.id);
                              notify({ title: 'Invitation resent', variant: 'success' });
                              loadAll();
                            }}
                            className="p-1.5 rounded-lg border border-border hover:bg-brand-50 text-brand-700 cursor-pointer"
                            title="Resend"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await superAdminService.revokeInvitation(inv.id);
                              notify({ title: 'Invitation revoked', variant: 'warning' });
                              loadAll();
                            }}
                            className="p-1.5 rounded-lg border border-danger-100 hover:bg-danger-50 text-danger-600 cursor-pointer"
                            title="Revoke"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'reports' && <ReportsView stats={stats} charts={charts} />}
      {section === 'audit-logs' && <AuditLogsView logs={auditLogs} onRefresh={loadAll} />}
      {section === 'settings' && <PlatformSettingsView />}
      {section === 'profile' && <ProfileView />}

      {/* ============== MODALS ============== */}
      <Modal
        open={Boolean(orgModal)}
        onClose={() => setOrgModal(null)}
        title={orgModal?.id ? 'Edit Organization' : 'Add Organization'}
      >
        <form onSubmit={handleSaveOrg} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Organization Name">
              <input name="name" required defaultValue={orgModal?.name || ''} className={saInputCls} />
            </Field>
            <Field label="Organization Email">
              <input name="email" type="email" required defaultValue={orgModal?.email || ''} className={saInputCls} />
            </Field>
            <Field label="Industry" optional>
              <input name="industry" defaultValue={orgModal?.industry || ''} className={saInputCls} />
            </Field>
            <Field label="Plan">
              <select name="plan" defaultValue={orgModal?.plan || 'standard'} className={saInputCls}>
                <option value="standard">Standard</option>
                <option value="growth">Growth</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </Field>
            <Field label="Country" optional>
              <input name="country" defaultValue={orgModal?.country || 'India'} className={saInputCls} />
            </Field>
            <Field label="City" optional>
              <input name="city" defaultValue={orgModal?.city || ''} className={saInputCls} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => setOrgModal(null)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving}>Save Organization</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(userModal)}
        onClose={() => setUserModal(null)}
        title={userModal?.id ? 'Edit User' : 'Add User'}
      >
        <form onSubmit={handleSaveUser} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Full Name">
              <input name="fullName" required defaultValue={userModal?.fullName || ''} className={saInputCls} />
            </Field>
            <Field label="Email">
              <input name="email" type="email" required defaultValue={userModal?.email || ''} className={saInputCls} />
            </Field>
            <Field label="Role">
              <select
                name="roleCode"
                defaultValue={userModal?.roles?.[0]?.code || 'EMPLOYEE'}
                className={saInputCls}
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.code}>{r.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Organization" optional>
              <select
                name="organizationId"
                defaultValue={userModal?.organizationId || ''}
                className={saInputCls}
              >
                <option value="">Platform (Super Admin)</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </Field>
            {!userModal?.id && (
              <>
                <Field label="Admin ID" optional>
                  <input name="adminId" className={saInputCls} placeholder="e.g. john.doe" />
                </Field>
                <Field label="Initial Password">
                  <input name="password" type="password" required minLength={8} className={saInputCls} />
                </Field>
              </>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => setUserModal(null)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving}>Save User</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(roleModal)}
        onClose={() => setRoleModal(null)}
        title={roleModal?.id ? 'Edit Role' : 'Create Role'}
      >
        <form onSubmit={handleSaveRole} className="space-y-3.5">
          {!roleModal?.id && (
            <Field label="Role Code (UPPER_SNAKE)">
              <input name="code" required placeholder="COMPLIANCE_LEAD" className={saInputCls} />
            </Field>
          )}
          <Field label="Role Name">
            <input name="name" required defaultValue={roleModal?.name || ''} className={saInputCls} />
          </Field>
          <Field label="Description" optional>
            <input name="description" defaultValue={roleModal?.description || ''} className={saInputCls} />
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => setRoleModal(null)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving}>Save Role</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(locModal)}
        onClose={() => setLocModal(null)}
        title={locModal?.id ? 'Edit Branch / Location' : 'Add Branch / Location'}
      >
        <form onSubmit={handleSaveLocation} className="space-y-3.5">
          {!locModal?.id && (
            <Field label="Organization">
              <select name="organizationId" required className={saInputCls}>
                {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </Field>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Branch Name">
              <input name="name" required defaultValue={locModal?.name || ''} className={saInputCls} />
            </Field>
            <Field label="Type">
              <select name="locationType" defaultValue={locModal?.locationType || 'branch'} className={saInputCls}>
                <option value="headquarters">Headquarters</option>
                <option value="branch">Branch</option>
                <option value="office">Office</option>
                <option value="warehouse">Warehouse</option>
                <option value="remote_hub">Remote Hub</option>
              </select>
            </Field>
            <Field label="City" optional>
              <input name="city" defaultValue={locModal?.city || ''} className={saInputCls} />
            </Field>
            <Field label="Country" optional>
              <input name="country" defaultValue={locModal?.country || 'India'} className={saInputCls} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => setLocModal(null)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving}>Save Branch</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deptModal)}
        onClose={() => setDeptModal(null)}
        title={deptModal?.id ? 'Edit Department' : 'Add Department'}
      >
        <form onSubmit={handleSaveDept} className="space-y-3.5">
          {!deptModal?.id && (
            <Field label="Organization">
              <select name="organizationId" required className={saInputCls}>
                {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </Field>
          )}
          <Field label="Department Name">
            <input name="name" required defaultValue={deptModal?.name || ''} className={saInputCls} />
          </Field>
          <Field label="Branch" optional>
            <select name="locationId" defaultValue={deptModal?.locationId || ''} className={saInputCls}>
              <option value="">All branches</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => setDeptModal(null)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving}>Save Department</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={invModal}
        onClose={() => setInvModal(false)}
        title="Send Employee Invitation"
      >
        <form onSubmit={handleCreateInvite} className="space-y-3.5">
          <Field label="Organization">
            <select name="organizationId" required className={saInputCls}>
              {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Recipient Email">
              <input name="email" type="email" required className={saInputCls} />
            </Field>
            <Field label="Assigned Role">
              <select name="roleCode" defaultValue="EMPLOYEE" className={saInputCls}>
                {roles.filter((r) => r.code !== 'SUPER_ADMIN').map((r) => (
                  <option key={r.id} value={r.code}>{r.name}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => setInvModal(false)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving}>Generate Invite Link</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={runConfirmDelete}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        loading={saving}
      />
    </SuperAdminLayout>
  );
}
