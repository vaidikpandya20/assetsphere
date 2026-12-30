import { AlertCircle } from 'lucide-react';

export default function FormField({
  label,
  id,
  error,
  hint,
  optional = false,
  icon: Icon,
  className = '',
  children,
}) {
  return (
    <div className={className}>
      {label && (
        <div className="flex items-center justify-between mb-1.5">
          <label
            htmlFor={id}
            className="block text-xs font-semibold text-ink-secondary"
          >
            {label}
          </label>
          {optional && (
            <span className="text-[11px] font-normal text-ink-muted">Optional</span>
          )}
        </div>
      )}
      <div className="relative">
        {Icon && (
          <Icon className="w-4 h-4 text-ink-muted/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        )}
        {children}
      </div>
      {hint && !error && (
        <p className="text-[11px] text-ink-muted mt-1 leading-snug">{hint}</p>
      )}
      {error && (
        <p
          id={id ? `${id}-error` : undefined}
          className="text-[11.5px] text-danger-600 mt-1.5 flex items-center gap-1"
          role="alert"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function inputClassName({ hasError = false, hasIcon = true, hasRightSlot = false } = {}) {
  return `w-full h-10 ${hasIcon ? 'pl-10' : 'pl-3.5'} ${
    hasRightSlot ? 'pr-10' : 'pr-3.5'
  } rounded-xl text-sm text-ink placeholder:text-ink-muted/65 bg-white border transition-all focus:outline-none focus:ring-4 ${
    hasError
      ? 'border-danger-600 focus:border-danger-600 focus:ring-danger-600/12'
      : 'border-border hover:border-border-strong focus:border-brand-600 focus:ring-brand-600/12'
  }`;
}
