import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../services/apiClient';

/**
 * Monitors live MongoDB connection status via GET /api/v1/health.
 * Surfaces immediate disconnect warnings without leaking credentials or URIs.
 */
export function useDbHealth(intervalMs = 20000) {
  const [health, setHealth] = useState({
    connected: true,
    checking: true,
    latencyMs: null,
    databaseName: null,
    status: 'checking',
    reconnectAttempts: 0,
    lastCheckedAt: null,
    error: null,
  });

  const check = useCallback(async () => {
    try {
      const data = await apiRequest('/health');
      const connected = Boolean(data?.database?.connected);
      setHealth({
        connected,
        checking: false,
        latencyMs: data?.database?.latencyMs ?? null,
        databaseName: data?.database?.name ?? null,
        status: data?.database?.telemetry?.status || (connected ? 'connected' : 'disconnected'),
        reconnectAttempts: data?.database?.telemetry?.reconnectAttempts ?? 0,
        lastCheckedAt: new Date().toISOString(),
        error: connected ? null : 'MongoDB connection unavailable.',
      });
      return connected;
    } catch (err) {
      setHealth((prev) => ({
        ...prev,
        connected: false,
        checking: false,
        status: 'disconnected',
        lastCheckedAt: new Date().toISOString(),
        error:
          err?.code === 'DB_UNAVAILABLE'
            ? err.message
            : 'Unable to reach AssetSphere backend or MongoDB database.',
      }));
      return false;
    }
  }, []);

  useEffect(() => {
    check();
    const timer = setInterval(check, intervalMs);
    return () => clearInterval(timer);
  }, [check, intervalMs]);

  return { health, retry: check };
}
