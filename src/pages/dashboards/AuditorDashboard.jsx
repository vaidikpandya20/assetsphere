import { useState } from 'react';
import { ShieldCheck, Download, ScrollText, Users, Laptop, CalendarClock, Lock, Search } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { useLiveData, formatLocalDateTime } from '../../hooks/useLiveData';
import { opsService } from '../../services/opsService';
import { OrgEmpty, OrgHeroHeader, OrgKpiCard, downloadCsv, orgInputClass, statusBadgeVariant } from './orgUi';

const TABS = [
  { id: 'audit', label: 'Audit Logs', icon: ScrollText },
  { id: 'employees', label: 'Employees (RO)', icon: Users },
  { id: 'assets', label: 'Assets (RO)', icon: Laptop },
  { id: 'leaves', label: 'Leaves (RO)', icon: CalendarClock },
];

export default function AuditorDashboard() {
  const [tab, setTab] = useState('audit');
  const [search, setSearch] = useState('');

  const { data, loading, lastSyncedAt, refresh } = useLiveData(
    async () => {
      const [summary, logs, emps, assets, leaves] = await Promise.all([
        opsService.getSummary(),
        opsService.listAuditLogs({ limit: 150 }).catch(() => ({ logs: [] })),
        opsService.listEmployees().catch(() => ({ employees: [] })),
        opsService.listAssets().catch(() => ({ assets: [] })),
        opsService.listLeaves().catch(() => ({ leaves: [] })),
      ]);
      return {
        summary,
        logs: logs.logs || [],
        employees: emps.employees || [],
        assets: assets.assets || [],
        leaves: leaves.leaves || [],
      };
    },
    [],
    { intervalMs: 25000 }
  );

  const logs = data?.logs || [];
  const employees = data?.employees || [];
  const assets = data?.assets || [];
  const leaves = data?.leaves || [];

  const q = search.trim().toLowerCase();
  const filteredLogs = logs.filter(
    (l) => !q || l.action?.toLowerCase().includes(q) || l.actorName?.toLowerCase().includes(q) || l.description?.toLowerCase().includes(q)
  );

  const handleExport = () => {
    downloadCsv(
      'assetsphere-audit-logs.csv',
      ['Timestamp (UTC)', 'Sequence', 'Action', 'Actor', 'Role', 'Severity', 'Description'],
      filteredLogs.map((l) => [l.createdAt, l.sequence, l.action, l.actorName, l.actorRole, l.severity, l.description])
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <OrgHeroHeader
        badge="Auditor · Strictly Read-Only Compliance"
        badgeVariant="purple"
        title="Compliance & Audit Center"
        subtitle="Inspect immutable audit trails, employee rosters, asset custody records, and leave decisions. Mutations are disabled server-side."
        lastSyncedAt={lastSyncedAt}
        loading={loading}
        onRefresh={refresh}
        actions={
          <Button size="sm" onClick={handleExport} disabled={filteredLogs.length === 0}>
            <Download className="w-3.5 h-3.5" /> Export CSV
          </Button>
        }
      />

      <div className="rounded-xl bg-sage/40 border border-border px-4 py-2.5 flex items-center gap-2 text-xs text-brand-800">
        <Lock className="w-4 h-4 shrink-0" />
        <span><strong>Read-Only Governance Mode:</strong> Auditor sessions cannot create, edit, approve, or delete any operational records.</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <OrgKpiCard label="Audit Events" value={logs.length} subtitle="SHA-256 chained" icon={ShieldCheck} tone="brand" />
        <OrgKpiCard label="Employees" value={employees.length} subtitle="Active directory" icon={Users} tone="success" />
        <OrgKpiCard label="Tracked Assets" value={assets.length} subtitle={`${data?.summary?.stats?.activeAllocations || 0} active allocations`} icon={Laptop} tone="accent" />
        <OrgKpiCard label="Leave Records" value={leaves.length} subtitle={`${leaves.filter((l) => l.status === 'pending').length} pending`} icon={CalendarClock} tone="warning" />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-xl border border-border w-fit">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                active ? 'bg-brand-600 text-white' : 'text-ink-secondary hover:bg-surface-subtle'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'audit' && (
        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-ink">Immutable Audit Trail ({filteredLogs.length})</h2>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter logs..." className={`${orgInputClass} pl-8`} />
            </div>
          </div>
          {filteredLogs.length === 0 ? (
            <OrgEmpty icon={ScrollText} title="No audit events match" description="Recorded actions will appear here chronologically." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-subtle border-b border-border text-[10.5px] uppercase tracking-wider text-ink-muted">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Timestamp</th>
                    <th className="py-3 px-4 font-semibold">Action</th>
                    <th className="py-3 px-4 font-semibold">Actor</th>
                    <th className="py-3 px-4 font-semibold">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {filteredLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2.5 px-4 whitespace-nowrap text-ink-muted">{formatLocalDateTime(l.createdAt)}</td>
                      <td className="py-2.5 px-4"><Badge variant={l.severity === 'critical' ? 'danger' : l.severity === 'warning' ? 'amber' : 'green'}>{l.action}</Badge></td>
                      <td className="py-2.5 px-4 whitespace-nowrap"><span className="font-medium text-ink">{l.actorName || 'System'}</span></td>
                      <td className="py-2.5 px-4 text-ink-secondary">{l.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'employees' && (
        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          {employees.length === 0 ? (
            <OrgEmpty icon={Users} title="No employees found" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-subtle border-b border-border text-[10.5px] uppercase tracking-wider text-ink-muted">
                  <tr><th className="py-3 px-4">Employee</th><th className="py-3 px-4">Code</th><th className="py-3 px-4">Department</th><th className="py-3 px-4">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {employees.map((e) => (
                    <tr key={e.id}>
                      <td className="py-2.5 px-4 font-medium text-ink">{e.fullName} <span className="text-ink-muted font-normal">({e.email})</span></td>
                      <td className="py-2.5 px-4 font-mono">{e.employeeCode}</td>
                      <td className="py-2.5 px-4">{e.departmentName || '—'}</td>
                      <td className="py-2.5 px-4"><Badge variant={statusBadgeVariant(e.status)}>{e.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'assets' && (
        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          {assets.length === 0 ? (
            <OrgEmpty icon={Laptop} title="No assets found" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-subtle border-b border-border text-[10.5px] uppercase tracking-wider text-ink-muted">
                  <tr><th className="py-3 px-4">Asset</th><th className="py-3 px-4">Tag</th><th className="py-3 px-4">Assigned To</th><th className="py-3 px-4">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {assets.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 px-4 font-medium text-ink">{a.name}</td>
                      <td className="py-2.5 px-4 font-mono">{a.assetTag}</td>
                      <td className="py-2.5 px-4">{a.assignedToName || 'Unassigned'}</td>
                      <td className="py-2.5 px-4"><Badge variant={statusBadgeVariant(a.status)}>{a.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'leaves' && (
        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          {leaves.length === 0 ? (
            <OrgEmpty icon={CalendarClock} title="No leave records found" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-subtle border-b border-border text-[10.5px] uppercase tracking-wider text-ink-muted">
                  <tr><th className="py-3 px-4">Applicant</th><th className="py-3 px-4">Type</th><th className="py-3 px-4">Dates</th><th className="py-3 px-4">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {leaves.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2.5 px-4 font-medium text-ink">{l.applicantName}</td>
                      <td className="py-2.5 px-4 capitalize">{l.leaveType}</td>
                      <td className="py-2.5 px-4 font-mono">{l.startDate} → {l.endDate}</td>
                      <td className="py-2.5 px-4"><Badge variant={statusBadgeVariant(l.status)}>{l.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
