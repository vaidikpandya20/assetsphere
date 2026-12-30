import { useEffect, useState } from 'react';
import {
  Building2,
  Users,
  UserCheck,
  MapPin,
  Network,
  Laptop,
  CheckCircle2,
  Ban,
  MailOpen,
  Download,
  Save,
  ShieldCheck,
  ArrowRight,
  ExternalLink,
  ScrollText,
  Server,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  SaBadge,
  SaButton,
  SaField,
  SaPageHeader,
  SaPasswordInput,
  saRechartsTooltipStyle,
} from './saUi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { superAdminService } from '../../services/superAdminService';

export function OverviewView({ stats, charts, onNavigate, onOpenUserPortal, isOffline, health }) {
  const cards = [
    { label: 'Total Organizations', value: stats.totalOrganizations, icon: Building2, accent: 'crimson' },
    { label: 'Total Registered Users', value: stats.totalUsers, icon: Users, accent: 'neutral' },
    { label: 'Total Employees', value: stats.totalEmployees, icon: UserCheck, accent: 'success' },
    { label: 'Total Branches', value: stats.totalBranches, icon: MapPin, accent: 'neutral' },
    { label: 'Total Departments', value: stats.totalDepartments, icon: Network, accent: 'neutral' },
    { label: 'Total Assets', value: stats.totalAssets, icon: Laptop, accent: 'neutral', note: 'Phase 2 registry' },
    { label: 'Active Organizations', value: stats.activeOrganizations, icon: CheckCircle2, accent: 'success' },
    { label: 'Suspended Organizations', value: stats.suspendedOrganizations, icon: Ban, accent: 'error' },
    { label: 'Pending Invitations', value: stats.pendingInvitations, icon: MailOpen, accent: 'warning' },
  ];

  const iconTone = {
    crimson: 'bg-[#8F1D2C]/20 text-[#E06C7A] border-[#B3263A]/35',
    success: 'bg-[#36966B]/15 text-[#7FD3AD] border-[#36966B]/30',
    warning: 'bg-[#D69B42]/15 text-[#EFC378] border-[#D69B42]/30',
    error: 'bg-[#D94B55]/15 text-[#F29BA1] border-[#D94B55]/30',
    neutral: 'bg-[#27272B] text-[#D4D4D8] border-[#343438]',
  };

  const dbLive = Boolean(health?.database?.connected);

  return (
    <div className="space-y-6 animate-fade-in">
      <SaPageHeader
        badge={
          <SaBadge variant="crimson" dot>
            Platform Control Center
          </SaBadge>
        }
        title="Platform Overview"
        subtitle="Real-time governance metrics queried directly from MongoDB across all registered tenants."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {onOpenUserPortal && (
              <SaButton variant="secondary" size="sm" onClick={onOpenUserPortal}>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                Open User Portal
              </SaButton>
            )}
            <SaButton size="sm" onClick={() => onNavigate('organizations')}>
              Manage Organizations
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </SaButton>
          </div>
        }
      />

      {/* System Health Overview Strip */}
      <section className="sa-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#171719] border border-[#343438] flex items-center justify-center shrink-0">
            <Server className="w-4 h-4 text-[#E06C7A]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#F5F5F5]">System Health Overview</p>
            <p className="text-[11px] text-[#A5A5AA]">
              API Service · MongoDB Engine · Session &amp; Audit Pipeline
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SaBadge variant={dbLive ? 'success' : 'warning'} dot>
            {dbLive ? `MongoDB Live (${health.database.latencyMs}ms)` : 'Checking MongoDB'}
          </SaBadge>
          <SaBadge variant="neutral">
            <Activity className="w-3 h-3 text-[#36966B]" />
            {stats.activeSessions ?? 0} Active Sessions
          </SaBadge>
          <SaBadge variant="neutral">
            {stats.totalAuditEvents ?? 0} Audit Events
          </SaBadge>
        </div>
      </section>

      {/* 9 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <article
              key={card.label}
              className="sa-3d-card p-5 flex items-center justify-between gap-4 relative overflow-hidden"
            >
              {card.accent === 'crimson' && (
                <span className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#8F1D2C] via-[#B3263A] to-transparent" />
              )}
              <div>
                <p className="text-xs font-medium text-[#A5A5AA]">{card.label}</p>
                <p className="font-display text-3xl font-bold text-[#F5F5F5] tabular-nums mt-1 leading-none">
                  {isOffline ? '—' : card.value}
                </p>
                {card.note && <p className="text-[11px] text-[#76767D] mt-1.5">{card.note}</p>}
              </div>
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                  iconTone[card.accent] || iconTone.neutral
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
              </div>
            </article>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="sa-card p-5">
          <h3 className="text-[15px] font-semibold text-[#F5F5F5]">Users by Role</h3>
          <p className="text-xs text-[#A5A5AA] mt-0.5 mb-4">
            Distribution of role assignments across the platform
          </p>
          <div className="h-[248px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={charts.roleBreakdown || []}
                margin={{ top: 8, right: 12, left: -16, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#2D2D32" vertical={false} />
                <XAxis
                  dataKey="name"
                  interval={0}
                  tick={{ fill: '#A5A5AA', fontSize: 9.5 }}
                  axisLine={false}
                  tickLine={false}
                  angle={-24}
                  textAnchor="end"
                  height={58}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#A5A5AA', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip {...saRechartsTooltipStyle} />
                <Bar dataKey="count" name="Users" fill="#B3263A" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="sa-card p-5">
          <h3 className="text-[15px] font-semibold text-[#F5F5F5]">Organization Growth</h3>
          <p className="text-xs text-[#A5A5AA] mt-0.5 mb-4">
            Tenant organizations onboarded by month
          </p>
          <div className="h-[248px]">
            {(charts.orgGrowth || []).length === 0 ? (
              <div className="h-full rounded-xl bg-[#171719] border border-[#2B2B2F] flex flex-col items-center justify-center text-center px-4">
                <Building2 className="w-6 h-6 text-[#76767D] mb-2" />
                <p className="text-xs font-medium text-[#D4D4D8]">No organizations onboarded yet</p>
                <p className="text-[11px] text-[#76767D] mt-0.5">
                  Growth bars populate automatically from MongoDB as tenants register.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={charts.orgGrowth}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#2D2D32" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#A5A5AA', fontSize: 11.5 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#A5A5AA', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip {...saRechartsTooltipStyle} />
                  <Bar
                    dataKey="organizations"
                    name="Organizations"
                    fill="#36966B"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={38}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export function ReportsView({ stats, charts, health }) {
  const { notify } = useToast();

  const handleExportCsv = () => {
    const rows = [['Metric', 'Value'], ...Object.entries(stats).map(([k, v]) => [k, v])];
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'assetsphere-platform-analytics.csv';
    a.click();
    URL.revokeObjectURL(url);
    notify({ title: 'Report exported', description: 'Downloaded platform summary CSV.', variant: 'success' });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <SaPageHeader
        badge={<SaBadge variant="neutral">Live Telemetry</SaBadge>}
        title="Platform Analytics"
        subtitle="Export real-time MongoDB governance metrics and tenant role distributions."
        actions={
          <SaButton size="sm" onClick={handleExportCsv}>
            <Download className="w-3.5 h-3.5" />
            Export Summary CSV
          </SaButton>
        }
      />

      <OverviewView stats={stats} charts={charts} onNavigate={() => {}} isOffline={false} health={health} />
    </div>
  );
}

export function AuditLogsView({ logs, onRefresh }) {
  const [filter, setFilter] = useState('');
  const filtered = logs.filter(
    (l) =>
      !filter.trim() ||
      l.action?.toLowerCase().includes(filter.toLowerCase()) ||
      l.actorName?.toLowerCase().includes(filter.toLowerCase()) ||
      l.description?.toLowerCase().includes(filter.toLowerCase())
  );

  const sevVariant = (s) =>
    s === 'critical' ? 'error' : s === 'warning' ? 'warning' : 'success';

  return (
    <div className="space-y-5 animate-fade-in">
      <SaPageHeader
        badge={<SaBadge variant="crimson">SHA-256 Hash-Chained</SaBadge>}
        title="Audit Logs"
        subtitle="Tamper-resistant security, login, RBAC, and database audit trail stored in MongoDB."
        actions={
          <SaButton variant="secondary" size="sm" onClick={onRefresh}>
            Refresh Logs
          </SaButton>
        }
      />

      <div className="sa-card overflow-hidden">
        <div className="p-4 border-b border-[#343438] flex flex-wrap items-center justify-between gap-3">
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter by action, actor, or description..."
            className="sa-input max-w-sm"
          />
          <span className="text-xs text-[#A5A5AA] inline-flex items-center gap-1.5 tabular-nums">
            <ScrollText className="w-3.5 h-3.5 text-[#E06C7A]" />
            {filtered.length} events
          </span>
        </div>

        <div className="overflow-x-auto sa-scroll">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#171719] border-b border-[#343438] text-[10.5px] uppercase tracking-wider text-[#A5A5AA]">
              <tr>
                <th className="py-3 px-3.5 font-semibold">Time</th>
                <th className="py-3 px-3 font-semibold">Action</th>
                <th className="py-3 px-3 font-semibold">Actor</th>
                <th className="py-3 px-3 font-semibold">Scope</th>
                <th className="py-3 px-3.5 font-semibold">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2B2B2F]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#76767D]">
                    No audit log entries match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-[#27272B]/55 transition-colors">
                    <td className="py-2.5 px-3.5 whitespace-nowrap text-[11px] text-[#A5A5AA] tabular-nums">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3">
                      <SaBadge variant={sevVariant(log.severity)}>{log.action}</SaBadge>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <p className="font-semibold text-[#F5F5F5]">{log.actorName || 'System'}</p>
                      <p className="text-[10.5px] text-[#76767D]">{log.actorRole || '—'}</p>
                    </td>
                    <td className="py-2.5 px-3 text-[#D4D4D8] whitespace-nowrap">
                      {log.organizationName || 'Platform'}
                    </td>
                    <td className="py-2.5 px-3.5 text-[#A5A5AA] max-w-[280px] break-words">
                      {log.description}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function PlatformSettingsView() {
  const { notify } = useToast();
  const [settings, setSettings] = useState({
    platform_name: { text: 'AssetSphere' },
    tagline: { text: 'One Platform. Smarter Organizations.' },
    allow_public_org_registration: { enabled: true },
    require_email_verification: { enabled: true },
    session_timeout_hours: { hours: 24 },
    password_min_length: { length: 8 },
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    superAdminService
      .getPlatformSettings()
      .then((res) => {
        if (res.settings) setSettings((prev) => ({ ...prev, ...res.settings }));
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await superAdminService.savePlatformSettings(settings);
      notify({
        title: 'Settings saved',
        description: 'Platform configuration persisted to MongoDB.',
        variant: 'success',
      });
    } catch (err) {
      notify({ title: 'Save failed', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="max-w-2xl space-y-5 animate-fade-in">
      <SaPageHeader
        badge={<SaBadge variant="neutral">MongoDB · platform_settings</SaBadge>}
        title="Platform Settings"
        subtitle="Global governance defaults persisted in the MongoDB platform_settings collection."
      />

      <div className="sa-card p-6 space-y-4">
        <SaField label="Platform Name">
          <input
            type="text"
            value={settings.platform_name?.text || ''}
            onChange={(e) => setSettings({ ...settings, platform_name: { text: e.target.value } })}
            className="sa-input"
          />
        </SaField>
        <SaField label="Tagline">
          <input
            type="text"
            value={settings.tagline?.text || ''}
            onChange={(e) => setSettings({ ...settings, tagline: { text: e.target.value } })}
            className="sa-input"
          />
        </SaField>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SaField label="Session Timeout (hours)">
            <input
              type="number"
              min={1}
              max={720}
              value={settings.session_timeout_hours?.hours ?? 24}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  session_timeout_hours: { hours: Number(e.target.value) },
                })
              }
              className="sa-input"
            />
          </SaField>
          <SaField label="Minimum Password Length">
            <input
              type="number"
              min={8}
              max={64}
              value={settings.password_min_length?.length ?? 8}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  password_min_length: { length: Number(e.target.value) },
                })
              }
              className="sa-input"
            />
          </SaField>
        </div>

        <label className="flex items-center justify-between gap-3 pt-2 cursor-pointer border-t border-[#2B2B2F]">
          <div>
            <p className="text-xs font-semibold text-[#F5F5F5]">
              Allow Public Organization Registration
            </p>
            <p className="text-[11px] text-[#A5A5AA]">
              Super Admin registration is permanently disabled from public signup.
            </p>
          </div>
          <input
            type="checkbox"
            checked={Boolean(settings.allow_public_org_registration?.enabled)}
            onChange={(e) =>
              setSettings({
                ...settings,
                allow_public_org_registration: { enabled: e.target.checked },
              })
            }
            className="w-4 h-4 accent-[#8F1D2C] cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
          <div>
            <p className="text-xs font-semibold text-[#F5F5F5]">Require Email Verification</p>
            <p className="text-[11px] text-[#A5A5AA]">
              Issue verification tokens for newly registered organization owners.
            </p>
          </div>
          <input
            type="checkbox"
            checked={Boolean(settings.require_email_verification?.enabled)}
            onChange={(e) =>
              setSettings({
                ...settings,
                require_email_verification: { enabled: e.target.checked },
              })
            }
            className="w-4 h-4 accent-[#8F1D2C] cursor-pointer"
          />
        </label>

        <div className="pt-3 border-t border-[#2B2B2F] space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#E06C7A]">
            Notifications &amp; Branding
          </p>
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-[#F5F5F5]">Enable In-App Notifications</p>
              <p className="text-[11px] text-[#A5A5AA]">Persist real-time alerts for approvals, tickets, and tasks.</p>
            </div>
            <input
              type="checkbox"
              checked={settings.notifications_in_app_enabled?.enabled ?? true}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  notifications_in_app_enabled: { enabled: e.target.checked },
                })
              }
              className="w-4 h-4 accent-[#8F1D2C] cursor-pointer"
            />
          </label>
          <SaField label="Organization Theme Accent (Hex)">
            <input
              type="text"
              value={settings.branding_primary_color?.hex || '#526B46'}
              onChange={(e) =>
                setSettings({ ...settings, branding_primary_color: { hex: e.target.value } })
              }
              className="sa-input font-mono"
            />
          </SaField>
        </div>

        <div className="pt-3 border-t border-[#2B2B2F] space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D69B42]">
            Default Subscription Quota
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <SaField label="Default Plan">
              <select
                value={settings.default_subscription_plan?.plan || 'standard'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    default_subscription_plan: {
                      ...(settings.default_subscription_plan || {}),
                      plan: e.target.value,
                    },
                  })
                }
                className="sa-input"
              >
                <option value="starter">Starter</option>
                <option value="standard">Standard</option>
                <option value="growth">Growth</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </SaField>
            <SaField label="Seat Limit">
              <input
                type="number"
                min={1}
                value={settings.default_subscription_plan?.seatLimit ?? 50}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    default_subscription_plan: {
                      ...(settings.default_subscription_plan || {}),
                      seatLimit: Number(e.target.value),
                    },
                  })
                }
                className="sa-input"
              />
            </SaField>
            <SaField label="Asset Limit">
              <input
                type="number"
                min={1}
                value={settings.default_subscription_plan?.assetLimit ?? 250}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    default_subscription_plan: {
                      ...(settings.default_subscription_plan || {}),
                      assetLimit: Number(e.target.value),
                    },
                  })
                }
                className="sa-input"
              />
            </SaField>
          </div>
        </div>

        <div className="pt-3 border-t border-[#D94B55]/35 space-y-3">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-[#F29BA1]">Platform Maintenance Mode</p>
              <p className="text-[11px] text-[#A5A5AA]">
                Blocks non-Super-Admin logins with a maintenance notice until turned off.
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(settings.maintenance_mode?.enabled)}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  maintenance_mode: {
                    ...(settings.maintenance_mode || {}),
                    enabled: e.target.checked,
                  },
                })
              }
              className="w-4 h-4 accent-[#D94B55] cursor-pointer"
            />
          </label>
          <SaField label="Maintenance Message" optional>
            <input
              type="text"
              value={settings.maintenance_mode?.message || ''}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  maintenance_mode: {
                    ...(settings.maintenance_mode || {}),
                    message: e.target.value,
                  },
                })
              }
              placeholder="AssetSphere is undergoing scheduled maintenance..."
              className="sa-input"
            />
          </SaField>
        </div>

        <div className="pt-4 border-t border-[#2B2B2F] flex justify-end">
          <SaButton type="submit" loading={saving}>
            <Save className="w-4 h-4" />
            Save Settings
          </SaButton>
        </div>
      </div>
    </form>
  );
}

export function ProfileView() {
  const { user, changePassword, isBackendSession, isLoading } = useAuth();
  const { notify } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [err, setErr] = useState('');

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!isBackendSession) {
      setErr('Sign in with a verified backend account to change your MongoDB password.');
      return;
    }
    if (newPassword.length < 8) {
      setErr('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErr('New passwords do not match.');
      return;
    }

    try {
      await changePassword({ currentPassword, newPassword, confirmPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify({
        title: 'Password updated',
        description: 'All other active sessions were revoked.',
        variant: 'success',
      });
    } catch (error) {
      setErr(error.message);
    }
  };

  return (
    <div className="max-w-2xl space-y-5 animate-fade-in">
      <div className="sa-card p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <span className="text-[#76767D]">Administrator Name</span>
          <p className="font-semibold text-[#F5F5F5] text-sm mt-0.5">
            {user?.fullName || user?.name}
          </p>
        </div>
        <div>
          <span className="text-[#76767D]">Admin ID</span>
          <p className="font-mono font-semibold text-[#E06C7A] text-sm mt-0.5">
            {user?.adminId || '—'}
          </p>
        </div>
        <div>
          <span className="text-[#76767D]">Email</span>
          <p className="font-medium text-[#F5F5F5] text-sm mt-0.5">{user?.email}</p>
        </div>
        <div>
          <span className="text-[#76767D]">Authority Level</span>
          <div className="mt-1">
            <SaBadge variant="crimson" dot>
              {user?.title || 'Super Admin'}
            </SaBadge>
          </div>
        </div>
      </div>

      <form onSubmit={handlePasswordSubmit} className="sa-card p-6 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-[#2B2B2F]">
          <ShieldCheck className="w-4 h-4 text-[#E06C7A]" />
          <h2 className="text-sm font-semibold text-[#F5F5F5]">Change Password (Argon2id)</h2>
        </div>

        {err && (
          <div className="rounded-xl bg-[#D94B55]/10 border border-[#D94B55]/35 px-3.5 py-2.5 text-xs text-[#F29BA1]">
            {err}
          </div>
        )}

        <SaPasswordInput
          id="sa-curr-pw"
          label="Current Password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
        <SaPasswordInput
          id="sa-new-pw"
          label="New Password (8+ chars)"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <SaPasswordInput
          id="sa-confirm-pw"
          label="Confirm New Password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />
        <div className="flex justify-end pt-1">
          <SaButton type="submit" loading={isLoading}>
            Update Password
          </SaButton>
        </div>
      </form>
    </div>
  );
}
