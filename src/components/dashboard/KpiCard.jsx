import {
  Users,
  Laptop,
  CheckCircle2,
  CalendarClock,
  Wrench,
  Boxes,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';

const ICON_MAP = {
  Users,
  Laptop,
  CheckCircle2,
  CalendarClock,
  Wrench,
  Boxes,
};

const ACCENT_STYLES = {
  blue: { box: 'bg-brand-50 text-brand-700 ring-brand-200/80', stroke: '#526B46' },
  indigo: { box: 'bg-brand-100/75 text-brand-800 ring-brand-200', stroke: '#344832' },
  emerald: { box: 'bg-success-50 text-success-600 ring-success-100', stroke: '#4D8060' },
  amber: { box: 'bg-warning-50 text-warning-600 ring-warning-100', stroke: '#C18B45' },
  rose: { box: 'bg-danger-50 text-danger-600 ring-danger-100', stroke: '#B85C50' },
  purple: { box: 'bg-accent-50 text-accent-600 ring-accent-200/70', stroke: '#A77B52' },
};

const TREND_STYLES = {
  up: { cls: 'bg-success-50 text-success-700', Icon: ArrowUpRight },
  'down-good': { cls: 'bg-success-50 text-success-700', Icon: ArrowDownRight },
  warn: { cls: 'bg-warning-50 text-warning-700', Icon: ArrowUpRight },
};

function Sparkline({ data = [], color = '#2563EB', id }) {
  if (data.length < 2) return null;
  const width = 100;
  const height = 28;
  const pad = 2;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data.map((val, idx) => {
    const x = (idx / (data.length - 1)) * width;
    const y = height - pad - ((val - min) / range) * (height - pad * 2);
    return [x, y];
  });

  const linePath = points
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;
  const gradId = `spark-${id}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-7 mt-3 overflow-visible"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.16" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function KpiCard({ metric }) {
  const Icon = ICON_MAP[metric.icon] || Boxes;
  const accent = ACCENT_STYLES[metric.accent] || ACCENT_STYLES.blue;
  const trendMeta = TREND_STYLES[metric.trend] || TREND_STYLES.up;
  const TrendIcon = trendMeta.Icon;

  return (
    <article className="group bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)] hover:border-border-strong/70 transition-all duration-200 p-4 sm:p-5 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2.5">
        <div
          className={`w-9 h-9 rounded-xl ring-1 ring-inset flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-[1.03] ${accent.box}`}
        >
          <Icon className="w-[17px] h-[17px]" />
        </div>
        <span
          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${trendMeta.cls}`}
        >
          <TrendIcon className="w-3 h-3" />
          {metric.delta}
        </span>
      </div>

      <div className="mt-3.5">
        <p className="text-[12.5px] font-medium text-ink-secondary">{metric.label}</p>
        <p className="font-display text-[26px] font-bold text-ink tracking-tight leading-tight mt-1 tabular-nums">
          {metric.formatted}
        </p>
        <p className="text-[11px] text-ink-muted mt-1 leading-snug">{metric.context}</p>
      </div>

      <Sparkline data={metric.spark} color={accent.stroke} id={metric.id} />
    </article>
  );
}
