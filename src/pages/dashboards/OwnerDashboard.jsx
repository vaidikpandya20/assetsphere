import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Users,
  Laptop,
  CalendarClock,
  GitBranch,
  Layers,
  MailPlus,
  ShieldCheck,
  CreditCard,
  Activity,
  ArrowRight,
  Wrench,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import HowItWorks from '../../components/ui/HowItWorks';
import { useAuth } from '../../context/AuthContext';
import { useLiveData, formatLocalDateTime } from '../../hooks/useLiveData';
import { opsService } from '../../services/opsService';
import { OrgEmpty, OrgHeroHeader, OrgKpiCard, statusBadgeVariant } from './orgUi';

const PIE_COLORS = ['#526B46', '#A77B52', '#4D8060', '#C18B45', '#65715D'];

export default function OwnerDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, lastSyncedAt, refresh } = useLiveData(
    () => opsService.getSummary(),
    [],
    { intervalMs: 25000 }
  );

  const stats = data?.stats || {};
  const org = data?.organization;
  const sub = data?.subscription;
  const charts = data?.charts || {};
  const recent = data?.recentActivity || [];

  return (
    <div className="space-y-6 animate-fade-in">
      <OrgHeroHeader
        badge="Organization Owner · Executive View"
        badgeVariant="green"
        title={org?.name || user?.organizationName || 'Organization Overview'}
        subtitle="Live multi-tenant operations snapshot, subscription quotas, workforce metrics, and governance activity from MongoDB."
        lastSyncedAt={lastSyncedAt}
        loading={loading}
        onRefresh={refresh}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => navigate('/organization-admin/dashboard')}>
              Admin Console <ArrowRight className="w-3.5 h-3.5" />
            </Button>
            <Button size="sm" onClick={() => navigate('/invitations')}>
              <MailPlus className="w-3.5 h-3.5" /> Invite Team
            </Button>
          </>
        }
      />

      {error && (
        <div className="rounded-xl bg-danger-50 border border-danger-200 px-4 py-3 text-xs text-danger-700">
          {error}
        </div>
      )}

      <HowItWorks
        title="How this Organization Overview works"
        whatItDoes="Shows live headcount, IT assets, branches, departments, leaves, subscription quotas, and recent activity in one place."
        whyUseful="Helps the Organization Owner monitor overall company health without switching between modules."
        dataUsed="Real MongoDB records strictly scoped to your organization (employees, assets, leaves, branches, audit logs)."
        result="Up-to-date KPI cards, daily attendance and asset charts, and direct links to operational modules."
      />

      {/* Executive KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <OrgKpiCard label="Total Employees" value={stats.totalEmployees} subtitle={`${stats.activeEmployees || 0} active`} icon={Users} tone="brand" />
        <OrgKpiCard label="IT Assets" value={stats.totalAssets} subtitle={`${stats.utilizationPct || 0}% utilized`} icon={Laptop} tone="accent" />
        <OrgKpiCard label="Branches / Depts" value={`${stats.totalBranches || 0} / ${stats.totalDepartments || 0}`} subtitle="Active structure" icon={GitBranch} tone="success" />
        <OrgKpiCard label="Pending Leaves" value={stats.pendingLeaves} subtitle={`${stats.openMaintenance || 0} open maintenance`} icon={CalendarClock} tone="warning" />
      </div>

      {/* Subscription + Quick Navigation Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-5 bg-white rounded-2xl border border-border p-5 shadow-[var(--shadow-card)] space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-semibold text-ink inline-flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-accent-500" /> Subscription &amp; Quotas
            </h2>
            <Badge variant={statusBadgeVariant(sub?.status || 'active')}>
              {sub?.status || 'active'}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-surface-subtle border border-border p-3">
              <p className="text-ink-muted">Plan</p>
              <p className="font-editorial text-lg font-semibold text-ink capitalize mt-0.5">
                {sub?.plan || org?.plan || 'Standard'}
              </p>
            </div>
            <div className="rounded-xl bg-surface-subtle border border-border p-3">
              <p className="text-ink-muted">Billing Cycle</p>
              <p className="font-editorial text-lg font-semibold text-ink capitalize mt-0.5">
                {sub?.billingCycle || 'Monthly'}
              </p>
            </div>
            <div className="rounded-xl bg-canvas border border-border p-3">
              <p className="text-ink-muted">Seat Quota</p>
              <p className="font-display text-base font-bold text-ink tabular-nums mt-0.5">
                {stats.totalEmployees || 0} / {sub?.seatLimit ?? 50}
              </p>
            </div>
            <div className="rounded-xl bg-canvas border border-border p-3">
              <p className="text-ink-muted">Asset Quota</p>
              <p className="font-display text-base font-bold text-ink tabular-nums mt-0.5">
                {stats.totalAssets || 0} / {sub?.assetLimit ?? 250}
              </p>
            </div>
          </div>
          {org && (
            <div className="text-[11.5px] text-ink-muted pt-1 flex flex-wrap items-center justify-between gap-2">
              <span>Tenant Code: <strong className="font-mono text-brand-700">{org.tenantCode}</strong></span>
              <span>{org.city}{org.country ? `, ${org.country}` : ''}</span>
            </div>
          )}
        </section>

        <section className="lg:col-span-7 bg-white rounded-2xl border border-border p-5 shadow-[var(--shadow-card)]">
          <h2 className="text-sm font-semibold text-ink mb-3">Direct Workspace Access</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { label: 'HR & Workforce', desc: 'Employees, attendance, leaves', path: '/hr/dashboard', icon: Users },
              { label: 'IT & Assets', desc: 'Inventory, allocations, tickets', path: '/it-assets/dashboard', icon: Laptop },
              { label: 'Org Operations', desc: 'Branches, departments, invites', path: '/organization-admin/dashboard', icon: Building2 },
              { label: 'Compliance Audit', desc: 'Read-only audit trail inspection', path: '/auditor/dashboard', icon: ShieldCheck },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className="text-left rounded-xl border border-border bg-canvas/70 hover:bg-sage/40 hover:border-brand-300 p-3.5 transition-all cursor-pointer group flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-lg bg-white border border-border text-brand-700 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-ink group-hover:text-brand-800">{item.label}</p>
                    <p className="text-[11px] text-ink-muted mt-0.5">{item.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-4 pt-3 border-t border-border flex flex-wrap items-center gap-4 text-xs text-ink-secondary">
            <span className="inline-flex items-center gap-1.5"><Layers className="w-3.5 h-3.5 text-brand-600" /> {stats.pendingInvitations || 0} pending invitations</span>
            <span className="inline-flex items-center gap-1.5"><Wrench className="w-3.5 h-3.5 text-warning-600" /> {stats.openTickets || 0} open tickets</span>
            <span className="inline-flex items-center gap-1.5"><Activity className="w-3.5 h-3.5 text-success-600" /> {stats.todayPresent || 0} checked in today</span>
          </div>
        </section>
      </div>

      {/* Live Recharts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white rounded-2xl border border-border p-5 shadow-[var(--shadow-card)]">
          <h3 className="text-sm font-semibold text-ink">Attendance Trend (Last 7 Days)</h3>
          <p className="text-xs text-ink-muted mb-4">Real daily check-ins stored in MongoDB</p>
          <div className="h-[220px]">
            {(charts.attendanceTrend || []).every((d) => d.present === 0 && d.late === 0) ? (
              <OrgEmpty icon={Activity} title="No attendance recorded yet" description="Daily bars appear automatically when employees check in." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.attendanceTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E6DA" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#65715D', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#65715D', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="present" name="Present" fill="#526B46" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-border p-5 shadow-[var(--shadow-card)]">
          <h3 className="text-sm font-semibold text-ink">Asset Status Distribution</h3>
          <p className="text-xs text-ink-muted mb-4">Current inventory breakdown across all branches</p>
          <div className="h-[220px]">
            {(charts.assetStatusBreakdown || []).length === 0 ? (
              <OrgEmpty icon={Laptop} title="No IT assets registered yet" description="Register assets in the IT & Assets workspace to track utilization." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.assetStatusBreakdown}
                    dataKey="count"
                    nameKey="status"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {charts.assetStatusBreakdown.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Live Audit Activity */}
      <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">Recent Organization Activity</h3>
          <Button variant="ghost" size="sm" onClick={() => navigate('/auditor/dashboard')}>
            Full Audit Log
          </Button>
        </div>
        {recent.length === 0 ? (
          <OrgEmpty icon={Activity} title="No activity recorded yet" description="Actions across employees, assets, leaves, and invites appear here automatically." />
        ) : (
          <ul className="divide-y divide-border/80 text-xs">
            {recent.map((ev) => (
              <li key={ev.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-surface-subtle/60">
                <div className="min-w-0">
                  <Badge variant={ev.severity === 'warning' ? 'amber' : ev.severity === 'critical' ? 'danger' : 'green'}>
                    {ev.action}
                  </Badge>
                  <p className="text-ink mt-1">{ev.description}</p>
                </div>
                <span className="text-[11px] text-ink-muted tabular-nums whitespace-nowrap">
                  {ev.actorName || 'System'} · {formatLocalDateTime(ev.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
