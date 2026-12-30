import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  CartesianGrid,
} from 'recharts';
import ChartCard from './ChartCard';

function DepartmentTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl bg-white border border-border shadow-[var(--shadow-popover)] p-3 text-xs">
      <p className="font-semibold text-ink">{item.name}</p>
      <p className="text-ink-secondary mt-1 tabular-nums">
        <span className="font-semibold text-ink">{item.count}</span> employees ({item.share}%)
      </p>
    </div>
  );
}

export default function DepartmentDistributionChart({ data }) {
  const total = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <ChartCard
      title="Department-wise Employee Distribution"
      subtitle={`${total} total employees across ${data.length} functional departments`}
    >
      <div className="h-[256px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 20, left: 6, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#E8EBE1" horizontal={false} />
            <XAxis
              type="number"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#65715D', fontSize: 11.5 }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={118}
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#4E5948', fontSize: 12, fontWeight: 500 }}
            />
            <Tooltip
              content={<DepartmentTooltip />}
              cursor={{ fill: 'rgba(82, 107, 70, 0.05)' }}
            />
            <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={20}>
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
