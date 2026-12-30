export default function ChartCard({ title, subtitle, action, children, className = '' }) {
  return (
    <section
      className={`bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] p-5 flex flex-col ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-ink tracking-tight">{title}</h3>
          {subtitle && (
            <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="flex-1 min-h-[240px] w-full">{children}</div>
    </section>
  );
}
