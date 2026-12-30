import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import ChartCard from './ChartCard';

function AllocationTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-white border border-border shadow-[var(--shadow-popover)] p-3 text-xs min-w-[164px]">
      <p className="font-semibold text-ink mb-2">{label}</p>
      <div className="space-y-1.5 tabular-nums">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-ink-secondary capitalize">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-ink">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AssetAllocationChart({ data }) {
  return (
    <ChartCard
      title="Asset Allocation Statistics"
      subtitle="Allocated vs. available and in-maintenance units by category"
    >
      <div className="h-[252px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={2}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E8EBE1" vertical={false} />
            <XAxis
              dataKey="category"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#65715D', fontSize: 12 }}
              dy={6}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#65715D', fontSize: 11.5 }}
            />
            <Tooltip content={<AllocationTooltip />} cursor={{ fill: 'rgba(82, 107, 70, 0.05)' }} />
            <Bar
              dataKey="allocated"
              name="Allocated"
              stackId="a"
              fill="#526B46"
              radius={[0, 0, 0, 0]}
              maxBarSize={36}
            />
            <Bar
              dataKey="available"
              name="Available"
              stackId="a"
              fill="#4D8060"
              radius={[0, 0, 0, 0]}
              maxBarSize={36}
            />
            <Bar
              dataKey="maintenance"
              name="Maintenance"
              stackId="a"
              fill="#C18B45"
              radius={[6, 6, 0, 0]}
              maxBarSize={36}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-brand-600" />
          Allocated
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-success-600" />
          Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-warning-600" />
          Maintenance
        </span>
      </div>
    </ChartCard>
  );
}
