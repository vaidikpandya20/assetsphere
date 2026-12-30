import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-brand-600 text-[#FAF9F4] hover:bg-brand-700 active:bg-brand-800 shadow-sm shadow-brand-900/15 border border-transparent',
  secondary:
    'bg-white text-ink hover:bg-surface-subtle active:bg-sage/40 border border-border shadow-xs',
  ghost:
    'bg-transparent text-ink-secondary hover:bg-sage/40 hover:text-ink border border-transparent',
  subtle:
    'bg-brand-100/80 text-brand-800 hover:bg-brand-100 border border-brand-200/70',
  accent:
    'bg-accent-500 text-white hover:bg-accent-600 border border-transparent shadow-sm shadow-accent-600/20',
  danger:
    'bg-white text-danger-600 hover:bg-danger-50 border border-danger-100',
  success:
    'bg-success-600 text-white hover:bg-success-700 border border-transparent shadow-xs',
};

const SIZES = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm rounded-lg gap-2',
  lg: 'h-11 px-5 text-sm rounded-xl gap-2',
  icon: 'h-9 w-9 rounded-lg justify-center',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 focus-ring cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
