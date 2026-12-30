import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function DbStatusBanner({ health, onRetry }) {
  if (!health || health.checking || (health.connected && !health.rateLimited)) return null;

  const isRateLimit = Boolean(health.rateLimited && health.connected);

  return (
    <div
      role="alert"
      className={`border-b px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
        isRateLimit
          ? 'bg-warning-50 border-warning-200 text-warning-700'
          : 'bg-danger-50 border-danger-200 text-danger-700'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertTriangle
          className={`w-4 h-4 shrink-0 ${isRateLimit ? 'text-warning-600' : 'text-danger-600'}`}
        />
        <span className="font-semibold">
          {isRateLimit ? 'Temporarily Rate-Limited:' : 'Database Disconnected:'}
        </span>
        <span className="truncate">
          {health.error ||
            'MongoDB is temporarily unreachable. Changes cannot be saved until connection returns.'}
          {!isRateLimit && health.reconnectAttempts > 0
            ? ` (Attempt #${health.reconnectAttempts})`
            : ''}
        </span>
      </div>
      <button
        type="button"
        onClick={onRetry}
        disabled={health.retrying}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-60 ${
          isRateLimit
            ? 'border-warning-200 text-warning-700 hover:bg-warning-50'
            : 'border-danger-200 text-danger-700 hover:bg-danger-50'
        }`}
      >
        <RefreshCw className={`w-3.5 h-3.5 ${health.retrying ? 'animate-spin' : ''}`} />
        {health.retrying ? 'Checking...' : 'Retry Connection'}
      </button>
    </div>
  );
}
