import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { useLatest } from './useLatest';

/**
 * Reads `path` on mount (and when it changes). Returns { data, error, loading, reload, setData }.
 * `poll` (ms) reads again in the background while the tab is visible.
 */
export function useApi(path, { poll = 0, skip = false } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(!skip);
  const alive = useRef(true);
  const latest = useLatest();

  const reload = useCallback(async (quiet = false) => {
    if (!path) return null;
    const current = latest();
    if (!quiet) setLoading(true);
    try {
      const d = await api(path);
      if (alive.current && current()) { setData(d); setError(null); }
      return d;
    } catch (e) {
      if (alive.current && current()) setError(e);
      return null;
    } finally {
      if (alive.current && current()) setLoading(false);
    }
  }, [path, latest]);

  useEffect(() => {
    alive.current = true;
    if (!skip) reload();
    return () => { alive.current = false; };
  }, [reload, skip]);

  useEffect(() => {
    if (!poll || skip) return undefined;
    const t = setInterval(() => { if (document.visibilityState === 'visible') reload(true); }, poll);
    return () => clearInterval(t);
  }, [poll, reload, skip]);

  return { data, error, loading, reload, setData };
}
