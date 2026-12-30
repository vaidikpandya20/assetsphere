export function LogoMark({ className = 'w-8 h-8', variant = 'dark' }) {
  return (
    <div
      className={`inline-flex items-center justify-center rounded-xl shrink-0 ${
        variant === 'light'
          ? 'bg-gradient-to-br from-brand-600 to-navy-800 shadow-sm shadow-brand-900/20'
          : 'bg-gradient-to-br from-brand-500 to-brand-700 ring-1 ring-inset ring-white/15 shadow-md shadow-black/20'
      } ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        className="w-[62%] h-[62%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="16" cy="16" r="10.5" stroke="#F5F3E9" strokeWidth="2.1" opacity="0.96" />
        <ellipse
          cx="16"
          cy="16"
          rx="10.5"
          ry="4.6"
          transform="rotate(-28 16 16)"
          stroke="#DCE5D5"
          strokeWidth="1.75"
          opacity="0.82"
        />
        <circle cx="16" cy="16" r="2.6" fill="#F5F3E9" />
        <circle cx="24.5" cy="11.2" r="2.1" fill="#D4AC82" />
      </svg>
    </div>
  );
}

export default function Logo({
  theme = 'dark',
  collapsed = false,
  showTagline = false,
  size = 'md',
}) {
  const isLightText = theme === 'dark';
  const markSize = size === 'lg' ? 'w-10 h-10' : size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const titleSize = size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-[15px]' : 'text-[17px]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <LogoMark className={markSize} variant={isLightText ? 'dark' : 'light'} />
      {!collapsed && (
        <div className="leading-none min-w-0">
          <span
            className={`font-display font-bold tracking-tight block ${titleSize} ${
              isLightText ? 'text-[#F5F3E9]' : 'text-ink'
            }`}
          >
            Asset<span className={isLightText ? 'text-[#C6D5B9]' : 'text-brand-600'}>Sphere</span>
          </span>
          {showTagline && (
            <span
              className={`text-[11px] font-medium mt-1 block truncate ${
                isLightText ? 'text-[#C6D5B9]/80' : 'text-ink-muted'
              }`}
            >
              One Platform. Smarter Organizations.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
