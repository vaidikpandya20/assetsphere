import { X, Keyboard, Layers, ShieldAlert, ArrowRight } from 'lucide-react';
import Button from '../ui/Button';

export default function HelpModal({ open, onClose }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white border border-border shadow-[var(--shadow-popover)] overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div>
            <h2 id="help-modal-title" className="text-base font-bold text-ink">
              AssetSphere Guide
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              AssetSphere Organization Operations Platform · Help &amp; Shortcuts
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-ink hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close help dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-ink-secondary">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-warning-50 border border-warning-100">
            <ShieldAlert className="w-4 h-4 text-warning-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-warning-700">Workspace Data &amp; Security Note</p>
              <p className="text-ink-secondary mt-0.5 leading-relaxed">
                This environment currently runs with sample organization data. Readiness scores
                and recommendations use transparent weighted rules rather than live AI/ML models.
                Production RBAC &amp; tenant isolation must be enforced on the Node.js/Express backend.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="font-semibold text-ink flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5 text-brand-600" />
              Shortcuts &amp; Interactions
            </p>
            <ul className="space-y-2">
              <li className="flex items-center justify-between py-1.5 border-b border-border/60">
                <span>Open quick search</span>
                <kbd className="px-2 py-0.5 rounded bg-slate-100 border border-border text-[11px] font-mono text-ink">
                  Ctrl / ⌘ + K
                </kbd>
              </li>
              <li className="flex items-center justify-between py-1.5 border-b border-border/60">
                <span>Switch tenant data</span>
                <span className="text-ink-muted">Use Organization selector in top bar</span>
              </li>
              <li className="flex items-center justify-between py-1.5">
                <span>Test approval actions</span>
                <span className="text-ink-muted">Approve / Decline in Pending Approvals</span>
              </li>
            </ul>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-surface-subtle border border-border">
            <Layers className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <p className="font-semibold text-ink">Upcoming Backend Integration</p>
              <p className="text-ink-muted mt-0.5">
                Designed for Node.js, Express, PostgreSQL, and Prisma ORM. Future endpoints plug
                directly into <code className="font-mono text-[11px] text-ink">src/services/</code>.
              </p>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-surface-subtle border-t border-border flex items-center justify-between">
          <span className="text-[11px] text-ink-muted">v0.1.0 Foundation</span>
          <Button size="sm" onClick={onClose}>
            Got it
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
