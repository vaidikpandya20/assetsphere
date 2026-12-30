import { Bell, CheckCheck, AlertTriangle, Info, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const TYPE_META = {
  warning: { Icon: AlertTriangle, cls: 'bg-warning-50 text-warning-600' },
  alert: { Icon: AlertTriangle, cls: 'bg-danger-50 text-danger-600' },
  info: { Icon: Info, cls: 'bg-brand-50 text-brand-700' },
  success: { Icon: CheckCircle2, cls: 'bg-success-50 text-success-600' },
};

export default function NotificationPanel({
  notifications,
  onMarkAllRead,
  onToggleRead,
  onClose,
}) {
  const navigate = useNavigate();
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="absolute right-0 mt-2 w-[340px] max-w-[calc(100vw-2rem)] rounded-xl bg-white border border-border shadow-[var(--shadow-popover)] overflow-hidden z-40 animate-fade-in">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-ink">Notifications</h3>
          {unreadCount > 0 && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-brand-50 text-brand-700 text-[10px] font-semibold tabular-nums">
              {unreadCount} new
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:text-brand-700 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read
          </button>
        )}
      </div>

      <div className="max-h-[320px] overflow-y-auto divide-y divide-border/70">
        {notifications.length === 0 ? (
          <div className="py-10 text-center px-4">
            <Bell className="w-6 h-6 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-medium text-ink-secondary">You&apos;re all caught up</p>
          </div>
        ) : (
          notifications.map((item) => {
            const meta = TYPE_META[item.type] || TYPE_META.info;
            const Icon = meta.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggleRead(item.id)}
                className={`w-full text-left flex items-start gap-3 px-4 py-3 transition-colors cursor-pointer ${
                  item.read ? 'bg-white hover:bg-surface-subtle' : 'bg-brand-50/60 hover:bg-brand-50'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${meta.cls}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={`text-[12.5px] leading-snug ${
                        item.read ? 'font-medium text-ink-secondary' : 'font-semibold text-ink'
                      }`}
                    >
                      {item.title}
                    </p>
                    {!item.read && (
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-600 mt-1.5 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11.5px] text-ink-muted mt-0.5 leading-relaxed">
                    {item.description}
                  </p>
                  <p className="text-[10.5px] text-slate-400 mt-1">{item.time}</p>
                </div>
              </button>
            );
          })
        )}
      </div>

      <div className="border-t border-border bg-surface-subtle px-4 py-2.5 flex items-center justify-between">
        <span className="text-[11px] text-ink-muted">Workspace inbox</span>
        <button
          type="button"
          onClick={() => {
            onClose?.();
            navigate('/notifications');
          }}
          className="text-xs font-medium text-brand-600 hover:text-brand-700 cursor-pointer"
        >
          Open inbox
        </button>
      </div>
    </div>
  );
}
