const COLOR_MAP = {
  blue: 'bg-brand-100 text-brand-800',
  green: 'bg-brand-100 text-brand-800',
  purple: 'bg-accent-100 text-accent-700',
  accent: 'bg-accent-100 text-accent-700',
  emerald: 'bg-success-100 text-success-700',
  amber: 'bg-warning-100 text-warning-700',
  slate: 'bg-border text-ink-secondary',
  navy: 'bg-navy-800 text-[#F5F3E9]',
};

const SIZE_MAP = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-9 h-9 text-xs',
  lg: 'w-11 h-11 text-sm',
};

export default function Avatar({ initials, color = 'blue', size = 'md', className = '' }) {
  return (
    <div
      className={`inline-flex items-center justify-center rounded-full font-semibold tracking-tight shrink-0 select-none ${
        COLOR_MAP[color] || COLOR_MAP.green
      } ${SIZE_MAP[size] || SIZE_MAP.md} ${className}`}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}
