import { Calendar, Download, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import KpiCard from '../components/dashboard/KpiCard';
import OrganizationIntelligence from '../components/dashboard/OrganizationIntelligence';
import RecentActivities from '../components/dashboard/RecentActivities';
import PendingApprovals from '../components/dashboard/PendingApprovals';
import AttendanceTrendChart from '../components/charts/AttendanceTrendChart';
import AssetAllocationChart from '../components/charts/AssetAllocationChart';
import DepartmentDistributionChart from '../components/charts/DepartmentDistributionChart';
import AssetStatusChart from '../components/charts/AssetStatusChart';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { useAuth } from '../context/AuthContext';
import { useOrganization } from '../context/OrganizationContext';
import { useToast } from '../context/ToastContext';
import { useDashboardData } from '../hooks/useDashboardData';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard() {
  const { user } = useAuth();
  const { activeOrganization } = useOrganization();
  const { notify } = useToast();
  const data = useDashboardData(activeOrganization.id);
  const [refreshing, setRefreshing] = useState(false);

  const firstName = user?.name?.split(' ')[0] || 'there';

  const handleRefresh = () => {
    setRefreshing(true);
    window.setTimeout(() => {
      setRefreshing(false);
      notify({
        title: 'Workspace refreshed',
        description: `Latest operational metrics loaded for ${activeOrganization.name}.`,
        variant: 'info',
      });
    }, 550);
  };

  const handleExport = () => {
    const csvRows = [
      ['Metric', 'Value', 'Delta', 'Context'],
      ...data.kpis.map((k) => [k.label, k.value, k.delta, k.context]),
    ];
    const csvContent = csvRows.map((row) => row.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `assetsphere-${activeOrganization.slug}-operations-report.csv`;
    link.click();
    URL.revokeObjectURL(url);

    notify({
      title: 'Report exported',
      description: `Downloaded CSV summary for ${activeOrganization.name}.`,
      variant: 'success',
    });
  };

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <Badge variant="blue" size="xs" dot>
              {activeOrganization.plan}
            </Badge>
            <span className="inline-flex items-center gap-1 text-[11.5px] text-ink-muted">
              <Calendar className="w-3.5 h-3.5" />
              {formattedDate}
            </span>
          </div>
          <h1 className="font-editorial text-2xl sm:text-[30px] font-semibold text-ink tracking-tight leading-tight">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Operational overview for{' '}
            <span className="font-semibold text-ink">{activeOrganization.name}</span> ·{' '}
            <span className="text-ink-muted">{activeOrganization.region}</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button variant="secondary" size="sm" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="primary" size="sm" onClick={handleExport}>
            <Download className="w-3.5 h-3.5" />
            Export Report
          </Button>
        </div>
      </div>

      {/* 6 KPI Summary Cards */}
      <section aria-label="Key performance indicators">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {data.kpis.map((metric) => (
            <KpiCard key={metric.id} metric={metric} />
          ))}
        </div>
      </section>

      {/* Distinctive Organization Intelligence Section */}
      <OrganizationIntelligence
        intelligence={data.intelligence}
        organizationName={activeOrganization.name}
      />

      {/* Analytics Charts Grid (2x2 on large screens) */}
      <section aria-label="Operational analytics" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-ink tracking-tight">
              Operational Analytics
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Interactive visualizations across attendance, asset allocation, and department distribution
            </p>
          </div>
          <span className="text-[11px] font-medium text-ink-muted">{data.lastUpdated}</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <AttendanceTrendChart trends={data.attendanceTrends} />
          <AssetAllocationChart data={data.assetAllocation} />
          <DepartmentDistributionChart data={data.departmentDistribution} />
          <AssetStatusChart data={data.assetStatusBreakdown} />
        </div>
      </section>

      {/* Recent Activities + Pending Approvals */}
      <section
        aria-label="Recent activities and pending approvals"
        className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start"
      >
        <div className="xl:col-span-6">
          <RecentActivities activities={data.activities} />
        </div>
        <div className="xl:col-span-6">
          <PendingApprovals
            initialApprovals={data.approvals}
            orgKey={activeOrganization.id}
          />
        </div>
      </section>
    </div>
  );
}
