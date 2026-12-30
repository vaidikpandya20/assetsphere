import { useCallback, useEffect, useState } from 'react';
import {
  Database,
  RefreshCw,
  Activity,
  Table2,
  Wrench,
  Download,
  Upload,
  Search,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Pencil,
  CheckCircle2,
  Lock,
  HardDrive,
  Server,
  AlertTriangle,
} from 'lucide-react';
import { SaBadge, SaButton, SaConfirmDialog, SaField, SaModal, SaPageHeader } from './saUi';
import { superAdminService } from '../../services/superAdminService';
import { useToast } from '../../context/ToastContext';

function formatBytes(bytes) {
  if (bytes === null || bytes === undefined) return '—';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

function formatUptime(seconds) {
  if (!seconds) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h ${m}m`;
}

const TABS = [
  { id: 'overview', label: 'Overview', icon: Database },
  { id: 'collections', label: 'Collections', icon: Table2 },
  { id: 'monitoring', label: 'Monitoring', icon: Activity },
  { id: 'maintenance', label: 'Maintenance & Indexes', icon: Wrench },
  { id: 'transfer', label: 'Export & Import', icon: Download },
];

export default function DatabaseCenterPage() {
  const { notify } = useToast();
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [monitoring, setMonitoring] = useState(null);
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);

  const [selectedCol, setSelectedCol] = useState('users');
  const [inspector, setInspector] = useState({ documents: [], total: 0, page: 1, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [indexModal, setIndexModal] = useState(false);
  const [indexCol, setIndexCol] = useState('users');
  const [dropConfirm, setDropConfirm] = useState(null);
  const [editDoc, setEditDoc] = useState(null);
  const [editDocText, setEditDocText] = useState('');
  const [deleteDocConfirm, setDeleteDocConfirm] = useState(null);

  const [exportCols, setExportCols] = useState([]);
  const [exportOrgId, setExportOrgId] = useState('');
  const [importJson, setImportJson] = useState('');
  const [importMode, setImportMode] = useState('insert_only');
  const [importResult, setImportResult] = useState(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, mon, oRes] = await Promise.all([
        superAdminService.getDatabaseOverview(),
        superAdminService.getDatabaseMonitoring(),
        superAdminService.listOrganizations(),
      ]);
      setOverview(ov);
      setMonitoring(mon);
      setOrgs(oRes.organizations || []);
      if (ov.collections?.length && exportCols.length === 0) {
        setExportCols(ov.collections.filter((c) => !c.isProtected).map((c) => c.name));
      }
    } catch (err) {
      notify({ title: 'Database error', description: err.message, variant: 'error' });
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const loadDocuments = useCallback(async () => {
    if (!selectedCol) return;
    try {
      const res = await superAdminService.inspectCollection(selectedCol, {
        page,
        limit: 12,
        search,
      });
      setInspector(res);
    } catch (err) {
      notify({ title: 'Inspector error', description: err.message, variant: 'error' });
    }
  }, [selectedCol, page, search, notify]);

  useEffect(() => {
    if (tab === 'collections') loadDocuments();
  }, [tab, loadDocuments]);

  const handleHealthCheck = async () => {
    setChecking(true);
    try {
      const res = await superAdminService.runHealthCheck();
      notify({
        title: `MongoDB Healthy (${res.latencyMs}ms)`,
        description: `${res.collections} collections verified in "${res.database}".`,
        variant: 'success',
      });
      loadOverview();
    } catch (err) {
      notify({ title: 'Health check failed', description: err.message, variant: 'error' });
    } finally {
      setChecking(false);
    }
  };

  const handleCreateIndex = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    try {
      const res = await superAdminService.createIndex(indexCol, {
        field: String(form.get('field')),
        direction: Number(form.get('direction')),
        unique: form.get('unique') === 'on',
      });
      notify({
        title: 'Index created',
        description: `${res.indexName} on ${res.collection}`,
        variant: 'success',
      });
      setIndexModal(false);
      loadOverview();
    } catch (err) {
      notify({ title: 'Index error', description: err.message, variant: 'error' });
    }
  };

  const handleExport = () => {
    const qs = new URLSearchParams({
      ...(exportCols.length ? { collections: exportCols.join(',') } : {}),
      ...(exportOrgId ? { organizationId: exportOrgId } : {}),
    }).toString();
    window.open(`/api/v1/database/export?${qs}`, '_blank');
    notify({
      title: 'Export initiated',
      description: 'Password hashes and tokens are automatically redacted.',
      variant: 'info',
    });
  };

  const handleImport = async (e) => {
    e.preventDefault();
    setImportResult(null);
    try {
      const parsed = JSON.parse(importJson);
      const res = await superAdminService.importData({ data: parsed, mode: importMode });
      setImportResult(res);
      notify({
        title: 'Import complete',
        description: importMode === 'insert_only' ? 'Insert Only (Safe)' : 'Upsert',
        variant: 'success',
      });
      loadOverview();
    } catch (err) {
      notify({ title: 'Import failed', description: err.message, variant: 'error' });
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImportJson(String(reader.result || ''));
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <SaPageHeader
        badge={
          <>
            <SaBadge variant="success" dot>
              MongoDB {overview?.server?.version || '—'}
            </SaBadge>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#76767D]">
              <Lock className="w-3 h-3" /> Super Admin Exclusive · No raw shell
            </span>
          </>
        }
        title="Database Center"
        subtitle="Real-time MongoDB engine telemetry, read-only collection inspection, index maintenance, monitoring, and safe data transfer."
        actions={
          <>
            <SaButton variant="secondary" size="sm" onClick={loadOverview} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </SaButton>
            <SaButton size="sm" onClick={handleHealthCheck} loading={checking}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              Run Health Check
            </SaButton>
          </>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 bg-[#171719] p-1.5 rounded-xl border border-[#343438]">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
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

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && overview && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="sa-card p-5 relative overflow-hidden">
              <span className="absolute top-0 left-0 right-0 h-[2px] bg-[#36966B]" />
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#A5A5AA]">Database Connection</p>
                <SaBadge variant="success" dot>Live</SaBadge>
              </div>
              <p className="font-mono text-xl font-bold text-[#F5F5F5] mt-2">
                {overview.database.name}
              </p>
              <p className="text-[11px] text-[#76767D] mt-1 tabular-nums">
                Ping latency: {overview.health.latencyMs}ms
              </p>
            </div>
            <div className="sa-card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#A5A5AA]">Engine Version</p>
                <Server className="w-4 h-4 text-[#E06C7A]" />
              </div>
              <p className="font-mono text-xl font-bold text-[#F5F5F5] mt-2">
                v{overview.server.version}
              </p>
              <p className="text-[11px] text-[#76767D] mt-1">
                Uptime: {formatUptime(overview.server.uptimeSeconds)}
              </p>
            </div>
            <div className="sa-card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#A5A5AA]">Storage Footprint</p>
                <HardDrive className="w-4 h-4 text-[#D69B42]" />
              </div>
              <p className="font-display text-xl font-bold text-[#F5F5F5] mt-2 tabular-nums">
                {formatBytes(overview.database.storageSizeBytes)}
              </p>
              <p className="text-[11px] text-[#76767D] mt-1 tabular-nums">
                Data: {formatBytes(overview.database.dataSizeBytes)} · Indexes:{' '}
                {formatBytes(overview.database.indexSizeBytes)}
              </p>
            </div>
            <div className="sa-card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#A5A5AA]">Collections &amp; Docs</p>
                <Table2 className="w-4 h-4 text-[#36966B]" />
              </div>
              <p className="font-display text-xl font-bold text-[#F5F5F5] mt-2 tabular-nums">
                {overview.database.collectionsCount} collections
              </p>
              <p className="text-[11px] text-[#76767D] mt-1 tabular-nums">
                {overview.database.totalDocuments} docs · {overview.database.totalIndexes} indexes
              </p>
            </div>
          </div>

          <div className="sa-card overflow-x-auto sa-scroll">
            <div className="px-5 py-4 border-b border-[#343438] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#F5F5F5]">MongoDB Collections</h3>
              <span className="text-[11px] text-[#76767D] font-mono">
                listCollections · collStats
              </span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#171719] border-b border-[#343438] text-[10.5px] uppercase tracking-wider text-[#A5A5AA]">
                <tr>
                  <th className="py-3 px-5 font-semibold">Collection</th>
                  <th className="py-3 px-4 font-semibold">Documents</th>
                  <th className="py-3 px-4 font-semibold">Data Size</th>
                  <th className="py-3 px-4 font-semibold">Storage</th>
                  <th className="py-3 px-4 font-semibold">Indexes</th>
                  <th className="py-3 px-5 font-semibold text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B2B2F]">
                {overview.collections.map((col) => (
                  <tr key={col.name} className="hover:bg-[#27272B]/55 transition-colors">
                    <td className="py-3 px-5 font-mono font-semibold text-[#F5F5F5]">
                      {col.name}{' '}
                      {col.isProtected && (
                        <SaBadge variant="warning" className="ml-1.5 font-sans">
                          Protected
                        </SaBadge>
                      )}
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-[#F5F5F5]">
                      {col.documentCount}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-[#A5A5AA]">
                      {formatBytes(col.sizeBytes)}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-[#A5A5AA]">
                      {formatBytes(col.storageSizeBytes)}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-[#A5A5AA]">{col.indexCount}</td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCol(col.name);
                          setPage(1);
                          setTab('collections');
                        }}
                        className="text-[#E06C7A] hover:underline font-semibold cursor-pointer"
                      >
                        Inspect →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: COLLECTIONS INSPECTOR */}
      {tab === 'collections' && overview && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <aside className="lg:col-span-3 sa-card p-3 space-y-1">
            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#76767D]">
              Collections ({overview.collections.length})
            </p>
            {overview.collections.map((col) => (
              <button
                key={col.name}
                type="button"
                onClick={() => {
                  setSelectedCol(col.name);
                  setPage(1);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  selectedCol === col.name
                    ? 'bg-[#8F1D2C]/22 text-[#F5F5F5] border border-[#B3263A]/45'
                    : 'text-[#A5A5AA] hover:bg-[#27272B] hover:text-[#F5F5F5] border border-transparent'
                }`}
              >
                <span className="font-mono truncate">{col.name}</span>
                <span className="tabular-nums text-[10.5px] text-[#76767D]">
                  {col.documentCount}
                </span>
              </button>
            ))}
          </aside>

          <section className="lg:col-span-9 sa-card overflow-hidden">
            <div className="p-4 bg-[#171719] border-b border-[#343438] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-mono text-sm font-bold text-[#F5F5F5]">{selectedCol}</h3>
                <p className="text-[11px] text-[#A5A5AA]">
                  {inspector.isProtected
                    ? 'Protected read-only collection · Modifications disabled'
                    : 'Paginated inspector · Controlled edit & audited delete · Secrets [REDACTED]'}
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#76767D] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Filter documents..."
                  className="sa-input pl-8"
                />
              </div>
            </div>

            <div className="p-4 space-y-3 max-h-[560px] overflow-y-auto sa-scroll bg-[#141517]">
              {inspector.documents.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#76767D]">
                  No records found in <code className="text-[#D4D4D8]">{selectedCol}</code>.
                </p>
              ) : (
                inspector.documents.map((doc, idx) => (
                  <div
                    key={doc._id || idx}
                    className="rounded-xl bg-[#1D1E22] border border-[#2F3036] overflow-hidden"
                  >
                    <div className="px-3.5 py-2 border-b border-[#2B2B2F] flex items-center justify-between gap-2 text-[10.5px]">
                      <span className="font-mono text-[#A5A5AA] truncate">
                        _id: <span className="text-[#F5F5F5]">{doc._id}</span>
                      </span>
                      {!inspector.isProtected && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditDoc(doc);
                              setEditDocText(JSON.stringify(doc, null, 2));
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#27272B] hover:bg-[#343438] text-[#D4D4D8] cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteDocConfirm({ collection: selectedCol, docId: doc._id })}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#D94B55]/15 hover:bg-[#D94B55]/25 text-[#F29BA1] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                    <pre className="p-3.5 text-[11.5px] font-mono text-[#D4D4D8] overflow-x-auto leading-relaxed sa-scroll">
                      {JSON.stringify(doc, null, 2)}
                    </pre>
                  </div>
                ))
              )}
            </div>

            <div className="px-4 py-3 border-t border-[#343438] bg-[#171719] flex items-center justify-between text-xs text-[#A5A5AA]">
              <span className="tabular-nums">
                {inspector.total} document(s) · Page {inspector.page} of {inspector.totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="p-1.5 rounded-lg border border-[#343438] bg-[#202124] hover:bg-[#27272B] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={page >= inspector.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1.5 rounded-lg border border-[#343438] bg-[#202124] hover:bg-[#27272B] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: MONITORING */}
      {tab === 'monitoring' && monitoring && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sa-card p-4">
              <div className="flex items-center justify-between">
                <p className="text-[11px] text-[#A5A5AA]">Connection Status</p>
                <SaBadge variant={monitoring.connection?.connected ? 'success' : 'error'} dot>
                  {monitoring.telemetry?.status || (monitoring.connection?.connected ? 'connected' : 'disconnected')}
                </SaBadge>
              </div>
              <p className="font-mono text-lg font-bold text-[#F5F5F5] mt-1.5">
                {monitoring.telemetry?.databaseName || monitoring.connection?.database || 'assetsphere'}
              </p>
              <p className="text-[11px] text-[#76767D]">
                MongoDB v{monitoring.server?.version || '—'} · Ping: {monitoring.connection?.latencyMs ?? '—'}ms
              </p>
            </div>
            <div className="sa-card p-4">
              <p className="text-[11px] text-[#A5A5AA]">Connection Uptime</p>
              <p className="font-mono text-2xl font-bold text-[#7FD3AD] tabular-nums mt-1">
                {formatUptime(monitoring.telemetry?.connectionUptimeSeconds)}
              </p>
              <p className="text-[11px] text-[#76767D]">
                Server uptime: {formatUptime(monitoring.server?.uptimeSeconds)}
              </p>
            </div>
            <div className="sa-card p-4">
              <p className="text-[11px] text-[#A5A5AA]">Reconnect Attempts</p>
              <p className="font-mono text-2xl font-bold text-[#EFC378] tabular-nums mt-1">
                {monitoring.telemetry?.reconnectAttempts ?? 0}
              </p>
              <p className="text-[11px] text-[#76767D]">
                Recent errors: {monitoring.telemetry?.recentErrors?.length ?? 0}
              </p>
            </div>
            <div className="sa-card p-4">
              <p className="text-[11px] text-[#A5A5AA]">Active Connections</p>
              <p className="font-mono text-2xl font-bold text-[#F5F5F5] tabular-nums mt-1">
                {monitoring.server.connections?.current ?? '—'}
              </p>
              <p className="text-[11px] text-[#76767D]">
                Available: {monitoring.server.connections?.available ?? '—'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="sa-card p-4">
              <p className="text-[11px] text-[#A5A5AA]">Last Successful Connection</p>
              <p className="font-mono text-[#F5F5F5] mt-1">
                {monitoring.telemetry?.lastConnectedAt
                  ? new Date(monitoring.telemetry.lastConnectedAt).toLocaleString()
                  : '—'}
              </p>
            </div>
            <div className="sa-card p-4">
              <p className="text-[11px] text-[#A5A5AA]">Last Disconnection</p>
              <p className="font-mono text-[#F5F5F5] mt-1">
                {monitoring.telemetry?.lastDisconnectedAt
                  ? new Date(monitoring.telemetry.lastDisconnectedAt).toLocaleString()
                  : 'None recorded'}
              </p>
            </div>
            <div className="sa-card p-4">
              <p className="text-[11px] text-[#A5A5AA]">Last Successful Operation</p>
              <p className="font-mono text-[#7FD3AD] mt-1">
                {monitoring.telemetry?.lastOperationAt
                  ? new Date(monitoring.telemetry.lastOperationAt).toLocaleString()
                  : '—'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sa-card p-4">
              <p className="text-[11px] text-[#A5A5AA]">Resident Memory</p>
              <p className="font-mono text-2xl font-bold text-[#F5F5F5] tabular-nums mt-1">
                {monitoring.server.mem?.resident ? `${monitoring.server.mem.resident} MB` : '—'}
              </p>
              <p className="text-[11px] text-[#76767D]">
                Virtual: {monitoring.server.mem?.virtual ?? '—'} MB
              </p>
            </div>
            <div className="sa-card p-4">
              <p className="text-[11px] text-[#A5A5AA]">Queries / Inserts</p>
              <p className="font-mono text-2xl font-bold text-[#7FD3AD] tabular-nums mt-1">
                {monitoring.server.opcounters?.query ?? '—'}
              </p>
              <p className="text-[11px] text-[#76767D]">
                Inserts: {monitoring.server.opcounters?.insert ?? '—'}
              </p>
            </div>
            <div className="sa-card p-4">
              <p className="text-[11px] text-[#A5A5AA]">Updates / Deletes</p>
              <p className="font-mono text-2xl font-bold text-[#E06C7A] tabular-nums mt-1">
                {monitoring.server.opcounters?.update ?? '—'}
              </p>
              <p className="text-[11px] text-[#76767D]">
                Deletes: {monitoring.server.opcounters?.delete ?? '—'}
              </p>
            </div>
            <div className="sa-card p-4">
              <p className="text-[11px] text-[#A5A5AA]">Storage / Collections</p>
              <p className="font-mono text-2xl font-bold text-[#F5F5F5] tabular-nums mt-1">
                {overview?.database?.collectionsCount ?? '—'}
              </p>
              <p className="text-[11px] text-[#76767D]">
                {overview ? `${overview.database.totalDocuments} docs · ${formatBytes(overview.database.storageSizeBytes)}` : '—'}
              </p>
            </div>
          </div>

          {monitoring.telemetry?.recentErrors?.length > 0 && (
            <div className="sa-card overflow-hidden border border-[#D94B55]/35">
              <div className="px-5 py-3 border-b border-[#343438] flex items-center gap-2 text-xs font-semibold text-[#F29BA1]">
                <AlertTriangle className="w-4 h-4" /> Recent Database Errors ({monitoring.telemetry.recentErrors.length})
              </div>
              <ul className="divide-y divide-[#2B2B2F] text-xs">
                {monitoring.telemetry.recentErrors.map((er) => (
                  <li key={er.id} className="px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[#F29BA1]">[{er.context}] {er.message}</span>
                    <span className="text-[10.5px] text-[#76767D] font-mono">{new Date(er.timestamp).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="sa-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[#343438]">
              <h3 className="text-sm font-semibold text-[#F5F5F5]">Database Operation Logs</h3>
            </div>
            <ul className="divide-y divide-[#2B2B2F] text-xs">
              {monitoring.recentDatabaseActivity.length === 0 ? (
                <li className="py-8 text-center text-[#76767D]">
                  No database admin events logged yet.
                </li>
              ) : (
                monitoring.recentDatabaseActivity.map((ev) => (
                  <li
                    key={ev.id}
                    className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-[#27272B]/50"
                  >
                    <div>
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
                    <span className="text-[11px] text-[#76767D] tabular-nums font-mono">
                      {new Date(ev.createdAt).toLocaleString()}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      )}

      {/* TAB 4: MAINTENANCE & INDEXES */}
      {tab === 'maintenance' && overview && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#A5A5AA]">
              Controlled index inspection and safe management. Unrestricted shell execution is disabled.
            </p>
            <SaButton size="sm" onClick={() => setIndexModal(true)}>
              <Plus className="w-3.5 h-3.5" /> Create Index
            </SaButton>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {overview.collections.map((col) => (
              <div key={col.name} className="sa-card p-4">
                <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-[#2B2B2F]">
                  <span className="font-mono text-xs font-bold text-[#F5F5F5]">{col.name}</span>
                  <span className="text-[11px] text-[#76767D] tabular-nums">
                    {col.indexes.length} indexes
                  </span>
                </div>
                <ul className="space-y-1.5 text-[11.5px]">
                  {col.indexes.map((idx) => (
                    <li
                      key={idx.name}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#171719] border border-[#2B2B2F] px-3 py-1.5"
                    >
                      <div className="min-w-0">
                        <p className="font-mono font-semibold text-[#F5F5F5] truncate">{idx.name}</p>
                        <p className="text-[10.5px] text-[#A5A5AA] font-mono truncate">
                          {JSON.stringify(idx.key)} {idx.unique ? '· UNIQUE' : ''}
                        </p>
                      </div>
                      {idx.name !== '_id_' && (
                        <button
                          type="button"
                          onClick={() => setDropConfirm({ col: col.name, indexName: idx.name })}
                          className="p-1 text-[#F29BA1] hover:bg-[#D94B55]/15 rounded cursor-pointer shrink-0"
                          title="Drop index"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: EXPORT & IMPORT */}
      {tab === 'transfer' && overview && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="sa-card p-5 space-y-4">
            <div className="flex items-center gap-2 pb-2.5 border-b border-[#2B2B2F]">
              <Download className="w-4 h-4 text-[#E06C7A]" />
              <h3 className="text-sm font-semibold text-[#F5F5F5]">Export Collections (JSON)</h3>
            </div>
            <SaField label="Filter by Organization" optional>
              <select
                value={exportOrgId}
                onChange={(e) => setExportOrgId(e.target.value)}
                className="sa-input"
              >
                <option value="">All organizations (full platform)</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </SaField>
            <div>
              <p className="text-xs font-medium text-[#D4D4D8] mb-2">Collections to Export</p>
              <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto sa-scroll pr-1">
                {overview.collections.map((c) => (
                  <label
                    key={c.name}
                    className="inline-flex items-center gap-2 text-xs text-[#A5A5AA] hover:text-[#F5F5F5] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={exportCols.includes(c.name)}
                      onChange={(e) =>
                        setExportCols((prev) =>
                          e.target.checked
                            ? [...prev, c.name]
                            : prev.filter((x) => x !== c.name)
                        )
                      }
                      className="accent-[#8F1D2C]"
                    />
                    <span className="font-mono text-[11px] truncate">{c.name}</span>
                  </label>
                ))}
              </div>
            </div>
            <SaButton onClick={handleExport} className="w-full">
              <Download className="w-4 h-4" /> Download Redacted Export
            </SaButton>
          </div>

          <form onSubmit={handleImport} className="sa-card p-5 space-y-4">
            <div className="flex items-center gap-2 pb-2.5 border-b border-[#2B2B2F]">
              <Upload className="w-4 h-4 text-[#D69B42]" />
              <h3 className="text-sm font-semibold text-[#F5F5F5]">Validated Data Import</h3>
            </div>
            <SaField label="Import Mode">
              <select
                value={importMode}
                onChange={(e) => setImportMode(e.target.value)}
                className="sa-input"
              >
                <option value="insert_only">Insert Only (prevents accidental overwrites)</option>
                <option value="upsert">Upsert by _id (updates matching records)</option>
              </select>
            </SaField>
            <SaField label="Upload JSON File" optional>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="text-xs text-[#A5A5AA] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#343438] file:bg-[#27272B] file:text-[#F5F5F5] file:text-xs file:cursor-pointer"
              />
            </SaField>
            <SaField label="JSON Payload">
              <textarea
                rows={5}
                value={importJson}
                onChange={(e) => setImportJson(e.target.value)}
                placeholder='{"collections": {"organizations": [...]}}'
                className="sa-textarea font-mono"
                required
              />
            </SaField>
            {importResult && (
              <pre className="rounded-xl bg-[#36966B]/12 border border-[#36966B]/30 p-3 text-[11px] font-mono text-[#7FD3AD] overflow-x-auto">
                {JSON.stringify(importResult.summary, null, 2)}
              </pre>
            )}
            <SaButton type="submit" variant="secondary" className="w-full">
              <Upload className="w-4 h-4" /> Validate &amp; Import
            </SaButton>
          </form>
        </div>
      )}

      <SaModal open={indexModal} onClose={() => setIndexModal(false)} title="Create Controlled Index">
        <form onSubmit={handleCreateIndex} className="space-y-4">
          <SaField label="Collection">
            <select
              value={indexCol}
              onChange={(e) => setIndexCol(e.target.value)}
              className="sa-input"
            >
              {(overview?.collections || []).map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </SaField>
          <div className="grid grid-cols-2 gap-3">
            <SaField label="Field Path">
              <input name="field" required placeholder="createdAt" className="sa-input" />
            </SaField>
            <SaField label="Order">
              <select name="direction" defaultValue="1" className="sa-input">
                <option value="1">Ascending (1)</option>
                <option value="-1">Descending (-1)</option>
              </select>
            </SaField>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#A5A5AA] cursor-pointer">
            <input name="unique" type="checkbox" className="accent-[#8F1D2C]" />
            Unique constraint
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#2B2B2F]">
            <SaButton variant="secondary" size="sm" onClick={() => setIndexModal(false)}>
              Cancel
            </SaButton>
            <SaButton type="submit" size="sm">
              Create Index
            </SaButton>
          </div>
        </form>
      </SaModal>

      <SaConfirmDialog
        open={Boolean(dropConfirm)}
        onClose={() => setDropConfirm(null)}
        title={`Drop index "${dropConfirm?.indexName}"?`}
        message={`Dropping an index on "${dropConfirm?.col}" may impact query performance. This action is audit logged.`}
        confirmLabel="Drop Index"
        onConfirm={async () => {
          try {
            await superAdminService.dropIndex(dropConfirm.col, dropConfirm.indexName);
            notify({ title: 'Index dropped', variant: 'warning' });
            setDropConfirm(null);
            loadOverview();
          } catch (err) {
            notify({ title: 'Error', description: err.message, variant: 'error' });
          }
        }}
      />

      <SaModal
        open={Boolean(editDoc)}
        onClose={() => setEditDoc(null)}
        title={`Edit Document (${selectedCol})`}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const parsed = JSON.parse(editDocText);
              await superAdminService.updateDocument(selectedCol, editDoc._id, parsed, true);
              notify({ title: 'Document updated & audited', variant: 'success' });
              setEditDoc(null);
              loadDocuments();
              loadOverview();
            } catch (err) {
              notify({ title: 'Update failed', description: err.message, variant: 'error' });
            }
          }}
          className="space-y-3.5"
        >
          <p className="text-[11px] text-[#A5A5AA]">
            Immutable keys (<code className="text-[#F5F5F5]">_id</code>, <code className="text-[#F5F5F5]">createdAt</code>) and redacted secrets are automatically protected server-side.
          </p>
          <textarea
            rows={12}
            value={editDocText}
            onChange={(e) => setEditDocText(e.target.value)}
            className="sa-textarea font-mono text-[11.5px]"
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-[#2B2B2F]">
            <SaButton variant="secondary" size="sm" onClick={() => setEditDoc(null)}>
              Cancel
            </SaButton>
            <SaButton type="submit" size="sm">
              Save Changes
            </SaButton>
          </div>
        </form>
      </SaModal>

      <SaConfirmDialog
        open={Boolean(deleteDocConfirm)}
        onClose={() => setDeleteDocConfirm(null)}
        title={`Delete document from "${deleteDocConfirm?.collection}"?`}
        message={`Business collections are soft-deleted (isDeleted: true). Record ID: ${deleteDocConfirm?.docId}. This action is recorded in the immutable audit log.`}
        confirmLabel="Confirm Delete"
        onConfirm={async () => {
          try {
            const res = await superAdminService.deleteDocument(
              deleteDocConfirm.collection,
              deleteDocConfirm.docId,
              true
            );
            notify({ title: res.message || 'Record deleted', variant: 'warning' });
            setDeleteDocConfirm(null);
            loadDocuments();
            loadOverview();
          } catch (err) {
            notify({ title: 'Blocked', description: err.message, variant: 'error' });
          }
        }}
      />
    </div>
  );
}
