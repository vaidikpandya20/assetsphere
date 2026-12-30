import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  CheckCircle2,
  Users,
  Laptop,
  Building2,
  Sparkles,
  Workflow,
  BarChart3,
  Bell,
  Settings,
  Layers,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';

const ICON_MAP = {
  Users,
  Laptop,
  Building2,
  Sparkles,
  Workflow,
  BarChart3,
  Bell,
  Settings,
};

export default function ComingSoon({ module }) {
  const navigate = useNavigate();
  const Icon = ICON_MAP[module?.icon] || Layers;

  return (
    <div className="max-w-3xl mx-auto py-8 sm:py-12 animate-fade-in">
      <div className="rounded-2xl bg-white border border-border shadow-[var(--shadow-card)] overflow-hidden">
        <div className="px-6 sm:px-8 pt-8 pb-6 bg-gradient-to-b from-brand-50/55 to-white border-b border-border/80">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="w-12 h-12 rounded-2xl bg-navy-950 text-[#F5F3E9] flex items-center justify-center shadow-sm">
              <Icon className="w-5 h-5 text-[#DCE5D5]" />
            </div>
            <Badge variant="green" size="md" dot>
              Scheduled Rollout
            </Badge>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            {module?.label || 'Module Preview'}
          </h1>
          <p className="text-sm text-ink-secondary mt-2 leading-relaxed max-w-xl">
            {module?.description ||
              'This module is intentionally scoped out of the initial foundation build so the Login and Dashboard experience can be perfected first.'}
          </p>
        </div>

        <div className="px-6 sm:px-8 py-6 space-y-5">
          {module?.plannedFeatures?.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
                Planned Capabilities
              </h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {module.plannedFeatures.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2.5 rounded-xl bg-surface-subtle border border-border/80 px-3.5 py-2.5 text-xs text-ink-secondary"
                  >
                    <CheckCircle2 className="w-4 h-4 text-brand-500 shrink-0 mt-0.5" />
                    <span className="leading-snug">{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-xl bg-surface-subtle border border-border px-3.5 py-3 text-xs text-ink-muted">
            <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              This module is scheduled for activation in your workspace rollout. All data flows
              connect seamlessly to the AssetSphere organization platform.
            </p>
          </div>

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <Button onClick={() => navigate('/app/dashboard')}>
              <ArrowLeft className="w-4 h-4" />
              Back to Overview
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
