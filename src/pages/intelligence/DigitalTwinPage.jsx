import { lazy, Suspense, useMemo, useState } from 'react';
import {
  Box,
  List,
  RefreshCw,
  ShieldAlert,
  GitFork,
  Layers,
  AlertTriangle,
  Database,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useLiveData, formatLocalDateTime } from '../../hooks/useLiveData';
import { intelligenceService } from '../../services/intelligenceService';
import { superAdminService } from '../../services/superAdminService';
import { useAuth } from '../../context/AuthContext';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import HowItWorks from '../../components/ui/HowItWorks';

const SpatialGraphCanvas = lazy(() => import('../../components/three/SpatialGraphCanvas'));

const ENTITY_TYPES = [
  'all',
  'organization',
  'branch',
  'department',
  'employee',
  'asset',
  'maintenance',
  'ticket',
  'task',
];

export default function DigitalTwinPage({ theme = 'botanical', mode = 'twin' }) {
  const isDark = theme === 'dark';
  const navigate = useNavigate();
  const { user } = useAuth();
  const [viewMode, setViewMode] = useState('3d');
  const [orgFilter, setOrgFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [hops, setHops] = useState(mode === 'graph' ? 2 : 1);

  const { data: orgListData } = useLiveData(
    () => (isDark && user?.isSuperAdmin ? superAdminService.listOrganizations() : Promise.resolve({ organizations: [] })),
    [isDark, user?.isSuperAdmin],
    { intervalMs: 60000, enabled: Boolean(isDark && user?.isSuperAdmin) }
  );
  const orgOptions = orgListData?.organizations || [];

  const { data, loading, error, lastSyncedAt, refresh } = useLiveData(
    () => intelligenceService.getGraph(isDark ? orgFilter : ''),
    [isDark, orgFilter],
    { intervalMs: 30000 }
  );

  const allNodes = data?.nodes || [];
  const allEdges = data?.edges || [];

  const branches = useMemo(() => allNodes.filter((n) => n.type === 'branch'), [allNodes]);
  const departments = useMemo(() => allNodes.filter((n) => n.type === 'department'), [allNodes]);

  const filteredNodes = useMemo(() => {
    return allNodes.filter((n) => {
      if (typeFilter !== 'all' && n.type !== typeFilter) return false;
      if (branchFilter !== 'all' && n.type !== 'organization' && n.branchId !== branchFilter && n.entityId !== branchFilter) {
        return false;
      }
      if (deptFilter !== 'all' && n.type !== 'organization' && n.departmentId !== deptFilter && n.entityId !== deptFilter) {
        return false;
      }
      return true;
    });
  }, [allNodes, typeFilter, branchFilter, deptFilter]);

  const filteredEdges = useMemo(() => {
    const idSet = new Set(filteredNodes.map((n) => n.id));
    return allEdges.filter((e) => idSet.has(e.source) && idSet.has(e.target));
  }, [allEdges, filteredNodes]);

  const selectedNode = useMemo(
    () => allNodes.find((n) => n.id === selectedId) || null,
    [allNodes, selectedId]
  );

  const connectedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return allEdges
      .filter((e) => e.source === selectedNode.id || e.target === selectedNode.id)
      .map((e) => {
        const otherId = e.source === selectedNode.id ? e.target : e.source;
        const other = allNodes.find((n) => n.id === otherId);
        return {
          ...e,
          direction: e.source === selectedNode.id ? 'outgoing' : 'incoming',
          otherLabel: other?.label || otherId,
          otherType: other?.type || 'entity',
        };
      });
  }, [selectedNode, allEdges, allNodes]);

  const cardCls = isDark ? 'sa-3d-card' : 'as-3d-card rounded-2xl';
  const selectCls = isDark
    ? 'sa-input'
    : 'h-9 px-3 rounded-lg bg-surface-subtle border border-border text-xs text-ink focus:outline-none focus:border-brand-600 cursor-pointer';
  const textMain = isDark ? 'text-[#F5F5F5]' : 'text-ink';
  const textMuted = isDark ? 'text-[#A5A5AA]' : 'text-ink-muted';

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                isDark
                  ? 'bg-[#8F1D2C]/20 text-[#F4B4BD] border-[#B3263A]/40'
                  : 'bg-brand-50 text-brand-700 border-brand-200'
              }`}
            >
              <Database className="w-3 h-3" /> Live MongoDB Data · Zero Invented Links
            </span>
            {lastSyncedAt && (
              <span className={`text-[11px] ${textMuted}`}>
                Synced {formatLocalDateTime(lastSyncedAt)}
              </span>
            )}
          </div>
          <h1 className={`font-editorial text-[26px] sm:text-[30px] font-semibold tracking-tight ${textMain}`}>
            {mode === 'graph' ? 'Organization Relationship Graph' : '3D Organizational Digital Twin'}
          </h1>
          <p className={`text-sm mt-1 max-w-2xl ${textMuted}`}>
            {mode === 'graph'
              ? 'Explore real dependency chains across branches, departments, employees, assets, tickets, and tasks. Click any node to trace ripple impact.'
              : 'Interactive spatial model of your live organization. Zoom, rotate, filter by branch/department, and inspect real operational risk.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            className={`inline-flex rounded-lg p-1 border ${
              isDark ? 'bg-[#171719] border-[#343438]' : 'bg-white border-border'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                viewMode === '3d'
                  ? isDark
                    ? 'bg-[#8F1D2C] text-white'
                    : 'bg-brand-600 text-white'
                  : textMuted
              }`}
            >
              <Box className="w-3.5 h-3.5" /> 3D View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                viewMode === 'list'
                  ? isDark
                    ? 'bg-[#8F1D2C] text-white'
                    : 'bg-brand-600 text-white'
                  : textMuted
              }`}
            >
              <List className="w-3.5 h-3.5" /> Table Fallback
            </button>
          </div>
          {isDark ? (
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#27272B] border border-[#343438] text-xs font-semibold text-[#F5F5F5] hover:bg-[#313136] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Sync
            </button>
          ) : (
            <Button variant="secondary" size="sm" onClick={refresh} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Sync
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-danger-50 border border-danger-200 px-4 py-3 text-xs text-danger-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Live Entities', val: filteredNodes.length, icon: Layers },
          { label: 'Verified Relationships', val: filteredEdges.length, icon: GitFork },
          { label: 'High-Risk Nodes', val: filteredNodes.filter((n) => n.risk === 'high').length, icon: ShieldAlert },
          { label: 'Branches / Depts', val: `${branches.length} / ${departments.length}`, icon: Box },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className={`${cardCls} p-4`}>
              <div className="flex items-center justify-between">
                <span className={`text-xs ${textMuted}`}>{k.label}</span>
                <Icon className={`w-4 h-4 ${isDark ? 'text-[#E06C7A]' : 'text-brand-600'}`} />
              </div>
              <p className={`font-display text-2xl font-bold tabular-nums mt-1.5 ${textMain}`}>
                {k.val}
              </p>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <HowItWorks
        dark={isDark}
        title="How the 3D Digital Twin & Relationship Graph work"
        whatItDoes="Displays real MongoDB entities in a 3D campus so you can see how branches, departments, employees, assets, and tickets connect."
        whyUseful="Makes complex organizational dependencies easy to explain and lets you click any object to trace connected items."
        dataUsed="Live MongoDB organizations, branches, departments, employees, assets, allocations, maintenance, tickets, and tasks."
        result="An interactive 3D view (plus an accessible 2D table fallback). Shapes: Tower = HQ, Pavilion = Branch, Hex Deck = Department, Avatar = Employee, Monitor = IT Asset, Diamond = Task/Ticket/Maintenance."
      />

      <div className={`${cardCls} p-3.5 flex flex-wrap items-center gap-3`}>
        {isDark && user?.isSuperAdmin && (
          <select value={orgFilter} onChange={(e) => { setOrgFilter(e.target.value); setSelectedId(null); }} className={selectCls} aria-label="Filter organization">
            <option value="">Scope: Platform-Wide (All Orgs)</option>
            {orgOptions.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        )}
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={selectCls} aria-label="Filter entity type">
          {ENTITY_TYPES.map((t) => (
            <option key={t} value={t}>
              Type: {t === 'all' ? 'All Entities' : t}
            </option>
          ))}
        </select>
        <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className={selectCls} aria-label="Filter branch">
          <option value="all">Branch: All</option>
          {branches.map((b) => (
            <option key={b.entityId} value={b.entityId}>{b.label}</option>
          ))}
        </select>
        <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className={selectCls} aria-label="Filter department">
          <option value="all">Department: All</option>
          {departments.map((d) => (
            <option key={d.entityId} value={d.entityId}>{d.label}</option>
          ))}
        </select>
        <select value={hops} onChange={(e) => setHops(Number(e.target.value))} className={selectCls} aria-label="Ripple depth hops">
          <option value={1}>Ripple Depth: 1 Hop</option>
          <option value={2}>Ripple Depth: 2 Hops</option>
          <option value={3}>Ripple Depth: 3 Hops</option>
        </select>
        {selectedId && (
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className={`text-xs font-semibold cursor-pointer ml-auto ${isDark ? 'text-[#E06C7A]' : 'text-brand-700'} hover:underline`}
          >
            Clear selection
          </button>
        )}
      </div>

      {/* Main 3D / Accessible Fallback + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className={`xl:col-span-8 ${cardCls} p-3 overflow-hidden relative`}>
          {viewMode === '3d' ? (
            <div className="relative">
              <Suspense
                fallback={
                  <div className={`h-[460px] flex items-center justify-center text-xs ${textMuted}`}>
                    Loading 3D architectural engine...
                  </div>
                }
              >
                <SpatialGraphCanvas
                  nodes={filteredNodes}
                  edges={filteredEdges}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  theme={theme}
                  hops={hops}
                  onFallback={() => setViewMode('list')}
                />
              </Suspense>
              {filteredNodes.length === 0 && (
                <div className="pointer-events-none absolute inset-x-4 bottom-12 flex justify-center">
                  <div
                    className={`pointer-events-auto rounded-2xl border px-4 py-3 text-xs backdrop-blur-md shadow-xl flex flex-wrap items-center gap-3 max-w-xl ${
                      isDark
                        ? 'bg-[#171719]/90 border-[#343438] text-[#D4D4D8]'
                        : 'bg-white/92 border-border text-ink-secondary'
                    }`}
                  >
                    <span>
                      <strong className={textMain}>Interactive 3D Blueprint Ready.</strong> No live MongoDB records exist in this scope yet — zero fake entities generated.
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate(isDark ? '/super-admin/organizations' : '/app/branches')}
                      className={`font-semibold underline cursor-pointer shrink-0 ${isDark ? 'text-[#E06C7A]' : 'text-brand-700'}`}
                    >
                      {isDark ? 'Create Organization →' : 'Add Branch / Data →'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : filteredNodes.length === 0 ? (
            <div className="h-[380px] flex flex-col items-center justify-center text-center px-6">
              <Box className={`w-10 h-10 mb-3 ${textMuted}`} />
              <p className={`text-sm font-semibold ${textMain}`}>No live entities in MongoDB yet</p>
              <p className={`text-xs mt-1 max-w-md ${textMuted}`}>
                Add organizations, branches, departments, employees, assets, or tickets to see your real topology appear automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className={isDark ? 'bg-[#171719] text-[#A5A5AA]' : 'bg-surface-subtle text-ink-muted'}>
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Entity</th>
                    <th className="py-2.5 px-3 font-semibold">Type</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold">Risk</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-[#2B2B2F]' : 'divide-border/80'}`}>
                  {filteredNodes.map((n) => (
                    <tr
                      key={n.id}
                      onClick={() => setSelectedId(n.id)}
                      className={`cursor-pointer ${
                        selectedId === n.id
                          ? isDark ? 'bg-[#8F1D2C]/20' : 'bg-brand-50'
                          : isDark ? 'hover:bg-[#27272B]' : 'hover:bg-surface-subtle/70'
                      }`}
                    >
                      <td className={`py-2.5 px-3 font-medium ${textMain}`}>{n.label}</td>
                      <td className={`py-2.5 px-3 capitalize ${textMuted}`}>{n.type}</td>
                      <td className={`py-2.5 px-3 capitalize ${textMuted}`}>{n.status}</td>
                      <td className="py-2.5 px-3">
                        <Badge variant={n.risk === 'high' ? 'danger' : n.risk === 'medium' ? 'amber' : 'green'}>
                          {n.risk}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className={`px-3 pt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] ${textMuted}`}>
            <span>Drag to rotate · Scroll to zoom · Click any node to trace ripple links</span>
            <span className="inline-flex items-center gap-3">
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#4D8060]" /> Healthy</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#C18B45]" /> Medium Risk</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#D94B55]" /> High Risk</span>
            </span>
          </div>
        </div>

        {/* Entity Inspector */}
        <aside className={`xl:col-span-4 ${cardCls} p-5 space-y-4`}>
          <h2 className={`text-sm font-semibold border-b pb-3 ${isDark ? 'border-[#2B2B2F] text-[#F5F5F5]' : 'border-border text-ink'}`}>
            Entity Inspector
          </h2>
          {!selectedNode ? (
            <p className={`text-xs leading-relaxed ${textMuted}`}>
              Select any entity in the 3D view or table fallback to inspect its live operational status, risk level, and verified dependency connections.
            </p>
          ) : (
            <div className="space-y-4 text-xs">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={selectedNode.risk === 'high' ? 'danger' : selectedNode.risk === 'medium' ? 'amber' : 'green'}>
                    {selectedNode.type} · {selectedNode.risk} risk
                  </Badge>
                </div>
                <p className={`font-editorial text-xl font-semibold mt-2 ${textMain}`}>
                  {selectedNode.label}
                </p>
                <p className={`${textMuted}`}>{selectedNode.subtitle}</p>
              </div>

              <div className={`rounded-xl p-3 border space-y-1.5 ${isDark ? 'bg-[#171719] border-[#2B2B2F]' : 'bg-surface-subtle border-border'}`}>
                <p className={textMuted}>Status: <strong className={`capitalize ${textMain}`}>{selectedNode.status}</strong></p>
                {Object.entries(selectedNode.meta || {}).map(([k, v]) =>
                  v !== null && v !== undefined && v !== '' ? (
                    <p key={k} className={textMuted}>
                      <span className="capitalize">{k}:</span> <strong className={textMain}>{String(v)}</strong>
                    </p>
                  ) : null
                )}
              </div>

              <div>
                <p className={`font-semibold mb-2 ${textMain}`}>
                  Verified Dependencies ({connectedEdges.length})
                </p>
                {connectedEdges.length === 0 ? (
                  <p className={textMuted}>No linked entities recorded.</p>
                ) : (
                  <ul className="space-y-1.5 max-h-56 overflow-y-auto">
                    {connectedEdges.map((edge) => (
                      <li key={edge.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(edge.direction === 'outgoing' ? edge.target : edge.source)}
                          className={`w-full text-left px-3 py-2 rounded-lg border cursor-pointer transition-colors ${
                            isDark
                              ? 'bg-[#171719] border-[#2B2B2F] hover:border-[#B3263A]/45'
                              : 'bg-canvas/70 border-border hover:border-brand-300'
                          }`}
                        >
                          <p className={`font-semibold truncate ${textMain}`}>{edge.otherLabel}</p>
                          <p className={`text-[10.5px] ${textMuted}`}>
                            {edge.direction === 'outgoing' ? '→' : '←'} {edge.label || edge.relation} ({edge.otherType})
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
