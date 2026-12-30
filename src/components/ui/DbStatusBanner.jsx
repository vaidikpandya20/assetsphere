import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function DbStatusBanner({ health, onRetry }) {
  if (!health || health.checking || health.connected) return null;

  return (
    <div
      role="alert"
      className="bg-danger-50 border-b border-danger-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-danger-700"
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertTriangle className="w-4 h-4 text-danger-600 shrink-0" />
        <span className="font-semibold">Database Disconnected:</span>
        <span className="truncate">
          {health.error || 'MongoDB is temporarily unreachable. Changes cannot be saved until connection returns.'}
          {health.reconnectAttempts > 0 ? ` (Attempt #${health.reconnectAttempts})` : ''}
        </span>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-danger-200 text-danger-700 font-semibold hover:bg-danger-50 transition-colors cursor-pointer shrink-0"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Retry Connection
      </button>
    </div>
  );
}
