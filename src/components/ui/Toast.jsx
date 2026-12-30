import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';

const ICON_MAP_LIGHT = {
  success: { Icon: CheckCircle2, cls: 'text-success-600' },
  error: { Icon: AlertCircle, cls: 'text-danger-600' },
  warning: { Icon: AlertTriangle, cls: 'text-warning-600' },
  info: { Icon: Info, cls: 'text-brand-600' },
};

const ICON_MAP_DARK = {
  success: { Icon: CheckCircle2, cls: 'text-[#36966B]' },
  error: { Icon: AlertCircle, cls: 'text-[#D94B55]' },
  warning: { Icon: AlertTriangle, cls: 'text-[#D69B42]' },
  info: { Icon: Info, cls: 'text-[#E06C7A]' },
};

export default function ToastContainer({ toasts, onDismiss }) {
  const { pathname } = useLocation();
  const isDarkPortal = pathname.startsWith('/super-admin');

  if (!toasts.length) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      role="region"
      aria-label="Notifications"
    >
      {toasts.map((toast) => {
        const iconMap = isDarkPortal ? ICON_MAP_DARK : ICON_MAP_LIGHT;
        const { Icon, cls } = iconMap[toast.variant] || iconMap.info;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-fade-in flex items-start gap-3 rounded-xl border px-3.5 py-3 ${
              isDarkPortal
                ? 'bg-[#202124] border-[#343438] text-[#F5F5F5] shadow-2xl shadow-black/60'
                : 'bg-white border-border text-ink shadow-[var(--shadow-popover)]'
            }`}
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${cls}`} />
            <div className="min-w-0 flex-1">
              <p className={`text-[13px] font-semibold leading-snug ${isDarkPortal ? 'text-[#F5F5F5]' : 'text-ink'}`}>
                {toast.title}
              </p>
              {toast.description && (
                <p className={`text-xs mt-0.5 leading-relaxed ${isDarkPortal ? 'text-[#A5A5AA]' : 'text-ink-muted'}`}>
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className={`transition-colors p-0.5 rounded cursor-pointer ${
                isDarkPortal ? 'text-[#76767D] hover:text-[#F5F5F5]' : 'text-ink-muted hover:text-ink'
              }`}
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
