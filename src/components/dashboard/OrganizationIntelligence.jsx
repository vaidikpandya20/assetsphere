import { useEffect, useState } from 'react';
import {
  Sparkles,
  AlertTriangle,
  Gauge,
  Lightbulb,
  Info,
  CheckCircle2,
  ArrowRight,
  ChevronDown,
} from 'lucide-react';
import Badge from '../ui/Badge';
import { useToast } from '../../context/ToastContext';

function ReadinessRing({ score }) {
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 85 ? '#526B46' : clamped >= 70 ? '#4D8060' : '#C18B45';

  return (
    <div className="relative w-[124px] h-[124px] shrink-0">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="#E2E6DA"
          strokeWidth="10"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-3xl font-bold text-ink tabular-nums leading-none">
          {clamped}
        </span>
        <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted mt-1">
          / 100
        </span>
      </div>
    </div>
  );
}

const SEVERITY_BADGE = {
  high: { variant: 'rose', label: 'High' },
  medium: { variant: 'amber', label: 'Medium' },
  low: { variant: 'blue', label: 'Low' },
};

export default function OrganizationIntelligence({ intelligence, organizationName }) {
  const [showRules, setShowRules] = useState(false);
  const [queuedIds, setQueuedIds] = useState([]);
  const { notify } = useToast();

  // Reset queued recommendation states when tenant changes
  useEffect(() => {
    setQueuedIds([]);
  }, [organizationName]);

  const handleAction = (rec) => {
    if (queuedIds.includes(rec.id)) return;
    setQueuedIds((prev) => [...prev, rec.id]);
    notify({
      title: `${rec.actionLabel}`,
      description: `Added "${rec.title}" to the action queue.`,
      variant: 'success',
    });
  };

  return (
    <section className="rounded-2xl bg-white border border-border shadow-[var(--shadow-card)] overflow-hidden">
      {/* Accent Header Strip */}
      <div className="px-5 sm:px-6 py-4 bg-gradient-to-r from-navy-950 via-navy-800 to-[#3D5338] text-[#F5F3E9] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white/10 ring-1 ring-inset ring-white/15 flex items-center justify-center shrink-0">
            <Sparkles className="w-[18px] h-[18px] text-[#D4AC82]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[16px] font-bold tracking-tight">
                Organization Intelligence
              </h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-accent-500/20 text-[#F1E5D6] ring-1 ring-inset ring-accent-400/35 text-[10px] font-semibold uppercase tracking-wide">
                Rule-Based
              </span>
            </div>
            <p className="text-xs text-[#DCE5D5]/80 mt-0.5">
              Explainable operational scoring &amp; bottleneck signals for {organizationName}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowRules((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:text-white bg-white/[0.08] hover:bg-white/[0.14] px-3 py-1.5 rounded-lg border border-white/10 transition-colors cursor-pointer"
        >
          <Info className="w-3.5 h-3.5" />
          How score is calculated
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${showRules ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {/* Expandable rule transparency banner */}
      {showRules && (
        <div className="px-5 sm:px-6 py-3 bg-brand-50/80 border-b border-brand-200 text-xs text-brand-900 flex items-start gap-2.5 animate-fade-in">
          <Info className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <span className="font-semibold">Transparent Scoring Note: </span>
            {intelligence.ruleExplanation}
          </p>
        </div>
      )}

      {/* Content Grid */}
      <div className="p-5 sm:p-6 grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Column 1: Readiness Score */}
        <div className="xl:col-span-4 flex flex-col justify-between bg-surface-subtle rounded-xl border border-border p-4 sm:p-5">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[13.5px] font-semibold text-ink">
                Organization Readiness Score
              </h3>
              <Badge variant="emerald" size="xs">
                {intelligence.readinessDelta}
              </Badge>
            </div>

            <div className="flex items-center gap-4">
              <ReadinessRing score={intelligence.readinessScore} />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink leading-snug">
                  {intelligence.readinessLabel}
                </p>
                <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                  Weighted composite index computed from four transparent operational rules.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-border/80 space-y-2.5">
            {intelligence.pillars.map((pillar) => (
              <div key={pillar.name}>
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-medium text-ink-secondary">
                    {pillar.name}{' '}
                    <span className="text-slate-400">({pillar.weight})</span>
                  </span>
                  <span className="font-semibold text-ink tabular-nums">{pillar.score}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden mt-1">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-brand-600 to-accent-500 transition-all duration-500"
                    style={{ width: `${pillar.score}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Column 2: Resource Utilization */}
        <div className="xl:col-span-3 flex flex-col justify-between bg-white rounded-xl border border-border p-4 sm:p-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Gauge className="w-4 h-4 text-brand-600" />
              <h3 className="text-[13.5px] font-semibold text-ink">Resource Utilization</h3>
            </div>
            <p className="text-xs text-ink-muted mb-4">
              Active allocation across core operational pools
            </p>

            <div className="flex items-baseline gap-2 mb-4">
              <span className="font-display text-3xl font-bold text-ink tabular-nums">
                {intelligence.resourceUtilization.overall}%
              </span>
              <span className="text-xs font-medium text-emerald-600">Optimal band</span>
            </div>

            <div className="space-y-3.5">
              {intelligence.resourceUtilization.segments.map((seg) => (
                <div key={seg.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink-secondary truncate pr-2">
                      {seg.label}
                    </span>
                    <span className="tabular-nums font-semibold text-ink shrink-0">
                      {seg.pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        seg.pct >= 88
                          ? 'bg-brand-600'
                          : seg.pct >= 80
                          ? 'bg-accent-500'
                          : 'bg-success-600'
                      }`}
                      style={{ width: `${seg.pct}%` }}
                    />
                  </div>
                  <p className="text-[10.5px] text-ink-muted tabular-nums">
                    {seg.used} of {seg.total} units allocated
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-border/80 grid grid-cols-2 gap-2.5 text-center">
            <div className="rounded-lg bg-surface-subtle border border-border/70 py-2.5 px-2">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                Allocated
              </p>
              <p className="font-display text-sm font-bold text-ink tabular-nums mt-0.5">
                {intelligence.resourceUtilization.segments
                  .reduce((s, seg) => s + seg.used, 0)
                  .toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg bg-success-50 border border-success-100 py-2.5 px-2">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-success-700">
                Spare Buffer
              </p>
              <p className="font-display text-sm font-bold text-success-700 tabular-nums mt-0.5">
                {intelligence.resourceUtilization.segments
                  .reduce((s, seg) => s + (seg.total - seg.used), 0)
                  .toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        {/* Column 3: Bottlenecks + Smart Recommendations */}
        <div className="xl:col-span-5 grid grid-cols-1 gap-4">
          {/* Operational Bottlenecks */}
          <div className="rounded-xl border border-border p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-warning-600" />
                <h3 className="text-[13.5px] font-semibold text-ink">
                  Operational Bottlenecks
                </h3>
              </div>
              <Badge variant="neutral" size="xs">
                {intelligence.bottlenecks.length} flagged
              </Badge>
            </div>

            <ul className="space-y-2.5">
              {intelligence.bottlenecks.map((item) => {
                const sev = SEVERITY_BADGE[item.severity] || SEVERITY_BADGE.low;
                return (
                  <li
                    key={item.id}
                    className="rounded-lg bg-surface-subtle border border-border/80 px-3 py-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12.5px] font-semibold text-ink">{item.title}</p>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-ink-secondary tabular-nums">
                          {item.metric}
                        </span>
                        <Badge variant={sev.variant} size="xs">
                          {sev.label}
                        </Badge>
                      </div>
                    </div>
                    <p className="text-[11.5px] text-ink-muted mt-1 leading-relaxed">
                      {item.detail}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Smart Recommendations (Rule-Based) */}
          <div className="rounded-xl border border-border p-4 bg-gradient-to-br from-white to-accent-50/35">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-accent-600" />
                <h3 className="text-[13.5px] font-semibold text-ink">
                  Smart Recommendations
                </h3>
              </div>
              <span className="text-[10.5px] font-medium text-ink-muted">
                Rule-based suggestions
              </span>
            </div>

            <ul className="space-y-2.5">
              {intelligence.recommendations.map((rec) => {
                const isQueued = queuedIds.includes(rec.id);
                return (
                  <li
                    key={rec.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-lg bg-white border border-border/90 px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-semibold text-ink leading-snug">
                        {rec.title}
                      </p>
                      <p className="text-[11px] text-ink-muted mt-0.5 leading-relaxed">
                        {rec.rationale}
                      </p>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                      <span className="text-[10.5px] font-semibold text-success-700 whitespace-nowrap">
                        {rec.impact}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAction(rec)}
                        disabled={isQueued}
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          isQueued
                            ? 'bg-success-50 text-success-700 cursor-default'
                            : 'bg-brand-50 text-brand-700 hover:bg-brand-100'
                        }`}
                      >
                        {isQueued ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" /> Queued
                          </>
                        ) : (
                          <>
                            {rec.actionLabel} <ArrowRight className="w-3 h-3" />
                          </>
                        )}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
