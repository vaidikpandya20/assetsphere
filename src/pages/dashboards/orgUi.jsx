import { createPortal } from 'react-dom';
import { RefreshCw, X } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { formatLocalDateTime } from '../../hooks/useLiveData';

export const orgInputClass =
  'w-full h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 transition-colors';

export const orgSelectClass = `${orgInputClass} cursor-pointer`;

export function OrgField({ label, optional = false, children }) {
  return (
    <label className="block space-y-1">
      <span className="flex items-center justify-between text-xs font-semibold text-ink-secondary">
        <span>{label}</span>
        {optional && <span className="text-[10.5px] font-normal text-ink-muted">Optional</span>}
      </span>
      {children}
    </label>
  );
}

export function OrgHeroHeader({
  badge,
  badgeVariant = 'green',
  title,
  subtitle,
  lastSyncedAt,
  loading,
  onRefresh,
  actions,
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-1.5">
          {badge && <Badge variant={badgeVariant}>{badge}</Badge>}
          {lastSyncedAt && (
            <span className="text-[11px] text-ink-muted tabular-nums">
              Synced {formatLocalDateTime(lastSyncedAt)}
            </span>
          )}
        </div>
        <h1 className="font-editorial text-[26px] sm:text-[30px] font-semibold text-ink tracking-tight leading-tight">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-ink-muted mt-1 max-w-2xl">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {onRefresh && (
          <Button variant="secondary" size="sm" onClick={onRefresh} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync
          </Button>
        )}
        {actions}
      </div>
    </div>
  );
}

export function OrgKpiCard({ label, value, subtitle, icon: Icon, tone = 'brand' }) {
  const toneCls = {
    brand: 'bg-brand-50 text-brand-700',
    success: 'bg-success-50 text-success-600',
    warning: 'bg-warning-50 text-warning-600',
    danger: 'bg-danger-50 text-danger-600',
    accent: 'bg-[#F6EDE3] text-accent-500',
    neutral: 'bg-surface-subtle text-ink-secondary',
  }[tone] || 'bg-brand-50 text-brand-700';

  return (
    <div className="as-3d-card as-3d-card-hover rounded-2xl p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-ink-muted">{label}</p>
        {Icon && (
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${toneCls}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
      <p className="font-display text-2xl sm:text-[26px] font-bold text-ink tabular-nums mt-2 leading-none">
        {value ?? 0}
      </p>
      {subtitle && <p className="text-[11.5px] text-ink-muted mt-1.5">{subtitle}</p>}
    </div>
  );
}

export function OrgEmpty({ icon: Icon, title, description, action }) {
  return (
    <div className="py-12 px-4 text-center">
      {Icon && (
        <div className="w-11 h-11 rounded-2xl bg-sage/50 text-brand-700 flex items-center justify-center mx-auto mb-3">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <p className="text-sm font-semibold text-ink">{title}</p>
      {description && <p className="text-xs text-ink-muted mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function OrgModal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-navy-950/45 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} rounded-2xl bg-white border border-border shadow-2xl overflow-hidden animate-fade-in`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-2">
          <h2 className="font-editorial text-lg font-semibold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function OrgConfirm({ open, onClose, title, message, confirmLabel = 'Confirm Delete', onConfirm }) {
  if (!open) return null;
  return (
    <OrgModal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-sm text-ink-secondary leading-relaxed">{message}</p>
      <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-border">
        <Button variant="secondary" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="danger" size="sm" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </OrgModal>
  );
}

export function statusBadgeVariant(status) {
  const s = String(status || '').toLowerCase();
  if (['active', 'approved', 'available', 'completed', 'resolved', 'present', 'checked_out'].includes(s)) return 'emerald';
  if (['pending', 'in_progress', 'maintenance', 'on_leave', 'trial', 'medium'].includes(s)) return 'amber';
  if (['rejected', 'suspended', 'retired', 'critical', 'high', 'inactive', 'past_due'].includes(s)) return 'danger';
  if (['allocated', 'open'].includes(s)) return 'blue';
  return 'neutral';
}

export function downloadCsv(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
