import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../services/apiClient';

/**
 * Monitors live backend + MongoDB connection status via GET /api/v1/health
 * (exempt from API rate limiting). Uses controlled exponential backoff on
 * disconnects (5s -> 10s -> 20s -> 30s), prevents duplicate overlapping checks,
 * cleans up cleanly on unmount, and never fakes a connected status.
 */
export function useDbHealth(intervalMs = 30000) {
  const inFlightRef = useRef(false);
  const timerRef = useRef(null);
  const backoffRef = useRef(0);
  const mountedRef = useRef(true);

  const [health, setHealth] = useState({
    connected: true,
    checking: true,
    retrying: false,
    rateLimited: false,
    latencyMs: null,
    databaseName: null,
    status: 'checking',
    reconnectAttempts: 0,
    lastCheckedAt: null,
    error: null,
  });

  const scheduleNext = useCallback(
    (delayMs) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (!mountedRef.current) return;
      timerRef.current = setTimeout(() => {
        checkRef.current?.();
      }, delayMs);
    },
    []
  );

  const checkRef = useRef(null);

  const check = useCallback(
    async ({ isManualRetry = false } = {}) => {
      if (inFlightRef.current) return null;
      inFlightRef.current = true;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (isManualRetry && mountedRef.current) {
        setHealth((prev) => ({ ...prev, retrying: true }));
      }

      try {
        const data = await apiRequest('/health');
        const connected = Boolean(data?.database?.connected);
        if (!mountedRef.current) return connected;

        backoffRef.current = 0;
        setHealth({
          connected,
          checking: false,
          retrying: false,
          rateLimited: false,
          latencyMs: data?.database?.latencyMs ?? null,
          databaseName: data?.database?.name ?? null,
          status:
            data?.database?.telemetry?.status || (connected ? 'connected' : 'disconnected'),
          reconnectAttempts: data?.database?.telemetry?.reconnectAttempts ?? 0,
          lastCheckedAt: new Date().toISOString(),
          error: connected ? null : 'MongoDB connection unavailable.',
        });

        scheduleNext(connected ? intervalMs : 5000);
        return connected;
      } catch (err) {
        if (!mountedRef.current) return false;

        if (err?.status === 429) {
          setHealth((prev) => ({
            ...prev,
            checking: false,
            retrying: false,
            rateLimited: true,
            lastCheckedAt: new Date().toISOString(),
            error: 'API rate limit reached temporarily. Waiting for window reset.',
          }));
          scheduleNext(intervalMs);
          return null;
        }

        backoffRef.current = Math.min(backoffRef.current + 1, 4);
        const nextDelay = Math.min(30000, 5000 * Math.pow(2, backoffRef.current - 1));

        setHealth({
          connected: false,
          checking: false,
          retrying: false,
          rateLimited: false,
          latencyMs: null,
          databaseName: null,
          status: 'disconnected',
          reconnectAttempts: backoffRef.current,
          lastCheckedAt: new Date().toISOString(),
          error:
            err?.code === 'DB_UNAVAILABLE'
              ? err.message
              : 'Unable to reach AssetSphere backend or MongoDB database.',
        });
        scheduleNext(nextDelay);
        return false;
      } finally {
        inFlightRef.current = false;
      }
    },
    [intervalMs, scheduleNext]
  );

  checkRef.current = check;

  const retry = useCallback(() => check({ isManualRetry: true }), [check]);

  useEffect(() => {
    mountedRef.current = true;
    check();
    const onOnline = () => check({ isManualRetry: true });
    window.addEventListener('online', onOnline);
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
      window.removeEventListener('online', onOnline);
    };
  }, [check]);

  return { health, retry };
}
