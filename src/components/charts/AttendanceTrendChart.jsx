import { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import ChartCard from './ChartCard';

const RANGES = [
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '6m', label: '6M' },
];

function AttendanceTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-xl bg-white border border-border shadow-[var(--shadow-popover)] p-3 text-xs min-w-[168px]">
      <p className="font-semibold text-ink mb-2">{label}</p>
      <div className="space-y-1.5 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-ink-secondary">
            <span className="w-2 h-2 rounded-full bg-brand-600" />
            Present
          </span>
          <span className="font-semibold text-ink">{row.present}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-ink-secondary">
            <span className="w-2 h-2 rounded-full bg-accent-500" />
            Remote
          </span>
          <span className="font-semibold text-ink">{row.remote}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-ink-secondary">
            <span className="w-2 h-2 rounded-full bg-slate-300" />
            Absent
          </span>
          <span className="font-medium text-ink-muted">{row.absent}</span>
        </div>
        <div className="pt-1.5 mt-1 border-t border-border/70 flex items-center justify-between">
          <span className="text-ink-muted">Attendance rate</span>
          <span className="font-semibold text-success-600">{row.rate}%</span>
        </div>
      </div>
    </div>
  );
}

export default function AttendanceTrendChart({ trends }) {
  const [range, setRange] = useState('6m');
  const data = trends[range] || trends['6m'];

  const avgRate = (
    data.reduce((sum, item) => sum + item.rate, 0) / Math.max(data.length, 1)
  ).toFixed(1);

  return (
    <ChartCard
      title="Employee Attendance Trends"
      subtitle={`Average presence rate: ${avgRate}% for selected period`}
      action={
        <div
          className="inline-flex items-center rounded-lg bg-surface-subtle p-0.5 border border-border"
          role="tablist"
          aria-label="Attendance time range"
        >
          {RANGES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={range === item.id}
              onClick={() => setRange(item.id)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
                range === item.id
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      }
    >
      <div className="h-[252px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="presentFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#526B46" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#526B46" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="remoteFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#A77B52" stopOpacity={0.18} />
                <stop offset="95%" stopColor="#A77B52" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E8EBE1" vertical={false} />
            <XAxis
              dataKey="label"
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
            <Tooltip content={<AttendanceTooltip />} />
            <Area
              type="monotone"
              dataKey="present"
              stroke="#526B46"
              strokeWidth={2.2}
              fill="url(#presentFill)"
              activeDot={{ r: 4.5, strokeWidth: 2, stroke: '#fff' }}
            />
            <Area
              type="monotone"
              dataKey="remote"
              stroke="#A77B52"
              strokeWidth={2}
              fill="url(#remoteFill)"
              activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-center gap-5 mt-3 text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-brand-600" />
          Present (On-site + Remote)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-accent-500" />
          Remote Check-ins
        </span>
      </div>
    </ChartCard>
  );
}
