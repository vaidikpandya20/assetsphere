import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  ShieldCheck,
  AlertTriangle,
  Check,
  Minus,
  Building2,
  MapPin,
  Network,
  User,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { SaBadge, SaButton, SaEmptyState } from './saUi';
import { superAdminService } from '../../services/superAdminService';

const SCOPE_LABELS = {
  platform: 'Platform-wide',
  organization: 'Own organization',
  branches: 'Assigned branches',
  department: 'Assigned department',
  own: 'Own records',
};

export function RoleComparisonSection({ roles, catalog }) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [diffOnly, setDiffOnly] = useState(false);

  useEffect(() => {
    if (roles.length >= 2 && selectedIds.length === 0) {
      setSelectedIds(roles.slice(0, 3).map((r) => r.id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roles]);

  const toggleRole = (id) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length <= 2 ? prev : prev.filter((x) => x !== id);
      }
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const comparedRoles = useMemo(
    () => selectedIds.map((id) => roles.find((r) => r.id === id)).filter(Boolean),
    [selectedIds, roles]
  );

  const rows = useMemo(() => {
    if (!catalog) return [];
    const list = [];
    for (const m of catalog.modules) {
      for (const a of catalog.actions) {
        const key = `${m.id}.${a.id}`;
        const values = comparedRoles.map((r) => (r.matrixPermissions || []).includes(key));
        const allSame = values.every((v) => v === values[0]);
        if (diffOnly && allSame) continue;
        list.push({
          key,
          moduleLabel: m.label,
          actionLabel: a.label,
          sensitive: Boolean(catalog.matrixMeta?.[key]?.sensitive),
          values,
        });
      }
    }
    return list;
  }, [catalog, comparedRoles, diffOnly]);

  return (
    <div className="space-y-4">
      <div className="sa-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#F5F5F5]">Compare Roles Side-by-Side</h3>
            <p className="text-xs text-[#A5A5AA]">
              Select 2 to 4 roles to compare effective module permissions.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#D4D4D8] cursor-pointer">
            <input
              type="checkbox"
              checked={diffOnly}
              onChange={(e) => setDiffOnly(e.target.checked)}
              className="accent-[#8F1D2C]"
            />
            Show differences only
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          {roles.map((r) => {
            const active = selectedIds.includes(r.id);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => toggleRole(r.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#8F1D2C]/22 border-[#B3263A]/60 text-[#F5F5F5]'
                    : 'bg-[#27272B] border-[#343438] text-[#A5A5AA] hover:text-[#F5F5F5]'
                }`}
              >
                {r.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="sa-card overflow-x-auto sa-scroll">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#171719] border-b border-[#343438] text-[11px] uppercase tracking-wider text-[#A5A5AA]">
            <tr>
              <th className="py-3 px-4 font-semibold">Module / Action</th>
              {comparedRoles.map((r) => (
                <th key={r.id} className="py-3 px-3 font-semibold text-center whitespace-nowrap">
                  <span className="text-[#F5F5F5] block">{r.name}</span>
                  <span className="text-[9.5px] font-mono text-[#76767D] normal-case">
                    {SCOPE_LABELS[r.accessScope] || r.accessScope}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2B2B2F]">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={comparedRoles.length + 1} className="py-10 text-center text-[#76767D]">
                  No differences found across the selected roles.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.key} className="hover:bg-[#27272B]/50">
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <span className="font-semibold text-[#F5F5F5]">{row.moduleLabel}</span>
                    <span className="text-[#76767D] mx-1.5">·</span>
                    <span className="text-[#D4D4D8]">{row.actionLabel}</span>
                    {row.sensitive && (
                      <AlertTriangle
                        className="w-3 h-3 text-[#D69B42] inline ml-1.5"
                        title="Sensitive permission"
                      />
                    )}
                  </td>
                  {row.values.map((granted, i) => (
                    <td key={`${row.key}-${i}`} className="py-2.5 px-3 text-center">
                      {granted ? (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-[#36966B]/18 text-[#7FD3AD] border border-[#36966B]/30">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-[#171719] text-[#56565C]">
                          <Minus className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function UserAccessLookupSection() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);

  const runSearch = useCallback(async (term = '') => {
    setLoading(true);
    try {
      const res = await superAdminService.lookupUserAccess(term);
      setResults(res.users || []);
      setSelected((prev) => {
        if (prev && res.users?.some((u) => u.id === prev.id)) {
          return res.users.find((u) => u.id === prev.id);
        }
        return res.users?.[0] || null;
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runSearch('');
  }, [runSearch]);

  const groupedEffective = useMemo(() => {
    const map = {};
    for (const key of selected?.effectiveMatrixPermissions || []) {
      const [mod, act] = key.split('.');
      map[mod] = map[mod] || [];
      map[mod].push(act);
    }
    return map;
  }, [selected]);

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(query);
        }}
        className="sa-card p-4 flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#76767D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search user by name, email, or Admin ID..."
            className="sa-input pl-9"
          />
        </div>
        <SaButton type="submit" size="md" loading={loading}>
          Lookup Access
        </SaButton>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <aside className="lg:col-span-4 sa-card p-3 space-y-1.5 max-h-[540px] overflow-y-auto sa-scroll">
          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#76767D]">
            Matching Accounts ({results.length})
          </p>
          {results.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#76767D]">No users match your search.</p>
          ) : (
            results.map((u) => {
              const active = selected?.id === u.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setSelected(u)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#8F1D2C]/18 border-[#B3263A]/50'
                      : 'bg-[#171719] border-[#2B2B2F] hover:border-[#424249]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#F5F5F5] truncate">{u.fullName}</p>
                    <SaBadge variant={u.status === 'active' ? 'success' : 'error'}>
                      {u.status}
                    </SaBadge>
                  </div>
                  <p className="text-[11px] text-[#A5A5AA] truncate mt-0.5">{u.email}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {u.roles.map((r) => (
                      <SaBadge key={r.code} variant={r.code === 'SUPER_ADMIN' ? 'crimson' : 'neutral'}>
                        {r.name}
                      </SaBadge>
                    ))}
                  </div>
                </button>
              );
            })
          )}
        </aside>

        <section className="lg:col-span-8 sa-card p-5 space-y-5">
          {!selected ? (
            <SaEmptyState icon={User} title="Select a user to inspect access" />
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#2B2B2F]">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#F5F5F5]">
                    {selected.fullName}{' '}
                    {selected.adminId && (
                      <span className="font-mono text-xs text-[#E06C7A]">@{selected.adminId}</span>
                    )}
                  </h3>
                  <p className="text-xs text-[#A5A5AA] mt-0.5">{selected.email}</p>
                </div>
                <SaBadge variant={selected.status === 'active' ? 'success' : 'error'} dot>
                  Account: {selected.status}
                </SaBadge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="rounded-xl bg-[#171719] border border-[#2B2B2F] p-3">
                  <span className="text-[#76767D] inline-flex items-center gap-1">
                    <Building2 className="w-3 h-3" /> Organization
                  </span>
                  <p className="font-semibold text-[#F5F5F5] mt-1">{selected.organizationName}</p>
                </div>
                <div className="rounded-xl bg-[#171719] border border-[#2B2B2F] p-3">
                  <span className="text-[#76767D] inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> Branch
                  </span>
                  <p className="font-semibold text-[#F5F5F5] mt-1">{selected.branchName}</p>
                </div>
                <div className="rounded-xl bg-[#171719] border border-[#2B2B2F] p-3">
                  <span className="text-[#76767D] inline-flex items-center gap-1">
                    <Network className="w-3 h-3" /> Department
                  </span>
                  <p className="font-semibold text-[#F5F5F5] mt-1">{selected.departmentName}</p>
                </div>
                <div className="rounded-xl bg-[#171719] border border-[#2B2B2F] p-3">
                  <span className="text-[#76767D] inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Access Scope
                  </span>
                  <p className="font-semibold text-[#E06C7A] mt-1">
                    {SCOPE_LABELS[selected.accessScope] || selected.accessScope}
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#A5A5AA]">
                    Effective Matrix Permissions ({selected.effectiveMatrixPermissions.length})
                  </h4>
                </div>
                {Object.keys(groupedEffective).length === 0 ? (
                  <p className="text-xs text-[#76767D]">
                    No active matrix permissions granted (deny-by-default).
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {Object.entries(groupedEffective).map(([mod, acts]) => (
                      <div key={mod} className="rounded-xl bg-[#171719] border border-[#2B2B2F] p-3">
                        <p className="text-[11px] font-mono font-semibold text-[#F5F5F5] capitalize mb-1.5">
                          {mod.replace('_', ' ')}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {acts.map((act) => (
                            <SaBadge key={`${mod}.${act}`} variant="neutral">
                              {act}
                            </SaBadge>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export function PermissionHistorySection({ roles }) {
  const [history, setHistory] = useState([]);
  const [chain, setChain] = useState(null);
  const [roleFilter, setRoleFilter] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await superAdminService.getPermissionHistory({
        ...(roleFilter ? { roleCode: roleFilter } : {}),
        ...(q.trim() ? { q: q.trim() } : {}),
      });
      setHistory(res.history || []);
      setChain(res.chain || null);
    } finally {
      setLoading(false);
    }
  }, [roleFilter, q]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="sa-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter by permission, actor, or reason..."
            className="sa-input max-w-xs"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="sa-input w-52"
          >
            <option value="">All roles</option>
            {roles.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>
          <SaButton variant="secondary" size="sm" onClick={load} loading={loading}>
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </SaButton>
        </div>

        {chain && (
          <SaBadge variant={chain.valid ? 'success' : 'error'} dot>
            <ShieldCheck className="w-3.5 h-3.5" />
            {chain.valid
              ? `Immutable Chain Verified (${chain.checkedCount})`
              : `Tamper Alert at #${chain.brokenAtSequence}`}
          </SaBadge>
        )}
      </div>

      <div className="sa-card overflow-x-auto sa-scroll">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#171719] border-b border-[#343438] text-[10.5px] uppercase tracking-wider text-[#A5A5AA]">
            <tr>
              <th className="py-3 px-3.5 font-semibold">Timestamp</th>
              <th className="py-3 px-3 font-semibold">Changed By</th>
              <th className="py-3 px-3 font-semibold">Role Affected</th>
              <th className="py-3 px-3 font-semibold">Permission</th>
              <th className="py-3 px-3 font-semibold">Previous → New</th>
              <th className="py-3 px-3.5 font-semibold">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2B2B2F]">
            {history.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#76767D]">
                  No permission changes recorded yet. Updates saved in the Permission Matrix appear here automatically.
                </td>
              </tr>
            ) : (
              history.map((h) => (
                <tr key={h.id} className="hover:bg-[#27272B]/50">
                  <td className="py-2.5 px-3.5 text-[11px] text-[#A5A5AA] whitespace-nowrap tabular-nums">
                    {new Date(h.createdAt).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <p className="font-semibold text-[#F5F5F5]">{h.changedByName}</p>
                    <p className="text-[10.5px] text-[#76767D] font-mono">{h.changedByRole}</p>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <SaBadge variant="crimson">{h.roleName || h.roleCode}</SaBadge>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#F5F5F5]">
                    {h.permission}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className="text-[#76767D] font-mono text-[11px]">{h.previousValue}</span>
                    <span className="mx-1.5 text-[#56565C]">→</span>
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        h.newValue === 'granted' || h.newValue === 'active'
                          ? 'text-[#7FD3AD]'
                          : h.newValue === 'denied' || h.newValue === 'deleted'
                          ? 'text-[#F29BA1]'
                          : 'text-[#EFC378]'
                      }`}
                    >
                      {h.newValue}
                    </span>
                  </td>
                  <td className="py-2.5 px-3.5 text-[#A5A5AA] max-w-[220px] break-words">
                    {h.reason}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
