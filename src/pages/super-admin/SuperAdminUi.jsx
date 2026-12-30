import { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import Button from '../../components/ui/Button';

export function Modal({ open, onClose, title, subtitle, wide = false, children }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={`w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} rounded-3xl bg-white border border-border shadow-[var(--shadow-popover)] overflow-hidden animate-fade-in max-h-[90vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-border flex items-start justify-between gap-3 shrink-0">
          <div>
            <h3 className="font-editorial text-xl font-semibold text-ink">{title}</h3>
            {subtitle && <p className="text-xs text-ink-muted mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirm Delete', loading = false }) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-danger-50 border border-danger-100 text-xs text-danger-700">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{message}</p>
        </div>
        <div className="flex items-center justify-end gap-2.5">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="danger" size="sm" onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function Field({ label, children, optional = false }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="text-xs font-semibold text-ink-secondary">{label}</label>
        {optional && <span className="text-[10.5px] text-ink-muted">Optional</span>}
      </div>
      {children}
    </div>
  );
}

export const saInputCls =
  'w-full h-9.5 px-3 rounded-xl text-sm text-ink placeholder:text-ink-muted/65 bg-white border border-border hover:border-border-strong focus:outline-none focus:border-brand-600 focus:ring-3 focus:ring-brand-600/12';

export function useActionState() {
  const [busy, setBusy] = useState(false);
  return { busy, setBusy };
}
