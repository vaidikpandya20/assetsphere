const VARIANT_STYLES = {
  neutral: 'bg-surface-subtle text-ink-secondary ring-border',
  blue: 'bg-brand-50 text-brand-700 ring-brand-200/80',
  green: 'bg-brand-100/80 text-brand-800 ring-brand-200',
  purple: 'bg-accent-50 text-accent-600 ring-accent-200/70',
  accent: 'bg-accent-50 text-accent-600 ring-accent-200/70',
  emerald: 'bg-success-50 text-success-700 ring-success-100',
  amber: 'bg-warning-50 text-warning-700 ring-warning-100',
  rose: 'bg-danger-50 text-danger-700 ring-danger-100',
  dark: 'bg-navy-800 text-[#F5F3E9] ring-navy-700',
};

const SIZE_STYLES = {
  xs: 'text-[10px] px-1.5 py-0.5 font-semibold tracking-wide uppercase',
  sm: 'text-[11px] px-2 py-0.5 font-medium',
  md: 'text-xs px-2.5 py-1 font-medium',
};

export default function Badge({
  children,
  variant = 'neutral',
  size = 'sm',
  dot = false,
  className = '',
}) {
  const dotColor = {
    neutral: 'bg-ink-muted',
    blue: 'bg-brand-600',
    green: 'bg-brand-700',
    purple: 'bg-accent-500',
    accent: 'bg-accent-500',
    emerald: 'bg-success-600',
    amber: 'bg-warning-600',
    rose: 'bg-danger-600',
    dark: 'bg-[#C6D5B9]',
  }[variant];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full ring-1 ring-inset whitespace-nowrap ${
        VARIANT_STYLES[variant] || VARIANT_STYLES.neutral
      } ${SIZE_STYLES[size] || SIZE_STYLES.sm} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />}
      {children}
    </span>
  );
}
