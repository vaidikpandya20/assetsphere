import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import ChartCard from './ChartCard';

function StatusTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl bg-white border border-border shadow-[var(--shadow-popover)] p-2.5 text-xs">
      <p className="font-semibold text-ink inline-flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
        {item.status}
      </p>
      <p className="text-ink-secondary mt-0.5 tabular-nums">
        {item.value.toLocaleString()} assets ({item.pct}%)
      </p>
    </div>
  );
}

export default function AssetStatusChart({ data }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const enriched = data.map((item) => ({
    ...item,
    pct: total > 0 ? ((item.value / total) * 100).toFixed(1) : '0.0',
  }));

  return (
    <ChartCard
      title="Asset Status Breakdown"
      subtitle="Current lifecycle status across tracked inventory"
    >
      <div className="flex flex-col sm:flex-row items-center gap-6 h-full">
        <div className="relative w-[196px] h-[196px] shrink-0 mx-auto sm:mx-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={enriched}
                dataKey="value"
                nameKey="status"
                cx="50%"
                cy="50%"
                innerRadius={62}
                outerRadius={88}
                paddingAngle={2.5}
                strokeWidth={0}
              >
                {enriched.map((entry) => (
                  <Cell key={entry.status} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<StatusTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="font-display text-2xl font-bold text-ink tabular-nums leading-none">
              {total.toLocaleString()}
            </span>
            <span className="text-[11px] font-medium text-ink-muted mt-1">Total Assets</span>
          </div>
        </div>

        <ul className="flex-1 w-full space-y-3">
          {enriched.map((item) => (
            <li key={item.status} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-ink-secondary">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.status}
                </span>
                <span className="tabular-nums font-semibold text-ink">
                  {item.value.toLocaleString()}{' '}
                  <span className="font-normal text-ink-muted">({item.pct}%)</span>
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </ChartCard>
  );
}
