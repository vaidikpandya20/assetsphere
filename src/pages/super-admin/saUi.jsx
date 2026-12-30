import { Eye, EyeOff, Loader2, X, AlertTriangle, Lock } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';

/* Reusable Obsidian + Crimson primitives strictly for Super Admin Portal */

export function SaButton({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  ...props
}) {
  const variants = {
    primary:
      'bg-[#8F1D2C] hover:bg-[#B3263A] active:bg-[#761723] text-[#F5F5F5] border border-[#B3263A]/40 shadow-sm shadow-black/40',
    secondary:
      'bg-[#27272B] hover:bg-[#313136] text-[#F5F5F5] border border-[#343438]',
    ghost:
      'bg-transparent hover:bg-[#27272B] text-[#A5A5AA] hover:text-[#F5F5F5] border border-transparent',
    subtle:
      'bg-[#8F1D2C]/15 hover:bg-[#8F1D2C]/25 text-[#F2B5BE] border border-[#B3263A]/35',
    danger:
      'bg-[#D94B55]/12 hover:bg-[#D94B55]/22 text-[#F29BA1] border border-[#D94B55]/35',
    success:
      'bg-[#36966B]/18 hover:bg-[#36966B]/28 text-[#8ED6B4] border border-[#36966B]/35',
  };
  const sizes = {
    sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
    md: 'h-9.5 px-4 text-xs sm:text-[13px] rounded-lg gap-2',
    lg: 'h-11 px-5 text-sm rounded-xl gap-2',
    icon: 'h-8 w-8 rounded-lg justify-center',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B3263A]/60 ${
        variants[variant] || variants.primary
      } ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
      {children}
    </button>
  );
}

export function SaBadge({ children, variant = 'neutral', dot = false, className = '' }) {
  const styles = {
    neutral: 'bg-[#27272B] text-[#D4D4D8] border-[#3A3A40]',
    crimson: 'bg-[#8F1D2C]/20 text-[#F4B4BD] border-[#B3263A]/40',
    success: 'bg-[#36966B]/15 text-[#7FD3AD] border-[#36966B]/35',
    warning: 'bg-[#D69B42]/15 text-[#EFC378] border-[#D69B42]/35',
    error: 'bg-[#D94B55]/15 text-[#F29BA1] border-[#D94B55]/35',
    dark: 'bg-[#171719] text-[#F5F5F5] border-[#424249]',
  };
  const dots = {
    neutral: 'bg-[#A5A5AA]',
    crimson: 'bg-[#D94B55]',
    success: 'bg-[#36966B]',
    warning: 'bg-[#D69B42]',
    error: 'bg-[#D94B55]',
    dark: 'bg-[#F5F5F5]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold tracking-wide whitespace-nowrap ${
        styles[variant] || styles.neutral
      } ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dots[variant] || dots.neutral}`} />}
      {children}
    </span>
  );
}

export function SaPageHeader({ badge, title, subtitle, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div className="min-w-0">
        {badge && <div className="mb-2 flex flex-wrap items-center gap-2">{badge}</div>}
        <h1 className="font-display text-2xl sm:text-[28px] font-bold text-[#F5F5F5] tracking-tight leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs sm:text-sm text-[#A5A5AA] mt-1 leading-relaxed max-w-2xl">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function SaField({ label, optional = false, error, children }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs font-medium text-[#D4D4D8]">{label}</label>
        {optional && <span className="text-[10.5px] text-[#76767D]">Optional</span>}
      </div>
      {children}
      {error && <p className="text-[11px] text-[#F29BA1] mt-1">{error}</p>}
    </div>
  );
}

export function SaPasswordInput({ id, label, value, onChange, placeholder = '••••••••', autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <SaField label={label}>
      <div className="relative">
        <Lock className="w-4 h-4 text-[#76767D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="sa-input pl-9 pr-10"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#76767D] hover:text-[#F5F5F5] cursor-pointer"
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </SaField>
  );
}

export function SaModal({ open, onClose, title, subtitle, wide = false, children }) {
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div
      className="sa-theme fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={`w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} rounded-2xl bg-[#202124] border border-[#343438] shadow-2xl overflow-hidden animate-fade-in max-h-[90vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#171719] border-b border-[#343438] flex items-start justify-between gap-3 shrink-0">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#F5F5F5]">{title}</h3>
            {subtitle && <p className="text-xs text-[#A5A5AA] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#A5A5AA] hover:text-[#F5F5F5] hover:bg-[#27272B] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto sa-scroll">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function SaConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm Delete',
  loading = false,
}) {
  return (
    <SaModal open={open} onClose={onClose} title={title}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#D94B55]/10 border border-[#D94B55]/30 text-xs text-[#F29BA1]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D94B55]" />
          <p className="leading-relaxed">{message}</p>
        </div>
        <div className="flex items-center justify-end gap-2">
          <SaButton variant="secondary" size="sm" onClick={onClose} disabled={loading}>
            Cancel
          </SaButton>
          <SaButton variant="danger" size="sm" onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </SaButton>
        </div>
      </div>
    </SaModal>
  );
}

export function SaLogo({ collapsed = false, subtitle = 'Platform Control Center' }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="w-8 h-8 rounded-lg bg-[#8F1D2C] ring-1 ring-inset ring-[#B3263A]/60 shadow-md shadow-black/40 flex items-center justify-center shrink-0">
        <svg viewBox="0 0 32 32" fill="none" className="w-[62%] h-[62%]">
          <circle cx="16" cy="16" r="10.5" stroke="#F5F5F5" strokeWidth="2.1" />
          <ellipse
            cx="16"
            cy="16"
            rx="10.5"
            ry="4.5"
            transform="rotate(-28 16 16)"
            stroke="#F5F5F5"
            strokeWidth="1.6"
            opacity="0.7"
          />
          <circle cx="16" cy="16" r="2.6" fill="#F5F5F5" />
          <circle cx="24.5" cy="11.2" r="2" fill="#F2B5BE" />
        </svg>
      </div>
      {!collapsed && (
        <div className="leading-none min-w-0">
          <span className="font-display font-bold tracking-tight text-[16px] text-[#F5F5F5] block">
            Asset<span className="text-[#D94B55]">Sphere</span>
          </span>
          {subtitle && (
            <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#A5A5AA] mt-1 block truncate">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function SaEmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="py-12 px-4 text-center">
      {Icon && (
        <div className="w-11 h-11 rounded-xl bg-[#27272B] border border-[#343438] text-[#A5A5AA] flex items-center justify-center mx-auto mb-3">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <p className="text-sm font-semibold text-[#F5F5F5]">{title}</p>
      {description && <p className="text-xs text-[#A5A5AA] mt-1 max-w-sm mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export const saRechartsTooltipStyle = {
  contentStyle: {
    backgroundColor: '#171719',
    border: '1px solid #343438',
    borderRadius: '10px',
    color: '#F5F5F5',
    fontSize: '12px',
    boxShadow: '0 10px 28px rgba(0,0,0,0.5)',
  },
  labelStyle: { color: '#F5F5F5', fontWeight: 600, marginBottom: '4px' },
  itemStyle: { color: '#D4D4D8' },
  cursor: { fill: 'rgba(143, 29, 44, 0.12)' },
};
