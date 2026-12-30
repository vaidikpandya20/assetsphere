import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Shield,
  Plus,
  Copy,
  Eye,
  Pencil,
  Users,
  Trash2,
  Power,
  AlertTriangle,
  Lock,
  Save,
  RotateCcw,
  CheckSquare,
  Square,
  GitCompare,
  UserSearch,
  History,
  Grid3X3,
  Layers,
} from 'lucide-react';
import {
  SaBadge,
  SaButton,
  SaConfirmDialog,
  SaEmptyState,
  SaField,
  SaModal,
  SaPageHeader,
} from './saUi';
import {
  PermissionHistorySection,
  RoleComparisonSection,
  UserAccessLookupSection,
} from './AccessControlSections';
import { superAdminService } from '../../services/superAdminService';
import { useToast } from '../../context/ToastContext';

const SCOPE_LABELS = {
  platform: 'Platform-wide',
  organization: 'Own organization',
  branches: 'Assigned branches',
  department: 'Assigned department',
  own: 'Own records',
};

const TABS = [
  { id: 'system', label: 'System Roles', icon: Shield },
  { id: 'custom', label: 'Custom Roles', icon: Layers },
  { id: 'matrix', label: 'Permission Matrix', icon: Grid3X3 },
  { id: 'compare', label: 'Role Comparison', icon: GitCompare },
  { id: 'lookup', label: 'User Access Lookup', icon: UserSearch },
  { id: 'history', label: 'Permission History', icon: History },
];

export default function AccessControlPage() {
  const { notify } = useToast();
  const [tab, setTab] = useState('system');
  const [roles, setRoles] = useState([]);
  const [catalog, setCatalog] = useState(null);
  const [loading, setLoading] = useState(true);

  // Matrix state
  const [matrixRoleId, setMatrixRoleId] = useState('');
  const [draftMatrix, setDraftMatrix] = useState([]);
  const [draftScope, setDraftScope] = useState('organization');
  const [reason, setReason] = useState('');
  const [matrixSearch, setMatrixSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [saving, setSaving] = useState(false);

  // Modals
  const [detailRole, setDetailRole] = useState(null);
  const [assignedModal, setAssignedModal] = useState(null);
  const [editModal, setEditModal] = useState(null); // {} = create, role = edit
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, cRes] = await Promise.all([
        superAdminService.listRoles(),
        superAdminService.getAccessCatalog(),
      ]);
      const loadedRoles = rRes.roles || [];
      setRoles(loadedRoles);
      setCatalog(cRes);
      if (loadedRoles.length && !matrixRoleId) {
        const defaultRole = loadedRoles.find((r) => r.code === 'ORGANIZATION_ADMIN') || loadedRoles[0];
        setMatrixRoleId(defaultRole.id);
        setDraftMatrix(defaultRole.matrixPermissions || []);
        setDraftScope(defaultRole.accessScope || 'organization');
      }
    } catch (err) {
      notify({ title: 'Failed to load access control data', description: err.message, variant: 'error' });
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeMatrixRole = useMemo(
    () => roles.find((r) => r.id === matrixRoleId) || null,
    [roles, matrixRoleId]
  );

  useEffect(() => {
    if (activeMatrixRole) {
      setDraftMatrix(activeMatrixRole.matrixPermissions || []);
      setDraftScope(activeMatrixRole.accessScope || 'organization');
      setReason('');
    }
  }, [activeMatrixRole]);

  const systemRoles = useMemo(() => roles.filter((r) => r.isSystem), [roles]);
  const customRoles = useMemo(() => roles.filter((r) => !r.isSystem), [roles]);

  const visibleModules = useMemo(() => {
    if (!catalog) return [];
    const q = matrixSearch.trim().toLowerCase();
    return catalog.modules.filter((m) => {
      if (moduleFilter !== 'all' && m.id !== moduleFilter) return false;
      if (!q) return true;
      return m.label.toLowerCase().includes(q) || m.id.toLowerCase().includes(q);
    });
  }, [catalog, matrixSearch, moduleFilter]);

  const isDirty = useMemo(() => {
    if (!activeMatrixRole) return false;
    const a = [...(activeMatrixRole.matrixPermissions || [])].sort().join(',');
    const b = [...draftMatrix].sort().join(',');
    return a !== b || draftScope !== activeMatrixRole.accessScope;
  }, [activeMatrixRole, draftMatrix, draftScope]);

  const changedCount = useMemo(() => {
    if (!activeMatrixRole) return 0;
    const prev = new Set(activeMatrixRole.matrixPermissions || []);
    const next = new Set(draftMatrix);
    let count = draftScope !== activeMatrixRole.accessScope ? 1 : 0;
    for (const k of next) if (!prev.has(k)) count += 1;
    for (const k of prev) if (!next.has(k)) count += 1;
    return count;
  }, [activeMatrixRole, draftMatrix, draftScope]);

  const isPlatformEditing =
    activeMatrixRole?.code === 'SUPER_ADMIN' || draftScope === 'platform';

  const handleToggleCell = (key) => {
    const meta = catalog?.matrixMeta?.[key];
    if (meta?.platformOnly && !isPlatformEditing) {
      notify({
        title: 'Restricted platform permission',
        description: 'Organization-level roles cannot hold platform-only privileges.',
        variant: 'warning',
      });
      return;
    }
    setDraftMatrix((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSelectAllVisible = () => {
    if (!catalog) return;
    const addKeys = [];
    for (const m of visibleModules) {
      for (const a of catalog.actions) {
        const key = `${m.id}.${a.id}`;
        if (catalog.matrixMeta?.[key]?.platformOnly && !isPlatformEditing) continue;
        addKeys.push(key);
      }
    }
    setDraftMatrix((prev) => Array.from(new Set([...prev, ...addKeys])));
  };

  const handleClearAllVisible = () => {
    if (!catalog) return;
    const removeSet = new Set(
      visibleModules.flatMap((m) => catalog.actions.map((a) => `${m.id}.${a.id}`))
    );
    setDraftMatrix((prev) => prev.filter((k) => !removeSet.has(k)));
  };

  const handleSaveMatrix = async () => {
    if (!activeMatrixRole) return;
    setSaving(true);
    try {
      const res = await superAdminService.updateRole(activeMatrixRole.id, {
        accessScope: draftScope,
        matrixPermissions: draftMatrix,
        reason: reason.trim() || 'Permission matrix update',
      });
      notify({
        title: 'Permissions saved to MongoDB',
        description: `${res.changesLogged} change(s) recorded in immutable history.`,
        variant: 'success',
      });
      setReason('');
      loadAll();
    } catch (err) {
      notify({ title: 'Save blocked', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleViewUsers = async (role) => {
    try {
      const res = await superAdminService.getRoleUsers(role.id);
      setAssignedModal(res);
    } catch (err) {
      notify({ title: 'Error', description: err.message, variant: 'error' });
    }
  };

  const handleDuplicate = async (role) => {
    try {
      const res = await superAdminService.duplicateRole(role.id);
      notify({
        title: 'Role duplicated',
        description: `Created custom role "${res.role.name}".`,
        variant: 'success',
      });
      loadAll();
      setTab('custom');
    } catch (err) {
      notify({ title: 'Duplicate failed', description: err.message, variant: 'error' });
    }
  };

  const handleToggleStatus = async (role) => {
    const next = role.status === 'active' ? 'inactive' : 'active';
    try {
      await superAdminService.setRoleStatus(role.id, next, `Set ${next} from Access Control Center`);
      notify({ title: `${role.name} is now ${next}`, variant: 'success' });
      loadAll();
    } catch (err) {
      notify({ title: 'Action blocked', description: err.message, variant: 'error' });
    }
  };

  const handleSaveRoleModal = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const payload = {
      name: String(form.get('name')),
      description: String(form.get('description') || ''),
      accessScope: String(form.get('accessScope') || 'organization'),
      reason: String(form.get('reason') || ''),
      ...(!editModal?.id ? { code: String(form.get('code')) } : {}),
    };
    setSaving(true);
    try {
      if (editModal?.id) {
        await superAdminService.updateRole(editModal.id, payload);
        notify({ title: 'Role updated', variant: 'success' });
      } else {
        await superAdminService.createRole(payload);
        notify({ title: 'Custom role created', variant: 'success' });
        setTab('custom');
      }
      setEditModal(null);
      loadAll();
    } catch (err) {
      notify({ title: 'Error', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const renderRoleCards = (list, isCustom = false) => {
    if (list.length === 0) {
      return (
        <div className="sa-card">
          <SaEmptyState
            icon={Layers}
            title={isCustom ? 'No custom roles yet' : 'No system roles loaded'}
            description={
              isCustom
                ? 'Create a custom role or duplicate any system role to tailor tenant permissions.'
                : undefined
            }
            action={
              isCustom && (
                <SaButton size="sm" onClick={() => setEditModal({})}>
                  <Plus className="w-4 h-4" /> Create Custom Role
                </SaButton>
              )
            }
          />
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {list.map((r) => {
          const isSuper = r.code === 'SUPER_ADMIN';
          return (
            <article
              key={r.id}
              className="sa-card sa-card-hover p-5 flex flex-col justify-between gap-4 relative overflow-hidden"
            >
              {isSuper && (
                <span className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#8F1D2C] via-[#B3263A] to-transparent" />
              )}

              <div>
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
                      isSuper
                        ? 'bg-[#8F1D2C]/22 border-[#B3263A]/45 text-[#E06C7A]'
                        : 'bg-[#27272B] border-[#343438] text-[#D4D4D8]'
                    }`}
                  >
                    <Shield className="w-4 h-4" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <SaBadge variant={r.status === 'active' ? 'success' : 'error'} dot>
                      {r.status}
                    </SaBadge>
                  </div>
                </div>

                <h3 className="font-display text-[15px] font-bold text-[#F5F5F5] mt-3 leading-snug">
                  {r.name}
                </h3>
                <p className="font-mono text-[10.5px] text-[#E06C7A] mt-0.5">{r.code}</p>
                <p className="text-xs text-[#A5A5AA] mt-2 leading-relaxed line-clamp-2">
                  {r.description || 'Custom workspace role.'}
                </p>

                <div className="mt-3.5 pt-3 border-t border-[#2B2B2F] space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#76767D]">Access Scope</span>
                    <span className="font-medium text-[#D4D4D8]">
                      {SCOPE_LABELS[r.accessScope] || r.accessScope}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#76767D]">Users / Perms</span>
                    <span className="font-mono text-[#F5F5F5] tabular-nums">
                      {r.userCount} users · {r.matrixPermissions?.length || 0} perms
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#76767D]">Modified</span>
                    <span className="text-[#A5A5AA] tabular-nums">
                      {r.updatedAt ? new Date(r.updatedAt).toLocaleDateString() : '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action bar */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setDetailRole(r)}
                  className="inline-flex items-center gap-1 h-7 px-2 rounded-lg border border-[#343438] bg-[#27272B] hover:bg-[#313136] text-[11px] font-medium text-[#D4D4D8] cursor-pointer"
                  title="View details"
                >
                  <Eye className="w-3 h-3" /> Details
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMatrixRoleId(r.id);
                    setTab('matrix');
                  }}
                  className="inline-flex items-center gap-1 h-7 px-2 rounded-lg border border-[#B3263A]/35 bg-[#8F1D2C]/16 hover:bg-[#8F1D2C]/28 text-[11px] font-semibold text-[#F4B4BD] cursor-pointer"
                  title="Edit permissions"
                >
                  <Pencil className="w-3 h-3" /> Matrix
                </button>
                <button
                  type="button"
                  onClick={() => handleViewUsers(r)}
                  className="p-1.5 rounded-lg border border-[#343438] bg-[#27272B] hover:bg-[#313136] text-[#A5A5AA] hover:text-[#F5F5F5] cursor-pointer"
                  title="View assigned users"
                >
                  <Users className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDuplicate(r)}
                  className="p-1.5 rounded-lg border border-[#343438] bg-[#27272B] hover:bg-[#313136] text-[#A5A5AA] hover:text-[#F5F5F5] cursor-pointer"
                  title="Duplicate role"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                {!isSuper && (
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(r)}
                    className="p-1.5 rounded-lg border border-[#343438] bg-[#27272B] hover:bg-[#313136] text-[#D69B42] cursor-pointer"
                    title={r.status === 'active' ? 'Deactivate role' : 'Activate role'}
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                )}
                {isCustom && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(r)}
                    className="p-1.5 rounded-lg border border-[#D94B55]/35 bg-[#D94B55]/10 hover:bg-[#D94B55]/20 text-[#F29BA1] cursor-pointer"
                    title="Delete custom role"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <SaPageHeader
        badge={
          <>
            <SaBadge variant="crimson" dot>
              RBAC · Deny by Default
            </SaBadge>
            <span className="text-[11px] text-[#76767D]">
              {roles.length} roles · {catalog?.modules?.length || 16} modules ×{' '}
              {catalog?.actions?.length || 7} actions
            </span>
          </>
        }
        title="Platform Access Control Center"
        subtitle="Centralized MongoDB-backed role governance, editable permission matrix, scope enforcement, comparison, user lookup, and tamper-resistant change history."
        actions={
          <SaButton size="sm" onClick={() => setEditModal({})}>
            <Plus className="w-4 h-4" /> Create Custom Role
          </SaButton>
        }
      />

      {/* 6 Main Section Tabs */}
      <div className="flex flex-wrap items-center gap-1 bg-[#171719] p-1.5 rounded-xl border border-[#343438]">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-[#8F1D2C] text-[#F5F5F5] shadow-sm shadow-black/40'
                  : 'text-[#A5A5AA] hover:text-[#F5F5F5] hover:bg-[#27272B]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* SECTION 1: SYSTEM ROLES */}
      {tab === 'system' && !loading && renderRoleCards(systemRoles, false)}

      {/* SECTION 2: CUSTOM ROLES */}
      {tab === 'custom' && !loading && renderRoleCards(customRoles, true)}

      {/* SECTION 3: PERMISSION MATRIX */}
      {tab === 'matrix' && catalog && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="sa-card p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4">
                <SaField label="Editing Role">
                  <select
                    value={matrixRoleId}
                    onChange={(e) => setMatrixRoleId(e.target.value)}
                    className="sa-input"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.code})
                      </option>
                    ))}
                  </select>
                </SaField>
              </div>
              <div className="md:col-span-3">
                <SaField label="Access Scope">
                  <select
                    value={draftScope}
                    disabled={activeMatrixRole?.code === 'SUPER_ADMIN'}
                    onChange={(e) => setDraftScope(e.target.value)}
                    className="sa-input disabled:opacity-60"
                  >
                    {catalog.accessScopes
                      .filter(
                        (s) => activeMatrixRole?.code === 'SUPER_ADMIN' || s.id !== 'platform'
                      )
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                  </select>
                </SaField>
              </div>
              <div className="md:col-span-3">
                <SaField label="Module Filter">
                  <select
                    value={moduleFilter}
                    onChange={(e) => setModuleFilter(e.target.value)}
                    className="sa-input"
                  >
                    <option value="all">All 16 modules</option>
                    {catalog.modules.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </SaField>
              </div>
              <div className="md:col-span-2">
                <SaField label="Search">
                  <input
                    type="text"
                    value={matrixSearch}
                    onChange={(e) => setMatrixSearch(e.target.value)}
                    placeholder="Find module..."
                    className="sa-input"
                  />
                </SaField>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#2B2B2F]">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#A5A5AA]">
                <span className="inline-flex items-center gap-1 text-[#EFC378]">
                  <AlertTriangle className="w-3.5 h-3.5" /> Sensitive permission
                </span>
                <span className="inline-flex items-center gap-1 text-[#F29BA1]">
                  <Lock className="w-3.5 h-3.5" /> Platform-only (blocked for org roles)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SaButton variant="secondary" size="sm" onClick={handleSelectAllVisible}>
                  <CheckSquare className="w-3.5 h-3.5" /> Select All
                </SaButton>
                <SaButton variant="secondary" size="sm" onClick={handleClearAllVisible}>
                  <Square className="w-3.5 h-3.5" /> Clear All
                </SaButton>
              </div>
            </div>
          </div>

          {/* Interactive Grid */}
          <div className="sa-card overflow-x-auto sa-scroll">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#171719] border-b border-[#343438] text-[10.5px] uppercase tracking-wider text-[#A5A5AA]">
                <tr>
                  <th className="py-3 px-4 font-semibold min-w-[170px]">Module</th>
                  {catalog.actions.map((a) => (
                    <th key={a.id} className="py-3 px-3 font-semibold text-center whitespace-nowrap">
                      {a.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B2B2F]">
                {visibleModules.map((m) => (
                  <tr key={m.id} className="hover:bg-[#27272B]/45 transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#F5F5F5] whitespace-nowrap">
                      {m.label}
                      {m.platformOnly && (
                        <SaBadge variant="crimson" className="ml-2">
                          Platform
                        </SaBadge>
                      )}
                    </td>
                    {catalog.actions.map((a) => {
                      const key = `${m.id}.${a.id}`;
                      const meta = catalog.matrixMeta?.[key];
                      const checked = draftMatrix.includes(key);
                      const locked = meta?.platformOnly && !isPlatformEditing;

                      return (
                        <td key={key} className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => handleToggleCell(key)}
                            title={
                              locked
                                ? `${key} — Platform-only (cannot assign to org role)`
                                : `${key}${meta?.sensitive ? ' (Sensitive permission)' : ''}`
                            }
                            className={`relative inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-all ${
                              locked
                                ? 'bg-[#171719] border-[#2B2B2F] text-[#4E4E54] cursor-not-allowed'
                                : checked
                                ? meta?.sensitive
                                  ? 'bg-[#8F1D2C]/28 border-[#B3263A] text-[#F5F5F5] cursor-pointer'
                                  : 'bg-[#36966B]/22 border-[#36966B]/60 text-[#7FD3AD] cursor-pointer'
                                : 'bg-[#27272B] border-[#343438] text-transparent hover:border-[#56565E] cursor-pointer'
                            }`}
                          >
                            {locked ? (
                              <Lock className="w-3 h-3" />
                            ) : (
                              <>
                                <CheckSquare className={`w-3.5 h-3.5 ${checked ? 'opacity-100' : 'opacity-0'}`} />
                                {meta?.sensitive && !locked && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-full bg-[#D69B42] absolute top-0.5 right-0.5"
                                    aria-hidden="true"
                                  />
                                )}
                              </>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Save / Cancel Bar */}
          <div className="sa-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
              <SaBadge variant={isDirty ? 'warning' : 'success'} dot>
                {isDirty ? `${changedCount} unsaved change(s)` : 'Saved in MongoDB'}
              </SaBadge>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for change (logged in Permission History)..."
                className="sa-input max-w-md"
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <SaButton
                variant="secondary"
                size="sm"
                disabled={!isDirty || saving}
                onClick={() => {
                  setDraftMatrix(activeMatrixRole?.matrixPermissions || []);
                  setDraftScope(activeMatrixRole?.accessScope || 'organization');
                  setReason('');
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" /> Cancel
              </SaButton>
              <SaButton size="sm" disabled={!isDirty} loading={saving} onClick={handleSaveMatrix}>
                <Save className="w-3.5 h-3.5" /> Save Changes
              </SaButton>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: ROLE COMPARISON */}
      {tab === 'compare' && <RoleComparisonSection roles={roles} catalog={catalog} />}

      {/* SECTION 5: USER ACCESS LOOKUP */}
      {tab === 'lookup' && <UserAccessLookupSection />}

      {/* SECTION 6: PERMISSION HISTORY */}
      {tab === 'history' && <PermissionHistorySection roles={roles} />}

      {/* MODAL: VIEW ROLE DETAILS */}
      <SaModal
        open={Boolean(detailRole)}
        onClose={() => setDetailRole(null)}
        title={detailRole?.name || 'Role Details'}
        subtitle={detailRole?.code}
        wide
      >
        {detailRole && (
          <div className="space-y-4 text-xs">
            <p className="text-[#D4D4D8] leading-relaxed">{detailRole.description || '—'}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#171719] border border-[#2B2B2F] p-3">
                <span className="text-[#76767D]">Type</span>
                <p className="font-semibold text-[#F5F5F5] mt-0.5">
                  {detailRole.isSystem ? 'System' : 'Custom'}
                </p>
              </div>
              <div className="rounded-xl bg-[#171719] border border-[#2B2B2F] p-3">
                <span className="text-[#76767D]">Scope</span>
                <p className="font-semibold text-[#E06C7A] mt-0.5">
                  {SCOPE_LABELS[detailRole.accessScope] || detailRole.accessScope}
                </p>
              </div>
              <div className="rounded-xl bg-[#171719] border border-[#2B2B2F] p-3">
                <span className="text-[#76767D]">Assigned Users</span>
                <p className="font-semibold text-[#F5F5F5] tabular-nums mt-0.5">
                  {detailRole.userCount}
                </p>
              </div>
              <div className="rounded-xl bg-[#171719] border border-[#2B2B2F] p-3">
                <span className="text-[#76767D]">Matrix Perms</span>
                <p className="font-semibold text-[#F5F5F5] tabular-nums mt-0.5">
                  {detailRole.matrixPermissions?.length || 0}
                </p>
              </div>
            </div>
            <div>
              <p className="text-[#A5A5AA] font-semibold mb-2">Granted Matrix Permissions</p>
              <div className="flex flex-wrap gap-1.5 max-h-56 overflow-y-auto sa-scroll">
                {(detailRole.matrixPermissions || []).map((k) => (
                  <SaBadge key={k} variant="neutral" className="font-mono">
                    {k}
                  </SaBadge>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#2B2B2F]">
              <SaButton variant="secondary" size="sm" onClick={() => setDetailRole(null)}>
                Close
              </SaButton>
              <SaButton
                size="sm"
                onClick={() => {
                  setMatrixRoleId(detailRole.id);
                  setDetailRole(null);
                  setTab('matrix');
                }}
              >
                Edit in Permission Matrix
              </SaButton>
            </div>
          </div>
        )}
      </SaModal>

      {/* MODAL: ASSIGNED USERS */}
      <SaModal
        open={Boolean(assignedModal)}
        onClose={() => setAssignedModal(null)}
        title={`Users Assigned to ${assignedModal?.role?.name || ''}`}
        subtitle={`${assignedModal?.users?.length || 0} user(s)`}
      >
        <div className="space-y-2 text-xs">
          {!assignedModal?.users?.length ? (
            <p className="py-6 text-center text-[#76767D]">No users currently assigned to this role.</p>
          ) : (
            assignedModal.users.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-[#171719] border border-[#2B2B2F] px-3.5 py-2.5"
              >
                <div>
                  <p className="font-semibold text-[#F5F5F5]">
                    {u.fullName}{' '}
                    {u.adminId && <span className="font-mono text-[#E06C7A]">@{u.adminId}</span>}
                  </p>
                  <p className="text-[11px] text-[#A5A5AA]">
                    {u.email} · {u.organizationName}
                  </p>
                </div>
                <SaBadge variant={u.status === 'active' ? 'success' : 'error'}>{u.status}</SaBadge>
              </div>
            ))
          )}
        </div>
      </SaModal>

      {/* MODAL: CREATE / EDIT ROLE */}
      <SaModal
        open={Boolean(editModal)}
        onClose={() => setEditModal(null)}
        title={editModal?.id ? 'Edit Role Configuration' : 'Create Custom Role'}
      >
        <form onSubmit={handleSaveRoleModal} className="space-y-3.5">
          {!editModal?.id && (
            <SaField label="Role Code (UPPER_SNAKE)">
              <input name="code" required placeholder="COMPLIANCE_REVIEWER" className="sa-input font-mono uppercase" />
            </SaField>
          )}
          <SaField label="Role Name">
            <input name="name" required defaultValue={editModal?.name || ''} className="sa-input" />
          </SaField>
          <SaField label="Access Scope">
            <select
              name="accessScope"
              defaultValue={editModal?.accessScope || 'organization'}
              className="sa-input"
            >
              {(catalog?.accessScopes || [])
                .filter((s) => s.id !== 'platform')
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label} — {s.description}
                  </option>
                ))}
            </select>
          </SaField>
          <SaField label="Description" optional>
            <input name="description" defaultValue={editModal?.description || ''} className="sa-input" />
          </SaField>
          <SaField label="Change Reason" optional>
            <input name="reason" placeholder="Reason for audit log..." className="sa-input" />
          </SaField>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#2B2B2F]">
            <SaButton variant="secondary" size="sm" onClick={() => setEditModal(null)}>
              Cancel
            </SaButton>
            <SaButton type="submit" size="sm" loading={saving}>
              Save Role
            </SaButton>
          </div>
        </form>
      </SaModal>

      {/* DELETE CUSTOM ROLE CONFIRM */}
      <SaConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete custom role "${deleteTarget?.name}"?`}
        message="Only unassigned custom roles can be deleted. System roles are permanently protected."
        onConfirm={async () => {
          try {
            await superAdminService.deleteRole(deleteTarget.id);
            notify({ title: 'Custom role deleted', variant: 'warning' });
            setDeleteTarget(null);
            loadAll();
          } catch (err) {
            notify({ title: 'Blocked', description: err.message, variant: 'error' });
          }
        }}
      />
    </div>
  );
}
