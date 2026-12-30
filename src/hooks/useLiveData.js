import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Reusable live-data hook for real MongoDB-backed dashboards.
 * Supports initial load, manual refresh(), and automatic background polling
 * so updates in one module synchronize promptly across authorized modules.
 */
export function useLiveData(fetcher, deps = [], { intervalMs = 25000, enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const mountedRef = useRef(true);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async (silent = false) => {
    if (!enabled) return null;
    if (!silent) setLoading(true);
    try {
      const result = await fetcherRef.current();
      if (!mountedRef.current) return null;
      setData(result);
      setError('');
      setLastSyncedAt(new Date().toISOString());
      return result;
    } catch (err) {
      if (!mountedRef.current) return null;
      setError(err?.message || 'Unable to load data from server.');
      return null;
    } finally {
      if (mountedRef.current && !silent) setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    load(false);
    const timer = intervalMs > 0 ? setInterval(() => load(true), intervalMs) : null;
    return () => {
      if (timer) clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, intervalMs, load, ...deps]);

  return { data, loading, error, lastSyncedAt, refresh: () => load(false), silentRefresh: () => load(true) };
}

export function formatLocalDateTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
}

export function formatLocalDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return String(iso);
  }
}
